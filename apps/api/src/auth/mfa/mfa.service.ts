import { randomBytes } from "node:crypto";
import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { MfaSetupResponse } from "@netforge/contracts";
import type { Request, Response } from "express";
import { apiError } from "../../common/api-error.js";
import { Clock, minutes } from "../../common/clock.js";
import { clearCookie, cookieNames, readCookie, setCookie } from "../../common/cookies.js";
import { randomSecret, sha256Hex } from "../../common/security.js";
import { APP_CONFIG, type AppConfig } from "../../config/app-config.js";
import type { Prisma, User } from "../../generated/prisma/client.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { RateLimitService, type RateRule } from "../../security/rate-limit.service.js";
import { RULES } from "../../security/rules.js";
import type { ActiveSession } from "../sessions.service.js";
import { matchingStep, newTotpSecret, seal, unseal } from "./crypto.js";

const LOGIN_MINUTES = 5;
const SETUP_MINUTES = 10;
const expired = () => apiError(HttpStatus.UNAUTHORIZED, "auth.mfa-expired");
const invalid = () => apiError(HttpStatus.UNAUTHORIZED, "auth.mfa-invalid");
const alreadyEnabled = () => apiError(HttpStatus.CONFLICT, "auth.mfa-enabled");
const secretContext = (userId: string) => `netforge:mfa:secret:${userId}`;
const setupContext = ({ sessionId, user }: ActiveSession) => `netforge:mfa:setup:${user.id}:${sessionId}:${String(user.credentialsVersion)}`;

