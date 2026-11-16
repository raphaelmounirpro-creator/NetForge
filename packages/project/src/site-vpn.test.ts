import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { setCloudController, setCloudOrganization, setCloudSite, setCloudSiteVpn, setInterfaceIpv4 } from "./commands.js";
import { parseNfgValue } from "./io.js";
import type { NfgDocument } from "./schema.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

const codes = (result: { ok: boolean; errors?: Array<{ code: string; params?: Record<string, unknown> }> }) =>
  result.errors?.map((issue) => {
    const reason = issue.params?.["reason"];
    return `${issue.code}:${typeof reason === "string" ? reason : ""}`;
  });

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

/** Contrôleur, deux pare-feux (WAN ge2 adressée), sites Lyon et Paris. */
function base(): NfgDocument {
  let doc = projectWith(["cloud", "CLOUD-1"], ["fw1", "NG-100"], ["fw2", "NG-100"], ["pc1", "PC"]);
  doc = expectOk(setInterfaceIpv4(doc, { deviceId: "fw1", portId: "ge2", ipv4: { address: "203.0.113.2", prefixLength: 30 } }));
  doc = expectOk(setInterfaceIpv4(doc, { deviceId: "fw2", portId: "ge2", ipv4: { address: "198.51.100.2", prefixLength: 30 } }));
  doc = expectOk(setCloudOrganization(doc, { name: "Lycée Pasteur" }));
  doc = expectOk(setCloudController(doc, { deviceId: "cloud" }));
  doc = expectOk(setCloudSite(doc, { name: "Lyon", present: true }));
  return expectOk(setCloudSite(doc, { name: "Paris", present: true }));
}

const lyon = { firewall: "fw1", wan: "ge2", networks: [{ address: "192.168.10.0", prefixLength: 24 }] };

describe("VPN intersites automatique : participation des sites", () => {
  it("chaque site entre dans le maillage avec son pare-feu, son interface WAN et ses réseaux ; null l'en retire", () => {
    let doc = expectOk(setCloudSiteVpn(base(), { site: "Lyon", vpn: lyon }));
    doc = expectOk(setCloudSiteVpn(doc, { site: "Paris", vpn: { firewall: "fw2", wan: "ge2", networks: [{ address: "192.168.20.0", prefixLength: 24 }] } }));
    expect(doc.cloud?.sites.map((site) => site.vpn?.firewall ?? null)).toEqual(["fw1", "fw2"]);
    expect(validateDocument(doc)).toEqual([]);
    expect(expectOk(setCloudSiteVpn(doc, { site: "Paris", vpn: null })).cloud?.sites[1]?.vpn).toBeNull();
  });

  it("refuse : équipement qui n'est pas un pare-feu, WAN sans adresse, pare-feu partagé, réseau mal écrit", () => {
    const doc = expectOk(setCloudSiteVpn(base(), { site: "Lyon", vpn: lyon }));
    expect(codes(setCloudSiteVpn(doc, { site: "Paris", vpn: { ...lyon, firewall: "pc1" } }))).toEqual(["cloud.vpn-invalid:firewall"]);
    expect(codes(setCloudSiteVpn(doc, { site: "Paris", vpn: { ...lyon, firewall: "fw2", wan: "ge0" } }))).toEqual(["cloud.vpn-invalid:wan"]);
    expect(codes(setCloudSiteVpn(doc, { site: "Paris", vpn: lyon }))).toEqual(["cloud.vpn-invalid:shared"]);
    expect(codes(setCloudSiteVpn(doc, { site: "Paris", vpn: { ...lyon, firewall: "fw2", networks: [{ address: "192.168.20.1", prefixLength: 24 }] } }))).toEqual(["cloud.vpn-invalid:networks"]);
    expect(codes(setCloudSiteVpn(doc, { site: "Paris", vpn: { ...lyon, firewall: "fw2", networks: [] } }))).toEqual(["cloud.vpn-invalid:networks"]);
    expect(codes(setCloudSiteVpn(doc, { site: "Rome", vpn: lyon }))).toEqual(["cloud.unknown-site:"]);
  });

  it("console : pare-feu désigné par son nom, même document que les formulaires, configuration rejouable ; migration v32 → v33", () => {
    const byConsole = session(base(), "cloud", ["configure", "site Lyon vpn FW1 ge2 192.168.10.0/24,10.10.0.0/16", "end"]);
    const byForms = expectOk(setCloudSiteVpn(base(), { site: "Lyon", vpn: { ...lyon, networks: [...lyon.networks, { address: "10.10.0.0", prefixLength: 16 }] } }));
    expect(byConsole.cloud).toEqual(byForms.cloud);
    const config = configurationCommands(byConsole, "cloud");
    expect(config).toContain("site Lyon vpn FW1 ge2 192.168.10.0/24,10.10.0.0/16");
    const fresh = expectOk(setInterfaceIpv4(projectWith(["cloud", "CLOUD-1"], ["fw1", "NG-100"], ["fw2", "NG-100"], ["pc1", "PC"]), { deviceId: "fw1", portId: "ge2", ipv4: { address: "203.0.113.2", prefixLength: 30 } }));
    const replayed = session(fresh, "cloud", config);
    expect(replayed.cloud).toEqual(byConsole.cloud);
    expect(session(byConsole, "cloud", ["configure", "site Lyon vpn none", "end"]).cloud?.sites[0]?.vpn).toBeNull();
    const legacy = projectWith(["pc1", "PC"]);
    const old = { ...legacy, schemaVersion: 32, models: { catalog: 8 }, cloud: { organization: "Lycée", controller: null, sites: [{ name: "Lyon", ssids: [], template: null, map: null }], templates: [], users: [], policies: [], firmware: {}, operators: [], inventory: [] } };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document.cloud?.sites[0]?.vpn).toBeNull();
  });
});
