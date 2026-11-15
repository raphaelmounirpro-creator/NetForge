import { describe, expect, it } from "vitest";
import { CATALOG_VERSION, getModel } from "./catalog.js";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import {
  addDevice,
  addStaticRoute,
  deleteFirewallPolicy,
  moveFirewallPolicy,
  setFirewallAddress,
  setFirewallAddressGroup,
  setFirewallAdminPing,
  setFirewallPolicy,
  setFirewallService,
  setFirewallServiceGroup,
  setFirewallZone,
  setInterfaceIpv4,
} from "./commands.js";
import { addressInSet, resolveAddresses, resolveServices, serviceMatches, shadowedPolicies, type FirewallPolicy } from "./firewall.js";
import { parseNfgValue, serializeNfg } from "./io.js";
import type { NfgDocument } from "./schema.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

const codes = (result: { ok: boolean; errors?: Array<{ code: string }> }) => result.errors?.map((issue) => issue.code);
const ip = (text: string) => text.split(".").reduce((value, part) => value * 256 + Number(part), 0);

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

const policy = (id: number, overrides: Partial<FirewallPolicy> = {}): FirewallPolicy => ({
  id,
  name: "",
  enabled: true,
  from: ["lan"],
  to: ["wan"],
  sources: ["all"],
  destinations: ["all"],
  services: ["ALL"],
  action: "accept",
  log: false,
  sourceNat: null,
  schedule: null,
  profile: null,
  ...overrides,
});

/** Pare-feu fw1 avec deux objets réseau, un service et un groupe. */
function base(): NfgDocument {
  let doc = projectWith(["fw1", "NG-100"], ["r1", "R-200"]);
  doc = expectOk(setFirewallAddress(doc, { deviceId: "fw1", name: "LAN_NET", value: { address: "192.168.1.0", prefixLength: 24 } }));
  doc = expectOk(setFirewallAddress(doc, { deviceId: "fw1", name: "WEB", value: { address: "10.0.0.10", prefixLength: 32 } }));
  doc = expectOk(setFirewallService(doc, { deviceId: "fw1", name: "WEB_ALT", value: { protocol: "tcp", from: 8000, to: 8080 } }));
  return expectOk(setFirewallAddressGroup(doc, { deviceId: "fw1", name: "INSIDE", members: ["LAN_NET", "WEB"] }));
}

