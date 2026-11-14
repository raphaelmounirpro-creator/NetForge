import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { setFirewallZone, setInterfaceIpv4, setVpnRemoteAccess, setVpnTunnel } from "./commands.js";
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

/** FW1 avec une interface WAN adressée (203.0.113.2/30). */
function base(): NfgDocument {
  const doc = projectWith(["fw1", "NG-100"]);
  return expectOk(setInterfaceIpv4(doc, { deviceId: "fw1", portId: "ge2", ipv4: { address: "203.0.113.2", prefixLength: 30 } }));
}

const siteB = {
  interface: "ge2",
  peer: "198.51.100.2",
  localNetworks: [{ address: "192.168.1.0", prefixLength: 24 }],
  remoteNetworks: [
    { address: "192.168.2.0", prefixLength: 24 },
    { address: "10.20.0.0", prefixLength: 16 },
  ],
  keyId: "CLE-AB",
};

describe("VPN site à site : tunnels", () => {
  it("crée, remplace par nom et retire un tunnel ; la configuration ne contient aucun secret", () => {
    let doc = expectOk(setVpnTunnel(base(), { deviceId: "fw1", name: "SITE-B", value: siteB }));
    expect(doc.configurations["fw1"]?.firewall?.tunnels).toEqual([{ name: "SITE-B", ...siteB }]);
    expect(validateDocument(doc)).toEqual([]);
    doc = expectOk(setVpnTunnel(doc, { deviceId: "fw1", name: "SITE-B", value: { ...siteB, keyId: "CLE-2" } }));
    expect(doc.configurations["fw1"]?.firewall?.tunnels.map((item) => item.keyId)).toEqual(["CLE-2"]);
    doc = expectOk(setVpnTunnel(doc, { deviceId: "fw1", name: "SITE-B", value: null }));
    expect(doc.configurations["fw1"]?.firewall?.tunnels).toEqual([]);
  });

  it("refuse un identifiant de clé invalide, un réseau mal aligné, un second tunnel vers le même pair, un tunnel inconnu, la zone vpn sur une interface", () => {
    const doc = expectOk(setVpnTunnel(base(), { deviceId: "fw1", name: "SITE-B", value: siteB }));
    expect(codes(setVpnTunnel(doc, { deviceId: "fw1", name: "AUTRE", value: { ...siteB, keyId: "clé secrète" } }))).toEqual(["vpn.invalid-tunnel"]);
    expect(codes(setVpnTunnel(doc, { deviceId: "fw1", name: "AUTRE", value: { ...siteB, peer: "198.51.100.9", localNetworks: [{ address: "192.168.1.10", prefixLength: 24 }] } }))).toEqual(["vpn.not-network-address"]);
    expect(codes(setVpnTunnel(doc, { deviceId: "fw1", name: "AUTRE", value: { ...siteB, peer: "198.51.100.9", remoteNetworks: [] } }))).toEqual(["vpn.invalid-tunnel"]);
    expect(codes(setVpnTunnel(doc, { deviceId: "fw1", name: "AUTRE", value: siteB }))).toEqual(["vpn.duplicate-peer"]);
    expect(codes(setVpnTunnel(doc, { deviceId: "fw1", name: "AUTRE", value: { ...siteB, interface: "ge9", peer: "198.51.100.9" } }))).toEqual(["config.unknown-port"]);
    expect(codes(setVpnTunnel(doc, { deviceId: "fw1", name: "AUTRE", value: null }))).toEqual(["vpn.unknown-tunnel"]);
    expect(codes(setFirewallZone(doc, { deviceId: "fw1", portId: "ge0", zone: "vpn" }))).toEqual(["firewall.reserved-zone"]);
    const unaddressed = expectOk(setVpnTunnel(doc, { deviceId: "fw1", name: "SITE-C", value: { ...siteB, interface: "ge3", peer: "198.51.100.9" } }));
    expect(validateDocument(unaddressed).map((issue) => [issue.code, issue.severity, issue.params["portId"]])).toEqual([["vpn.interface-no-address", "warning", "ge3"]]);
  });

  it("console : même document que le formulaire, configuration rejouable ; migration v21 → v22", () => {
    const lines = ["configure", "vpn tunnel SITE-B interface ge2 peer 198.51.100.2 local 192.168.1.0/24 remote 192.168.2.0/24,10.20.0.0/16 key CLE-AB", "end"];
    const byConsole = session(base(), "fw1", lines);
    const byForm = expectOk(setVpnTunnel(base(), { deviceId: "fw1", name: "SITE-B", value: siteB }));
    expect(byConsole.configurations).toEqual(byForm.configurations);
    expect(configurationCommands(byConsole, "fw1")).toContain("vpn tunnel SITE-B interface ge2 peer 198.51.100.2 local 192.168.1.0/24 remote 192.168.2.0/24,10.20.0.0/16 key CLE-AB");
    const replayed = session(projectWith(["fw1", "NG-100"]), "fw1", configurationCommands(byConsole, "fw1"));
    expect(replayed.configurations).toEqual(byConsole.configurations);
    expect(() => session(base(), "fw1", ["configure", "vpn tunnel SITE-B interface ge2 peer 198.51.100.2 local 192.168.1.0/24 remote 192.168.2.0/24"])).toThrow(/cli.missing-argument/);
    const firewall = base().configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    const { tunnels: _tunnels, ...old } = firewall;
    const doc = base();
    const result = parseNfgValue({ ...doc, schemaVersion: 21, configurations: { ...doc.configurations, fw1: { ...doc.configurations["fw1"], firewall: old } } });
    expect(result.ok && result.document.configurations["fw1"]?.firewall?.tunnels).toEqual([]);
  });
});

