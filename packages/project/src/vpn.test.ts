import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { setFirewallZone, setInterfaceIpv4, setVpnTunnel } from "./commands.js";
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
