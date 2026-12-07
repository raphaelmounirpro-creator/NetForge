import type { ProfessionalCase } from "@netforge/contracts";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { fill, messages } from "../../i18n";
import { exercises } from "../exercises/catalog";
import { startExercise } from "../exercises/progress";
import { caseProject, fibreCaseExerciseId } from "./catalog/cases";
import { launchLessonProject } from "./launchProject";

const t = messages.lessons;

function Questions({ sheet }: { sheet: ProfessionalCase["initial"] }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-text">{t.observations}</p>
      <p className="text-sm leading-relaxed text-text">{sheet.observations}</p>
      <ol className="list-decimal space-y-3 pl-5 text-sm text-text">
        {sheet.questions.map(({ prompt, choices }) => (
          <li key={prompt}>
            <p className="font-medium">{prompt}</p>
            <ul className="list-disc space-y-1 py-1 pl-5 text-text-muted">{choices.map((choice) => <li key={choice}>{choice}</li>)}</ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ProfessionalCaseView({ item }: { item: ProfessionalCase }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const laboratory = item.laboratory;

  async function launch() {
    if (!laboratory) return;
    setBusy(true);
    setError(false);
    try {
      if (laboratory === "fibre-ftth") {
        const exercise = exercises.find(({ id }) => id === fibreCaseExerciseId);
        setError(!exercise || !await startExercise(exercise));
      } else {
        const { project, view } = caseProject(laboratory);
        setError(!await launchLessonProject(project, view));
      }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="professional-case" className="space-y-4 rounded-md border border-border bg-surface p-4">
      <h2 id="professional-case" className="text-lg font-semibold text-text">{t.caseTitle} · {item.title}</h2>
      <Questions sheet={item.initial} />
      <div className="space-y-2 border-t border-border pt-3">
        <h3 className="font-semibold text-text">{t.measurements}</h3>
        <p className="text-sm leading-relaxed text-text">{item.measurements}</p>
        {laboratory && <Button busy={busy} onClick={() => { void launch(); }}>{t.openCase}</Button>}
        {error && <Notice tone="danger">{messages.exercises.startError}</Notice>}
      </div>
      <details className="border-t border-border pt-3">
        <summary className="cursor-pointer font-semibold text-text">{t.variants}</summary>
        <div className="mt-3 space-y-3">
          {item.variants.map((sheet, index) => (
            <details key={index} className="rounded-md border border-border p-3">
              <summary className="cursor-pointer font-medium text-text">{fill(t.variant, { number: index + 1 })}</summary>
              <div className="mt-3"><Questions sheet={sheet} /></div>
            </details>
          ))}
        </div>
      </details>
    </section>
  );
}
