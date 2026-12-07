import { LESSON_VERSION, nextLessonVariant, type Lesson } from "@netforge/engine";
import { create } from "zustand";
import { z } from "zod";
import { lessons } from "./catalog";

const schema = z.strictObject({
  version: z.literal(LESSON_VERSION),
  variant: z.number().int().min(0).max(3).nullable(),
  previousVariant: z.number().int().min(0).max(3).nullable(),
  draws: z.number().int().min(0).max(0xffffffff),
  answers: z.record(z.string().regex(/^(lesson|introduction|variant-[0-3]):\d+$/), z.number().int().nonnegative()),
});
const legacySchema = schema.extend({ version: z.literal(1) });

type Progress = z.infer<typeof schema>;
export type QuizKey = "lesson" | `variant-${string}`;

const empty: Progress = { version: LESSON_VERSION, variant: null, previousVariant: null, draws: 0, answers: {} };
const keyOf = (id: string) => `netforge.lesson.${id}`;

export function migrateLessonProgress(lesson: Lesson, value: unknown): Progress {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const legacy = legacySchema.safeParse(value);
  if (!legacy.success) return empty;
  if (lesson.variants.length > 0) return { ...legacy.data, version: LESSON_VERSION };
  // Les anciennes questions d’introduction deviennent le quiz public de la leçon.
  const prefix = lesson.id === "poe" ? "lesson:" : "introduction:";
  const answers = Object.fromEntries(Object.entries(legacy.data.answers)
    .filter(([key]) => key.startsWith(prefix)).map(([key, answer]) => [`lesson:${key.slice(prefix.length)}`, answer]));
  return { ...empty, answers };
}

function read(lesson: Lesson): Progress {
  try {
    const raw = localStorage.getItem(keyOf(lesson.id));
    if (raw !== null) return migrateLessonProgress(lesson, JSON.parse(raw));
  } catch {
    // Un stockage indisponible ne doit pas rendre le cours inaccessible.
  }
  return empty;
}

export function lessonAnswer(progress: Progress | undefined, quiz: QuizKey, question: number): number | undefined {
  return progress?.answers[`${quiz}:${String(question)}`];
}

export function lessonCompleted(lesson: Lesson, progress: Progress | undefined): boolean {
  return lesson.quiz.questions.every(({ choices }, index) => {
    const answer = lessonAnswer(progress, "lesson", index);
    return answer !== undefined && answer < choices.length;
  });
}

interface LessonProgressState {
  progress: Readonly<Record<string, Progress | undefined>>;
  saveAnswer: (id: string, quiz: QuizKey, question: number, answer: number) => void;
  changeVariant: (lesson: Lesson, showVariant: boolean) => void;
}

export const useLessonProgress = create<LessonProgressState>()((set) => {
  function update(id: string, change: (previous: Progress) => Progress) {
    set(({ progress }) => {
      const next = change(progress[id] ?? empty);
      try {
        localStorage.setItem(keyOf(id), JSON.stringify(next));
      } catch {
        // La progression reste disponible pour la session.
      }
      return { progress: { ...progress, [id]: next } };
    });
  }

  return {
    progress: Object.fromEntries(lessons.map((lesson) => [lesson.id, read(lesson)])),
    saveAnswer: (id, quiz, question, answer) => {
      update(id, (progress) => ({
        ...progress,
        answers: { ...progress.answers, [`${quiz}:${String(question)}`]: answer },
      }));
    },
    changeVariant: (lesson, showVariant) => {
      update(lesson.id, (progress) => {
        if (!showVariant || lesson.variants.length === 0) return { ...progress, variant: null };
        const draws = (progress.draws + 1) >>> 0;
        const seed = Array.from(lesson.id).reduce((hash, letter) => Math.imul(hash, 31) + letter.charCodeAt(0), draws) >>> 0;
        const variant = nextLessonVariant(lesson, progress.previousVariant, seed);
        return { ...progress, draws, variant, previousVariant: variant };
      });
    },
  };
});
