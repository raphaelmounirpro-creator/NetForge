import { useMemo } from "react";
import type { OpenProject } from "../lab/store";
import { TopologyCanvas } from "../lab/topology/TopologyCanvas";
import { selectedCopperLink } from "./CablesList";

/** Vue Câblage : le canevas surligne le câble cuivre choisi ; catégorie et longueur sont écrites sur chaque câble. */
export function CablingView({ projectId, project }: { projectId: string; project: OpenProject }) {
  const selected = selectedCopperLink(project);
  const highlight = useMemo(() => (selected ? new Set([selected.id]) : undefined), [selected]);
  return <TopologyCanvas projectId={projectId} project={project} mode="cabling" highlightLinks={highlight} />;
}
