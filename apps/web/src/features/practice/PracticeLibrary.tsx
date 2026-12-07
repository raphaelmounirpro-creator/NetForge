import type { PracticeRequest } from "@netforge/engine";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { messages } from "../../i18n";
import { downloadText, readImportFile } from "../storage/files";
import { exportPracticeLibrary, listPractice, parsePracticeLibrary, practiceKey, removePractice, savePractice } from "../storage/practiceRepository";

const t = messages.practice;

export function PracticeLibrary({ active, open }: { active: PracticeRequest; open: (request: PracticeRequest) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState<PracticeRequest[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void listPractice().then((items) => {
      if (active) setSaved(items);
    }, () => {
      if (active) setFeedback({ ok: false, message: t.storageError });
    });
    return () => { active = false; };
  }, []);

  async function update(action: () => Promise<boolean>, success?: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const ok = await action();
      if (!ok) setFeedback({ ok: false, message: t.full });
      else {
        setSaved(await listPractice());
        if (success) setFeedback({ ok: true, message: success });
      }
    } catch {
      setFeedback({ ok: false, message: t.storageError });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="practice-library" className="space-y-3 rounded-md border border-border bg-surface p-4">
      <h2 id="practice-library" className="text-lg font-semibold text-text">{t.library}</h2>
      <div className="flex flex-wrap gap-2">
        <Button busy={busy} onClick={() => { void update(() => savePractice([active]), t.saved); }}>{t.save}</Button>
        <Button busy={busy} onClick={() => { downloadText("netforge-bibliotheque-atelier.json", exportPracticeLibrary(saved)); }}>{t.backup}</Button>
        <Button busy={busy} onClick={() => { file.current?.click(); }}>{t.import}</Button>
        <input ref={file} type="file" accept=".json,application/json" className="hidden" aria-label={t.import} onChange={(event) => {
          const chosen = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (!chosen) return;
          void update(async () => {
            const data = await readImportFile(chosen);
            const requests = data.ok ? parsePracticeLibrary(data.text) : null;
            if (!requests) throw new Error(t.storageError);
            return savePractice(requests);
          }, t.imported);
        }} />
      </div>
      {feedback && <Notice tone={feedback.ok ? "info" : "danger"}>{feedback.message}</Notice>}
      {saved.length === 0 ? <p className="text-sm text-text-muted">{t.empty}</p> : (
        <ul className="divide-y divide-border">
          {saved.map((request) => (
            <li key={practiceKey(request)} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-sm text-text">{request.title} · {t.seed} {request.seed}</span>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" busy={busy} onClick={() => { open(request); }}>{t.restore}</Button>
                <Button size="sm" busy={busy} onClick={() => { void update(async () => { await removePractice(request); return true; }); }}>{t.remove}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
