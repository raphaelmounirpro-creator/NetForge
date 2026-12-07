import type { NfgDocument } from "@netforge/project";
import { navigate } from "../../app/router";
import { projectService } from "../lab/services";
import { useLabStore, type LabView } from "../lab/store";

export async function launchLessonProject(project: NfgDocument, view: LabView): Promise<boolean> {
  const outcome = await projectService.createFrom(project, project.metadata.name);
  if (outcome.kind !== "imported") return false;
  useLabStore.getState().setView(outcome.id, view);
  navigate("/laboratoire");
  return true;
}
