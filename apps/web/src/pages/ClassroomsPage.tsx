import { classDetailSchema, classListSchema, classSummarySchema, doneResponseSchema, type ClassSummary } from "@netforge/contracts";
import { useEffect, useState } from "react";
import { Link } from "../app/router";
import { Button } from "../components/ui/Button";
import { apiRequest, errorCode } from "../features/account/api";
import { useAccountStore } from "../features/account/store";
import { csvDocument, type CsvCell } from "../features/storage/csv";
import { downloadBlob } from "../features/storage/files";
import { fill, messages } from "../i18n";

const t = messages.classrooms;
const inputClass = "rounded-sm border border-border bg-surface p-2 text-text";
const cellClass = "border-b border-border px-2 py-1 text-left";

function ClassDetailView({ classroom }: { classroom: ClassSummary }) {
  const [detail, setDetail] = useState<ReturnType<typeof classDetailSchema.parse> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const base = `/classes/${classroom.id}`;
  useEffect(() => {
    let active = true;
    void apiRequest("GET", base, classDetailSchema).then((value) => { if (active) setDetail(value); })
      .catch((error: unknown) => { if (active) setError(messages.apiErrors[errorCode(error)]); });
    return () => { active = false; };
  }, [base]);

  async function modify(path: string, data: { email: string } | { code: string }) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest("POST", `${base}/${path}`, doneResponseSchema, data);
      setDetail(await apiRequest("GET", base, classDetailSchema));
      if (path === "membres") setEmail("");
      if (path === "attributions") setCode("");
    } catch (error) {
      setError(messages.apiErrors[errorCode(error)]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="classroom-detail" className="space-y-4 rounded-md border border-border bg-surface p-4">
      <h2 id="classroom-detail" className="text-lg font-semibold">{classroom.name}</h2>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!detail && !error && <p role="status">{t.loading}</p>}
      {detail?.role === "trainer" && (
        <div className="space-y-3">
          <Link to={`${base}/fiches-formateur`} className="inline-block text-sm font-medium text-accent-text underline underline-offset-4">{messages.trainerCases.open}</Link>
          <h3 className="font-semibold">{t.members}</h3>
          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
            event.preventDefault();
            if (!busy) void modify("membres", { email });
          }}>
            <label className="grid gap-1 text-sm">{t.email}
              <input className={inputClass} type="email" required maxLength={254} value={email} onChange={(event) => { setEmail(event.target.value); }} />
            </label>
            <Button type="submit" disabled={busy}>{t.addMember}</Button>
          </form>
          <ul className="space-y-2">
            {detail.members.map((member) => (
              <li key={member} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="break-all">{member}</span>
                <Button size="sm" disabled={busy} aria-label={fill(t.removeMemberLabel, { email: member })} onClick={() => void modify("membres/revocation", { email: member })}>{t.removeMember}</Button>
              </li>
            ))}
          </ul>
          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
            event.preventDefault();
            if (!busy) void modify("attributions", { code });
          }}>
            <label className="grid gap-1 text-sm">{t.code}
              <input className={inputClass} required maxLength={12} value={code} onChange={(event) => { setCode(event.target.value); }} />
            </label>
            <Button type="submit" disabled={busy}>{t.assign}</Button>
          </form>
        </div>
      )}
      {detail && (
        <div>
          <h3 className="font-semibold">{t.assignments}</h3>
          {detail.assignments.length === 0 ? <p className="text-sm text-text-muted">{t.noAssignments}</p> : (
            <ul className="space-y-2">
              {detail.assignments.map(({ code, title, closed }) => (
                <li key={code} className="py-1">
                  <Link to={`/evaluation/${code}`} className="text-accent-text underline">{title}</Link>
                  {closed && <span className="ml-2 text-sm text-text-muted">{t.closed}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {detail?.role === "trainer" && detail.grades.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold">{t.progress}</h3>
          <Button size="sm" onClick={() => {
            const rows: CsvCell[][] = detail.grades.map(({ email, title, attempts, score, maxScore }) => [
              { text: email }, { text: title }, { number: attempts, digits: 0 },
              score === null ? { text: "" } : { number: score, digits: 0 },
              maxScore === null ? { text: "" } : { number: maxScore, digits: 0 },
            ]);
            downloadBlob("notes-netforge.csv", new Blob(["\ufeff", csvDocument(t.columns, rows)], { type: "text/csv;charset=utf-8" }));
          }}>{t.export}</Button>
          <div className="overflow-auto">
            <table className="w-full min-w-[32rem] text-sm">
              <caption className="sr-only">{t.progress}</caption>
              <thead><tr>{t.columns.map((column) => <th key={column} className={cellClass} scope="col">{column}</th>)}</tr></thead>
              <tbody>{detail.grades.map(({ email, code, title, attempts, score, maxScore }) => (
                <tr key={`${email}:${code}`}>
                  <th scope="row" className={cellClass}>{email}</th><td className={cellClass}>{title}</td>
                  <td className={cellClass}>{attempts}</td><td className={cellClass}>{score ?? "—"}</td><td className={cellClass}>{maxScore ?? "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function Classrooms() {
  const canCreate = useAccountStore((state) => state.account?.mfaEnabled === true);
  const [classes, setClasses] = useState<ClassSummary[] | null>(null);
  const [selected, setSelected] = useState<ClassSummary | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void apiRequest("GET", "/classes", classListSchema).then(({ classes }) => { if (active) setClasses(classes); })
      .catch((error: unknown) => { if (active) setError(messages.apiErrors[errorCode(error)]); });
    return () => { active = false; };
  }, []);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const row = await apiRequest("POST", "/classes", classSummarySchema, { name });
      setClasses((items) => [...(items ?? []), row]);
      setSelected(row);
      setName("");
    } catch (error) {
      setError(messages.apiErrors[errorCode(error)]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {canCreate ? <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
        event.preventDefault();
        if (!busy && classes !== null && name.trim()) void create();
      }}>
        <label className="grid gap-1 text-sm">{t.name}
          <input className={inputClass} required maxLength={120} value={name} onChange={(event) => { setName(event.target.value); }} />
        </label>
        <Button type="submit" busy={busy} disabled={classes === null}>{t.create}</Button>
      </form> : (
        <p className="text-sm text-text-muted">{messages.mfa.classRequirement}{" "}<Link to="/securite-compte" className="text-accent-text underline">{messages.mfa.menu}</Link></p>
      )}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <ul className="flex flex-wrap gap-2">
        {classes?.map((item) => (
          <li key={item.id}>
            <Button aria-pressed={selected?.id === item.id} onClick={() => { setSelected(item); }}>
              {item.name} · {t.roles[item.role]}
            </Button>
          </li>
        ))}
      </ul>
      {selected && <ClassDetailView key={selected.id} classroom={selected} />}
    </>
  );
}

export function ClassroomsPage() {
  const status = useAccountStore((state) => state.status);
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-6">
      <h1 className="text-xl font-semibold">{t.title}</h1>
      {status === "signed-in" ? <Classrooms /> : status === "checking" ? <p role="status">{t.loading}</p> : (
        <Link to="/connexion" className="text-accent-text underline">{messages.account.signIn}</Link>
      )}
    </div>
  );
}
