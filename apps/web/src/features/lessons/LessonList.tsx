import type { Lesson } from "@netforge/engine";
import { Link } from "../../app/router";
import { Notice } from "../../components/ui/Notice";
import { fill, messages } from "../../i18n";
import { invalidLessons, lessons } from "./catalog";
import { lessonCompleted, useLessonProgress } from "./progress";

const t = messages.lessons;

function LessonEntry({ lesson }: { lesson: Lesson }) {
  const completed = useLessonProgress((state) => lessonCompleted(lesson, state.progress[lesson.id]));
  return (
    <li className="rounded-md border border-border bg-surface px-4 py-3">
      <Link to={`/parcours/cours/${lesson.id}`} className="font-medium text-accent-text underline underline-offset-4">
        {lesson.title}
      </Link>
      {completed && <span className="ml-2 text-xs text-text-muted">{t.completed}</span>}
    </li>
  );
}

export function LessonList() {
  return (
    <section aria-labelledby="courses" className="flex flex-col gap-4">
      <div>
        <h2 id="courses" className="text-xl font-semibold text-text">{t.title}</h2>
        <p className="mt-1 text-sm text-text-muted">{t.intro}</p>
      </div>
      {invalidLessons.map((id) => <Notice key={id} tone="warning">{fill(t.invalid, { id })}</Notice>)}
      <div className="grid gap-4 md:grid-cols-2">
        {(["base", "introduction", "specialty"] as const).map((category) => (
          <div key={category}>
            <h3 className="mb-2 font-semibold text-text">{t.categories[category]}</h3>
            <ul className="grid gap-2">
              {lessons.filter((lesson) => lesson.category === category).map((lesson) => <LessonEntry key={lesson.id} lesson={lesson} />)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
