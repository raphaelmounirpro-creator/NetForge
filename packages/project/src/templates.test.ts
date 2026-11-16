import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { siteSsids } from "./cloud.js";
import { setCloudController, setCloudOrganization, setCloudSite, setCloudSiteMap, setCloudSiteTemplate, setCloudSsid, setCloudTemplate } from "./commands.js";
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

/** Organisation avec deux sites, Lyon et Paris. */
function base(): NfgDocument {
  let doc = expectOk(setCloudOrganization(projectWith(["cloud", "CLOUD-1"]), { name: "Lycée Pasteur" }));
  doc = expectOk(setCloudController(doc, { deviceId: "cloud" }));
  doc = expectOk(setCloudSite(doc, { name: "Lyon", present: true }));
  return expectOk(setCloudSite(doc, { name: "Paris", present: true }));
}

const eleves = { security: "wpa2-psk", passphrase: "phrase-eleves", vlan: 20, captivePortal: false };

describe("Modèles de configuration", () => {
  it("un modèle porte des SSID ; deux sites liés en reprennent les SSID, un site détaché retrouve les siens", () => {
    let doc = expectOk(setCloudTemplate(base(), { name: "Lycee", present: true }));
    doc = expectOk(setCloudSsid(doc, { site: "Lycee", name: "Eleves", value: eleves }));
    doc = expectOk(setCloudSsid(doc, { site: "Paris", name: "Local", value: { ...eleves, vlan: 30 } }));
    doc = expectOk(setCloudSiteTemplate(doc, { site: "Lyon", template: "Lycee" }));
    doc = expectOk(setCloudSiteTemplate(doc, { site: "Paris", template: "Lycee" }));
    const cloud = doc.cloud;
    if (!cloud) throw new Error("Cloud Manager attendu");
    expect(siteSsids(cloud, "Lyon").map((ssid) => ssid.name)).toEqual(["Eleves"]);
    expect(siteSsids(cloud, "Paris").map((ssid) => ssid.name)).toEqual(["Eleves"]);
    expect(validateDocument(doc)).toEqual([]);
    const detached = expectOk(setCloudSiteTemplate(doc, { site: "Paris", template: null }));
    expect(detached.cloud && siteSsids(detached.cloud, "Paris").map((ssid) => ssid.name)).toEqual(["Local"]);
    expect(codes(setCloudTemplate(doc, { name: "Lycee", present: false }))).toEqual(["template.in-use"]);
  });

  it("refuse : nom invalide ou déjà pris par un site, modèle inconnu, position hors de la carte", () => {
    const doc = base();
    expect(codes(setCloudTemplate(doc, { name: "1modele", present: true }))).toEqual(["template.invalid"]);
    expect(codes(setCloudTemplate(doc, { name: "Lyon", present: true }))).toEqual(["cloud.duplicate-site"]);
    expect(codes(setCloudSiteTemplate(doc, { site: "Lyon", template: "Absent" }))).toEqual(["template.unknown"]);
    expect(codes(setCloudTemplate(doc, { name: "Absent", present: false }))).toEqual(["template.unknown"]);
    expect(codes(setCloudSiteMap(doc, { site: "Lyon", position: { x: 101, y: 10 } }))).toEqual(["cloud.invalid-position"]);
    expect(codes(setCloudSiteMap(doc, { site: "Lyon", position: { x: 2.5, y: 10 } }))).toEqual(["cloud.invalid-position"]);
    expect(expectOk(setCloudSiteMap(doc, { site: "Lyon", position: { x: 30, y: 70 } })).cloud?.sites[0]?.map).toEqual({ x: 30, y: 70 });
  });

  it("console : même document que les formulaires, configuration rejouable (modèles avant les sites) ; migration v31 → v32", () => {
    const lines = ["configure", "template Lycee", "ssid Lycee Eleves wpa2 phrase-eleves vlan 20", "site Lyon template Lycee", "site Paris map 70 30", "end"];
    const byConsole = session(base(), "cloud", lines);
    let byForms = expectOk(setCloudTemplate(base(), { name: "Lycee", present: true }));
    byForms = expectOk(setCloudSsid(byForms, { site: "Lycee", name: "Eleves", value: eleves }));
    byForms = expectOk(setCloudSiteTemplate(byForms, { site: "Lyon", template: "Lycee" }));
    byForms = expectOk(setCloudSiteMap(byForms, { site: "Paris", position: { x: 70, y: 30 } }));
    expect(byConsole.cloud).toEqual(byForms.cloud);
    const config = configurationCommands(byConsole, "cloud");
    expect(config.indexOf("template Lycee")).toBeLessThan(config.indexOf("site Lyon template Lycee"));
    const replayed = session(projectWith(["cloud", "CLOUD-1"]), "cloud", config);
    expect(replayed.cloud).toEqual(byConsole.cloud);
    const detach = session(byConsole, "cloud", ["configure", "site Lyon template none", "site Paris map none", "end"]);
    expect(detach.cloud?.sites.map((site) => [site.template, site.map])).toEqual([
      [null, null],
      [null, null],
    ]);
    const legacy = projectWith(["pc1", "PC"]);
    const old = { ...legacy, schemaVersion: 31, models: { catalog: 8 }, cloud: { organization: "Lycée", controller: null, sites: [{ name: "Lyon", ssids: [] }], users: [], policies: [], firmware: {}, operators: [], inventory: [] } };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && [migrated.document.cloud?.templates, migrated.document.cloud?.sites]).toEqual([[], [{ name: "Lyon", ssids: [], template: null, map: null, vpn: null }]]);
  });
});
