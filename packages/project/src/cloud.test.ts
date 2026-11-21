import { CATALOG_VERSION } from "./catalog.js";
import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { cloudConfigVersion, formatCloudSerial, nextCloudSerial, normalizeCloudSerial } from "./cloud.js";
import { addDevice, claimCloudDevice, connectPorts, releaseCloudDevice, removeDevice, setCloudController, setCloudOrganization, setCloudPort, setCloudSite, setInterfaceIpv4, setSwitchport } from "./commands.js";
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

/** CLOUD (contrôleur, 198.51.100.10/24) et deux switches gérés SW1, SW2. */
function base(): NfgDocument {
  let doc = projectWith(["cloud", "CLOUD-1"], ["sw1", "SC-24P"], ["sw2", "SC-24P"]);
  doc = expectOk(setInterfaceIpv4(doc, { deviceId: "cloud", portId: "eth0", ipv4: { address: "198.51.100.10", prefixLength: 24 } }));
  return doc;
}

describe("Cloud Manager : numéros de série et équipements gérés", () => {
  it("un switch géré sort d'usine avec un numéro de série unique et sa gestion en DHCP ; un ONT garde le format PON", () => {
    const doc = expectOk(addDevice(base(), { id: "ont1", model: "ONT-1G", position: { x: 0, y: 0 } }));
    expect(doc.configurations["sw1"]?.serialNumber).toBe("NFS-0000-0001");
    expect(doc.configurations["sw2"]?.serialNumber).toBe("NFS-0000-0002");
    expect(doc.configurations["sw1"]?.interfaces["mgmt"]).toEqual({ ipv4: null, dhcp: true });
    expect(doc.configurations["ont1"]?.serialNumber).toMatch(/^NFGE[0-9A-F]{8}$/);
    expect([formatCloudSerial(0x1234abcd), nextCloudSerial(["NFS-0000-0001"]), normalizeCloudSerial(" nfs-0000-00ab "), normalizeCloudSerial("NFGE00000001")]).toEqual(["NFS-1234-ABCD", "NFS-0000-0002", "NFS-0000-00AB", null]);
    expect(validateDocument(doc)).toEqual([]);
  });

  it("ses ports ne se configurent pas localement : ils viennent du Cloud Manager", () => {
    expect(codes(setSwitchport(base(), { deviceId: "sw1", portId: "ge2", switchport: { mode: "access", vlan: 10 } }))).toEqual(["cloud.managed-device"]);
  });

  it("la version de configuration ne dépend que du site et des ports, pas de l'ordre des clés", () => {
    const a = cloudConfigVersion({ site: "Lyon", ports: { ge2: { mode: "access", vlan: 10 }, ge3: { mode: "access", vlan: 20 } } });
    const b = cloudConfigVersion({ site: "Lyon", ports: { ge3: { mode: "access", vlan: 20 }, ge2: { mode: "access", vlan: 10 } } });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{8}$/);
    expect(cloudConfigVersion({ site: "Lyon", ports: {} })).not.toBe(a);
  });
});