describe("VPN d'accès distant : configuration du pare-feu", () => {
  const remote = { interface: "ge2", poolStart: "10.8.0.10", poolEnd: "10.8.0.20", networks: [{ address: "192.168.1.0", prefixLength: 24 }], keyId: "NOMADE" };

  it("crée, remplace et retire l'accès distant ; refuse une plage, un réseau ou un identifiant invalides", () => {
    let doc = expectOk(setVpnRemoteAccess(base(), { deviceId: "fw1", value: remote }));
    expect(doc.configurations["fw1"]?.firewall?.remoteAccess).toEqual(remote);
    expect(validateDocument(doc)).toEqual([]);
    expect(codes(setVpnRemoteAccess(doc, { deviceId: "fw1", value: { ...remote, poolStart: "10.8.0.30" } }))).toEqual(["vpn.invalid-remote-access"]);
    expect(codes(setVpnRemoteAccess(doc, { deviceId: "fw1", value: { ...remote, poolEnd: "10.8.1.10" } }))).toEqual(["vpn.invalid-remote-access"]);
    expect(codes(setVpnRemoteAccess(doc, { deviceId: "fw1", value: { ...remote, networks: [{ address: "192.168.1.1", prefixLength: 24 }] } }))).toEqual(["vpn.invalid-remote-access"]);
    expect(codes(setVpnRemoteAccess(doc, { deviceId: "fw1", value: { ...remote, keyId: "" } }))).toEqual(["vpn.invalid-remote-access"]);
    expect(codes(setVpnRemoteAccess(doc, { deviceId: "fw1", value: { ...remote, interface: "ge9" } }))).toEqual(["config.unknown-port"]);
    const unaddressed = expectOk(setVpnRemoteAccess(doc, { deviceId: "fw1", value: { ...remote, interface: "ge3" } }));
    expect(validateDocument(unaddressed).map((issue) => [issue.code, issue.severity])).toEqual([["vpn.remote-access-no-address", "warning"]]);
    doc = expectOk(setVpnRemoteAccess(doc, { deviceId: "fw1", value: null }));
    expect(doc.configurations["fw1"]?.firewall?.remoteAccess).toBeNull();
    expect(codes(setVpnRemoteAccess(doc, { deviceId: "fw1", value: null }))).toEqual(["vpn.no-remote-access"]);
  });

  it("console : même document que le formulaire, configuration rejouable ; commandes du poste ; migration v22 → v23", () => {
    const byConsole = session(base(), "fw1", ["configure", "vpn remote-access interface ge2 pool 10.8.0.10-10.8.0.20 networks 192.168.1.0/24 key NOMADE", "end"]);
    const byForm = expectOk(setVpnRemoteAccess(base(), { deviceId: "fw1", value: remote }));
    expect(byConsole.configurations).toEqual(byForm.configurations);
    const replayed = session(projectWith(["fw1", "NG-100"]), "fw1", configurationCommands(byConsole, "fw1"));
    expect(replayed.configurations).toEqual(byConsole.configurations);
    const pc = projectWith(["pc1", "PC"]);
    const connect = interpret(pc, "pc1", OPERATION_MODE, "vpn connect 203.0.113.2 key NOMADE");
    expect(connect.ok && connect.request).toEqual({ kind: "vpn-connect", gateway: "203.0.113.2", keyId: "NOMADE" });
    expect(interpret(pc, "pc1", OPERATION_MODE, "vpn connect 203.0.113.2").ok).toBe(false);
    const disconnect = interpret(pc, "pc1", OPERATION_MODE, "vpn disconnect");
    expect(disconnect.ok && disconnect.request).toEqual({ kind: "vpn-disconnect" });
    const firewall = base().configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    const { remoteAccess: _remoteAccess, ...old } = firewall;
    const doc = base();
    const result = parseNfgValue({ ...doc, schemaVersion: 22, configurations: { ...doc.configurations, fw1: { ...doc.configurations["fw1"], firewall: old } } });
    expect(result.ok && result.document.configurations["fw1"]?.firewall?.remoteAccess).toBeNull();
  });
});