describe("pare-feu NG-100 : modèle et configuration", () => {
  it("ajoute un NG-100 avec une configuration vide, six ports et le préfixe FW (catalogue 4 et suivants)", () => {
    const doc = expectOk(addDevice(projectWith(), { id: "fw9", model: "NG-100", position: { x: 0, y: 0 } }));
    expect(CATALOG_VERSION).toBeGreaterThanOrEqual(4);
    expect(getModel("NG-100").ports.map((port) => port.id)).toEqual(["ge0", "ge1", "ge2", "ge3", "ge4", "ge5"]);
    expect(doc.topology.devices[0]?.name).toBe("FW1");
    expect(doc.configurations["fw9"]?.firewall).toEqual({ zones: {}, adminPing: [], addresses: [], addressGroups: [], services: [], serviceGroups: [], policies: [], pools: [], virtualIps: [], schedules: [], clock: { day: "mon", minutes: 540 }, profiles: [], sdwan: null, tunnels: [], remoteAccess: null, ha: null, domains: [] });
    expect(validateDocument(doc)).toEqual([]);
  });

  it("place les interfaces dans des zones, ouvre le ping d'administration ; refuse une zone inconnue, un port inconnu, un routeur", () => {
    let doc = expectOk(setFirewallZone(base(), { deviceId: "fw1", portId: "ge1", zone: "wan" }));
    doc = expectOk(setFirewallZone(doc, { deviceId: "fw1", portId: "ge0", zone: "lan" }));
    doc = expectOk(setFirewallAdminPing(doc, { deviceId: "fw1", portId: "ge1", enabled: true }));
    doc = expectOk(setFirewallAdminPing(doc, { deviceId: "fw1", portId: "ge0", enabled: true }));
    expect(doc.configurations["fw1"]?.firewall?.zones).toEqual({ ge1: "wan", ge0: "lan" });
    expect(doc.configurations["fw1"]?.firewall?.adminPing).toEqual(["ge0", "ge1"]);
    doc = expectOk(setFirewallZone(doc, { deviceId: "fw1", portId: "ge1", zone: null }));
    expect(doc.configurations["fw1"]?.firewall?.zones).toEqual({ ge0: "lan" });
    expect(codes(setFirewallZone(doc, { deviceId: "fw1", portId: "ge0", zone: "internet" }))).toEqual(["firewall.invalid-zone"]);
    expect(codes(setFirewallZone(doc, { deviceId: "fw1", portId: "ge9", zone: "lan" }))).toEqual(["config.unknown-port"]);
    expect(codes(setFirewallZone(doc, { deviceId: "r1", portId: "ge0", zone: "lan" }))).toEqual(["firewall.not-supported"]);
  });

  it("refuse un objet mal nommé, réservé, en double avec un groupe, une adresse qui n'est pas celle d'un réseau, une plage inversée", () => {
    const doc = base();
    const address = (name: string, address: string, prefixLength: number) => codes(setFirewallAddress(doc, { deviceId: "fw1", name, value: { address, prefixLength } }));
    expect(address("1net", "10.0.0.0", 8)).toEqual(["firewall.invalid-name"]);
    expect(address("all", "10.0.0.0", 8)).toEqual(["firewall.reserved-name"]);
    expect(address("INSIDE", "10.0.0.0", 8)).toEqual(["firewall.duplicate-name"]);
    expect(address("SRV_NET", "10.0.0.1", 24)).toEqual(["firewall.not-network-address"]);
    expect(codes(setFirewallService(doc, { deviceId: "fw1", name: "HTTP", value: { protocol: "tcp", from: 80, to: 80 } }))).toEqual(["firewall.reserved-name"]);
    expect(codes(setFirewallService(doc, { deviceId: "fw1", name: "BAD", value: { protocol: "tcp", from: 90, to: 80 } }))).toEqual(["firewall.invalid-port-range"]);
    expect(codes(setFirewallAddressGroup(doc, { deviceId: "fw1", name: "NESTED", members: ["INSIDE"] }))).toEqual(["firewall.unknown-object"]);
    expect(codes(setFirewallServiceGroup(doc, { deviceId: "fw1", name: "EMPTY", members: [] }))).toEqual(["firewall.empty-list"]);
  });

  it("refuse de retirer un objet utilisé par un groupe ou une politique ; le retire ensuite", () => {
    let doc = expectOk(setFirewallPolicy(base(), { deviceId: "fw1", policy: policy(1, { services: ["WEB_ALT"] }) }));
    expect(setFirewallAddress(doc, { deviceId: "fw1", name: "WEB", value: null })).toMatchObject({ ok: false, errors: [{ code: "firewall.object-in-use", params: { name: "WEB", by: "INSIDE" } }] });
    expect(setFirewallService(doc, { deviceId: "fw1", name: "WEB_ALT", value: null })).toMatchObject({ ok: false, errors: [{ code: "firewall.object-in-use", params: { by: "1" } }] });
    doc = expectOk(setFirewallAddressGroup(doc, { deviceId: "fw1", name: "INSIDE", members: null }));
    doc = expectOk(setFirewallAddress(doc, { deviceId: "fw1", name: "WEB", value: null }));
    expect(doc.configurations["fw1"]?.firewall?.addresses.map((item) => item.name)).toEqual(["LAN_NET"]);
  });

  it("garde l'ordre des politiques : ajout en dernier, remplacement en place, déplacement, suppression ; références vérifiées", () => {
    let doc = base();
    for (const id of [10, 20, 30]) doc = expectOk(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(id) }));
    const order = (current: NfgDocument) => current.configurations["fw1"]?.firewall?.policies.map((item) => item.id);
    doc = expectOk(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(20, { action: "deny", sources: ["INSIDE", "INSIDE"] }) }));
    expect(order(doc)).toEqual([10, 20, 30]);
    expect(doc.configurations["fw1"]?.firewall?.policies[1]).toMatchObject({ action: "deny", sources: ["INSIDE"] });
    doc = expectOk(moveFirewallPolicy(doc, { deviceId: "fw1", id: 30, before: 10 }));
    expect(order(doc)).toEqual([30, 10, 20]);
    doc = expectOk(moveFirewallPolicy(doc, { deviceId: "fw1", id: 30, before: null }));
    expect(order(doc)).toEqual([10, 20, 30]);
    doc = expectOk(deleteFirewallPolicy(doc, { deviceId: "fw1", id: 20 }));
    expect(order(doc)).toEqual([10, 30]);
    expect(codes(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(40, { destinations: ["NOWHERE"] }) }))).toEqual(["firewall.unknown-object"]);
    expect(codes(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(40, { services: [] }) }))).toEqual(["firewall.empty-list"]);
    expect(codes(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(0) }))).toEqual(["firewall.invalid-policy-id"]);
    expect(codes(moveFirewallPolicy(doc, { deviceId: "fw1", id: 99, before: null }))).toEqual(["firewall.policy-not-found"]);
  });

  it("autorise les routes statiques sur un pare-feu", () => {
    const doc = expectOk(setInterfaceIpv4(base(), { deviceId: "fw1", portId: "ge1", ipv4: { address: "203.0.113.2", prefixLength: 30 } }));
    const routed = expectOk(addStaticRoute(doc, { deviceId: "fw1", route: { destination: "0.0.0.0", prefixLength: 0, nextHop: "203.0.113.1" } }));
    expect(validateDocument(routed).filter((issue) => issue.severity === "error")).toEqual([]);
  });
});

