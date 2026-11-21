import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { connectDevices, setVoicePriority } from "./commands.js";
import { parseNfgValue } from "./io.js";
import type { CommandResult, NfgDocument } from "./index.js";
import { expectOk, projectWith } from "./test-helpers.js";

/* Priorité à la voix (phase 13, tranche 4, format v42). */
const codes = (result: CommandResult) => (result.ok ? [] : result.errors.map((issue) => issue.code));

function site(): NfgDocument {
  const doc = projectWith(["sw1", "S-24"], ["box1", "BOX-DSL"], ["pc1", "PC"], ["r1", "R-200"]);
  return expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "sw1", bDeviceId: "pc1" }));
}

describe("Priorité à la voix", () => {
  it("activée sur un switch, un routeur ou un modem ; refusée sur un PC ; désactivable", () => {
    let doc = site();
    for (const id of ["sw1", "box1", "r1"]) doc = expectOk(setVoicePriority(doc, { deviceId: id, enabled: true }));
    expect(["sw1", "box1", "r1", "pc1"].map((id) => doc.configurations[id]?.voicePriority)).toEqual([true, true, true, false]);
    expect(codes(setVoicePriority(doc, { deviceId: "pc1", enabled: true }))).toEqual(["qos.not-supported"]);
    doc = expectOk(setVoicePriority(doc, { deviceId: "sw1", enabled: false }));
    expect(doc.configurations["sw1"]?.voicePriority).toBe(false);
  });

  it("import : priorité sur un PC refusée ; console « voice-priority enable|disable » = même commande, « show config » rejoué", () => {
    const doc = expectOk(setVoicePriority(site(), { deviceId: "box1", enabled: true }));
    const refused = parseNfgValue({ ...doc, configurations: { ...doc.configurations, pc1: { ...doc.configurations["pc1"], voicePriority: true } } });
    expect(refused.ok ? [] : refused.errors.map((issue) => issue.code)).toEqual(["qos.not-supported"]);
    expect(configurationCommands(doc, "box1")).toEqual(["configure", "hostname BOX1", "voice-priority enable", "end"]);
    let replayed = site();
    let mode: CliMode = OPERATION_MODE;
    for (const line of configurationCommands(doc, "box1")) {
      const result = interpret(replayed, "box1", mode, line);
      if (!result.ok) throw new Error(line);
      mode = result.mode;
      if (result.edit) replayed = expectOk(result.edit(replayed));
    }
    expect(replayed.configurations["box1"]).toEqual(doc.configurations["box1"]);
    const wrong = interpret(doc, "box1", { kind: "config" }, "voice-priority maybe");
    expect(wrong.ok ? null : wrong.error?.code).toBe("cli.unexpected-argument");
    const traffic = interpret(doc, "pc1", OPERATION_MODE, "traffic 172.16.0.100 10 8");
    expect(traffic.ok && traffic.request).toEqual({ kind: "traffic", destination: "172.16.0.100", rateMbps: 10, seconds: 8 });
  });

  it("migration v41 → v42 : aucune priorité à la voix", () => {
    const doc = site();
    const old = { ...doc, schemaVersion: 41, configurations: Object.fromEntries(Object.entries(doc.configurations).map(([id, { voicePriority: _priority, ...config }]) => [id, config])) };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document).toEqual(doc);
  });
});
