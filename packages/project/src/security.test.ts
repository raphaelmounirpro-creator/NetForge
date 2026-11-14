import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { setFirewallPolicy, setFirewallProfile } from "./commands.js";
import type { FirewallPolicy } from "./firewall.js";
import { parseNfgValue } from "./io.js";
import type { NfgDocument } from "./schema.js";
import { ipsMatch, isAntivirusTestFile, parseWebUrl, requestedFile, siteOf } from "./security.js";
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
const strict = { categories: ["games" as const, "malicious" as const], applications: ["video" as const], ips: true, antivirus: true, tlsInspection: false };

describe("métadonnées simulées des profils de sécurité", () => {
  it("classe les sites fictifs et leurs sous-domaines ; un site inconnu est « non classé », navigation web", () => {
    expect([siteOf("jeu.example"), siteOf("WWW.Jeu.example"), siteOf("video.example"), siteOf("exemple.org"), siteOf("10.0.0.10")].map((site) => [site.category, site.application, site.known])).toEqual([
      ["games", "online-games", true],
      ["games", "online-games", true],
      ["entertainment", "video", true],
      ["unclassified", "web", false],
      ["unclassified", "web", false],
    ]);
    // Un nom qui finit seulement par le même texte n'est pas un sous-domaine.
    expect(siteOf("monjeu.example").known).toBe(false);
  });

  it("reconnaît les signatures IPS fictives dans le chemin, encodé ou non, casse ignorée", () => {
    expect([ipsMatch("/../../etc/passwd"), ipsMatch("/recherche?q=%3Cscript%3E"), ipsMatch("/liste?id=1 UNION SELECT mot"), ipsMatch("/index.html")].map((item) => item?.id ?? null)).toEqual(["NF-1001", "NF-1002", "NF-1003", null]);
  });

  it("reconnaît les noms du fichier de test de l'EICAR, et eux seuls", () => {
    expect(["eicar.com", "EICAR.COM.TXT", "eicar.com.zip", "eicar.com-2.zip", "eicar.exe", null].map((file) => isAntivirusTestFile(file))).toEqual([true, true, true, true, false, false]);
  });

  it("lit une URL http ou https : hôte, port par défaut ou donné, chemin, fichier demandé", () => {
    expect(parseWebUrl("http://www.jeu.example")).toEqual({ scheme: "http", host: "www.jeu.example", port: 80, path: "/" });
    expect(parseWebUrl("https://Stockage.example:8443/docs/eicar.com")).toEqual({ scheme: "https", host: "stockage.example", port: 8443, path: "/docs/eicar.com" });
    expect(["ftp://srv.lab/", "http://", "www.jeu.example", "http://srv.lab:70000/", "http://srv lab/"].map(parseWebUrl)).toEqual([null, null, null, null, null]);
    expect(["/", "/docs/", "/docs/eicar.com", "/page.html?x=1"].map(requestedFile)).toEqual(["index.html", "index.html", "eicar.com", "page.html"]);
  });
});

describe("profils de sécurité du pare-feu", () => {
  it("garde les catégories et applications dans l'ordre de référence ; refuse une catégorie inconnue, un profil utilisé", () => {
    let doc = expectOk(setFirewallProfile(base(), { deviceId: "fw1", name: "STRICT", value: { ...strict, categories: ["malicious", "games"] } }));
    expect(doc.configurations["fw1"]?.firewall?.profiles).toEqual([{ name: "STRICT", ...strict }]);
    expect(codes(setFirewallProfile(doc, { deviceId: "fw1", name: "BAD", value: { ...strict, categories: ["casino" as "games"] } }))).toEqual(["firewall.invalid-profile"]);
    expect(codes(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(1, { profile: "NOPE" }) }))).toEqual(["firewall.unknown-profile"]);
    doc = expectOk(setFirewallPolicy(doc, { deviceId: "fw1", policy: policy(1, { profile: "STRICT" }) }));
    expect(codes(setFirewallProfile(doc, { deviceId: "fw1", name: "STRICT", value: null }))).toEqual(["firewall.object-in-use"]);
  });

  it("console : même document que les formulaires, configuration rejouable", () => {
    const lines = ["configure", "security-profile STRICT block-categories games,malicious block-apps video ips antivirus", "security-profile TLS tls-inspection antivirus", "policy 1 from lan to wan src all dst all service ALL action accept nat interface profile STRICT", "end"];
    const byConsole = session(base(), "fw1", lines);
    let byForms = expectOk(setFirewallProfile(base(), { deviceId: "fw1", name: "STRICT", value: strict }));
    byForms = expectOk(setFirewallProfile(byForms, { deviceId: "fw1", name: "TLS", value: { categories: [], applications: [], ips: false, antivirus: true, tlsInspection: true } }));
    byForms = expectOk(setFirewallPolicy(byForms, { deviceId: "fw1", policy: policy(1, { sourceNat: "interface", profile: "STRICT" }) }));
    expect(byConsole.configurations).toEqual(byForms.configurations);
    expect(session(base(), "fw1", configurationCommands(byConsole, "fw1")).configurations).toEqual(byConsole.configurations);
  });

  it("migre un pare-feu version 19 : aucun profil, aucune politique inspectée", () => {
    const doc = expectOk(setFirewallPolicy(base(), { deviceId: "fw1", policy: policy(1) }));
    const firewall = doc.configurations["fw1"]?.firewall;
    if (!firewall) throw new Error("pare-feu attendu");
    const { profiles: _profiles, ...rest } = firewall;
    const old = { ...rest, policies: rest.policies.map(({ profile: _profile, ...item }) => item) };
    const result = parseNfgValue({ ...doc, schemaVersion: 19, configurations: { ...doc.configurations, fw1: { ...doc.configurations["fw1"], firewall: old } } });
    expect(result.ok && result.document.configurations["fw1"]?.firewall).toEqual(firewall);
  });
});
