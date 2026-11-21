import { describe, expect, it } from "vitest";
import { getModel, hasHostStack, poeDemandW } from "./catalog.js";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { connectDevices, setDefaultGateway, setInterfaceIpv4, setPbxExtension, setSipAccount } from "./commands.js";
import { parseNfgValue } from "./io.js";
import type { CommandResult, NfgDocument } from "./index.js";
import { compareExtensions } from "./telephony.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

/* Téléphonie sur IP (phase 13, tranche 3, format v41, catalogue 16). */
const codes = (result: CommandResult) => (result.ok ? [] : result.errors.map((issue) => issue.code));

/** SW1 (SC-24P, source PoE) ; IPBX1 10.0.10.1 ; TELIP1 et TELIP2 dans le même réseau. */
function voip(): NfgDocument {
  let doc = projectWith(["sw1", "SC-24P"], ["ipbx1", "IPBX-1"], ["telip1", "TEL-IP"], ["telip2", "TEL-IP"]);
  for (const [index, id] of ["ipbx1", "telip1", "telip2"].entries()) {
    doc = expectOk(connectDevices(doc, { linkId: `l${String(index + 1)}`, aDeviceId: "sw1", bDeviceId: id }));
    doc = expectOk(setInterfaceIpv4(doc, { deviceId: id, portId: "eth0", ipv4: { address: `10.0.10.${String(index + 1)}`, prefixLength: 24 } }));
  }
  return expectOk(setDefaultGateway(doc, { deviceId: "telip1", gateway: "10.0.10.254" }));
}

