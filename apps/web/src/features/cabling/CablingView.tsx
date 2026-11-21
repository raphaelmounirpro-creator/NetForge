import { copperChain } from "@netforge/project";
import { useMemo } from "react";
import type { OpenProject } from "../lab/store";
import { TopologyCanvas } from "../lab/topology/TopologyCanvas";
import { selectedCopperLink } from "./CablesList";
import { useCablingSession } from "./store";

/** Vue Câblage : le canevas surligne le câble cuivre choisi ; catégorie et longueur sont écrites sur chaque câble. */
export function CablingView({ projectId, project }: { projectId: string; project: OpenProject }) {
  const selected = selectedCopperLink(project);
  const { measures } = useCablingSession(projectId);
  const doc = project.document;
  const channel = selected !== null && measures[selected.id] === "channel";
  // Canal mesuré : tous ses câbles sont surlignés ; sinon le câble choisi.
  const highlight = useMemo(() => {
    if (!selected) return undefined;
    const chain = channel ? copperChain(doc, selected.id) : null;
    return new Set(chain ? chain.segments.map((segment) => segment.link.id) : [selected.id]);
  }, [selected, channel, doc]);
  return <TopologyCanvas projectId={projectId} project={project} mode="cabling" highlightLinks={highlight} />;
}
