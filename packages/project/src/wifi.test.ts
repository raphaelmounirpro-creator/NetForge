import { CATALOG_VERSION } from "./catalog.js";
import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { credentialDigest } from "./cloud.js";
import { connectPorts, freePorts, setCloudOrganization, setCloudSite, setCloudSsid, setCloudUser, setCloudController } from "./commands.js";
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

/** Contrôleur CLOUD, point d'accès AP1, portable LAP1, organisation avec un site « Lyon ». */
function base(): NfgDocument {
  let doc = projectWith(["cloud", "CLOUD-1"], ["ap1", "AP-1"], ["lap1", "LAPTOP-1"]);
  doc = expectOk(setCloudOrganization(doc, { name: "Lycée Pasteur" }));
  doc = expectOk(setCloudController(doc, { deviceId: "cloud" }));
  return expectOk(setCloudSite(doc, { name: "Lyon", present: true }));
}

describe("Wi-Fi : modèles", () => {
  it("le point d'accès est géré (numéro de série, gestion en DHCP) ; l'interface sans fil du portable ne se câble pas", () => {
    const doc = base();
    expect(doc.configurations["ap1"]?.serialNumber).toBe("NFS-0000-0001");
    expect(doc.configurations["ap1"]?.interfaces["mgmt"]).toEqual({ ipv4: null, dhcp: true });
    expect(freePorts(doc, "lap1")).toEqual([]);
    expect(codes(connectPorts(doc, { linkId: "l1", a: { deviceId: "lap1", portId: "wlan0" }, b: { deviceId: "ap1", portId: "eth0" } }))).toEqual(["link.wireless-port"]);
    expect(validateDocument(doc)).toEqual([]);
  });
});