describe("Cloud Manager : organisation, sites et inventaire", () => {
  function configured(): NfgDocument {
    let doc = expectOk(setCloudOrganization(base(), { name: "Lycée Pasteur" }));
    doc = expectOk(setCloudController(doc, { deviceId: "cloud" }));
    doc = expectOk(setCloudSite(doc, { name: "Lyon", present: true }));
    doc = expectOk(setCloudSite(doc, { name: "Paris", present: true }));
    doc = expectOk(claimCloudDevice(doc, { serial: "nfs-0000-0001", site: "Lyon" }));
    return expectOk(setCloudPort(doc, { serial: "NFS-0000-0001", portId: "ge2", switchport: { mode: "access", vlan: 10 } }));
  }

  it("crée l'organisation, désigne le contrôleur, revendique un équipement et configure ses ports", () => {
    const doc = configured();
    expect(doc.cloud).toEqual({
      organization: "Lycée Pasteur",
      controller: "cloud",
      sites: [{ name: "Lyon", ssids: [], template: null, map: null, vpn: null }, { name: "Paris", ssids: [], template: null, map: null, vpn: null }],
      inventory: [{ serial: "NFS-0000-0001", site: "Lyon", ports: { ge2: { mode: "access", vlan: 10 } }, disabledPorts: [], poeOff: [] }],
      users: [],
      policies: [],
      firmware: {},
      operators: [],
      templates: [],
    });
    expect(validateDocument(doc)).toEqual([]);
    // Changement de site : la configuration suit l'équipement.
    const moved = expectOk(claimCloudDevice(doc, { serial: "NFS-0000-0001", site: "Paris" }));
    expect(moved.cloud?.inventory).toEqual([{ serial: "NFS-0000-0001", site: "Paris", ports: { ge2: { mode: "access", vlan: 10 } }, disabledPorts: [], poeOff: [] }]);
    const released = expectOk(releaseCloudDevice(doc, { serial: "NFS-0000-0001" }));
    expect(released.cloud?.inventory).toEqual([]);
  });

  it("refuse : pas d'organisation, contrôleur qui n'est pas un CLOUD-1, site invalide ou en double, site utilisé, numéro invalide ou déjà revendiqué, port inconnu, équipement absent", () => {
    expect(codes(setCloudSite(base(), { name: "Lyon", present: true }))).toEqual(["cloud.not-configured"]);
    const doc = configured();
    expect(codes(setCloudOrganization(doc, { name: "  " }))).toEqual(["cloud.invalid-organization"]);
    expect(codes(setCloudController(doc, { deviceId: "sw1" }))).toEqual(["cloud.controller-invalid"]);
    expect(codes(setCloudSite(doc, { name: "Lyon centre", present: true }))).toEqual(["cloud.invalid-site"]);
    expect(codes(setCloudSite(doc, { name: "Lyon", present: true }))).toEqual(["cloud.duplicate-site"]);
    expect(codes(setCloudSite(doc, { name: "Lyon", present: false }))).toEqual(["cloud.site-in-use"]);
    expect(codes(claimCloudDevice(doc, { serial: "Q2XX-0000-0001", site: "Lyon" }))).toEqual(["cloud.invalid-serial"]);
    expect(codes(claimCloudDevice(doc, { serial: "NFS-0000-0001", site: "Lyon" }))).toEqual(["cloud.already-claimed"]);
    expect(codes(claimCloudDevice(doc, { serial: "NFS-0000-0002", site: "Marseille" }))).toEqual(["cloud.unknown-site"]);
    expect(codes(setCloudPort(doc, { serial: "NFS-0000-0001", portId: "ge99", switchport: { mode: "access", vlan: 10 } }))).toEqual(["config.unknown-port"]);
    expect(codes(setCloudPort(doc, { serial: "NFS-0000-0002", portId: "ge2", switchport: { mode: "access", vlan: 10 } }))).toEqual(["cloud.not-claimed"]);
    // Numéro revendiqué sans équipement dans le projet : accepté, signalé ; ses ports ne se configurent pas.
    const ghost = expectOk(claimCloudDevice(doc, { serial: "NFS-0000-00FF", site: "Paris" }));
    expect(validateDocument(ghost).map((issue) => [issue.code, issue.severity])).toEqual([["cloud.serial-unknown", "warning"]]);
    expect(codes(setCloudPort(ghost, { serial: "NFS-0000-00FF", portId: "ge2", switchport: null }))).toEqual(["cloud.serial-unknown"]);
    // Le contrôleur retiré du projet : le Cloud Manager reste, sans contrôleur.
    expect(expectOk(removeDevice(doc, { deviceId: "cloud" })).cloud?.controller).toBeNull();
  });

  it("console : même document que les formulaires, configuration rejouable ; gestion du switch ; migration v25 → v26", () => {
    const lines = [
      "configure",
      "organization Lycée Pasteur",
      "cloud controller",
      "site Lyon",
      "site Paris",
      "claim nfs-0000-0001 site Lyon",
      "cloud-port NFS-0000-0001 ge2 access 10",
      "end",
    ];
    const byConsole = session(base(), "cloud", lines);
    expect(byConsole.cloud).toEqual(configured().cloud);
    // Le numéro saisi en minuscules est enregistré normalisé.
    const expected = lines.slice(1).map((line) => line.replace("nfs-0000-0001", "NFS-0000-0001"));
    expect(configurationCommands(byConsole, "cloud")).toEqual(["ipconfig set 198.51.100.10 255.255.255.0", "configure", "hostname CLOUD1", ...expected]);
    const fresh = projectWith(["cloud", "CLOUD-1"], ["sw1", "SC-24P"], ["sw2", "SC-24P"]);
    expect(session(fresh, "cloud", configurationCommands(byConsole, "cloud")).cloud).toEqual(byConsole.cloud);
    const managed = session(base(), "sw1", ["configure", "management ip 192.168.10.2 255.255.255.0 192.168.10.1", "end"]);
    expect([managed.configurations["sw1"]?.interfaces["mgmt"], managed.configurations["sw1"]?.defaultGateway]).toEqual([{ ipv4: { address: "192.168.10.2", prefixLength: 24 }, dhcp: false }, "192.168.10.1"]);
    expect(configurationCommands(managed, "sw1")).toContain("management ip 192.168.10.2 255.255.255.0 192.168.10.1");
    // L'adresse de gestion compte pour l'adressage : passerelle joignable, doublon détecté.
    expect(validateDocument(managed)).toEqual([]);
    const clash = expectOk(setInterfaceIpv4(managed, { deviceId: "cloud", portId: "eth0", ipv4: { address: "192.168.10.2", prefixLength: 24 } }));
    expect(validateDocument(clash).map((issue) => issue.code)).toContain("ipv4.duplicate-address");
    expect(configurationCommands(base(), "sw1")).toContain("management dhcp");
    // Port d'un switch géré à la console : refusé, comme au formulaire.
    const local = interpret(base(), "sw1", { kind: "interface", portId: "ge2" }, "access vlan 10");
    expect(local.ok && local.edit ? codes(local.edit(base())) : null).toEqual(["cloud.managed-device"]);
    const legacy = projectWith(["pc1", "PC"]);
    const { cloud: _none, ...previous } = legacy;
    const migrated = parseNfgValue({ ...previous, schemaVersion: 25, models: { catalog: 4 } });
    expect(migrated.ok && [migrated.document.cloud, migrated.document.models.catalog]).toEqual([null, CATALOG_VERSION]);
  });
});

