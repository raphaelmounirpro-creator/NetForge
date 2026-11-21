import { getModel, type DeviceModelId } from "./catalog.js";
import { error, type Issue } from "./issues.js";
import type { NfgDocument } from "./schema.js";

/**
 * Vue physique (v37) : lieux imbriqués (ville → bâtiment → étage → local),
 * baies des locaux et placement des équipements. Purement descriptive : le
 * réseau simulé et les longueurs des câbles n'en dépendent pas
 * (docs/protocols/cuivre.md).
 */
export const PLACE_KINDS = ["city", "building", "floor", "room"] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

/** Parent attendu de chaque type de lieu (null : à la racine). */
export const PLACE_PARENT: Readonly<Record<PlaceKind, PlaceKind | null>> = { city: null, building: "city", floor: "building", room: "floor" };

export const PHYSICAL_LIMITS = { maxPlaces: 200, maxRacks: 100, maxRackUnits: 52, maxNameLength: 40, defaultRackUnits: 42 } as const;

/** Nom d'un lieu ou d'une baie : 1 à 40 caractères imprimables, sans espace en tête ni en fin. */
export const PLACE_NAME_PATTERN = /^[^\p{Cc}\s](?:[^\p{Cc}]*[^\p{Cc}\s])?$/u;

/** Hauteur d'un modèle en unités de baie (U), ou null s'il ne se monte pas en baie (poste, prise, point d'accès…). */
export function rackUnitsOf(modelId: DeviceModelId): number | null {
  return getModel(modelId).rackUnits ?? null;
}

/** Unités occupées par un équipement placé en baie à partir de l'unité donnée (du bas vers le haut). */
export function occupiedUnits(modelId: DeviceModelId, unit: number): number[] {
  const height = rackUnitsOf(modelId) ?? 1;
  return Array.from({ length: height }, (_, index) => unit + index);
}

/**
 * Cohérence de la vue physique : parent de chaque lieu du bon type, noms
 * uniques entre lieux frères (et entre baies d'un même local), baie dans un
 * local, placement d'un équipement existant, montable en baie, dans la
 * hauteur de la baie et sans chevauchement.
 */
export function checkPhysical(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const { places, racks, placements } = doc.physical;
  const byId = new Map(places.map((place) => [place.id, place]));
  const names = new Set<string>();
  for (const place of places) {
    const parent = place.parent === null ? null : (byId.get(place.parent) ?? undefined);
    const expected = PLACE_PARENT[place.kind];
    if (parent === undefined || (parent === null ? expected !== null : parent.kind !== expected)) issues.push(error("physical.invalid-parent", { name: place.name, kind: place.kind }));
    const key = `${place.parent ?? ""}|${place.name.toLowerCase()}`;
    if (names.has(key)) issues.push(error("physical.duplicate-name", { name: place.name }));
    names.add(key);
  }
  const rackById = new Map(racks.map((rack) => [rack.id, rack]));
  for (const rack of racks) {
    if (byId.get(rack.room)?.kind !== "room") issues.push(error("physical.unknown-place", { name: rack.name }));
    const key = `rack|${rack.room}|${rack.name.toLowerCase()}`;
    if (names.has(key)) issues.push(error("physical.duplicate-name", { name: rack.name }));
    names.add(key);
  }
  const used = new Map<string, string>();
  for (const [deviceId, placement] of Object.entries(placements)) {
    const device = doc.topology.devices.find((item) => item.id === deviceId);
    if (!device) {
      issues.push(error("physical.unknown-device", { deviceId }));
      continue;
    }
    if ("room" in placement) {
      if (byId.get(placement.room)?.kind !== "room") issues.push(error("physical.unknown-place", { name: device.name }));
      continue;
    }
    const rack = rackById.get(placement.rack);
    if (!rack) {
      issues.push(error("physical.unknown-rack", { deviceName: device.name }));
      continue;
    }
    const height = rackUnitsOf(device.model);
    if (height === null) {
      issues.push(error("physical.not-rackable", { deviceName: device.name, model: device.model }));
      continue;
    }
    if (placement.unit + height - 1 > rack.units) issues.push(error("physical.unit-out-of-range", { deviceName: device.name, rackName: rack.name, units: rack.units }));
    const units = occupiedUnits(device.model, placement.unit);
    const clash = units.find((unit) => used.has(`${rack.id}|${String(unit)}`));
    if (clash !== undefined) issues.push(error("physical.overlap", { deviceName: device.name, otherDeviceName: used.get(`${rack.id}|${String(clash)}`) ?? "", rackName: rack.name, unit: clash }));
    for (const unit of units) used.set(`${rack.id}|${String(unit)}`, device.name);
  }
  return issues;
}
