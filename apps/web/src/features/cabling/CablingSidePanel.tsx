import { Tabs } from "../../components/ui/Tabs";
import { messages } from "../../i18n";
import type { OpenProject } from "../lab/store";
import { useIsExercise } from "../optics/hooks";
import { CableFaults } from "./CableFaults";
import { CableTester } from "./CableTester";
import { selectedCopperLink } from "./CablesList";
import { useCablingSession, useCablingStore, type CablingTab } from "./store";

const t = messages.cabling;

/**
 * Panneau droit de la vue Câblage. En exercice, l'onglet « Défauts » du
 * formateur disparaît : l'élève dispose du testeur, qui ne montre que des symptômes.
 */
export function CablingSidePanel({ projectId, project }: { projectId: string; project: OpenProject }) {
  const exercise = useIsExercise(projectId);
  const session = useCablingSession(projectId);
  const link = selectedCopperLink(project);
  const tabs: { id: CablingTab; label: string }[] = [{ id: "tester", label: t.tabTester }, ...(exercise ? [] : [{ id: "faults" as const, label: t.tabFaults }])];
  const tab = tabs.some((item) => item.id === session.tab) ? session.tab : "tester";
  const notCopper = project.selection?.kind === "link" && link === null;
  return (
    <Tabs
      label={t.tabs}
      size="sm"
      tabs={tabs}
      selected={tab}
      onSelect={(next) => {
        useCablingStore.getState().setTab(projectId, next);
      }}
      className="h-full min-h-0"
    >
      <div className="h-full min-h-0 overflow-y-auto">
        {!link ? (
          <p className="p-4 text-sm text-text-muted">{notCopper ? t.notCopper : t.noSelection}</p>
        ) : tab === "tester" ? (
          <CableTester projectId={projectId} doc={project.document} link={link} editable={project.access === "editor"} />
        ) : (
          <CableFaults projectId={projectId} doc={project.document} link={link} editable={project.access === "editor"} />
        )}
      </div>
    </Tabs>
  );
}
