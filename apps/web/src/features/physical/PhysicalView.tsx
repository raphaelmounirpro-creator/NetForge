import { occupiedUnits, rackUnitsOf, type NfgDocument, type Rack } from "@netforge/project";
import { fill, messages } from "../../i18n";
import { portText } from "../../i18n/cabling";
import { formatMeters } from "../../i18n/copper";
import type { OpenProject } from "../lab/store";
import { placePath } from "./format";
import { usePhysicalSelection } from "./store";

const t = messages.physical;
const cell = "border-b border-border px-2 py-1 text-left align-top";

/** Équipements placés dans une baie, par unité basse. */
function rackContents(doc: NfgDocument, rack: Rack) {
  return doc.topology.devices.flatMap((device) => {
    const placement = doc.physical.placements[device.id];
    if (!placement || !("rack" in placement) || placement.rack !== rack.id) return [];
    return [{ device, units: occupiedUnits(device.model, placement.unit) }];
  });
}

/** Élévation de la baie : unités du haut vers le bas, chaque équipement sur sa hauteur. */
function RackElevation({ doc, rack }: { doc: NfgDocument; rack: Rack }) {
  const contents = rackContents(doc, rack);
  const topOf = new Map(contents.map((item) => [item.units[item.units.length - 1] ?? 0, item]));
  const covered = new Set(contents.flatMap((item) => item.units.slice(0, -1)));
  // Du haut vers le bas ; les unités libres consécutives sont regroupées sur une ligne.
  const rows: { top: number; bottom: number }[] = [];
  for (let unit = rack.units; unit >= 1; unit -= 1) {
    const free = !topOf.has(unit) && !covered.has(unit);
    const last = rows[rows.length - 1];
    if (free && last && last.bottom === unit + 1 && !topOf.has(last.top) && !covered.has(last.top)) last.bottom = unit;
    else rows.push({ top: unit, bottom: unit });
  }
  return (
    <table className="w-full max-w-xl border-collapse text-sm">
      <caption className="mb-1 text-left text-sm font-semibold text-text">{fill(t.elevation, { name: rack.name })}</caption>
      <thead>
        <tr className="text-xs text-text-muted">
          <th scope="col" className={`${cell} w-28 whitespace-nowrap`}>
            {t.unitColumn}
          </th>
          <th scope="col" className={cell}>
            {t.contentColumn}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ top: unit, bottom }) => {
          const item = topOf.get(unit);
          return (
            <tr key={unit}>
              <th scope="row" className={`${cell} font-mono text-xs font-normal whitespace-nowrap text-text-muted`}>
                {bottom === unit ? fill(t.unit, { unit }) : fill(t.unitRange, { top: unit, bottom })}
              </th>
              {item ? (
                <td rowSpan={item.units.length} className={`${cell} border-l-4 border-l-accent-text bg-surface-raised font-medium text-text`}>
                  {fill(t.device, { name: item.device.name, model: item.device.model })}
                </td>
              ) : covered.has(unit) ? null : (
                <td className={`${cell} text-xs text-text-muted`}>{bottom === unit ? t.free : fill(t.freeRange, { count: unit - bottom + 1 })}</td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Brassage de la baie : câbles d'un équipement de la baie, avec étiquette et longueur saisie. */
function RackCabling({ doc, rack }: { doc: NfgDocument; rack: Rack }) {
  const inside = new Set(rackContents(doc, rack).map((item) => item.device.id));
  const links = doc.topology.links.filter((link) => link.endpoints.some((end) => inside.has(end.deviceId)));
  return (
    <section className="flex max-w-3xl flex-col gap-1">
      <h3 className="text-sm font-semibold text-text">{t.cablingTitle}</h3>
      <p className="text-xs text-text-muted">{t.cablingHint}</p>
      {links.length === 0 ? (
        <p className="text-sm text-text-muted">{t.noCabling}</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-xs text-text-muted">
              <th scope="col" className={cell}>
                {t.columns.cable}
              </th>
              <th scope="col" className={cell}>
                {t.columns.label}
              </th>
              <th scope="col" className={cell}>
                {t.columns.medium}
              </th>
              <th scope="col" className={cell}>
                {t.columns.length}
              </th>
            </tr>
          </thead>
          <tbody>
            {links.map((link) => (
              <tr key={link.id}>
                <th scope="row" className={`${cell} font-normal text-text`}>
                  {portText(doc, link.endpoints[0])} ↔ {portText(doc, link.endpoints[1])}
                </th>
                <td className={`${cell} text-text`}>{link.label ?? t.noLabel}</td>
                <td className={`${cell} text-text`}>
                  {link.copper ? fill(t.copper, { category: link.copper.category, shielding: link.copper.shielding }) : link.fiber ? fill(t.fiber, { type: link.fiber.type }) : t.noLabel}
                </td>
                <td className={`${cell} font-mono text-text`}>{formatMeters((link.copper ?? link.fiber)?.length ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Vue Physique : contenu de la baie ou du local choisi. */
export function PhysicalView({ projectId, project }: { projectId: string; project: OpenProject }) {
  const doc = project.document;
  const selected = usePhysicalSelection(projectId);
  const rack = doc.physical.racks.find((item) => item.id === selected);
  const room = doc.physical.places.find((item) => item.id === selected && item.kind === "room");
  const unplaced = doc.topology.devices.filter((device) => doc.physical.placements[device.id] === undefined).length;
  return (
    <div className="h-full overflow-y-auto p-6">
      {rack ? (
        <div className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-semibold text-text">{fill(t.rackTitle, { name: rack.name })}</h2>
            <p className="text-xs text-text-muted">{placePath(doc, rack.id)}</p>
          </div>
          <RackElevation doc={doc} rack={rack} />
          <RackCabling doc={doc} rack={rack} />
        </div>
      ) : room ? (
        <div className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-semibold text-text">{fill(t.roomTitle, { name: room.name })}</h2>
            <p className="text-xs text-text-muted">{placePath(doc, room.id)}</p>
          </div>
          <section className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold text-text">{t.roomRacks}</h3>
            {doc.physical.racks.filter((item) => item.room === room.id).length === 0 ? (
              <p className="text-sm text-text-muted">{t.noRacks}</p>
            ) : (
              <ul className="flex flex-col gap-1 text-sm text-text">
                {doc.physical.racks
                  .filter((item) => item.room === room.id)
                  .map((item) => (
                    <li key={item.id}>
                      {fill(t.rackItem, { name: item.name, units: item.units })} ·{" "}
                      {fill(t.occupancy, { used: rackContents(doc, item).reduce((sum, entry) => sum + (rackUnitsOf(entry.device.model) ?? 1), 0), units: item.units })}
                    </li>
                  ))}
              </ul>
            )}
          </section>
          <section className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold text-text">{t.roomDevices}</h3>
            {(() => {
              const devices = doc.topology.devices.filter((device) => {
                const placement = doc.physical.placements[device.id];
                return placement !== undefined && "room" in placement && placement.room === room.id;
              });
              return devices.length === 0 ? (
                <p className="text-sm text-text-muted">{t.noRoomDevices}</p>
              ) : (
                <ul className="flex flex-col gap-1 text-sm text-text">
                  {devices.map((device) => (
                    <li key={device.id}>{fill(t.device, { name: device.name, model: device.model })}</li>
                  ))}
                </ul>
              );
            })()}
          </section>
        </div>
      ) : (
        <div className="flex flex-col gap-2 text-sm text-text-muted">
          <p>{t.nothingSelected}</p>
          <p>{fill(t.unplacedCount, { count: unplaced })}</p>
        </div>
      )}
    </div>
  );
}
