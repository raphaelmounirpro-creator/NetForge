import { EXERCISE_FORMAT, EXERCISE_VERSION, generatePractice, nextPracticeRequest, practiceLaboratory, practiceTopology, type Exercise, type PracticeExercise, type PracticeRequest } from "@netforge/engine";
import { serializeNfg } from "@netforge/project";
import { useMemo, useState } from "react";
import { Link } from "../app/router";
import { Button } from "../components/ui/Button";
import { Notice } from "../components/ui/Notice";
import { startExercise } from "../features/exercises/progress";
import { rememberTried } from "../features/exercises/tried";
import { projectPlan } from "../features/lab/documentExports";
import { PracticeCorrectionView } from "../features/practice/PracticeCorrection";
import { PracticeForm } from "../features/practice/PracticeForm";
import { PracticeLibrary } from "../features/practice/PracticeLibrary";
import { practicePdf, practiceSubjectLines } from "../features/practice/presentation";
import { downloadBlob, downloadText } from "../features/storage/files";
import { practiceKey } from "../features/storage/practiceRepository";
import { messages } from "../i18n";

const t = messages.practice;
const defaultRequest: PracticeRequest = {
  theme: "vlsm", seed: 4821, level: "beginner", count: 3, ipv4: "192.168.240.0/22", ipv6: "2001:db8:240::/48", title: t.labels.vlsm, context: "",
};

function initialExercise(): PracticeExercise {
  const generated = generatePractice(defaultRequest);
  if (!generated.ok) throw new Error(t.invalid);
  return generated.exercise;
}

function PracticeSheet({ exercise, variant }: { exercise: PracticeExercise; variant: () => void }) {
  const { request } = exercise.subject;
  const filename = `netforge-${request.theme}-${String(request.seed)}`;
  const lab = useMemo(() => practiceLaboratory(exercise), [exercise]);
  const diagram = useMemo(() => projectPlan(lab?.project ?? practiceTopology(exercise)), [exercise, lab]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const labInstructions: Readonly<Partial<Record<PracticeRequest["theme"], string>>> = t.labInstructions;
  const statement = labInstructions[request.theme] ?? t.labFix;

  async function launch() {
    if (!lab) return;
    setBusy(true);
    setError(false);
    try {
      const local: Exercise = {
        id: `pratique-${crypto.randomUUID()}`, format: EXERCISE_FORMAT, version: EXERCISE_VERSION, revision: 1,
        title: request.title, summary: t.labSummary, level: request.level, objective: t.work[request.theme], statement,
        project: lab.project, allowed: ["simulation", "addressing", "routes", "switching", "console"], hints: [], hintPenalty: 0,
        steps: [{ kind: "fix", title: t.labTitle, instruction: t.labFix, criteria: lab.criteria, points: 20 }],
      };
      rememberTried(local);
      setError(!await startExercise(local));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section aria-labelledby="practice-subject" className="space-y-3 rounded-md border border-border bg-surface p-4">
        <h2 id="practice-subject" className="text-lg font-semibold text-text">{t.subject} · {request.title}</h2>
        {practiceSubjectLines(exercise).map((line) => <p key={line} className="text-sm leading-relaxed text-text">{line}</p>)}
        <img alt={t.topology} src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(diagram.svg)}`} width={diagram.width} height={diagram.height} className="h-auto max-w-full rounded-sm" />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={variant}>{t.variant}</Button>
          <Button size="sm" onClick={() => { downloadBlob(`${filename}-sujet.pdf`, new Blob([practicePdf(exercise, false)], { type: "application/pdf" })); }}>{t.subjectPdf}</Button>
          <Button size="sm" onClick={() => { downloadBlob(`${filename}-corrige.pdf`, new Blob([practicePdf(exercise, true)], { type: "application/pdf" })); }}>{t.correctionPdf}</Button>
          <Button size="sm" onClick={() => { downloadBlob(`${filename}.svg`, new Blob([diagram.svg], { type: "image/svg+xml;charset=utf-8" })); }}>{t.svg}</Button>
        </div>
        {lab && (
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-sm text-text">{statement}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" busy={busy} onClick={() => { void launch(); }}>{t.start}</Button>
              <Button onClick={() => { downloadText(`${filename}.nfg.json`, serializeNfg(lab.project)); }}>{t.downloadProject}</Button>
            </div>
            {error && <Notice tone="danger">{messages.exercises.startError}</Notice>}
          </div>
        )}
      </section>
      <PracticeCorrectionView exercise={exercise} />
    </>
  );
}

export function PracticePage() {
  const [exercise, setExercise] = useState(initialExercise);
  const [error, setError] = useState<string | null>(null);
  function generate(request: PracticeRequest) {
    const result = generatePractice(request);
    if (result.ok) {
      setExercise(result.exercise);
      setError(null);
    } else {
      const code = result.issues[0]?.code;
      setError(code === "block" ? t.invalidBlock : code === "capacity" ? t.invalidCapacity : t.invalid);
    }
  }
  const { request } = exercise.subject;
  const key = practiceKey(request);
  return (
    <div className="mx-auto grid max-w-5xl gap-5 p-4 sm:p-6">
      <Link to="/parcours" className="w-fit text-sm font-medium text-accent-text underline underline-offset-4">{t.back}</Link>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-text">{t.title}</h1>
        <p className="text-sm text-text-muted">{t.intro}</p>
      </header>
      <PracticeForm key={`form-${key}`} request={request} onGenerate={generate} />
      {error && <Notice tone="danger">{error}</Notice>}
      <PracticeSheet key={`sheet-${key}`} exercise={exercise} variant={() => { generate(nextPracticeRequest(request)); }} />
      <PracticeLibrary active={request} open={generate} />
    </div>
  );
}
