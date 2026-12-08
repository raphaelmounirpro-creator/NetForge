import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Browser, enableTestMfa, expectStatus, PASSWORD, signedIn, startTestApp, type TestApp } from "../../test-support/test-app.js";
import { totp } from "./crypto.js";

const EMAIL = "formateur-mfa@exemple.test";
let test: TestApp;
beforeEach(async () => { test = await startTestApp(); });
afterEach(async () => { await test.close(); });

async function passwordStage() {
  const browser = new Browser(test);
  const result = await browser.post("/api/auth/login", { email: EMAIL, password: PASSWORD });
  expect(result.body).toEqual({ status: "mfa-required" });
  const cookies = ([] as string[]).concat(result.headers["set-cookie"] ?? []);
  expect(cookies.some((value) => /^nf_mfa=[A-Za-z0-9_-]+;.*\bHttpOnly\b/.test(value))).toBe(true);
  expect(cookies.some((value) => /^nf_session=[A-Za-z0-9_-]+;/.test(value))).toBe(false);
  expect((await browser.get("/api/auth/session")).body).toMatchObject({ account: null });
  return browser;
}

describe("double authentification", () => {
  it("exige l’activation avant de créer ou de gérer une classe et révoque les sessions préexistantes", async () => {
    const owner = await signedIn(test, EMAIL);
    const previous = new Browser(test);
    expectStatus(await previous.post("/api/auth/login", { email: EMAIL, password: PASSWORD }), 200);
    const user = await test.prisma.user.findUniqueOrThrow({ where: { emailKey: EMAIL } });
    const historic = await test.prisma.classroom.create({ data: { ownerId: user.id, name: "Classe historique" } });
    for (const result of [await owner.post("/api/classes", { name: "Réseaux" }), await owner.get(`/api/classes/${historic.id}`)]) {
      expectStatus(result, 403);
      expect(result.body).toEqual({ code: "auth.mfa-required" });
    }
    const enabled = await enableTestMfa(test, owner);
    expect(enabled.recoveryCodes).toHaveLength(8);
    const stored = await test.prisma.user.findUniqueOrThrow({ where: { id: user.id }, include: { mfaRecoveryCodes: true } });
    expect(stored.mfaSecret).not.toContain(enabled.secret);
    expect(stored.mfaRecoveryCodes).toHaveLength(8);
    expect(JSON.stringify(stored.mfaRecoveryCodes)).not.toContain(enabled.recoveryCodes[0]);
    expectStatus(await previous.get(`/api/classes/${historic.id}`), 401);
    expectStatus(await owner.get(`/api/classes/${historic.id}`), 200);
    expectStatus(await owner.post("/api/classes", { name: "Réseaux" }), 201);
  });

  it("consomme un TOTP une fois, même lorsque deux connexions sont soumises ensemble", async () => {
    const user = await signedIn(test, EMAIL);
    const { secret } = await enableTestMfa(test, user);
    const first = await passwordStage();
    const second = await passwordStage();
    const initial = totp(secret, Math.floor(test.clock.now().getTime() / 30_000));
    expectStatus(await first.post("/api/auth/mfa/login", { code: initial }), 401);
    test.clock.advance(30_000);
    const code = totp(secret, Math.floor(test.clock.now().getTime() / 30_000));
    const outcomes = await Promise.all([first.post("/api/auth/mfa/login", { code }), second.post("/api/auth/mfa/login", { code })]);
    expect(outcomes.map((item) => item.status).sort()).toEqual([200, 401]);
    expect(outcomes.find((item) => item.status === 200)?.body).toMatchObject({ account: { mfaEnabled: true } });
  });

  it("consomme les codes de secours, les remplace et borne les tentatives de connexion", async () => {
    const user = await signedIn(test, EMAIL);
    const { secret, recoveryCodes } = await enableTestMfa(test, user);
    const first = await passwordStage();
    expectStatus(await first.post("/api/auth/mfa/login", { code: recoveryCodes[0] }), 200);
    const second = await passwordStage();
    expectStatus(await second.post("/api/auth/mfa/login", { code: recoveryCodes[0] }), 401);
    test.clock.advance(30_000);
    const renewed = await user.post("/api/auth/mfa/recovery", { password: PASSWORD, code: totp(secret, Math.floor(test.clock.now().getTime() / 30_000)) });
    expectStatus(renewed, 200);
    expect(renewed.body).not.toEqual({ recoveryCodes });
    expectStatus(await second.post("/api/auth/mfa/login", { code: recoveryCodes[1] }), 401);
    for (let attempt = 0; attempt < 5; attempt += 1) expectStatus(await second.post("/api/auth/mfa/login", { code: "00000000" }), 401);
    expectStatus(await second.post("/api/auth/mfa/login", { code: "00000000" }), 429);
  });

  it("refuse une configuration d’une autre session et une connexion dont le défi a expiré", async () => {
    const user = await signedIn(test, EMAIL);
    const differentSession = new Browser(test);
    expectStatus(await differentSession.post("/api/auth/login", { email: EMAIL, password: PASSWORD }), 200);
    const setup = await user.post("/api/auth/mfa/setup", { password: PASSWORD });
    const payload = setup.body as { secret: string; setup: string };
    const code = totp(payload.secret, Math.floor(test.clock.now().getTime() / 30_000));
    expectStatus(await differentSession.post("/api/auth/mfa/enable", { setup: payload.setup, code }), 401);
    const { recoveryCodes } = await enableTestMfa(test, user);
    const next = await passwordStage();
    test.clock.advance(5 * 60_000);
    expectStatus(await next.post("/api/auth/mfa/login", { code: recoveryCodes[0] }), 401);
  });
});
