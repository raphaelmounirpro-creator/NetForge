import { addDevice, addPlace, addRack, createProject, placeDevice, type CommandResult, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { placePath, placementText } from "./format";

function ok(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(result.errors.map((issue) => issue.code).join(", "));
  return result.document;
}

describe("vue physique : textes", () => {
  it("chemin d'un lieu ou d'une baie, placement en clair (unités occupées d'un équipement de 2 U)", () => {
    let doc = ok(createProject({ id: "p", name: "Site", now: "2026-11-21T00:00:00.000Z" }));
    doc = ok(addDevice(doc, { id: "olt1", model: "OLT-16", position: { x: 0, y: 0 } }));
    doc = ok(addDevice(doc, { id: "pc1", model: "PC", position: { x: 0, y: 0 } }));
    doc = ok(addPlace(doc, { id: "lyon", kind: "city", name: "Lyon", parent: null }));
    doc = ok(addPlace(doc, { id: "nro", kind: "building", name: "NRO", parent: "lyon" }));
    doc = ok(addPlace(doc, { id: "rdc", kind: "floor", name: "RDC", parent: "nro" }));
    doc = ok(addPlace(doc, { id: "salle", kind: "room", name: "Salle", parent: "rdc" }));
    doc = ok(addRack(doc, { id: "b1", name: "B1", room: "salle", units: 42 }));
    doc = ok(placeDevice(doc, { deviceId: "olt1", placement: { rack: "b1", unit: 10 } }));
    expect(placePath(doc, "b1")).toBe("Lyon › NRO › RDC › Salle › B1");
    expect(placePath(doc, "rdc")).toBe("Lyon › NRO › RDC");
    expect(placementText(doc, "olt1")).toBe("baie Lyon › NRO › RDC › Salle › B1, U10 à U11");
    expect(placementText(doc, "pc1")).toBe("non placé");
    doc = ok(placeDevice(doc, { deviceId: "pc1", placement: { room: "salle" } }));
    expect(placementText(doc, "pc1")).toBe("local Lyon › NRO › RDC › Salle");
  });
});