describe("pare-feu : correspondance des adresses et des services", () => {
  it("résout objets, groupes et prédéfinis en plages fusionnées", () => {
    const firewall = base().configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    // 192.168.1.0/24 = 192.168.1.0 à 192.168.1.255 ; 10.0.0.10/32 seul.
    expect(resolveAddresses(firewall, ["INSIDE"])).toEqual([
      [ip("10.0.0.10"), ip("10.0.0.10")],
      [ip("192.168.1.0"), ip("192.168.1.255")],
    ]);
    expect(resolveAddresses(firewall, ["all"])).toEqual([[0, 0xffffffff]]);
    expect(resolveAddresses(firewall, ["NOPE"])).toBeNull();
    const inside = resolveAddresses(firewall, ["INSIDE"]) ?? [];
    expect(["192.168.1.77", "10.0.0.10", "10.0.0.11", "192.168.2.1"].map((value) => addressInSet(inside, ip(value)))).toEqual([true, true, false, false]);
  });

  it("fait correspondre protocole et port : DNS en UDP et TCP, PING pour l'écho ICMP, ALL pour tout", () => {
    const firewall = base().configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    const set = resolveServices(firewall, ["DNS", "WEB_ALT"]);
    if (!set) throw new Error("services attendus");
    expect([serviceMatches(set, "udp", 53), serviceMatches(set, "tcp", 53), serviceMatches(set, "tcp", 8080), serviceMatches(set, "tcp", 8081), serviceMatches(set, "icmp", null)]).toEqual([true, true, true, false, false]);
    const all = resolveServices(firewall, ["ALL"]);
    expect(all && [serviceMatches(all, "icmp", null), serviceMatches(all, "udp", 1)]).toEqual([true, true]);
    const ping = resolveServices(firewall, ["PING"]);
    expect(ping && [serviceMatches(ping, "icmp", null), serviceMatches(ping, "tcp", 80)]).toEqual([true, false]);
  });
});

