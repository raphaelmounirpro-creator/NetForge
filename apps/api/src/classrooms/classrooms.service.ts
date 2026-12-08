import { HttpStatus, Injectable } from "@nestjs/common";
import {
  MAX_CLASS_ASSIGNMENTS, MAX_CLASS_MEMBERS, MAX_CLASSROOMS,
  trainerCasesSchema, type ClassDetail, type ClassSummary,
} from "@netforge/contracts";
import { normalizeEmail } from "../auth/email.js";
import { apiError } from "../common/api-error.js";
import { Clock } from "../common/clock.js";
import type { Prisma, User } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import trainerCatalog from "./trainer-cases.json" with { type: "json" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => apiError(HttpStatus.NOT_FOUND, "class.not-found");
const tooMany = () => apiError(HttpStatus.CONFLICT, "class.limit");
const trainerCases = trainerCasesSchema.parse(trainerCatalog);

function requireMfa(user: User): void {
  if (!user.mfaSecret) throw apiError(HttpStatus.FORBIDDEN, "auth.mfa-required");
}

@Injectable()
export class ClassroomsService {
  constructor(private readonly prisma: PrismaService, private readonly clock: Clock) {}

  async list(user: User): Promise<ClassSummary[]> {
    const rows = await this.prisma.classroom.findMany({
      where: { OR: [...(user.mfaSecret ? [{ ownerId: user.id }] : []), { members: { some: { emailKey: user.emailKey } } }] },
      select: { id: true, name: true, ownerId: true }, orderBy: [{ name: "asc" }, { id: "asc" }], take: 200,
    });
    return rows.map(({ id, name, ownerId }) => ({ id, name, role: ownerId === user.id ? "trainer" : "learner" }));
  }

  async create(user: User, name: string): Promise<ClassSummary> {
    requireMfa(user);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      if (await tx.classroom.count({ where: { ownerId: user.id } }) >= MAX_CLASSROOMS) throw tooMany();
      const row = await tx.classroom.create({ data: { ownerId: user.id, name }, select: { id: true, name: true } });
      return { ...row, role: "trainer" };
    });
  }

  private async lockOwned(tx: Prisma.TransactionClient, owner: User, id: string) {
    if (!UUID.test(id)) throw notFound();
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM classrooms WHERE id = ${id}::uuid AND owner_id = ${owner.id}::uuid FOR UPDATE`;
    if (rows.length === 0) throw notFound();
    requireMfa(owner);
  }

  async member(owner: User, id: string, rawEmail: string, grant: boolean): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockOwned(tx, owner, id);
      const recipient = normalizeEmail(rawEmail);
      if (!recipient || recipient.key === owner.emailKey) throw apiError(HttpStatus.BAD_REQUEST, "class.invalid-member");
      const scope = { classroomId: id, emailKey: recipient.key };
      if (!grant) {
        await tx.classMember.deleteMany({ where: scope });
        return;
      }
      const existing = await tx.classMember.findUnique({ where: { classroomId_emailKey: scope } });
      if (existing) return;
      if (await tx.classMember.count({ where: { classroomId: id } }) >= MAX_CLASS_MEMBERS) throw tooMany();
      await tx.classMember.create({ data: { ...scope, addedAt: this.clock.now() } });
    });
  }

  async assign(owner: User, id: string, code: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockOwned(tx, owner, id);
      const publication = await tx.publication.findFirst({ where: { code, ownerId: owner.id, closedAt: null }, select: { id: true } });
      if (!publication) throw apiError(HttpStatus.NOT_FOUND, "evaluation.not-found");
      const scope = { classroomId: id, publicationId: publication.id };
      if (await tx.classAssignment.findUnique({ where: { classroomId_publicationId: scope } })) return;
      if (await tx.classAssignment.count({ where: { classroomId: id } }) >= MAX_CLASS_ASSIGNMENTS) throw tooMany();
      await tx.classAssignment.create({ data: { ...scope, assignedAt: this.clock.now() } });
    });
  }

  async detail(user: User, id: string): Promise<ClassDetail> {
    if (!UUID.test(id)) throw notFound();
    const row = await this.prisma.classroom.findFirst({
      where: { id, OR: [{ ownerId: user.id }, { members: { some: { emailKey: user.emailKey } } }] },
      include: {
        members: { orderBy: { emailKey: "asc" } },
        assignments: { orderBy: [{ assignedAt: "asc" }, { publicationId: "asc" }], include: {
          publication: { select: { code: true, title: true, closedAt: true } },
        } },
      },
    });
    if (!row) throw notFound();
    const role = row.ownerId === user.id ? "trainer" : "learner";
    const assignments = row.assignments.map(({ publication }) => ({
      code: publication.code, title: publication.title, closed: publication.closedAt !== null,
    }));
    const response = { id, name: row.name, role, assignments } as const;
    if (role === "learner") return { ...response, members: [], grades: [] };
    requireMfa(user);

    const members = row.members.map(({ emailKey }) => emailKey);
    const attempts = await this.prisma.attempt.findMany({
      where: { publicationId: { in: row.assignments.map(({ publicationId }) => publicationId) }, user: { emailKey: { in: members } } },
      select: { publicationId: true, startedAt: true, score: true, maxScore: true, user: { select: { emailKey: true } } },
    });
    const byMemberAndPublication = new Map<string, typeof attempts>();
    for (const attempt of attempts) {
      const key = JSON.stringify([attempt.user.emailKey, attempt.publicationId]);
      const group = byMemberAndPublication.get(key);
      if (group) group.push(attempt);
      else byMemberAndPublication.set(key, [attempt]);
    }
    const grades = row.members.flatMap(({ emailKey, addedAt }) => row.assignments.map(({ publication, publicationId, assignedAt }) => {
      const relevant = (byMemberAndPublication.get(JSON.stringify([emailKey, publicationId])) ?? [])
        .filter(({ startedAt }) => startedAt >= assignedAt && startedAt >= addedAt);
      const best = relevant.reduce<(typeof attempts)[number] | undefined>((previous, next) =>
        next.score !== null && (previous?.score === undefined || previous.score === null || next.score > previous.score) ? next : previous,
      undefined);
      return { email: emailKey, code: publication.code, title: publication.title, attempts: relevant.length, score: best?.score ?? null, maxScore: best?.maxScore ?? null };
    }));
    return { ...response, members, grades };
  }

  async teacherCases(user: User, id: string) {
    if (!UUID.test(id)) throw notFound();
    const owned = await this.prisma.classroom.findFirst({ where: { id, ownerId: user.id }, select: { id: true } });
    if (!owned) throw notFound();
    requireMfa(user);
    return trainerCases;
  }
}