@Injectable()
export class MfaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly limits: RateLimitService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private key(): Buffer {
    if (!this.config.mfaEncryptionKey) throw apiError(HttpStatus.SERVICE_UNAVAILABLE, "auth.mfa-unavailable");
    return this.config.mfaEncryptionKey;
  }

  private async limit(rule: RateRule, subject: string) {
    const result = await this.limits.consume(rule, subject);
    if (!result.allowed) throw apiError(HttpStatus.TOO_MANY_REQUESTS, "auth.rate-limited", { retryAfterSeconds: result.retryAfterSeconds });
  }

  private async lockUser(tx: Prisma.TransactionClient, expected: { id: string; credentialsVersion: number }): Promise<User> {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${expected.id}::uuid FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: expected.id } });
    if (!user?.emailVerifiedAt || user.credentialsVersion !== expected.credentialsVersion) throw expired();
    return user;
  }

  async startLogin(response: Response, user: User): Promise<void> {
    this.key();
    await this.limit(RULES.mfaIssueAccount, user.id);
    const now = this.clock.now();
    const token = randomSecret();
    await this.prisma.$transaction(async (tx) => {
      await tx.mfaChallenge.deleteMany({ where: { expiresAt: { lte: now } } });
      await tx.mfaChallenge.create({ data: {
        tokenHash: sha256Hex(token), userId: user.id, credentialsVersion: user.credentialsVersion, expiresAt: new Date(now.getTime() + minutes(LOGIN_MINUTES)),
      } });
    });
    setCookie(response, cookieNames(this.config.secureCookies).mfa, token, { secure: this.config.secureCookies, maxAgeSeconds: LOGIN_MINUTES * 60 });
  }

  clearLogin(response: Response): void {
    clearCookie(response, cookieNames(this.config.secureCookies).mfa, this.config.secureCookies);
  }

  async cancelLogin(request: Request, response: Response): Promise<void> {
    const token = readCookie(request, cookieNames(this.config.secureCookies).mfa);
    if (token) await this.prisma.mfaChallenge.deleteMany({ where: { tokenHash: sha256Hex(token) } });
    this.clearLogin(response);
  }

  async completeLogin(request: Request, code: string, ip: string): Promise<User> {
    await this.limit(RULES.mfaAttemptIp, ip);
    const token = readCookie(request, cookieNames(this.config.secureCookies).mfa);
    if (!token) throw expired();
    const tokenHash = sha256Hex(token);
    const challenge = await this.prisma.mfaChallenge.findUnique({ where: { tokenHash } });
    if (!challenge || challenge.expiresAt <= this.clock.now()) throw expired();
    await this.limit(RULES.mfaAttemptAccount, challenge.userId);
    return this.prisma.$transaction(async (tx) => {
      const user = await this.lockUser(tx, { id: challenge.userId, credentialsVersion: challenge.credentialsVersion });
      const now = this.clock.now();
      const consumed = await tx.mfaChallenge.deleteMany({ where: { tokenHash, expiresAt: { gt: now } } });
      if (consumed.count !== 1) throw expired();
      // Une preuve invalide annule la transaction et laisse la tentative de connexion ouverte.
      await this.useFactor(tx, user, code, now);
      return user;
    });
  }

  async setup(session: ActiveSession): Promise<MfaSetupResponse> {
    if (session.user.mfaSecret) throw alreadyEnabled();
    await this.limit(RULES.mfaIssueAccount, session.user.id);
    const secret = newTotpSecret();
    const expires = this.clock.now().getTime() + minutes(SETUP_MINUTES);
    const setup = seal(this.key(), setupContext(session), `${String(expires)}:${secret}`);
    const query = new URLSearchParams({ secret, issuer: "NetForge", algorithm: "SHA1", digits: "6", period: "30" });
    return { setup, secret, uri: `otpauth://totp/${encodeURIComponent(`NetForge:${session.user.email}`)}?${query.toString()}` };
  }

  async enable(session: ActiveSession, setup: string, code: string, ip: string) {
    await this.limit(RULES.mfaAttemptIp, ip);
    await this.limit(RULES.mfaAttemptAccount, session.user.id);
    const key = this.key();
    const decoded = unseal(key, setupContext(session), setup);
    const match = /^(\d{13}):([A-Z2-7]{32})$/.exec(decoded ?? "");
    if (!match?.[2]) throw expired();
    const [expires, secret] = [Number(match[1]), match[2]];
    return this.prisma.$transaction(async (tx) => {
      const user = await this.lockUser(tx, session.user);
      if (user.mfaSecret) throw alreadyEnabled();
      const now = this.clock.now();
      if (expires <= now.getTime()) throw expired();
      const step = matchingStep(secret, code, null, now);
      if (step === null) throw invalid();
      const enrolled = await tx.user.update({ where: { id: user.id }, data: {
        mfaSecret: seal(key, secretContext(user.id), secret), mfaLastStep: step, credentialsVersion: { increment: 1 },
      } });
      await tx.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: now } });
      await tx.mfaChallenge.deleteMany({ where: { userId: user.id } });
      return { user: enrolled, recoveryCodes: await this.issueRecovery(tx, user.id) };
    });
  }

  async regenerate(user: User, code: string, ip: string): Promise<string[]> {
    await this.limit(RULES.mfaAttemptIp, ip);
    await this.limit(RULES.mfaAttemptAccount, user.id);
    return this.prisma.$transaction(async (tx) => {
      const locked = await this.lockUser(tx, user);
      await this.useFactor(tx, locked, code, this.clock.now());
      return this.issueRecovery(tx, user.id);
    });
  }

  private async issueRecovery(tx: Prisma.TransactionClient, userId: string): Promise<string[]> {
    const raw = Array.from({ length: 8 }, () => randomBytes(16).toString("hex").toUpperCase());
    await tx.mfaRecoveryCode.deleteMany({ where: { userId } });
    await tx.mfaRecoveryCode.createMany({ data: raw.map((code) => ({ userId, codeHash: sha256Hex(code) })) });
    return raw.map((code) => code.replace(/(.{8})(?=.)/g, "$1-"));
  }

  private async useFactor(tx: Prisma.TransactionClient, user: User, code: string, now: Date): Promise<void> {
    if (!user.mfaSecret) throw apiError(HttpStatus.FORBIDDEN, "auth.mfa-required");
    const secret = unseal(this.key(), secretContext(user.id), user.mfaSecret);
    if (!secret) throw apiError(HttpStatus.SERVICE_UNAVAILABLE, "auth.mfa-unavailable");
    const step = matchingStep(secret, code, user.mfaLastStep, now);
    if (step !== null) {
      await tx.user.update({ where: { id: user.id }, data: { mfaLastStep: step } });
      return;
    }
    const normalized = code.toUpperCase().replace(/[-\s]/g, "");
    if (/^[A-F0-9]{32}$/.test(normalized)) {
      const result = await tx.mfaRecoveryCode.deleteMany({ where: { userId: user.id, codeHash: sha256Hex(normalized) } });
      if (result.count === 1) return;
    }
    throw invalid();
  }
}