describe("pare-feu : règles masquées", () => {
  it("signale une politique entièrement couverte par une politique antérieure active, et seulement celle-là", () => {
    let doc = base();
    // 1 : LAN → WAN, INSIDE vers tout, HTTP et WEB_ALT. 2 : LAN → WAN, LAN_NET vers WEB, WEB_ALT (inclus dans 1 : masquée).
    // 3 : LAN → WAN, LAN_NET vers tout, ALL (ICMP en plus : non couverte). 4 : LAN, DMZ → WAN, HTTP (zone DMZ en plus : non couverte).
    // 5 : identique à 2 mais désactivée : ni masquée ni masquante. 6 : LAN → WAN, WEB vers tout, PING (couverte par 3).
    const policies = [
      policy(1, { sources: ["INSIDE"], services: ["HTTP", "WEB_ALT"] }),
      policy(2, { sources: ["LAN_NET"], destinations: ["WEB"], services: ["WEB_ALT"] }),
      policy(3, { sources: ["LAN_NET"] }),
      policy(4, { from: ["lan", "dmz"], services: ["HTTP"] }),
      policy(5, { sources: ["LAN_NET"], destinations: ["WEB"], services: ["WEB_ALT"], enabled: false }),
      policy(6, { sources: ["LAN_NET"], services: ["PING"] }),
    ];
    for (const item of policies) doc = expectOk(setFirewallPolicy(doc, { deviceId: "fw1", policy: item }));
    const firewall = doc.configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    expect(shadowedPolicies(firewall)).toEqual([
      { policyId: 2, by: 1 },
      { policyId: 6, by: 3 },
    ]);
    expect(validateDocument(doc).filter((issue) => issue.code === "firewall.policy-shadowed").map((issue) => [issue.severity, issue.params["policyId"], issue.params["by"]])).toEqual([
      ["warning", 2, 1],
      ["warning", 6, 3],
    ]);
  });
});

