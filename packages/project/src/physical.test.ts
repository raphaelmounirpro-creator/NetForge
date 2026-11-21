import { describe, expect, it } from "vitest";
import { rackUnitsOf } from "./physical.js";
import { addPlace, addRack, connectDevices, moveDevice, placeDevice, removeDevice, removePlace, renamePlace } from "./commands.js";
import { parseNfgValue } from "./io.js";
import type { CommandResult, NfgDocument } from "./index.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

/*
 * Vue physique (phase 12, tranche 4, format v37, catalogue 12) : Lyon › Siège ›
 * Étage 1 › Local technique, baie B1 de 42 U ; SW1 (S-24), PP1 (PP-24), PC1, OLT1.
 */
const codes = (result: CommandResult) => (result.ok ? [] : result.errors.map((issue) => issue.code));

function site(): NfgDocument {
  let doc = projectWith(["sw1", "S-24"], ["pp1", "PP-24"], ["pc1", "PC"], ["olt1", "OLT-16"]);
  doc = expectOk(addPlace(doc, { id: "lyon", kind: "city", name: "Lyon", parent: null }));
  doc = expectOk(addPlace(doc, { id: "siege", kind: "building", name: "Siège", parent: "lyon" }));
  doc = expectOk(addPlace(doc, { id: "e1", kind: "floor", name: "Étage 1", parent: "siege" }));
  doc = expectOk(addPlace(doc, { id: "lt", kind: "room", name: "Local technique", parent: "e1" }));
  return expectOk(addRack(doc, { id: "b1", name: "B1", room: "lt", units: 42 }));
}

describe("Vue physique : lieux, baies et placement", () => {
  it("ville › bâtiment › étage › local › baie ; équipements montables placés en baie, poste dans le local ; hauteurs du catalogue", () => {
    let doc = site();
    doc = expectOk(placeDevice(doc, { deviceId: "sw1", placement: { rack: "b1", unit: 1 } }));
    doc = expectOk(placeDevice(doc, { deviceId: "pp1", placement: { rack: "b1", unit: 2 } }));
    doc = expectOk(placeDevice(doc, { deviceId: "olt1", placement: { rack: "b1", unit: 3 } }));
    doc = expectOk(placeDevice(doc, { deviceId: "pc1", placement: { room: "lt" } }));
    expect(validateDocument(doc)).toEqual([]);
    expect(doc.physical.placements).toEqual({ sw1: { rack: "b1", unit: 1 }, pp1: { rack: "b1", unit: 2 }, olt1: { rack: "b1", unit: 3 }, pc1: { room: "lt" } });
    expect([rackUnitsOf("S-24"), rackUnitsOf("PP-24"), rackUnitsOf("OLT-16"), rackUnitsOf("PC"), rackUnitsOf("PM-2")]).toEqual([1, 1, 2, null, null]);
    // Retirer un équipement retire son placement ; placer à null le retire de la vue physique.
    expect(expectOk(removeDevice(doc, { deviceId: "sw1" })).physical.placements["sw1"]).toBeUndefined();
    expect(expectOk(placeDevice(doc, { deviceId: "pc1", placement: null })).physical.placements["pc1"]).toBeUndefined();
  });

  it("refus : parent du mauvais type, nom en double ou invalide, équipement non montable, chevauchement, dépassement de la baie, lieu non vide", () => {
    const doc = site();
    expect(codes(addPlace(doc, { id: "x", kind: "building", name: "Annexe", parent: null }))).toEqual(["physical.invalid-parent"]);
    expect(codes(addPlace(doc, { id: "x", kind: "floor", name: "Étage 2", parent: "lyon" }))).toEqual(["physical.invalid-parent"]);
    expect(codes(addPlace(doc, { id: "x", kind: "building", name: "siège", parent: "lyon" }))).toEqual(["physical.duplicate-name"]);
    expect(codes(addPlace(doc, { id: "x", kind: "city", name: " ", parent: null }))).toEqual(["physical.invalid-name"]);
    expect(codes(addRack(doc, { id: "b2", name: "B1", room: "lt", units: 42 }))).toEqual(["physical.duplicate-name"]);
    expect(codes(addRack(doc, { id: "b2", name: "B2", room: "e1", units: 42 }))).toEqual(["physical.unknown-place"]);
    expect(codes(addRack(doc, { id: "b2", name: "B2", room: "lt", units: 60 }))).toEqual(["physical.invalid-units"]);
    expect(codes(placeDevice(doc, { deviceId: "pc1", placement: { rack: "b1", unit: 5 } }))).toEqual(["physical.not-rackable"]);
    expect(codes(placeDevice(doc, { deviceId: "olt1", placement: { rack: "b1", unit: 42 } }))).toEqual(["physical.unit-out-of-range"]);
    expect(codes(placeDevice(doc, { deviceId: "sw1", placement: { rack: "b9", unit: 1 } }))).toEqual(["physical.unknown-rack"]);
    const placed = expectOk(placeDevice(doc, { deviceId: "olt1", placement: { rack: "b1", unit: 10 } }));
    expect(codes(placeDevice(placed, { deviceId: "sw1", placement: { rack: "b1", unit: 11 } }))).toEqual(["physical.overlap"]);
    expect(codes(removePlace(placed, { id: "b1" }))).toEqual(["physical.not-empty"]);
    expect(codes(removePlace(placed, { id: "e1" }))).toEqual(["physical.not-empty"]);
    expect(expectOk(renamePlace(placed, { id: "b1", name: "Baie 1" })).physical.racks[0]?.name).toBe("Baie 1");
    expect(expectOk(removePlace(doc, { id: "b1" })).physical.racks).toEqual([]);
  });

  it("la longueur d'un câble ne dépend ni de la position des symboles ni du placement physique", () => {
    let doc = site();
    doc = expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "sw1", bDeviceId: "pp1" }));
    const before = doc.topology.links[0]?.copper?.length;
    doc = expectOk(moveDevice(doc, { deviceId: "pp1", position: { x: 2000, y: 1500 } }));
    doc = expectOk(placeDevice(doc, { deviceId: "pp1", placement: { rack: "b1", unit: 40 } }));
    expect(doc.topology.links[0]?.copper?.length).toBe(before);
  });

  it("migration v36 → v37 : vue physique vide, catalogue 12 ; import d'un placement incohérent refusé", () => {
    const doc = projectWith(["sw1", "S-24"]);
    const { physical: _physical, ...old } = { ...doc, schemaVersion: 36, models: { catalog: 11 } };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document).toEqual(doc);
    const broken = parseNfgValue({ ...doc, physical: { places: [], racks: [], placements: { sw1: { room: "nulle-part" } } } });
    expect(broken.ok ? [] : broken.errors.map((issue) => issue.code)).toEqual(["physical.unknown-place"]);
  });
});
