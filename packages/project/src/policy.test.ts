import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { setCloudController, setCloudOrganization, setCloudPolicy, setCloudSite, setCloudSsid } from "./commands.js";
import { parseNfgValue } from "./io.js";
import type { NfgDocument } from "./schema.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

const codes = (result: { ok: boolean; errors?: Array<{ code: string }> }) => result.errors?.map((issue) => issue.code);

function session(doc: NfgDocument, deviceId: string, lines: readonly string[]): NfgDocument {
  let mode: CliMode = OPERATION_MODE;
  let current = doc;
  for (const line of lines) {
    const result = interpret(current, deviceId, mode, line);
    mode = result.mode;
    if (!result.ok) throw new Error(`refus : ${line} ${JSON.stringify(result.error ?? result.issues)}`);
    if (result.edit) current = expectOk(result.edit(current));
  }
  return current;
}

function base(): NfgDocument {
  let doc = projectWith(["cloud", "CLOUD-1"], ["ap1", "AP-1"]);
  doc = expectOk(setCloudOrganization(doc, { name: "Lycée Pasteur" }));
  doc = expectOk(setCloudController(doc, { deviceId: "cloud" }));
  return expectOk(setCloudSite(doc, { name: "Lyon", present: true }));
}

const eleves = { security: "wpa2-psk", passphrase: "phrase-eleves", vlan: 20, captivePortal: false };

describe("Cloud Manager : politiques de groupe", () => {
  it("crée, remplace (catégories dans l'ordre de la table, sans doublon) et retire une politique ; un SSID l'utilise", () => {
    let doc = expectOk(setCloudPolicy(base(), { name: "Lycee", value: { blockedCategories: ["social", "games", "social"], rateLimitMbps: 10 } }));
    expect(doc.cloud?.policies).toEqual([{ name: "Lycee", blockedCategories: ["games", "social"], rateLimitMbps: 10 }]);
    doc = expectOk(setCloudPolicy(doc, { name: "Lycee", value: { blockedCategories: ["malicious"], rateLimitMbps: null } }));
    expect(doc.cloud?.policies).toEqual([{ name: "Lycee", blockedCategories: ["malicious"], rateLimitMbps: null }]);
    doc = expectOk(setCloudSsid(doc, { site: "Lyon", name: "Eleves", value: { ...eleves, policy: "Lycee" } }));
    expect(doc.cloud?.sites[0]?.ssids[0]?.policy).toBe("Lycee");
    expect(validateDocument(doc)).toEqual([]);
    expect(codes(setCloudPolicy(doc, { name: "Lycee", value: null }))).toEqual(["policy.in-use"]);
    doc = expectOk(setCloudSsid(doc, { site: "Lyon", name: "Eleves", value: eleves }));
    expect(doc.cloud?.sites[0]?.ssids[0]?.policy).toBeNull();
    expect(expectOk(setCloudPolicy(doc, { name: "Lycee", value: null })).cloud?.policies).toEqual([]);
  });

  it("refuse : nom invalide, catégorie inconnue, limite hors de 1 à 1000 Mb/s, politique inconnue (retrait ou SSID)", () => {
    const doc = base();
    expect(codes(setCloudPolicy(doc, { name: "1lycee", value: { blockedCategories: [], rateLimitMbps: null } }))).toEqual(["policy.invalid"]);
    expect(codes(setCloudPolicy(doc, { name: "Lycee", value: { blockedCategories: ["casino"], rateLimitMbps: null } }))).toEqual(["policy.invalid"]);
    expect(codes(setCloudPolicy(doc, { name: "Lycee", value: { blockedCategories: [], rateLimitMbps: 0 } }))).toEqual(["policy.invalid"]);
    expect(codes(setCloudPolicy(doc, { name: "Lycee", value: { blockedCategories: [], rateLimitMbps: 1001 } }))).toEqual(["policy.invalid"]);
    expect(codes(setCloudPolicy(doc, { name: "Lycee", value: { blockedCategories: [], rateLimitMbps: 2.5 } }))).toEqual(["policy.invalid"]);
    expect(codes(setCloudPolicy(doc, { name: "Lycee", value: null }))).toEqual(["policy.unknown"]);
    expect(codes(setCloudSsid(doc, { site: "Lyon", name: "Eleves", value: { ...eleves, policy: "Absente" } }))).toEqual(["policy.unknown"]);
  });

  it("console : même document que les formulaires, configuration rejouable (politiques avant les SSID) ; migration v28 → v29", () => {
    const lines = ["configure", "group-policy Lycee block games,social limit 10", "group-policy Invites limit 2", "ssid Lyon Eleves wpa2 phrase-eleves vlan 20 policy Lycee", "end"];
    const byConsole = session(base(), "cloud", lines);
    let byForms = expectOk(setCloudPolicy(base(), { name: "Lycee", value: { blockedCategories: ["games", "social"], rateLimitMbps: 10 } }));
    byForms = expectOk(setCloudPolicy(byForms, { name: "Invites", value: { blockedCategories: [], rateLimitMbps: 2 } }));
    byForms = expectOk(setCloudSsid(byForms, { site: "Lyon", name: "Eleves", value: { ...eleves, policy: "Lycee" } }));
    expect(byConsole.cloud).toEqual(byForms.cloud);
    const config = configurationCommands(byConsole, "cloud");
    expect(config.indexOf("group-policy Lycee block games,social limit 10")).toBeLessThan(config.indexOf("ssid Lyon Eleves wpa2 phrase-eleves vlan 20 policy Lycee"));
    const replayed = session(projectWith(["cloud", "CLOUD-1"], ["ap1", "AP-1"]), "cloud", config);
    expect(replayed.cloud).toEqual(byConsole.cloud);
    expect(interpret(byConsole, "cloud", { kind: "config" }, "group-policy Lycee limit vite").ok).toBe(true);
    const refused = interpret(byConsole, "cloud", { kind: "config" }, "group-policy Lycee limit vite");
    expect(refused.ok && refused.edit && codes(refused.edit(byConsole))).toEqual(["policy.invalid"]);
    const legacy = projectWith(["pc1", "PC"]);
    const old = {
      ...legacy,
      schemaVersion: 28,
      models: { catalog: 7 },
      cloud: { organization: "Lycée", controller: null, sites: [{ name: "Lyon", ssids: [{ name: "Eleves", security: "open", passphrase: null, vlan: 20, captivePortal: false }] }], users: [], inventory: [] },
    };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && [migrated.document.cloud?.policies, migrated.document.cloud?.sites[0]?.ssids[0]?.policy]).toEqual([[], null]);
  });
});
