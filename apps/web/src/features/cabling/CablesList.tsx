import { isCopperFault, type Link } from "@netforge/project";
import { fill, messages } from "../../i18n";
import { cableLabel } from "../../i18n/cabling";
import { formatMeters } from "../../i18n/copper";
import type { OpenProject } from "../lab/store";
import { useLabStore } from "../lab/store";
import { useIsExercise } from "../optics/hooks";

const t = messages.cabling;

/** Câble cuivre sélectionné dans le laboratoire (null si la sélection n'en est pas un). */
export function selectedCopperLink(project: OpenProject): Link | null {
  const selection = project.selection;
  if (selection?.kind !== "link") return null;
  return project.document.topology.links.find((link) => link.id === selection.id && link.copper !== null) ?? null;
}

/** Colonne de gauche de la vue Câblage : câbles cuivre du projet, catégorie, blindage, longueur réelle. */
export function CablesList({ projectId, project }: { projectId: string; project: OpenProject }) {
  const doc = project.document;
  const exercise = useIsExercise(projectId);
  const selected = selectedCopperLink(project);
  const cables = doc.topology.links.filter((link) => link.copper !== null);
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-y-auto p-4">
      <h2 className="text-sm font-semibold text-text">{t.listTitle}</h2>
      <p className="text-xs text-text-muted">{t.listHint}</p>
      {cables.length === 0 ? (
        <p className="text-sm text-text-muted">{t.noCables}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {cables.map((link) => {
            if (!link.copper) return null;
            const label = cableLabel(doc, link);
            const faults = doc.faults.filter((fault) => isCopperFault(fault.kind) && fault.target.kind === "link" && fault.target.linkId === link.id).length;
            const active = selected?.id === link.id;
            return (
              <li key={link.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  aria-label={fill(t.selectCable, { label })}
                  className={`flex w-full flex-col items-start gap-0.5 rounded-sm border px-2.5 py-1.5 text-left text-sm text-text transition-colors duration-(--duration-fast) ${
                    active ? "border-accent-text bg-surface-raised" : "border-transparent hover:border-border"
                  }`}
                  onClick={() => {
                    useLabStore.getState().select(projectId, { kind: "link", id: link.id });
                  }}
                >
                  <span className="font-medium">{label}</span>
                  <span className="text-xs text-text-muted">
                    {fill(t.cableDetail, {
                      label: link.label === null ? "" : fill(t.labelPrefix, { label: link.label }),
                      category: link.copper.category,
                      shielding: link.copper.shielding,
                      length: formatMeters(link.copper.length),
                      kind: link.copper.ends[0] === link.copper.ends[1] ? messages.copper.straight : messages.copper.crossover,
                    })}
                    {!exercise && faults > 0 && fill(t.faultCount, { count: faults })}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
