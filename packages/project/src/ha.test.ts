import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { setFirewallHa, setHaVirtualAddress, setInterfaceIpv4 } from "./commands.js";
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

/** FW1 adressé sur ge0 (192.168.1.2/24) et ge2 (203.0.113.2/29). */
function base(): NfgDocument {
  let doc = projectWith(["fw1", "NG-100"]);
  doc = expectOk(setInterfaceIpv4(doc, { deviceId: "fw1", portId: "ge0", ipv4: { address: "192.168.1.2", prefixLength: 24 } }));
  return expectOk(setInterfaceIpv4(doc, { deviceId: "fw1", portId: "ge2", ipv4: { address: "203.0.113.2", prefixLength: 29 } }));
}

const settings = { group: 1, priority: 200, heartbeat: "ge5", monitored: ["ge0", "ge2"] };

describe("Haute disponibilité : configuration", () => {
  it("crée la HA, ajoute et retire des adresses virtuelles, conserve celles-ci quand la HA est modifiée, puis la retire", () => {
    let doc = expectOk(setFirewallHa(base(), { deviceId: "fw1", value: settings }));
    doc = expectOk(setHaVirtualAddress(doc, { deviceId: "fw1", portId: "ge2", address: "203.0.113.4" }));
    doc = expectOk(setHaVirtualAddress(doc, { deviceId: "fw1", portId: "ge0", address: "192.168.1.1" }));
    expect(doc.configurations["fw1"]?.firewall?.ha).toEqual({
      ...settings,
      virtualAddresses: [
        { interface: "ge0", address: "192.168.1.1" },
        { interface: "ge2", address: "203.0.113.4" },
      ],
    });
    expect(validateDocument(doc)).toEqual([]);
    doc = expectOk(setFirewallHa(doc, { deviceId: "fw1", value: { ...settings, priority: 100 } }));
    expect(doc.configurations["fw1"]?.firewall?.ha?.virtualAddresses).toHaveLength(2);
    doc = expectOk(setHaVirtualAddress(doc, { deviceId: "fw1", portId: "ge2", address: null }));
    expect(doc.configurations["fw1"]?.firewall?.ha?.virtualAddresses.map((item) => item.interface)).toEqual(["ge0"]);
    doc = expectOk(setFirewallHa(doc, { deviceId: "fw1", value: null }));
    expect(doc.configurations["fw1"]?.firewall?.ha).toBeNull();
  });

  it("refuse une priorité ou un groupe hors bornes, un port inconnu, l'interface de battement surveillée ou virtuelle, une adresse sans HA ; signale une adresse virtuelle hors réseau", () => {
    const doc = expectOk(setFirewallHa(base(), { deviceId: "fw1", value: settings }));
    expect(codes(setFirewallHa(doc, { deviceId: "fw1", value: { ...settings, priority: 0 } }))).toEqual(["ha.invalid"]);
    expect(codes(setFirewallHa(doc, { deviceId: "fw1", value: { ...settings, group: 256 } }))).toEqual(["ha.invalid"]);
    expect(codes(setFirewallHa(doc, { deviceId: "fw1", value: { ...settings, heartbeat: "ge9" } }))).toEqual(["config.unknown-port"]);
    expect(codes(setFirewallHa(doc, { deviceId: "fw1", value: { ...settings, monitored: ["ge0", "ge5"] } }))).toEqual(["ha.heartbeat-shared"]);
    expect(codes(setHaVirtualAddress(doc, { deviceId: "fw1", portId: "ge5", address: "10.0.0.1" }))).toEqual(["ha.heartbeat-shared"]);
    expect(codes(setHaVirtualAddress(base(), { deviceId: "fw1", portId: "ge0", address: "192.168.1.1" }))).toEqual(["ha.not-configured"]);
    expect(codes(setFirewallHa(base(), { deviceId: "fw1", value: null }))).toEqual(["ha.not-configured"]);
    const outside = expectOk(setHaVirtualAddress(doc, { deviceId: "fw1", portId: "ge0", address: "10.9.9.9" }));
    expect(validateDocument(outside).map((issue) => [issue.code, issue.severity, issue.params["portId"]])).toEqual([["ha.virtual-not-connected", "warning", "ge0"]]);
  });

  it("console : même document que les formulaires, configuration rejouable ; migration v23 → v24", () => {
    const lines = ["configure", "ha group 1 priority 200 heartbeat ge5 monitor ge0,ge2", "ha virtual-address ge0 192.168.1.1", "ha virtual-address ge2 203.0.113.4", "end"];
    const byConsole = session(base(), "fw1", lines);
    let byForms = expectOk(setFirewallHa(base(), { deviceId: "fw1", value: settings }));
    byForms = expectOk(setHaVirtualAddress(byForms, { deviceId: "fw1", portId: "ge0", address: "192.168.1.1" }));
    byForms = expectOk(setHaVirtualAddress(byForms, { deviceId: "fw1", portId: "ge2", address: "203.0.113.4" }));
    expect(byConsole.configurations).toEqual(byForms.configurations);
    expect(configurationCommands(byConsole, "fw1")).toContain("ha group 1 priority 200 heartbeat ge5 monitor ge0,ge2");
    const replayed = session(projectWith(["fw1", "NG-100"]), "fw1", configurationCommands(byConsole, "fw1"));
    expect(replayed.configurations).toEqual(byConsole.configurations);
    const deleted = session(byConsole, "fw1", ["configure", "ha virtual-address ge2 delete", "ha delete", "end"]);
    expect(deleted.configurations["fw1"]?.firewall?.ha).toBeNull();
    const firewall = base().configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    const { ha: _ha, ...old } = firewall;
    const doc = base();
    const result = parseNfgValue({ ...doc, schemaVersion: 23, configurations: { ...doc.configurations, fw1: { ...doc.configurations["fw1"], firewall: old } } });
    expect(result.ok && result.document.configurations["fw1"]?.firewall?.ha).toBeNull();
  });
});
