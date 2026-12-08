import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { matchingStep, newTotpSecret, seal, totp, unseal } from "./crypto.js";

const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("TOTP et chiffrement du second facteur", () => {
  it.each([[59, "287082"], [1_111_111_109, "081804"], [1_234_567_890, "005924"], [20_000_000_000, "353130"]] as const)(
    "retrouve les six derniers chiffres de l’exemple RFC 6238 à t=%i", (seconds, expected) => {
      expect(totp(RFC_SECRET, Math.floor(seconds / 30))).toBe(expected);
    },
  );

  it("accepte une période adjacente une seule fois", () => {
    const now = new Date("2026-12-08T15:00:15Z");
    const previous = Math.floor(now.getTime() / 30_000) - 1;
    const code = totp(RFC_SECRET, previous);
    expect(matchingStep(RFC_SECRET, code, null, now)).toBe(previous);
    expect(matchingStep(RFC_SECRET, code, previous, now)).toBeNull();
    expect(matchingStep(RFC_SECRET, code, null, new Date(now.getTime() + 30_000))).toBeNull();
  });

  it("lie chaque secret chiffré à son usage et à son compte", () => {
    const key = randomBytes(32);
    const secret = newTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    const encrypted = seal(key, "compte-1", secret);
    expect(encrypted).not.toContain(secret);
    expect(seal(key, "compte-1", secret)).not.toBe(encrypted);
    expect(unseal(key, "compte-1", encrypted)).toBe(secret);
    expect(unseal(key, "compte-2", encrypted)).toBeNull();
    const altered = Buffer.from(encrypted, "base64url");
    altered[12] = (altered[12] ?? 0) ^ 1;
    expect(unseal(key, "compte-1", altered.toString("base64url"))).toBeNull();
  });
});
