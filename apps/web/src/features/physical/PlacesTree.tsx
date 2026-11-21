import { addPlace, addRack, PHYSICAL_LIMITS, removePlace, type NfgDocument, type Place, type PlaceKind } from "@netforge/project";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { fill, formatIssue, messages } from "../../i18n";
import { newEntityId } from "../lab/actions";
import { useLabStore, type OpenProject } from "../lab/store";
import { usePhysicalSelection, usePhysicalStore } from "./store";

const t = messages.physical;
const CHILD: Readonly<Record<PlaceKind, PlaceKind | null>> = { city: "building", building: "floor", floor: "room", room: null };

const itemClass = (active: boolean) =>
  `w-full rounded-sm border px-2 py-1 text-left text-sm text-text transition-colors duration-(--duration-fast) ${active ? "border-accent-text bg-surface-raised" : "border-transparent hover:border-border"}`;

/** Un lieu, ses lieux enfants et, pour un local, ses baies. */
function PlaceNode({ projectId, doc, place, selected }: { projectId: string; doc: NfgDocument; place: Place; selected: string | null }) {
  const children = doc.physical.places.filter((item) => item.parent === place.id);
  const racks = place.kind === "room" ? doc.physical.racks.filter((rack) => rack.room === place.id) : [];
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected === place.id}
        aria-label={fill(t.select, { kind: t.kinds[place.kind], name: place.name })}
        className={itemClass(selected === place.id)}
        onClick={() => {
          usePhysicalStore.getState().select(projectId, place.id);
        }}
      >
        <span className="text-xs text-text-muted">{t.kinds[place.kind]} </span>
        {place.name}
      </button>
      {(children.length > 0 || racks.length > 0) && (
        <ul className="ml-3 flex flex-col gap-0.5 border-l border-border pl-2">
          {children.map((child) => (
            <PlaceNode key={child.id} projectId={projectId} doc={doc} place={child} selected={selected} />
          ))}
          {racks.map((rack) => (
            <li key={rack.id}>
              <button
                type="button"
                aria-pressed={selected === rack.id}
                aria-label={fill(t.select, { kind: t.kinds.rack, name: rack.name })}
                className={itemClass(selected === rack.id)}
                onClick={() => {
                  usePhysicalStore.getState().select(projectId, rack.id);
                }}
              >
                <span className="text-xs text-text-muted">{t.kinds.rack} </span>
                {fill(t.rackItem, { name: rack.name, units: rack.units })}
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Colonne de gauche de la vue Physique : arborescence des lieux et des baies, ajout et retrait. */
export function PlacesTree({ projectId, project }: { projectId: string; project: OpenProject }) {
  const doc = project.document;
  const editable = project.access === "editor";
  const selected = usePhysicalSelection(projectId);
  const place = doc.physical.places.find((item) => item.id === selected);
  const rack = doc.physical.racks.find((item) => item.id === selected);
  const childKind: PlaceKind | null = rack ? null : place ? CHILD[place.kind] : "city";
  const [name, setName] = useState("");
  const [rackName, setRackName] = useState("");
  const [units, setUnits] = useState(String(PHYSICAL_LIMITS.defaultRackUnits));
  const [error, setError] = useState<string | null>(null);

  const apply = (change: (current: NfgDocument) => ReturnType<typeof addPlace>, select: string | null) => {
    const result = useLabStore.getState().apply(projectId, change);
    if (!result) setError(t.readonly);
    else if (!result.ok) setError(result.errors.map(formatIssue).join(" "));
    else {
      // Le lieu créé (ou le parent du lieu retiré) devient la sélection : on enchaîne ville › bâtiment › étage › local.
      setError(null);
      usePhysicalStore.getState().select(projectId, select);
    }
    return result?.ok === true;
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-4">
      <h2 className="text-sm font-semibold text-text">{t.title}</h2>
      <p className="text-xs text-text-muted">{t.hint}</p>
      {doc.physical.places.length === 0 ? (
        <p className="text-sm text-text-muted">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {doc.physical.places
            .filter((item) => item.parent === null)
            .map((item) => (
              <PlaceNode key={item.id} projectId={projectId} doc={doc} place={item} selected={selected} />
            ))}
        </ul>
      )}
      {childKind && (
        <form
          noValidate
          aria-label={t.addForm}
          className="flex flex-col gap-2 rounded-md border border-dashed border-border p-3"
          onSubmit={(event) => {
            event.preventDefault();
            const id = newEntityId();
            if (apply((current) => addPlace(current, { id, kind: childKind, name, parent: place?.id ?? null }), id)) setName("");
          }}
        >
          <TextField label={t.name} mono={false} value={name} disabled={!editable} onChange={(event) => { setName(event.target.value); }} />
          <Button type="submit" size="sm" disabled={!editable}>
            {t.add[childKind]}
          </Button>
        </form>
      )}
      {place?.kind === "room" && (
        <form
          noValidate
          aria-label={t.addRackForm}
          className="flex flex-col gap-2 rounded-md border border-dashed border-border p-3"
          onSubmit={(event) => {
            event.preventDefault();
            const id = newEntityId();
            const count = Number(units);
            if (apply((current) => addRack(current, { id, name: rackName, room: place.id, units: count }), id)) setRackName("");
          }}
        >
          <TextField label={t.rackName} mono={false} value={rackName} disabled={!editable} onChange={(event) => { setRackName(event.target.value); }} />
          <TextField label={t.units} inputMode="numeric" value={units} disabled={!editable} onChange={(event) => { setUnits(event.target.value); }} />
          <Button type="submit" size="sm" disabled={!editable}>
            {t.addRack}
          </Button>
        </form>
      )}
      {(place ?? rack) && (
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          disabled={!editable}
          onClick={() => {
            const id = place?.id ?? rack?.id ?? "";
            apply((current) => removePlace(current, { id }), place?.parent ?? rack?.room ?? null);
          }}
        >
          {fill(t.remove, { name: place?.name ?? rack?.name ?? "" })}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
