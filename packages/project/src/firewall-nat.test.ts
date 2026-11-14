import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { setFirewallClock, setFirewallPolicy, setFirewallPool, setFirewallSchedule, setFirewallVirtualIp } from "./commands.js";
import { formatClockTime, parseClockTime, scheduleActive, shadowedPolicies, type FirewallPolicy } from "./firewall.js";
import { parseNfgValue } from "./io.js";
import type { NfgDocument } from "./schema.js";
import { expectOk, projectWith } from "./test-helpers.js";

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

const base = () => projectWith(["fw1", "NG-100"]);
const vip = { interface: "ge2", external: "203.0.113.2", mapped: "10.0.0.10", protocol: "tcp" as const, externalPort: 80, mappedPort: 80 };

describe("pare-feu : NAT et adresses virtuelles", () => {
  it("accepte une plage ordonnée, refuse une plage inversée, un nom réservé ; refuse de retirer une plage utilisée", () => {
    let doc = expectOk(setFirewallPool(base(), { deviceId: "fw1", name: "PUBLIC", value: { start: "203.0.113.10", end: "203.0.113.20" } }));
    expect(codes(setFirewallPool(doc, { deviceId: "fw1", name: "BAD", value: { start: "203.0.113.20", end: "203.0.113.10" } }))).toEqual(["firewall.invalid-range"]);
    expect(codes(setFirewallPool(doc, { deviceId: "fw1", name: "interface", value: { start: "203.0.113.1", end: "203.0.113.1" } }))).toEqual(["firewall.reserved-name"]);
    doc = expectOk(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(1, { sourceNat: "PUBLIC" }) }));
    expect(codes(setFirewallPool(doc, { deviceId: "fw1", name: "PUBLIC", value: null }))).toEqual(["firewall.object-in-use"]);
    expect(codes(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(2, { sourceNat: "NOWHERE" }) }))).toEqual(["firewall.unknown-pool"]);
    expect(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(2, { sourceNat: "interface" }) }).ok).toBe(true);
  });

  it("exige protocole et deux ports ensemble ; refuse deux redirections du même port externe sur la même interface", () => {
    const doc = expectOk(setFirewallVirtualIp(base(), { deviceId: "fw1", name: "WEB", value: vip }));
    expect(codes(setFirewallVirtualIp(doc, { deviceId: "fw1", name: "HALF", value: { ...vip, externalPort: 8080, mappedPort: null } }))).toEqual(["firewall.invalid-vip"]);
    expect(codes(setFirewallVirtualIp(doc, { deviceId: "fw1", name: "PORTLESS", value: { ...vip, protocol: null } }))).toEqual(["firewall.invalid-vip"]);
    expect(codes(setFirewallVirtualIp(doc, { deviceId: "fw1", name: "WEB2", value: { ...vip, mapped: "10.0.0.11" } }))).toEqual(["firewall.duplicate-vip"]);
    // Autre port externe, ou adresse entière sur une autre interface : accepté.
    expect(setFirewallVirtualIp(doc, { deviceId: "fw1", name: "WEB_ALT", value: { ...vip, externalPort: 8080 } }).ok).toBe(true);
    expect(setFirewallVirtualIp(doc, { deviceId: "fw1", name: "WHOLE", value: { ...vip, interface: "ge3", protocol: null, externalPort: null, mappedPort: null } }).ok).toBe(true);
    expect(codes(setFirewallVirtualIp(doc, { deviceId: "fw1", name: "GHOST", value: { ...vip, interface: "ge9" } }))).toEqual(["config.unknown-port"]);
  });
});

