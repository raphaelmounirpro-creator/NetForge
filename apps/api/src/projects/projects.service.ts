import { HttpStatus, Injectable } from "@nestjs/common";
import { MAX_ACCOUNT_PROJECTS, MAX_PROJECT_SHARES, type ProjectResponse, type ProjectShareDto, type ProjectSummaryDto, type ReceivedProjects, type SaveResponse, type ShowcaseCard } from "@netforge/contracts";
import { applyConfigurationBatch, parseNfgValue, type NfgDocument } from "@netforge/project";
import { apiError } from "../common/api-error.js";
import { normalizeEmail } from "../auth/email.js";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SummaryRow = { id: string; name: string; revision: number; updated_at: Date; device_count: number; link_count: number };
function summary(row: SummaryRow): ProjectSummaryDto {
  return {
    id: row.id, name: row.name, revision: row.revision, savedAt: row.updated_at.toISOString(),
    deviceCount: row.device_count, linkCount: row.link_count,
  };
}

/**
 * Projets privés : chaque lecture, modification et suppression est
 * restreinte au propriétaire. Un projet d'un autre compte est traité comme
 * inexistant (même réponse 404). Le contenu est validé (et migré) comme un
 * import .nfg.json ; la révision détecte les écritures concurrentes.
 */
@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  private validate(raw: unknown): NfgDocument {
    const parsed = parseNfgValue(raw);
    if (!parsed.ok) {
      throw apiError(HttpStatus.BAD_REQUEST, "project.invalid", { issues: parsed.errors.slice(0, 50).map((issue) => ({ code: issue.code, params: issue.params })) });
    }
    if (!UUID.test(parsed.document.metadata.id)) throw apiError(HttpStatus.BAD_REQUEST, "project.invalid");
    return parsed.document;
  }

  async list(ownerId: string): Promise<ProjectSummaryDto[]> {
    const rows = await this.prisma.$queryRaw<SummaryRow[]>`
      SELECT id, name, revision, updated_at,
        COALESCE(json_array_length(content->'topology'->'devices'), 0)::int AS device_count,
        COALESCE(json_array_length(content->'topology'->'links'), 0)::int AS link_count
      FROM projects WHERE owner_id = ${ownerId}::uuid ORDER BY updated_at DESC LIMIT ${MAX_ACCOUNT_PROJECTS}`;
    return rows.map(summary);
  }

  async listReceived(recipientKey: string): Promise<ReceivedProjects["projects"]> {
    const rows = await this.prisma.$queryRaw<(SummaryRow & { can_edit: boolean })[]>`
      SELECT p.id, p.name, p.revision, p.updated_at, s.can_edit,
        COALESCE(json_array_length(p.content->'topology'->'devices'), 0)::int AS device_count,
        COALESCE(json_array_length(p.content->'topology'->'links'), 0)::int AS link_count
      FROM project_shares s JOIN projects p ON p.id = s.project_id
      WHERE s.recipient_key = ${recipientKey}
      ORDER BY p.updated_at DESC, p.id LIMIT ${MAX_ACCOUNT_PROJECTS}`;
    return rows.map((row) => ({ ...summary(row), canEdit: row.can_edit }));
  }

  async getReceived(recipientKey: string, id: string): Promise<ProjectResponse> {
    if (!UUID.test(id)) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    const grant = await this.prisma.projectShare.findUnique({
      where: { projectId_recipientKey: { projectId: id, recipientKey } },
      include: { project: true },
    });
    if (!grant) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    const { project } = grant;
    return { id: project.id, revision: project.revision, savedAt: project.updatedAt.toISOString(), document: project.content };
  }

  async listShares(ownerId: string, id: string): Promise<ProjectShareDto[]> {
    if (!UUID.test(id)) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    const project = await this.prisma.project.findFirst({
      where: { id, ownerId },
      select: { shares: { orderBy: { recipientKey: "asc" }, select: { id: true, recipientKey: true, canEdit: true } } },
    });
    if (!project) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    return project.shares.map((share) => ({ id: share.id, email: share.recipientKey, canEdit: share.canEdit }));
  }

  async grant(ownerId: string, senderKey: string, id: string, rawEmail: string, canEdit: boolean): Promise<ProjectShareDto> {
    if (!UUID.test(id)) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    return this.prisma.$transaction(async (tx) => {
      const ownerRows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM projects WHERE id = ${id}::uuid AND owner_id = ${ownerId}::uuid FOR UPDATE`;
      if (ownerRows.length === 0) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
      const recipient = normalizeEmail(rawEmail);
      if (!recipient || recipient.key === senderKey) throw apiError(HttpStatus.BAD_REQUEST, "project.share-invalid");
      const where = { projectId_recipientKey: { projectId: id, recipientKey: recipient.key } };
      const existing = await tx.projectShare.findUnique({ where });
      if (existing) {
        if (existing.canEdit !== canEdit) await tx.projectShare.update({ where, data: { canEdit } });
        return { id: existing.id, email: existing.recipientKey, canEdit };
      }
      if (await tx.projectShare.count({ where: { projectId: id } }) >= MAX_PROJECT_SHARES) {
        throw apiError(HttpStatus.CONFLICT, "project.share-limit");
      }
      const share = await tx.projectShare.create({ data: { projectId: id, recipientKey: recipient.key, canEdit } });
      return { id: share.id, email: share.recipientKey, canEdit };
    });
  }

  async revoke(ownerId: string, id: string, shareId: string): Promise<void> {
    if (!UUID.test(id) || !UUID.test(shareId)) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    const deleted = await this.prisma.projectShare.deleteMany({ where: { id: shareId, projectId: id, project: { ownerId } } });
    if (!deleted.count) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
  }

  async ownerShowcase(ownerId: string, id: string): Promise<ShowcaseCard | null> {
    if (!UUID.test(id)) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    const row = await this.prisma.project.findFirst({ where: { id, ownerId }, select: { showcase: true } });
    if (!row) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    return row.showcase;
  }

  async publishShowcase(ownerId: string, id: string, title: string): Promise<ShowcaseCard> {
    if (!UUID.test(id)) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    return this.prisma.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw<{ device_count: number; link_count: number }[]>`
        SELECT json_array_length(content->'topology'->'devices')::int AS device_count,
          json_array_length(content->'topology'->'links')::int AS link_count
        FROM projects WHERE id = ${id}::uuid AND owner_id = ${ownerId}::uuid FOR UPDATE`;
      if (!row) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
      const card = { title, deviceCount: row.device_count, linkCount: row.link_count };
      return tx.projectShowcase.upsert({ where: { projectId: id }, create: { projectId: id, ...card }, update: card });
    });
  }

  async removeShowcase(ownerId: string, id: string): Promise<void> {
    if (!UUID.test(id)) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    const result = await this.prisma.projectShowcase.deleteMany({ where: { projectId: id, project: { ownerId } } });
    if (!result.count) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
  }

  gallery(): Promise<ShowcaseCard[]> {
    return this.prisma.projectShowcase.findMany({ orderBy: [{ title: "asc" }, { projectId: "asc" }], take: 100 });
  }

  async get(ownerId: string, emailKey: string, id: string): Promise<ProjectResponse> {
    if (!UUID.test(id)) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    const project = await this.prisma.project.findFirst({ where: { id, OR: [{ ownerId }, { shares: { some: { recipientKey: emailKey, canEdit: true } } }] } });
    if (!project) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    return { id: project.id, revision: project.revision, savedAt: project.updatedAt.toISOString(), document: project.content };
  }

  /** Enregistrement initial (import volontaire d'un projet local, nouveau projet du compte). */
  async create(ownerId: string, raw: unknown): Promise<SaveResponse> {
    const document = this.validate(raw);
    if ((await this.prisma.project.count({ where: { ownerId } })) >= MAX_ACCOUNT_PROJECTS) throw apiError(HttpStatus.CONFLICT, "project.too-many");
    try {
      const created = await this.prisma.project.create({
        data: { id: document.metadata.id, ownerId, name: document.metadata.name, schemaVersion: document.schemaVersion, content: document },
      });
      return { revision: created.revision, savedAt: created.updatedAt.toISOString() };
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      // Identifiant déjà pris : conflit, sans révéler la révision d'un projet d'un autre compte.
      const own = await this.prisma.project.findFirst({ where: { id: document.metadata.id, ownerId }, select: { revision: true } });
      throw apiError(HttpStatus.CONFLICT, "project.conflict", { storedRevision: own?.revision ?? null });
    }
  }

  /** Nouvelle révision, seulement si la révision enregistrée est celle que le client a lue. */
  async update(ownerId: string, emailKey: string, id: string, raw: unknown, expectedRevision: number): Promise<SaveResponse> {
    const document = this.validate(raw);
    if (document.metadata.id !== id) throw apiError(HttpStatus.BAD_REQUEST, "project.invalid");
    const scope = { id, OR: [{ ownerId }, { shares: { some: { recipientKey: emailKey, canEdit: true } } }] };
    const [updated] = await this.prisma.project.updateManyAndReturn({
      where: { ...scope, revision: expectedRevision },
      data: { name: document.metadata.name, schemaVersion: document.schemaVersion, content: document, revision: { increment: 1 } },
      select: { revision: true, updatedAt: true },
    });
    if (updated) return { revision: updated.revision, savedAt: updated.updatedAt.toISOString() };
    const stored = await this.prisma.project.findFirst({ where: scope, select: { revision: true } });
    if (!stored) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    throw apiError(HttpStatus.CONFLICT, "project.conflict", { storedRevision: stored.revision });
  }

  async configure(ownerId: string, emailKey: string, id: string, batch: string, expectedRevision: number): Promise<SaveResponse> {
    const stored = await this.get(ownerId, emailKey, id);
    if (stored.revision !== expectedRevision) {
      throw apiError(HttpStatus.CONFLICT, "project.conflict", { storedRevision: stored.revision });
    }
    const result = applyConfigurationBatch(this.validate(stored.document), batch);
    if (!result.ok) {
      if (result.reason === "command") {
        throw apiError(HttpStatus.BAD_REQUEST, "project.invalid", {
          issues: result.errors.slice(0, 50).map(({ code, params }) => ({ code, params })),
        });
      }
      throw apiError(HttpStatus.BAD_REQUEST, "request.invalid");
    }
    return this.update(ownerId, emailKey, id, result.document, expectedRevision);
  }

  async remove(ownerId: string, id: string): Promise<void> {
    if (!UUID.test(id)) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
    const result = await this.prisma.project.deleteMany({ where: { id, ownerId } });
    if (result.count === 0) throw apiError(HttpStatus.NOT_FOUND, "project.not-found");
  }
}
