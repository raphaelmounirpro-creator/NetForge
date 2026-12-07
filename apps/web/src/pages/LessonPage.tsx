import type { Lesson } from "@netforge/engine";
import { useEffect, useRef, useState } from "react";
import { Link } from "../app/router";
import { Button } from "../components/ui/Button";
import { Notice } from "../components/ui/Notice";
import { exercises } from "../features/exercises/catalog";
import { startExercise } from "../features/exercises/progress";
import { lessons } from "../features/lessons/catalog";
import { fibreCaseExerciseId, professionalCases } from "../features/lessons/catalog/cases";
import { lessonProject } from "../features/lessons/catalog/projects";
import { launchLessonProject } from "../features/lessons/launchProject";
import { LessonQuiz } from "../features/lessons/LessonQuiz";
import { ProfessionalCaseView } from "../features/lessons/ProfessionalCaseView";
import { useLessonProgress } from "../features/lessons/progress";
import { fill, messages } from "../i18n";

const t = messages.lessons;

async function openActivity({ kind, id }: Lesson["activity"]): Promise<boolean> {
  if (kind === "exercise") {
    const exercise = exercises.find((candidate) => candidate.id === id);
    return exercise ? startExercise(exercise) : false;
  }
  const project = lessonProject(id);
  return project ? launchLessonProject(project, "simulation") : false;
}

function LessonActivity({ activity }: { activity: Lesson["activity"] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function launch() {
    setBusy(true);
    setError(false);
    try {
      setError(!await openActivity(activity));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-labelledby="lesson-activity" className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4">
      <h2 id="lesson-activity" className="text-lg font-semibold text-text">{t.activity}</h2>
      <p className="text-sm leading-relaxed text-text">{activity.instructions}</p>
      {error && <Notice tone="danger">{messages.exercises.startError}</Notice>}
      <Button variant="primary" busy={busy} className="self-start" onClick={() => { void launch(); }}>
        {activity.kind === "exercise" ? messages.exercises.start : t.openProject}
      </Button>
    </section>
  );
}

function LessonContent({ lesson }: { lesson: Lesson }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const variant = useLessonProgress((state) => state.progress[lesson.id]?.variant ?? null);
  const changeVariant = useLessonProgress((state) => state.changeVariant);
  useEffect(() => heading.current?.focus(), []);
  const quizKey = variant === null ? "lesson" : `variant-${String(variant)}` as const;
  const quiz = variant === null ? lesson.quiz : lesson.variants[variant] ?? lesson.quiz;
  const professionalCase = professionalCases.find(({ id }) => id === lesson.id);

  return (
    <>
      <header className="space-y-3">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold text-text">{lesson.title}</h1>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-border bg-surface p-3">
            <dt className="font-semibold text-text">{t.prerequisites}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-text-muted">{lesson.prerequisites}</dd>
          </div>
          <div className="rounded-md border border-border bg-surface p-3">
            <dt className="font-semibold text-text">{t.objective}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-text-muted">{lesson.objective}</dd>
          </div>
        </dl>
      </header>
      <section aria-labelledby="lesson-theory" className="space-y-2">
        <h2 id="lesson-theory" className="text-lg font-semibold text-text">{t.theory}</h2>
        <p className="leading-relaxed text-text">{lesson.theory}</p>
        {lesson.sections?.map(({ title, body }) => (
          <div key={title} className="space-y-1 pt-2">
            <h3 className="font-semibold text-text">{title}</h3>
            <p className="leading-relaxed text-text">{body}</p>
          </div>
        ))}
      </section>
      <section aria-labelledby="lesson-example" className="space-y-2 rounded-md border border-border bg-surface p-4">
        <h2 id="lesson-example" className="text-lg font-semibold text-text">{t.example}</h2>
        <p className="leading-relaxed text-text">{lesson.example}</p>
      </section>
      <section aria-labelledby="lesson-quiz" className="space-y-3">
        <h2 id="lesson-quiz" aria-live="polite" className="text-lg font-semibold text-text">
          {variant === null ? t.quiz : fill(t.variant, { number: variant + 1 })}
        </h2>
        {lesson.variants.length > 0 && <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => { changeVariant(lesson, true); }}>{variant === null ? t.tryVariant : t.changeVariant}</Button>
          {variant !== null && <Button size="sm" onClick={() => { changeVariant(lesson, false); }}>{t.backToQuiz}</Button>}
        </div>}
        <LessonQuiz key={quizKey} lessonId={lesson.id} quiz={quiz} quizKey={quizKey} />
      </section>
      {professionalCase && <ProfessionalCaseView item={professionalCase} />}
      {lesson.id === "stockage-das-nas-san" && (
        <section aria-labelledby="storage-documents" className="space-y-2 rounded-md border border-border bg-surface p-4">
          <h2 id="storage-documents" className="text-lg font-semibold text-text">{t.documents}</h2>
          <ul className="space-y-2">
            <li><a href={`${import.meta.env.BASE_URL}docs/Serveurs_stockage_DAS_NAS_SAN.pdf`} download className="text-accent-text underline underline-offset-4">{t.fullStoragePdf}</a></li>
            <li><a href={`${import.meta.env.BASE_URL}docs/Fiche_simplifiee_stockage_Canva.pdf`} download className="text-accent-text underline underline-offset-4">{t.shortStoragePdf}</a></li>
          </ul>
        </section>
      )}
      {!(professionalCase?.laboratory === "fibre-ftth" && lesson.activity.id === fibreCaseExerciseId) && <LessonActivity activity={lesson.activity} />}
    </>
  );
}

export function LessonPage({ id }: { id: string }) {
  const lesson = lessons.find((item) => item.id === id);
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 p-4 sm:p-6">
      <Link to="/parcours" className="self-start text-sm font-medium text-accent-text underline underline-offset-4">{t.back}</Link>
      {lesson ? <LessonContent key={id} lesson={lesson} /> : <Notice tone="warning">{t.unavailable}</Notice>}
    </div>
  );
}
