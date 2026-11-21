import { occupiedUnits, placeDevice, rackUnitsOf, type NfgDocument, type Placement } from "@netforge/project";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { SelectField } from "../../components/ui/SelectField";
import { TextField } from "../../components/ui/TextField";
import { compareNames, fill, formatIssue, messages } from "../../i18n";
import { useLabStore, type OpenProject } from "../lab/store";
import { placePath, placementText } from "./format";

const t = messages.physical;

/** Plus basse unité libre d'une baie où l'équipement tient, ou 1. */
function lowestFreeUnit(doc: NfgDocument, rackId: string, deviceId: string): number {
  const rack = doc.physical.racks.find((item) => item.id === rackId);
  const device = doc.topology.devices.find((item) => item.id === deviceId);
  if (!rack || !device) return 1;
  const used = new Set(
    doc.topology.devices.flatMap((other) => {
      const placement = doc.physical.placements[other.id];
      return other.id !== deviceId && placement && "rack" in placement && placement.rack === rackId ? occupiedUnits(other.model, placement.unit) : [];
    }),
  );
  const height = rackUnitsOf(device.model) ?? 1;
  for (let unit = 1; unit + height - 1 <= rack.units; unit += 1) {
    if (occupiedUnits(device.model, unit).every((value) => !used.has(value))) return unit;
  }
  return 1;
}

/** Panneau droit de la vue Physique : placer un équipement en baie ou dans un local, équipements non placés. */
export function PlacementPanel({ projectId, project }: { projectId: string; project: OpenProject }) {
  const doc = project.document;
  const editable = project.access === "editor";
  const devices = [...doc.topology.devices].sort((a, b) => compareNames(a.name, b.name));
  const selection = project.selection?.kind === "device" ? project.selection.id : null;
  const [chosen, setChosen] = useState<string | null>(null);
  const deviceId = chosen ?? selection ?? devices[0]?.id ?? "";
  const device = doc.topology.devices.find((item) => item.id === deviceId);
  const rackable = device ? rackUnitsOf(device.model) !== null : false;
  // Destination choisie pour l'équipement affiché ; à défaut, son placement actuel (« Placer » ne le déplace pas par mégarde).
  const [target, setTarget] = useState<{ deviceId: string; value: string } | null>(null);
  const current = doc.physical.placements[deviceId];
  const currentValue = current === undefined ? "" : "rack" in current ? `rack:${current.rack}` : `room:${current.room}`;
  const [unit, setUnit] = useState("");
  const [error, setError] = useState<string | null>(null);
  const targets = [
    { value: "", label: t.targetNone },
    ...(rackable ? doc.physical.racks.map((rack) => ({ value: `rack:${rack.id}`, label: fill(t.targetRack, { path: placePath(doc, rack.id) }) })) : []),
    ...doc.physical.places.filter((place) => place.kind === "room").map((room) => ({ value: `room:${room.id}`, label: fill(t.targetRoom, { path: placePath(doc, room.id) }) })),
  ];
  const wanted = target?.deviceId === deviceId ? target.value : currentValue;
  const chosenTarget = targets.some((item) => item.value === wanted) ? wanted : "";
  const rackId = chosenTarget.startsWith("rack:") ? chosenTarget.slice(5) : null;
  const unplaced = devices.filter((item) => doc.physical.placements[item.id] === undefined);

  const submit = () => {
    let placement: Placement | null = null;
    if (rackId !== null) {
      const value = unit.trim() === "" ? lowestFreeUnit(doc, rackId, deviceId) : Number(unit);
      if (!Number.isInteger(value) || value < 1) {
        setError(t.invalidUnit);
        return;
      }
      placement = { rack: rackId, unit: value };
    } else if (chosenTarget.startsWith("room:")) placement = { room: chosenTarget.slice(5) };
    const result = useLabStore.getState().apply(projectId, (current) => placeDevice(current, { deviceId, placement }));
    setError(!result ? t.readonly : result.ok ? null : result.errors.map(formatIssue).join(" "));
    if (result?.ok) setUnit("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-4">
      <form
        noValidate
        aria-label={t.placeTitle}
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <h2 className="text-sm font-semibold text-text">{t.placeTitle}</h2>
        <SelectField
          label={t.placeDevice}
          value={deviceId}
          disabled={!editable}
          options={devices.map((item) => ({ value: item.id, label: `${item.name} · ${item.model}` }))}
          onChange={(event) => {
            setChosen(event.target.value);
            setUnit("");
            setError(null);
          }}
        />
        {device && <p className="text-xs text-text-muted">{fill(t.current, { placement: placementText(doc, device.id) })}</p>}
        {device && !rackable && <p className="text-xs text-text-muted">{t.notRackable}</p>}
        <SelectField
          label={t.placeTarget}
          value={chosenTarget}
          disabled={!editable}
          options={targets}
          onChange={(event) => {
            setTarget({ deviceId, value: event.target.value });
            setError(null);
          }}
        />
        {rackId !== null && (
          <TextField
            label={t.placeUnit}
            inputMode="numeric"
            placeholder={String(lowestFreeUnit(doc, rackId, deviceId))}
            value={unit}
            disabled={!editable}
            onChange={(event) => {
              setUnit(event.target.value);
            }}
          />
        )}
        <Button type="submit" size="sm" disabled={!editable || !device}>
          {t.placeSubmit}
        </Button>
        {error && (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}
      </form>
      <section className="flex flex-col gap-1">
        <h3 className="text-xs font-semibold text-text">{t.unplacedTitle}</h3>
        {unplaced.length === 0 ? (
          <p className="text-xs text-text-muted">{t.allPlaced}</p>
        ) : (
          <p className="text-xs text-text">{unplaced.map((item) => item.name).join(", ")}</p>
        )}
      </section>
    </div>
  );
}
