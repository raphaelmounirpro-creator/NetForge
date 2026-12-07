import { z } from "zod";
import { Prng } from "./prng.js";

export const LESSON_VERSION = 1;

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
  category: z.enum(["base", "introduction"]),
  title: text,
  prerequisites: text,
  objective: text,
  theory: text,
  example: text,
  quiz: quizSchema,
  introductoryQuiz: quizSchema.optional(),
  variants: z.array(quizSchema).length(4),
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
  const rng = Prng.fromSeed(seed);
  if (previous === null) return rng.nextInt(lesson.variants.length);
  const selected = rng.nextInt(lesson.variants.length - 1);
  return selected >= previous ? selected + 1 : selected;
}

export function checkLessonAnswer(question: LessonQuestion, answer: number): { correct: boolean; explanation: string } {
  return { correct: answer === question.correct, explanation: question.explanation };
}
