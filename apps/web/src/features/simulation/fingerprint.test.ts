import { dslScenario, ftthScenario, lanScenario, moduleScenario, wifiScenario } from "@netforge/engine";
import { addDevice, addFault, connectPorts, setCloudSite, setFiber, type CommandResult, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { networkFingerprint } from "./fingerprint";

function ok(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(result.errors.map((issue) => issue.code).join(", "));
  return result.document;
}

describe("empreinte du réseau simulé", () => {
  it("ignore le réseau optique : ajout d'équipements FTTH, réglage d'une fibre, panne", () => {
    const lan = lanScenario();
    let mixed = ok(addDevice(lan, { id: "olt1", model: "OLT-16", position: { x: 0, y: 0 } }));
    mixed = ok(addDevice(mixed, { id: "ont1", model: "ONT-1G", position: { x: 50, y: 0 } }));
    mixed = ok(connectPorts(mixed, { linkId: "f1", a: { deviceId: "olt1", portId: "pon1" }, b: { deviceId: "ont1", portId: "pon" } }));
    mixed = ok(setFiber(mixed, { linkId: "f1", fiber: { length: 900, type: "G.652.D", cable: "distribution" } }));
    mixed = ok(addFault(mixed, { id: "p1", kind: "cut", target: { kind: "link", linkId: "f1" }, extraLoss: null }));
    expect(networkFingerprint(mixed)).toBe(networkFingerprint(lan));
  });

  it("change avec un défaut de câble cuivre (couche physique), pas avec une panne optique", () => {
    const lan = lanScenario();
    const faulty = ok(addFault(lan, { id: "d1", kind: "pair-open", target: { kind: "link", linkId: "l1" }, extraLoss: null, pair: "brown", positionM: 1 }));
    expect(networkFingerprint(faulty)).not.toBe(networkFingerprint(lan));
  });

  it("change avec la fibre d'un lien Ethernet optique entre deux modules", () => {
    const modules = moduleScenario();
    const changed = ok(setFiber(modules, { linkId: "l2", fiber: { length: 300, type: "OM4", cable: "short" } }));
    expect(networkFingerprint(changed)).not.toBe(networkFingerprint(modules));
  });

  it("change avec une ligne téléphonique coupée", () => {
    const line = dslScenario();
    const cut = ok(addFault(line, { id: "c1", kind: "line-cut", target: { kind: "link", linkId: "l2" }, extraLoss: null, positionM: 100 }));
    expect(networkFingerprint(cut)).not.toBe(networkFingerprint(line));
  });

  it("change dès qu'un équipement IP est ajouté", () => {
    const lan = lanScenario();
    const more = ok(addDevice(lan, { id: "pc9", model: "PC", position: { x: 0, y: 0 } }));
    expect(networkFingerprint(more)).not.toBe(networkFingerprint(lan));
  });

  it("change avec le Cloud Manager et la position d'un point d'accès ou d'un portable, pas avec celle d'un autre équipement", () => {
    const wifi = wifiScenario();
    const moved = (id: string): NfgDocument => ({ ...wifi, layout: { ...wifi.layout, devices: { ...wifi.layout.devices, [id]: { x: 999, y: 999 } } } });
    expect(networkFingerprint(ok(setCloudSite(wifi, { name: "Paris", present: true })))).not.toBe(networkFingerprint(wifi));
    expect(networkFingerprint(moved("ap1"))).not.toBe(networkFingerprint(wifi));
    expect(networkFingerprint(moved("lap1"))).not.toBe(networkFingerprint(wifi));
    expect(networkFingerprint(moved("r1"))).toBe(networkFingerprint(wifi));
  });

  it("est identique pour deux réseaux FTTH différents (aucun équipement simulé)", () => {
    expect(networkFingerprint(ftthScenario())).toBe(networkFingerprint(ftthScenario({ dirtyPto3: true })));
  });
});