describe("Cloud Manager : validation des VLAN d'un switch géré", () => {
  it("juge les ports d'un switch revendiqué sur la configuration du Cloud Manager, pas sur l'usine", () => {
    let doc = projectWith(["r1", "R-200"], ["sw1", "SC-24P"]);
    doc = expectOk(connectPorts(doc, { linkId: "l1", a: { deviceId: "r1", portId: "ge0" }, b: { deviceId: "sw1", portId: "ge1" } }));
    doc = expectOk(setInterfaceIpv4(doc, { deviceId: "r1", portId: "ge0.20", ipv4: { address: "192.168.20.1", prefixLength: 24 } }));
    const warned = validateDocument(doc).map((issue) => issue.code);
    expect(warned).toContain("vlan.subinterfaces-on-access-port");
    doc = expectOk(setCloudOrganization(doc, { name: "Lycée" }));
    doc = expectOk(setCloudSite(doc, { name: "Lyon", present: true }));
    doc = expectOk(claimCloudDevice(doc, { serial: "NFS-0000-0001", site: "Lyon" }));
    doc = expectOk(setCloudPort(doc, { serial: "NFS-0000-0001", portId: "ge1", switchport: { mode: "trunk", nativeVlan: 1, allowedVlans: "all" } }));
    expect(validateDocument(doc).map((issue) => issue.code)).not.toContain("vlan.subinterfaces-on-access-port");
  });
});
