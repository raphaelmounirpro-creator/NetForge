import { doneResponseSchema, projectResponseSchema, projectShareSchema, projectSharesSchema, receivedProjectsSchema, type ProjectShareDto, type ReceivedProjects } from "@netforge/contracts";
import { parseNfgValue } from "@netforge/project";
import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { fill, messages } from "../../i18n";
import { navigate } from "../../app/router";
import { exportDocument } from "../lab/actions";
import { projectService } from "../lab/services";
import { useLabStore } from "../lab/store";
import { apiRequest, errorCode } from "./api";
import { ProjectShowcase } from "./ProjectShowcase";

const t = messages.projectSharing;

export function ProjectSharing({ id, name, close }: { id: string; name: string; close: () => void }) {
  const [shares, setShares] = useState<ProjectShareDto[] | null>(null);
  const [email, setEmail] = useState("");
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);
  const base = `/projects/${id}/partages`;

  useEffect(() => {
    let active = true;
    void apiRequest("GET", base, projectSharesSchema).then(({ shares }) => {
      if (active) setShares(shares);
    }).catch((error: unknown) => { if (active) setError(messages.apiErrors[errorCode(error)]); });
    return () => { active = false; };
  }, [base]);

  async function grant() {
    setMutating(true);
    setError(null);
    try {
      const created = await apiRequest("POST", base, projectShareSchema, { email, canEdit });
      setShares((items) => [...(items ?? []).filter((item) => item.id !== created.id), created]);
      setEmail("");
      setCanEdit(false);
    } catch (error) {
      setError(messages.apiErrors[errorCode(error)]);
    } finally {
      setMutating(false);
    }
  }

  async function revoke(shareId: string) {
    setMutating(true);
    setError(null);
    try {
      await apiRequest("DELETE", `${base}/${shareId}`, doneResponseSchema);
      setShares((items) => items?.filter((item) => item.id !== shareId) ?? []);
    } catch (error) {
      setError(messages.apiErrors[errorCode(error)]);
    } finally {
      setMutating(false);
    }
  }

  return (
    <Dialog open title={fill(t.dialog, { name })} onClose={close} actions={<Button onClick={close}>{t.close}</Button>}>
      <p className="text-sm text-text-muted">{t.hint}</p>
      <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(event) => {
        event.preventDefault();
        if (!mutating && shares !== null) void grant();
      }}>
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
          {t.email}
          <input type="email" required maxLength={254} value={email} onChange={(event) => { setEmail(event.target.value); }} className="rounded-sm border border-border bg-surface p-2" />
        </label>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input type="checkbox" checked={canEdit} onChange={(event) => { setCanEdit(event.target.checked); }} />
          {t.canEdit}
        </label>
        <Button type="submit" busy={mutating} disabled={shares === null}>{t.grant}</Button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      {shares?.length === 0 && <p className="mt-2 text-sm text-text-muted">{t.private}</p>}
      {shares && shares.length > 0 && (
        <ul aria-label={t.granted} className="mt-3 space-y-2">
          {shares.map((share) => (
            <li key={share.id} className="flex items-center justify-between gap-2 border-b border-border py-1">
              <span className="break-all">{share.email} · {share.canEdit ? t.editor : t.reader}</span>
              <Button size="sm" disabled={mutating} aria-label={fill(t.revokeFor, { email: share.email })} onClick={() => void revoke(share.id)}>{t.revoke}</Button>
            </li>
          ))}
        </ul>
      )}
      <ProjectShowcase id={id} />
    </Dialog>
  );
}

export function ReceivedProjects() {
  const [list, setList] = useState<ReceivedProjects["projects"] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void apiRequest("GET", "/projects/recus", receivedProjectsSchema).then(({ projects }) => {
      if (active) setList(projects);
    }).catch((error: unknown) => { if (active) setError(messages.apiErrors[errorCode(error)]); });
    return () => { active = false; };
  }, []);

  async function download(id: string) {
    setError(null);
    try {
      const response = await apiRequest("GET", `/projects/recus/${id}`, projectResponseSchema);
      const result = parseNfgValue(response.document);
      if (result.ok) exportDocument(result.document);
      else setError(messages.projects.unreadable);
    } catch (error) {
      setError(messages.apiErrors[errorCode(error)]);
    }
  }

  async function openEditor(id: string) {
    setError(null);
    const open = useLabStore.getState().projects[id];
    if (open && open.location !== "account") {
      setError(t.localCollision);
      return;
    }
    try {
      if (open?.saveStatus === "saved" && !(await projectService.reloadStored(id)).ok) {
        setError(t.editUnavailable);
        return;
      }
      if ((await projectService.openStored(id, "account")).ok) navigate("/laboratoire");
      else setError(t.editUnavailable);
    } catch {
      setError(t.editUnavailable);
    }
  }

  return (
    <section aria-labelledby="received-projects" className="mt-6">
      <h3 id="received-projects" className="font-semibold">{t.received}</h3>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {list?.length === 0 && <p className="text-sm text-text-muted">{t.empty}</p>}
      {list && list.length > 0 && (
        <ul className="mt-2 space-y-2">
          {list.map((project) => (
            <li key={project.id} className="flex justify-between gap-2 border-b border-border py-2">
              <span>{project.name}</span>
              <div className="flex flex-wrap items-center gap-2">
                {project.canEdit && <Button size="sm" variant="primary" onClick={() => void openEditor(project.id)}>{t.openEditor}</Button>}
                <Button size="sm" onClick={() => void download(project.id)}>{t.download}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
