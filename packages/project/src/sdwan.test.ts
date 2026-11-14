import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { setInterfaceIpv4, setSdwanMember, setSdwanProbe } from "./commands.js";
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

/** FW1 avec deux interfaces WAN adressées (203.0.113.2/30 et 192.0.2.2/30). */
function base(): NfgDocument {
  let doc = projectWith(["fw1", "NG-100"]);
  doc = expectOk(setInterfaceIpv4(doc, { deviceId: "fw1", portId: "ge2", ipv4: { address: "203.0.113.2", prefixLength: 30 } }));
  return expectOk(setInterfaceIpv4(doc, { deviceId: "fw1", portId: "ge3", ipv4: { address: "192.0.2.2", prefixLength: 30 } }));
}

describe("SD-WAN : membres et sondes", () => {
  it("le premier membre crée le SD-WAN avec les sondes par défaut ; le retrait du dernier le supprime", () => {
    let doc = expectOk(setSdwanMember(base(), { deviceId: "fw1", portId: "ge2", value: { gateway: "203.0.113.1", priority: 1 } }));
    expect(doc.configurations["fw1"]?.firewall?.sdwan).toEqual({ members: [{ interface: "ge2", gateway: "203.0.113.1", priority: 1 }], target: null, intervalSeconds: 2, failures: 3, recoveries: 2 });
    doc = expectOk(setSdwanMember(doc, { deviceId: "fw1", portId: "ge3", value: { gateway: "192.0.2.1", priority: 2 } }));
    doc = expectOk(setSdwanMember(doc, { deviceId: "fw1", portId: "ge2", value: { gateway: "203.0.113.1", priority: 5 } }));
    expect(doc.configurations["fw1"]?.firewall?.sdwan?.members.map((member) => [member.interface, member.priority])).toEqual([
      ["ge2", 5],
      ["ge3", 2],
    ]);
    expect(validateDocument(doc)).toEqual([]);
    doc = expectOk(setSdwanMember(doc, { deviceId: "fw1", portId: "ge2", value: null }));
    doc = expectOk(setSdwanMember(doc, { deviceId: "fw1", portId: "ge3", value: null }));
    expect(doc.configurations["fw1"]?.firewall?.sdwan).toBeNull();
  });

  it("refuse une priorité hors bornes, un port inconnu, un membre absent, des sondes invalides ; signale une passerelle hors du réseau", () => {
    const doc = expectOk(setSdwanMember(base(), { deviceId: "fw1", portId: "ge2", value: { gateway: "203.0.113.1", priority: 1 } }));
    expect(codes(setSdwanMember(doc, { deviceId: "fw1", portId: "ge3", value: { gateway: "192.0.2.1", priority: 0 } }))).toEqual(["sdwan.invalid-member"]);
    expect(codes(setSdwanMember(doc, { deviceId: "fw1", portId: "ge9", value: { gateway: "192.0.2.1", priority: 1 } }))).toEqual(["config.unknown-port"]);
    expect(codes(setSdwanMember(doc, { deviceId: "fw1", portId: "ge3", value: null }))).toEqual(["sdwan.not-member"]);
    expect(codes(setSdwanProbe(doc, { deviceId: "fw1", target: "198.51.100.10", intervalSeconds: 0, failures: 3, recoveries: 2 }))).toEqual(["sdwan.invalid-probe"]);
    const wrong = expectOk(setSdwanMember(doc, { deviceId: "fw1", portId: "ge3", value: { gateway: "198.51.100.1", priority: 2 } }));
    expect(validateDocument(wrong).map((issue) => [issue.code, issue.severity, issue.params["portId"]])).toEqual([["sdwan.gateway-not-connected", "warning", "ge3"]]);
  });

  it("console : même document que les formulaires, configuration rejouable ; migration v20 → v21", () => {
    const lines = ["configure", "sdwan member ge2 203.0.113.1 priority 1", "sdwan member ge3 192.0.2.1 priority 2", "sdwan probe 198.51.100.10 interval 1 failures 2 recoveries 3", "end"];
    const byConsole = session(base(), "fw1", lines);
    let byForms = expectOk(setSdwanMember(base(), { deviceId: "fw1", portId: "ge2", value: { gateway: "203.0.113.1", priority: 1 } }));
    byForms = expectOk(setSdwanMember(byForms, { deviceId: "fw1", portId: "ge3", value: { gateway: "192.0.2.1", priority: 2 } }));
    byForms = expectOk(setSdwanProbe(byForms, { deviceId: "fw1", target: "198.51.100.10", intervalSeconds: 1, failures: 2, recoveries: 3 }));
    expect(byConsole.configurations).toEqual(byForms.configurations);
    const replayed = session(projectWith(["fw1", "NG-100"]), "fw1", configurationCommands(byConsole, "fw1"));
    expect(replayed.configurations).toEqual(byConsole.configurations);
    const firewall = base().configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    const { sdwan: _sdwan, ...old } = firewall;
    const doc = base();
    const result = parseNfgValue({ ...doc, schemaVersion: 20, configurations: { ...doc.configurations, fw1: { ...doc.configurations["fw1"], firewall: old } } });
    expect(result.ok && result.document.configurations["fw1"]?.firewall?.sdwan).toBeNull();
  });
});