describe("pare-feu : console et format", () => {
  const lines = [
    "configure",
    "interface ge0",
    "address 192.168.1.1/24",
    "zone lan",
    "admin-ping on",
    "exit",
    "interface ge1",
    "address 203.0.113.2/30",
    "zone wan",
    "exit",
    "route add 0.0.0.0/0 via 203.0.113.1",
    "object address LAN_NET 192.168.1.0/24",
    "object address WEB 10.0.0.10 255.255.255.255",
    "object service WEB_ALT tcp 8000-8080",
    "object group address INSIDE LAN_NET,WEB",
    "object group service WEBS HTTP,HTTPS,WEB_ALT",
    "policy 10 from lan to wan src INSIDE dst all service WEBS,DNS action accept log name Sortie web",
    "policy 20 from lan to wan src all dst all service PING action reject",
    "policy 30 from wan to lan src all dst all service ALL action deny disabled",
    "policy 20 move before 10",
    "policy 30 enable",
    "end",
  ];

  it("produit le même document que les formulaires, et une configuration rejouable à l'identique", () => {
    const start = projectWith(["fw1", "NG-100"]);
    const byConsole = session(start, "fw1", lines);
    const firewall = byConsole.configurations["fw1"]?.firewall;
    expect(firewall?.policies.map((item) => [item.id, item.action, item.enabled, item.log, item.name])).toEqual([
      [20, "reject", true, false, ""],
      [10, "accept", true, true, "Sortie web"],
      [30, "deny", true, false, ""],
    ]);
    expect(firewall?.addresses).toEqual([
      { name: "LAN_NET", address: "192.168.1.0", prefixLength: 24 },
      { name: "WEB", address: "10.0.0.10", prefixLength: 32 },
    ]);
    let byForms = expectOk(setInterfaceIpv4(start, { deviceId: "fw1", portId: "ge0", ipv4: { address: "192.168.1.1", prefixLength: 24 } }));
    byForms = expectOk(setFirewallZone(byForms, { deviceId: "fw1", portId: "ge0", zone: "lan" }));
    byForms = expectOk(setFirewallAdminPing(byForms, { deviceId: "fw1", portId: "ge0", enabled: true }));
    byForms = expectOk(setInterfaceIpv4(byForms, { deviceId: "fw1", portId: "ge1", ipv4: { address: "203.0.113.2", prefixLength: 30 } }));
    byForms = expectOk(setFirewallZone(byForms, { deviceId: "fw1", portId: "ge1", zone: "wan" }));
    byForms = expectOk(addStaticRoute(byForms, { deviceId: "fw1", route: { destination: "0.0.0.0", prefixLength: 0, nextHop: "203.0.113.1" } }));
    byForms = expectOk(setFirewallAddress(byForms, { deviceId: "fw1", name: "LAN_NET", value: { address: "192.168.1.0", prefixLength: 24 } }));
    byForms = expectOk(setFirewallAddress(byForms, { deviceId: "fw1", name: "WEB", value: { address: "10.0.0.10", prefixLength: 32 } }));
    byForms = expectOk(setFirewallService(byForms, { deviceId: "fw1", name: "WEB_ALT", value: { protocol: "tcp", from: 8000, to: 8080 } }));
    byForms = expectOk(setFirewallAddressGroup(byForms, { deviceId: "fw1", name: "INSIDE", members: ["LAN_NET", "WEB"] }));
    byForms = expectOk(setFirewallServiceGroup(byForms, { deviceId: "fw1", name: "WEBS", members: ["HTTP", "HTTPS", "WEB_ALT"] }));
    byForms = expectOk(setFirewallPolicy(byForms, { deviceId: "fw1", policy: policy(20, { services: ["PING"], action: "reject" }) }));
    byForms = expectOk(setFirewallPolicy(byForms, { deviceId: "fw1", policy: policy(10, { name: "Sortie web", sources: ["INSIDE"], services: ["WEBS", "DNS"], log: true }) }));
    byForms = expectOk(setFirewallPolicy(byForms, { deviceId: "fw1", policy: policy(30, { from: ["wan"], to: ["lan"], action: "deny" }) }));
    expect(byConsole.configurations).toEqual(byForms.configurations);
    const replayed = session(start, "fw1", configurationCommands(byConsole, "fw1"));
    expect(replayed.configurations).toEqual(byConsole.configurations);
  });

  it("refuse une zone, une action ou un identifiant invalides à la console", () => {
    const doc = session(projectWith(["fw1", "NG-100"]), "fw1", ["configure"]);
    const refusal = (line: string) => {
      const result = interpret(doc, "fw1", { kind: "config" }, line);
      return result.ok ? null : (result.error?.code ?? result.issues.map((issue) => issue.code).join(","));
    };
    expect([
      refusal("policy 1 from lan to internet src all dst all service ALL action accept"),
      refusal("policy 1 from lan to wan src all dst all service ALL action allow"),
      refusal("policy 0 delete"),
      refusal("policy 1 from lan to wan src all dst all action accept"),
    ]).toEqual(["firewall.invalid-zone", "cli.unexpected-argument", "firewall.invalid-policy-id", "cli.missing-argument"]);
  });

  it("migre un projet version 17 (catalogue 4, aucun pare-feu) et refuse un pare-feu sur un routeur", () => {
    const doc = base();
    const configurations = Object.fromEntries(Object.entries(doc.configurations).map(([id, { firewall: _firewall, ...config }]) => [id, config]));
    const old = parseNfgValue({ ...projectWith(["r1", "R-200"]), schemaVersion: 17, models: { catalog: 3 }, configurations: { r1: configurations["r1"] } });
    expect(old.ok && [old.document.models.catalog, old.document.configurations["r1"]?.firewall]).toEqual([CATALOG_VERSION, null]);
    const raw = JSON.parse(serializeNfg(doc)) as { configurations: Record<string, Record<string, unknown>> };
    const misplaced = parseNfgValue({ ...raw, configurations: { ...raw.configurations, r1: { ...raw.configurations["r1"], firewall: raw.configurations["fw1"]?.["firewall"] } } });
    expect(misplaced.ok ? [] : misplaced.errors.map((issue) => issue.code)).toContain("firewall.not-supported");
  });
});