describe("Wi-Fi : SSID et comptes 802.1X", () => {
  it("crée, remplace et retire des SSID ; la phrase n'est gardée que pour un SSID personnel", () => {
    let doc = expectOk(setCloudSsid(base(), { site: "Lyon", name: "Eleves", value: { security: "wpa2-psk", passphrase: "phrase-de-test", vlan: 20, captivePortal: false } }));
    doc = expectOk(setCloudSsid(doc, { site: "Lyon", name: "Invites", value: { security: "open", passphrase: "ignorée", vlan: 30, captivePortal: true } }));
    doc = expectOk(setCloudSsid(doc, { site: "Lyon", name: "Profs", value: { security: "wpa2-enterprise", passphrase: null, vlan: 10, captivePortal: false } }));
    expect(doc.cloud?.sites[0]?.ssids).toEqual([
      { name: "Eleves", security: "wpa2-psk", passphrase: "phrase-de-test", vlan: 20, captivePortal: false, policy: null },
      { name: "Invites", security: "open", passphrase: null, vlan: 30, captivePortal: true, policy: null },
      { name: "Profs", security: "wpa2-enterprise", passphrase: null, vlan: 10, captivePortal: false, policy: null },
    ]);
    doc = expectOk(setCloudSsid(doc, { site: "Lyon", name: "Eleves", value: { security: "wpa3-sae", passphrase: "autre-phrase", vlan: 20, captivePortal: false } }));
    expect(doc.cloud?.sites[0]?.ssids[0]?.security).toBe("wpa3-sae");
    doc = expectOk(setCloudSsid(doc, { site: "Lyon", name: "Invites", value: null }));
    expect(doc.cloud?.sites[0]?.ssids.map((ssid) => ssid.name)).toEqual(["Eleves", "Profs"]);
    expect(validateDocument(doc)).toEqual([]);
  });

  it("refuse : nom invalide, sécurité inconnue, VLAN hors bornes, phrase absente ou trop courte, site ou SSID inconnu ; comptes invalides", () => {
    const doc = base();
    const valid = { security: "wpa2-psk", passphrase: "phrase-de-test", vlan: 20, captivePortal: false };
    expect(codes(setCloudSsid(doc, { site: "Lyon", name: "Wi Fi", value: valid }))).toEqual(["wifi.invalid-ssid"]);
    expect(codes(setCloudSsid(doc, { site: "Lyon", name: "Eleves", value: { ...valid, security: "wep" } }))).toEqual(["wifi.invalid-ssid"]);
    expect(codes(setCloudSsid(doc, { site: "Lyon", name: "Eleves", value: { ...valid, vlan: 4095 } }))).toEqual(["wifi.invalid-ssid"]);
    expect(codes(setCloudSsid(doc, { site: "Lyon", name: "Eleves", value: { ...valid, passphrase: null } }))).toEqual(["wifi.invalid-passphrase"]);
    expect(codes(setCloudSsid(doc, { site: "Lyon", name: "Eleves", value: { ...valid, passphrase: "court" } }))).toEqual(["wifi.invalid-passphrase"]);
    expect(codes(setCloudSsid(doc, { site: "Paris", name: "Eleves", value: valid }))).toEqual(["cloud.unknown-site"]);
    expect(codes(setCloudSsid(doc, { site: "Lyon", name: "Eleves", value: null }))).toEqual(["wifi.unknown-ssid"]);
    expect(codes(setCloudUser(doc, { identity: "1alice", password: "secret" }))).toEqual(["wifi.invalid-user"]);
    expect(codes(setCloudUser(doc, { identity: "alice", password: "a b" }))).toEqual(["wifi.invalid-user"]);
    expect(codes(setCloudUser(doc, { identity: "alice", password: null }))).toEqual(["wifi.unknown-user"]);
    const user = expectOk(setCloudUser(doc, { identity: "alice", password: "Prof-2026" }));
    expect(user.cloud?.users).toEqual([{ identity: "alice", password: "Prof-2026" }]);
  });

  it("l'empreinte des identifiants dépend de l'identité et du mot de passe, sans les révéler", () => {
    const digest = credentialDigest("alice", "Prof-2026");
    expect(digest).toMatch(/^[0-9a-f]{8}$/);
    expect(digest).not.toContain("alice");
    expect(credentialDigest("alice", "autre")).not.toBe(digest);
    expect(credentialDigest("bob", "Prof-2026")).not.toBe(digest);
  });

  it("console : même document que les formulaires, configuration rejouable ; commandes du portable ; migration v26 → v27", () => {
    const lines = ["configure", "ssid Lyon Eleves wpa2 phrase-de-test vlan 20", "ssid Lyon Invites open vlan 30 portal", "ssid Lyon Profs enterprise vlan 10", "user alice password Prof-2026", "end"];
    const byConsole = session(base(), "cloud", lines);
    let byForms = expectOk(setCloudSsid(base(), { site: "Lyon", name: "Eleves", value: { security: "wpa2-psk", passphrase: "phrase-de-test", vlan: 20, captivePortal: false } }));
    byForms = expectOk(setCloudSsid(byForms, { site: "Lyon", name: "Invites", value: { security: "open", passphrase: null, vlan: 30, captivePortal: true } }));
    byForms = expectOk(setCloudSsid(byForms, { site: "Lyon", name: "Profs", value: { security: "wpa2-enterprise", passphrase: null, vlan: 10, captivePortal: false } }));
    byForms = expectOk(setCloudUser(byForms, { identity: "alice", password: "Prof-2026" }));
    expect(byConsole.cloud).toEqual(byForms.cloud);
    const replayed = session(projectWith(["cloud", "CLOUD-1"], ["ap1", "AP-1"], ["lap1", "LAPTOP-1"]), "cloud", configurationCommands(byConsole, "cloud"));
    expect(replayed.cloud).toEqual(byConsole.cloud);
    const request = interpret(byConsole, "lap1", OPERATION_MODE, "wifi connect Profs user alice password Prof-2026");
    expect(request.ok && request.request).toEqual({ kind: "wifi-connect", ssid: "Profs", passphrase: null, identity: "alice", password: "Prof-2026" });
    const keyed = interpret(byConsole, "lap1", OPERATION_MODE, "wifi connect Eleves key phrase-de-test");
    expect(keyed.ok && keyed.request).toEqual({ kind: "wifi-connect", ssid: "Eleves", passphrase: "phrase-de-test", identity: null, password: null });
    const show = interpret(byConsole, "ap1", OPERATION_MODE, "show wifi");
    expect(show.ok && show.request).toEqual({ kind: "show-wifi" });
    const legacy = projectWith(["pc1", "PC"]);
    const old = { ...legacy, schemaVersion: 26, models: { catalog: 5 }, cloud: { organization: "Lycée", controller: null, sites: [{ name: "Lyon" }], inventory: [] } };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && [migrated.document.cloud, migrated.document.models.catalog]).toEqual([{ organization: "Lycée", controller: null, sites: [{ name: "Lyon", ssids: [], template: null, map: null, vpn: null }], inventory: [], users: [], policies: [], firmware: {}, operators: [], templates: [] }, CATALOG_VERSION]);
  });
});