describe("Téléphonie sur IP : modèles, comptes, extensions", () => {
  it("téléphone IP alimenté en PoE (classe 2, 7 W) et IPBX : pile IP d'hôte, un port RJ45", () => {
    expect([getModel("TEL-IP").kind, poeDemandW("TEL-IP"), hasHostStack("TEL-IP")]).toEqual(["ip-phone", 7, true]);
    expect([getModel("IPBX-1").kind, poeDemandW("IPBX-1"), hasHostStack("IPBX-1"), getModel("IPBX-1").rackUnits]).toEqual(["ipbx", null, true, 1]);
    expect(validateDocument(voip())).toEqual([]);
  });

  it("compte SIP d'un téléphone : adresse d'hôte du serveur et extension de 2 à 6 chiffres ; refus expliqués", () => {
    let doc = expectOk(setSipAccount(voip(), { deviceId: "telip1", account: { server: " 10.0.10.1 ", extension: "201" } }));
    expect(doc.configurations["telip1"]?.sip).toEqual({ server: "10.0.10.1", extension: "201" });
    expect(codes(setSipAccount(doc, { deviceId: "telip1", account: { server: "224.0.0.1", extension: "201" } }))).toEqual(["sip.invalid-server"]);
    expect(codes(setSipAccount(doc, { deviceId: "telip1", account: { server: "10.0.10.1", extension: "0201" } }))).toEqual(["sip.invalid-extension"]);
    expect(codes(setSipAccount(doc, { deviceId: "telip1", account: { server: "10.0.10.1", extension: "1" } }))).toEqual(["sip.invalid-extension"]);
    expect(codes(setSipAccount(doc, { deviceId: "ipbx1", account: { server: "10.0.10.1", extension: "201" } }))).toEqual(["sip.not-supported"]);
    // Deux téléphones sur la même extension du même serveur : refusé.
    expect(codes(setSipAccount(doc, { deviceId: "telip2", account: { server: "10.0.10.1", extension: "201" } }))).toEqual(["sip.duplicate-extension"]);
    doc = expectOk(setSipAccount(doc, { deviceId: "telip1", account: null }));
    expect(doc.configurations["telip1"]?.sip).toBeNull();
  });

  it("extensions d'un IPBX : ordre numérique, sans doublon, ajout et retrait ; seulement sur un IPBX", () => {
    let doc = voip();
    for (const extension of ["202", "99", "201", "202"]) doc = expectOk(setPbxExtension(doc, { deviceId: "ipbx1", extension, present: true }));
    expect(doc.configurations["ipbx1"]?.pbxExtensions).toEqual(["99", "201", "202"]);
    doc = expectOk(setPbxExtension(doc, { deviceId: "ipbx1", extension: "99", present: false }));
    expect(doc.configurations["ipbx1"]?.pbxExtensions).toEqual(["201", "202"]);
    expect(codes(setPbxExtension(doc, { deviceId: "telip1", extension: "201", present: true }))).toEqual(["pbx.not-supported"]);
    expect(codes(setPbxExtension(doc, { deviceId: "ipbx1", extension: "abc", present: true }))).toEqual(["sip.invalid-extension"]);
    expect(["99", "201", "1000"].sort(compareExtensions)).toEqual(["99", "201", "1000"]);
  });

  it("import : extensions mal ordonnées, compte sur un autre équipement ou serveur multicast refusés", () => {
    const doc = voip();
    const withConfig = (id: string, change: Record<string, unknown>) => parseNfgValue({ ...doc, configurations: { ...doc.configurations, [id]: { ...doc.configurations[id], ...change } } });
    const errors = (result: ReturnType<typeof parseNfgValue>) => (result.ok ? [] : result.errors.map((issue) => issue.code));
    expect(errors(withConfig("ipbx1", { pbxExtensions: ["202", "201"] }))).toEqual(["import.schema"]);
    expect(errors(withConfig("ipbx1", { sip: { server: "10.0.10.1", extension: "201" } }))).toEqual(["sip.not-supported"]);
    expect(errors(withConfig("telip1", { pbxExtensions: ["201"] }))).toEqual(["pbx.not-supported"]);
    expect(errors(withConfig("telip1", { sip: { server: "239.1.1.1", extension: "201" } }))).toEqual(["sip.invalid-server"]);
  });

  it("console : « sip server », « extension add », « ipconfig set » = mêmes commandes que les formulaires ; « show config » rejoué", () => {
    let doc = expectOk(setSipAccount(voip(), { deviceId: "telip1", account: { server: "10.0.10.1", extension: "201" } }));
    doc = expectOk(setPbxExtension(doc, { deviceId: "ipbx1", extension: "201", present: true }));
    doc = expectOk(setPbxExtension(doc, { deviceId: "ipbx1", extension: "202", present: true }));
    expect(configurationCommands(doc, "telip1")).toEqual(["ipconfig set 10.0.10.2 255.255.255.0 10.0.10.254", "configure", "hostname TELIP1", "sip server 10.0.10.1 extension 201", "end"]);
    expect(configurationCommands(doc, "ipbx1")).toEqual(["ipconfig set 10.0.10.1 255.255.255.0", "configure", "hostname IPBX1", "extension add 201", "extension add 202", "end"]);
    for (const id of ["telip1", "ipbx1"]) {
      let replayed = projectWith(["sw1", "SC-24P"], ["ipbx1", "IPBX-1"], ["telip1", "TEL-IP"], ["telip2", "TEL-IP"]);
      let mode: CliMode = OPERATION_MODE;
      for (const line of configurationCommands(doc, id)) {
        const result = interpret(replayed, id, mode, line);
        if (!result.ok) throw new Error(line);
        mode = result.mode;
        if (result.edit) replayed = expectOk(result.edit(replayed));
      }
      expect(replayed.configurations[id]).toEqual(doc.configurations[id]);
    }
    const requests = ["show sip", "off-hook", "dial 202", "on-hook"].map((line) => {
      const result = interpret(doc, "telip1", OPERATION_MODE, line);
      return result.ok ? result.request : null;
    });
    expect(requests).toEqual([{ kind: "show-sip" }, { kind: "phone", action: "off-hook" }, { kind: "phone", action: "dial", number: "202" }, { kind: "phone", action: "on-hook" }]);
    const wrong = interpret(doc, "telip1", { kind: "config" }, "sip server 10.0.10.1 ext 201");
    expect(wrong.ok ? null : wrong.error?.code).toBe("cli.unexpected-argument");
  });

  it("migration v40 → v41 : ni compte SIP ni extension, catalogue 16", () => {
    const doc = voip();
    const old = {
      ...doc,
      schemaVersion: 40,
      models: { catalog: 15 },
      configurations: Object.fromEntries(Object.entries(doc.configurations).map(([id, { sip: _sip, pbxExtensions: _extensions, ...config }]) => [id, config])),
    };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document).toEqual(doc);
  });
});
