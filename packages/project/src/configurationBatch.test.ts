import { describe, expect, it } from "vitest";
import { applyConfigurationBatch, BATCH_MAX_CHANGES, BATCH_MAX_CHARS } from "./configurationBatch.js";
import { setInterfaceIpv4, setSwitchport } from "./commands.js";
import { expectOk, projectWith } from "./test-helpers.js";

const ip = { deviceId: "pc1", portId: "eth0", ipv4: { address: "192.0.2.2", prefixLength: 24 } };
const vlan = { deviceId: "sw1", portId: "ge1", switchport: { mode: "access", vlan: 20 } } as const;
const batch = (...changes: unknown[]) => JSON.stringify({ version: 1, changes });

describe("configuration déclarative", () => {
  it("produit le même document que les commandes d’édition", () => {
    const original = projectWith(["pc1", "PC"], ["sw1", "S-24"]);
    const result = applyConfigurationBatch(original, batch({ operation: "ipv4", ...ip }, { operation: "switchport", ...vlan }));
    const expected = expectOk(setSwitchport(expectOk(setInterfaceIpv4(original, ip)), vlan));
    expect(result).toMatchObject({ ok: true, count: 2, document: expected });
    expect(original.configurations["pc1"]?.interfaces["eth0"]?.ipv4 ?? null).toBeNull();
  });

  it("arrête le lot à la première erreur, sans modifier le projet reçu", () => {
    const original = projectWith(["pc1", "PC"]);
    const snapshot = JSON.stringify(original);
    expect(applyConfigurationBatch(original, batch({ operation: "ipv4", ...ip }, { operation: "switchport", ...vlan })))
      .toMatchObject({ ok: false, reason: "command", index: 2 });
    expect(JSON.stringify(original)).toBe(snapshot);
  });

  it("borne l’entrée et rejette le JSON inconnu, invalide ou vide", () => {
    const doc = projectWith(["pc1", "PC"]);
    expect(applyConfigurationBatch(doc, " ".repeat(BATCH_MAX_CHARS + 1))).toEqual({ ok: false, reason: "size" });
    expect(applyConfigurationBatch(doc, "{")).toEqual({ ok: false, reason: "json" });
    for (const text of [batch(), batch({ operation: "inconnue" }), batch(...Array.from({ length: BATCH_MAX_CHANGES + 1 }, () => ({ operation: "ipv4", ...ip })))]) {
      expect(applyConfigurationBatch(doc, text)).toEqual({ ok: false, reason: "shape" });
    }
  });

  it("applique une politique VLAN commune à plusieurs switches et annule le lot si une cible est invalide", () => {
    const original = projectWith(["sw1", "S-24"], ["sw2", "S-24"]);
    const snapshot = JSON.stringify(original);
    const targets = [{ deviceId: "sw1", portId: "ge1" }, { deviceId: "sw2", portId: "ge1" }];
    const policy = { operation: "vlan-policy", targets, switchport: vlan.switchport };
    const expected = targets.reduce((doc, target) => expectOk(setSwitchport(doc, { ...target, switchport: vlan.switchport })), original);
    expect(applyConfigurationBatch(original, batch(policy))).toMatchObject({ ok: true, count: 2, document: expected });
    expect(applyConfigurationBatch(original, batch({ ...policy, targets: [...targets, { deviceId: "sw2", portId: "absent" }] })))
      .toMatchObject({ ok: false, reason: "command", index: 3 });
    expect(applyConfigurationBatch(original, batch({ ...policy, targets: [...targets, targets[0]] }))).toEqual({ ok: false, reason: "shape" });
    expect(applyConfigurationBatch(original, batch(...Array.from({ length: 17 }, () => policy)))).toEqual({ ok: false, reason: "shape" });
    expect(JSON.stringify(original)).toBe(snapshot);
  });
});
