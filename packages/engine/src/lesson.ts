import { z } from "zod";
import { Prng } from "./prng.js";

export const LESSON_VERSION = 2;

const text = z.string().trim().min(1);
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const questionSchema = z.strictObject({
  prompt: text,
  choices: z.array(text).min(2),
  correct: z.number().int().nonnegative(),
  explanation: text,
}).refine(({ choices, correct }) => correct < choices.length && new Set(choices).size === choices.length);

const quizSchema = z.strictObject({
  context: text.optional(),
  questions: z.array(questionSchema).min(1),
});

export const lessonSchema = z.strictObject({
  version: z.literal(LESSON_VERSION),
  id,
  category: z.enum(["base", "introduction", "specialty"]),
  title: text,
  prerequisites: text,
  objective: text,
  theory: text,
  sections: z.array(z.strictObject({ title: text, body: text })).optional(),
  example: text,
  quiz: quizSchema,
  variants: z.union([z.tuple([]), z.tuple([quizSchema, quizSchema, quizSchema, quizSchema])]),
  activity: z.strictObject({
    kind: z.enum(["exercise", "project"]),
    id,
    instructions: text,
  }),
});

export type Lesson = z.infer<typeof lessonSchema>;
export type LessonQuestion = z.infer<typeof questionSchema>;

/** Prochaine variante reproductible, distincte de la précédente. */
export function nextLessonVariant(lesson: Lesson, previous: number | null, seed: number): number {
  if (lesson.variants.length === 0) throw new RangeError("Cette leçon n’a pas de variante autocorrigée");
  const rng = Prng.fromSeed(seed);
  if (previous === null) return rng.nextInt(lesson.variants.length);
  const selected = rng.nextInt(lesson.variants.length - 1);
  return selected >= previous ? selected + 1 : selected;
}

export function checkLessonAnswer(question: LessonQuestion, answer: number): { correct: boolean; explanation: string } {
  return { correct: answer === question.correct, explanation: question.explanation };
}
