import { doneResponseSchema, ownerShowcaseSchema, showcaseCardSchema, showcaseListSchema, type ShowcaseCard } from "@netforge/contracts";
import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { fill, messages } from "../../i18n";
import { apiRequest, errorCode } from "./api";

const t = messages.gallery;

export function ProjectShowcase({ id }: { id: string }) {
  const [card, setCard] = useState<ShowcaseCard | null | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/projects/${id}/fiche-publique`;

  useEffect(() => {
    let active = true;
    void apiRequest("GET", base, ownerShowcaseSchema).then(({ card }) => {
      if (!active) return;
      setCard(card);
      setTitle(card?.title ?? "");
    }).catch((error: unknown) => { if (active) setError(messages.apiErrors[errorCode(error)]); });
    return () => { active = false; };
  }, [base]);

  async function update(publish: boolean) {
    setBusy(true);
    setError(null);
    try {
      if (publish) {
        setCard(await apiRequest("POST", base, showcaseCardSchema, { title }));
      } else {
        await apiRequest("DELETE", base, doneResponseSchema);
        setCard(null);
        setTitle("");
      }
    } catch (error) {
      setError(messages.apiErrors[errorCode(error)]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="project-showcase" className="mt-5 space-y-2 border-t border-border pt-3">
      <h3 id="project-showcase" className="font-semibold">{t.publicCard}</h3>
      <p className="text-sm text-text-muted">{t.help}</p>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
        event.preventDefault();
        if (!busy && card !== undefined && title.trim()) void update(true);
      }}>
        <label className="flex min-w-44 flex-1 flex-col gap-1 text-sm">
          {t.publicTitle}
          <input required disabled={card === undefined || busy} maxLength={120} value={title} onChange={(event) => { setTitle(event.target.value); }} className="rounded-sm border border-border bg-surface p-2" />
        </label>
        <Button type="submit" busy={busy} disabled={card === undefined}>{card ? t.republish : t.publish}</Button>
      </form>
      {card && <div className="flex items-center gap-2">
        <p role="status" className="text-sm">{t.published}</p>
        <Button size="sm" disabled={busy} onClick={() => void update(false)}>{t.withdraw}</Button>
      </div>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </section>
  );
}

export function Gallery() {
  const [cards, setCards] = useState<ShowcaseCard[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void apiRequest("GET", "/galerie", showcaseListSchema).then(({ cards }) => {
      if (active) setCards(cards);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-6">
      <h1 className="text-xl font-semibold">{t.title}</h1>
      {error && <p role="alert">{t.unavailable}</p>}
      {cards?.length === 0 && <p>{t.empty}</p>}
      {cards && cards.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {cards.map(({ projectId, title, deviceCount, linkCount }) => (
            <li key={projectId} className="rounded-md border border-border bg-surface p-4">
              <h2 className="break-words font-semibold">{title}</h2>
              <p className="text-sm text-text-muted">{fill(t.summary, { deviceCount, linkCount })}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