describe("pare-feu : horaires et horloge", () => {
  it("lit et écrit les heures « hh:mm » ; une plage inclut son début et exclut sa fin", () => {
    expect(["08:00", "8:30", "23:59", "24:00", "24:01", "7h00", "12:60"].map(parseClockTime)).toEqual([480, 510, 1439, 1440, null, null, null]);
    expect([0, 545, 1440].map(formatClockTime)).toEqual(["00:00", "09:05", "24:00"]);
    const office = { name: "BUREAU", days: ["mon", "tue", "wed", "thu", "fri"] as ("mon" | "tue" | "wed" | "thu" | "fri")[], start: 480, end: 1080 };
    expect([scheduleActive(office, "mon", 480), scheduleActive(office, "mon", 1079), scheduleActive(office, "mon", 1080), scheduleActive(office, "sat", 600), scheduleActive(office, "fri", 479)]).toEqual([true, true, false, false, false]);
  });

  it("refuse un horaire vide ou inversé, une horloge invalide ; une politique sous horaire ne masque pas les suivantes", () => {
    let doc = expectOk(setFirewallSchedule(base(), { deviceId: "fw1", name: "BUREAU", value: { days: ["fri", "mon", "mon"], start: 480, end: 1080 } }));
    expect(doc.configurations["fw1"]?.firewall?.schedules).toEqual([{ name: "BUREAU", days: ["mon", "fri"], start: 480, end: 1080 }]);
    expect(codes(setFirewallSchedule(doc, { deviceId: "fw1", name: "NUIT", value: { days: ["mon"], start: 1200, end: 360 } }))).toEqual(["firewall.invalid-schedule"]);
    expect(codes(setFirewallSchedule(doc, { deviceId: "fw1", name: "VIDE", value: { days: [], start: 0, end: 60 } }))).toEqual(["firewall.invalid-schedule"]);
    expect(codes(setFirewallClock(doc, { deviceId: "fw1", day: "dim", minutes: 600 }))).toEqual(["firewall.invalid-clock"]);
    doc = expectOk(setFirewallClock(doc, { deviceId: "fw1", day: "sat", minutes: 600 }));
    expect(doc.configurations["fw1"]?.firewall?.clock).toEqual({ day: "sat", minutes: 600 });
    doc = expectOk(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(1, { schedule: "BUREAU" }) }));
    doc = expectOk(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(2) }));
    const firewall = doc.configurations["fw1"]?.firewall;
    expect(firewall && shadowedPolicies(firewall)).toEqual([]);
    expect(codes(setFirewallSchedule(doc, { deviceId: "fw1", name: "BUREAU", value: null }))).toEqual(["firewall.object-in-use"]);
  });
});

describe("pare-feu NAT : console et format", () => {
  const lines = [
    "configure",
    "object pool PUBLIC 203.0.113.10-203.0.113.20",
    "vip WEB ge2 203.0.113.2 10.0.0.10 tcp 80 8080",
    "vip ALL_IN ge3 198.51.100.50 10.0.0.20",
    "schedule BUREAU mon,tue,wed,thu,fri 08:00-18:00",
    "clock sat 10:30",
    "policy 1 from lan to wan src all dst all service ALL action accept nat interface",
    "policy 2 from lan to wan src all dst all service HTTP action accept nat PUBLIC schedule BUREAU log",
    "end",
  ];

  it("produit le même document que les formulaires, et une configuration rejouable à l'identique", () => {
    const byConsole = session(base(), "fw1", lines);
    let byForms = expectOk(setFirewallPool(base(), { deviceId: "fw1", name: "PUBLIC", value: { start: "203.0.113.10", end: "203.0.113.20" } }));
    byForms = expectOk(setFirewallVirtualIp(byForms, { deviceId: "fw1", name: "WEB", value: { ...vip, mappedPort: 8080 } }));
    byForms = expectOk(setFirewallVirtualIp(byForms, { deviceId: "fw1", name: "ALL_IN", value: { interface: "ge3", external: "198.51.100.50", mapped: "10.0.0.20", protocol: null, externalPort: null, mappedPort: null } }));
    byForms = expectOk(setFirewallSchedule(byForms, { deviceId: "fw1", name: "BUREAU", value: { days: ["mon", "tue", "wed", "thu", "fri"], start: 480, end: 1080 } }));
    byForms = expectOk(setFirewallClock(byForms, { deviceId: "fw1", day: "sat", minutes: 630 }));
    byForms = expectOk(setFirewallPolicy(byForms, { deviceId: "fw1", policy: policy(1, { sourceNat: "interface" }) }));
    byForms = expectOk(setFirewallPolicy(byForms, { deviceId: "fw1", policy: policy(2, { services: ["HTTP"], sourceNat: "PUBLIC", schedule: "BUREAU", log: true }) }));
    expect(byConsole.configurations).toEqual(byForms.configurations);
    expect(session(base(), "fw1", configurationCommands(byConsole, "fw1")).configurations).toEqual(byConsole.configurations);
  });

  it("migre un pare-feu version 18 : politiques sans NAT ni horaire, horloge lundi 9 h 00", () => {
    const doc = expectOk(setFirewallPolicy(base(), { deviceId: "fw1", policy: policy(1) }));
    const firewall = doc.configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    const { pools: _pools, virtualIps: _virtualIps, schedules: _schedules, clock: _clock, ...rest } = firewall;
    const old = { ...rest, policies: rest.policies.map(({ sourceNat: _nat, schedule: _schedule, ...item }) => item) };
    const result = parseNfgValue({ ...doc, schemaVersion: 18, configurations: { ...doc.configurations, fw1: { ...doc.configurations["fw1"], firewall: old } } });
    expect(result.ok && result.document.configurations["fw1"]?.firewall).toEqual(firewall);
  });
});
