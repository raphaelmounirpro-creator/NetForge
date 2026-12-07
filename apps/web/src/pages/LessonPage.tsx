import type { Lesson } from "@netforge/engine";
import { useEffect, useRef, useState } from "react";
import { Link, navigate } from "../app/router";
import { Button } from "../components/ui/Button";
import { Notice } from "../components/ui/Notice";
import { exercises } from "../features/exercises/catalog";
import { startExercise } from "../features/exercises/progress";
import { projectService } from "../features/lab/services";
import { useLabStore } from "../features/lab/store";
import { lessons } from "../features/lessons/catalog";
import { lessonProject } from "../features/lessons/catalog/projects";
import { LessonQuiz } from "../features/lessons/LessonQuiz";
import { useLessonProgress } from "../features/lessons/progress";
import { fill, messages } from "../i18n";

const t = messages.lessons;

async function openActivity({ kind, id }: Lesson["activity"]): Promise<boolean> {
  if (kind === "exercise") {
    const exercise = exercises.find((candidate) => candidate.id === id);
    return exercise ? startExercise(exercise) : false;
  }
  const project = lessonProject(id);
  if (!project) return false;
  const outcome = await projectService.createFrom(project, project.metadata.name);
  if (outcome.kind !== "imported") return false;
  useLabStore.getState().setView(outcome.id, "simulation");
  navigate("/laboratoire");
  return true;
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
      </section>
      <section aria-labelledby="lesson-example" className="space-y-2 rounded-md border border-border bg-surface p-4">
        <h2 id="lesson-example" className="text-lg font-semibold text-text">{t.example}</h2>
        <p className="leading-relaxed text-text">{lesson.example}</p>
      </section>
      <section aria-labelledby="lesson-quiz" className="space-y-3">
        <h2 id="lesson-quiz" aria-live="polite" className="text-lg font-semibold text-text">
          {variant === null ? t.quiz : fill(t.variant, { number: variant + 1 })}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => { changeVariant(lesson, true); }}>{variant === null ? t.tryVariant : t.changeVariant}</Button>
          {variant !== null && <Button size="sm" onClick={() => { changeVariant(lesson, false); }}>{t.backToQuiz}</Button>}
        </div>
        <LessonQuiz key={quizKey} lessonId={lesson.id} quiz={quiz} quizKey={quizKey} />
      </section>
      {lesson.introductoryQuiz && (
        <details className="rounded-md border border-border bg-surface p-4">
          <summary className="cursor-pointer font-semibold text-text">{t.introductoryQuiz}</summary>
          <div className="mt-3"><LessonQuiz lessonId={lesson.id} quiz={lesson.introductoryQuiz} quizKey="introduction" /></div>
        </details>
      )}
      <LessonActivity activity={lesson.activity} />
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
