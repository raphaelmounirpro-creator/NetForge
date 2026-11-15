import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { addStaticRoute, setFirewallDomain, setInterfaceIpv4 } from "./commands.js";
import { domainOf } from "./firewall.js";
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

/** FW1 : ge2 203.0.113.2/30 (sortie du client A), ge3 192.0.2.2/30 (sortie du client B). */
function base(): NfgDocument {
  const doc = projectWith(["fw1", "NG-100"]);
  const wan = expectOk(setInterfaceIpv4(doc, { deviceId: "fw1", portId: "ge2", ipv4: { address: "203.0.113.2", prefixLength: 30 } }));
  return expectOk(setInterfaceIpv4(wan, { deviceId: "fw1", portId: "ge3", ipv4: { address: "192.0.2.2", prefixLength: 30 } }));
}

describe("Pare-feux logiques : configuration", () => {
  it("attribue des interfaces à des pare-feux logiques ; les autres restent au pare-feu racine", () => {
    let doc = expectOk(setFirewallDomain(base(), { deviceId: "fw1", name: "CLIENT-A", interfaces: ["ge2", "ge0"] }));
    doc = expectOk(setFirewallDomain(doc, { deviceId: "fw1", name: "CLIENT-B", interfaces: ["ge1", "ge3"] }));
    // Une route par défaut par pare-feu logique (celui de l'interface du prochain saut) : pas de doublon.
    doc = expectOk(addStaticRoute(doc, { deviceId: "fw1", route: { destination: "0.0.0.0", prefixLength: 0, nextHop: "203.0.113.1" } }));
    doc = expectOk(addStaticRoute(doc, { deviceId: "fw1", route: { destination: "0.0.0.0", prefixLength: 0, nextHop: "192.0.2.1" } }));
    const firewall = doc.configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    expect(firewall.domains).toEqual([
      { name: "CLIENT-A", interfaces: ["ge0", "ge2"] },
      { name: "CLIENT-B", interfaces: ["ge1", "ge3"] },
    ]);
    expect([domainOf(firewall, "ge0"), domainOf(firewall, "ge3"), domainOf(firewall, "ge5"), domainOf(firewall, "ge1.10")]).toEqual(["CLIENT-A", "CLIENT-B", "root", "CLIENT-B"]);
    expect(validateDocument(doc)).toEqual([]);
    // Sans CLIENT-A, sa route passe au pare-feu racine (toujours distinct de CLIENT-B) ; sans les deux, elles seraient en double.
    doc = expectOk(setFirewallDomain(doc, { deviceId: "fw1", name: "CLIENT-A", interfaces: null }));
    expect(codes(setFirewallDomain(doc, { deviceId: "fw1", name: "CLIENT-B", interfaces: null }))).toEqual(["route.duplicate"]);
  });

  it("refuse une interface déjà attribuée, le nom réservé, une liste vide, un port inconnu, un pare-feu logique inconnu", () => {
    const doc = expectOk(setFirewallDomain(base(), { deviceId: "fw1", name: "CLIENT-A", interfaces: ["ge0", "ge2"] }));
    expect(codes(setFirewallDomain(doc, { deviceId: "fw1", name: "CLIENT-B", interfaces: ["ge2"] }))).toEqual(["domain.interface-taken"]);
    expect(codes(setFirewallDomain(doc, { deviceId: "fw1", name: "root", interfaces: ["ge3"] }))).toEqual(["firewall.reserved-name"]);
    expect(codes(setFirewallDomain(doc, { deviceId: "fw1", name: "CLIENT-B", interfaces: [] }))).toEqual(["domain.invalid"]);
    expect(codes(setFirewallDomain(doc, { deviceId: "fw1", name: "CLIENT-B", interfaces: ["ge9"] }))).toEqual(["config.unknown-port"]);
    expect(codes(setFirewallDomain(doc, { deviceId: "fw1", name: "CLIENT-C", interfaces: null }))).toEqual(["domain.unknown"]);
  });

  it("console : même document que le formulaire, configuration rejouable ; migration v24 → v25", () => {
    const byConsole = session(base(), "fw1", ["configure", "domain CLIENT-A interfaces ge0,ge2", "domain CLIENT-B interfaces ge1,ge3", "end"]);
    let byForm = expectOk(setFirewallDomain(base(), { deviceId: "fw1", name: "CLIENT-A", interfaces: ["ge0", "ge2"] }));
    byForm = expectOk(setFirewallDomain(byForm, { deviceId: "fw1", name: "CLIENT-B", interfaces: ["ge1", "ge3"] }));
    expect(byConsole.configurations).toEqual(byForm.configurations);
    expect(configurationCommands(byConsole, "fw1")).toContain("domain CLIENT-A interfaces ge0,ge2");
    const replayed = session(projectWith(["fw1", "NG-100"]), "fw1", configurationCommands(byConsole, "fw1"));
    expect(replayed.configurations).toEqual(byConsole.configurations);
    const firewall = base().configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    const { domains: _domains, ...old } = firewall;
    const doc = projectWith(["fw1", "NG-100"]);
    const result = parseNfgValue({ ...doc, schemaVersion: 24, configurations: { ...doc.configurations, fw1: { ...doc.configurations["fw1"], firewall: old } } });
    expect(result.ok && result.document.configurations["fw1"]?.firewall?.domains).toEqual([]);
  });
});
