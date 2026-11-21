import { occupiedUnits, type NfgDocument, type Placement } from "@netforge/project";
import { fill, messages } from "../../i18n";

const t = messages.physical;

/** Chemin d'un lieu ou d'une baie : « Lyon › Siège › Étage 1 › Local technique ». */
export function placePath(doc: NfgDocument, id: string): string {
  const parts: string[] = [];
  const rack = doc.physical.racks.find((item) => item.id === id);
  let current: string | null = rack ? rack.room : id;
  const seen = new Set<string>();
  while (current !== null && !seen.has(current)) {
    seen.add(current);
    const place = doc.physical.places.find((item) => item.id === current);
    if (!place) break;
    parts.unshift(place.name);
    current = place.parent;
  }
  if (rack) parts.push(rack.name);
  return parts.join(t.pathSeparator);
}

/** Placement d'un équipement en clair : « baie B1, U1 à U2 », « local Local technique », « non placé ». */
export function placementText(doc: NfgDocument, deviceId: string): string {
  const placement: Placement | undefined = doc.physical.placements[deviceId];
  const device = doc.topology.devices.find((item) => item.id === deviceId);
  if (!placement || !device) return t.notPlaced;
  if ("room" in placement) return fill(t.placedRoom, { room: placePath(doc, placement.room) });
  const units = occupiedUnits(device.model, placement.unit);
  return fill(t.placedRack, { rack: placePath(doc, placement.rack), unit: placement.unit, top: units[units.length - 1] ?? placement.unit });
}
