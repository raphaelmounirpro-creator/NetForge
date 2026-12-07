import { z } from "zod";

const text = z.string().trim().min(1);
export const professionalCaseIds = ["rj45", "poe", "fibre-ftth", "camera-ip", "alarme-acces"] as const;
const id = z.enum(professionalCaseIds);

const prompt = z.strictObject({ prompt: text, choices: z.array(text).min(2) });
const publicSheet = z.strictObject({ observations: text, questions: z.array(prompt).length(3) });
export const professionalCaseSchema = z.strictObject({
  id,
  title: text,
  measurements: text,
  initial: publicSheet,
  variants: z.array(publicSheet).length(4),
  laboratory: z.enum(["rj45", "poe", "fibre-ftth"]).optional(),
});

const correction = z.strictObject({ prompt: text, answer: text, explanation: text, points: z.int().positive() });
const teacherSheet = z.strictObject({ observations: text, corrections: z.array(correction).length(3) });
const teacherCase = z.strictObject({
  id,
  title: text,
  initial: teacherSheet,
  variants: z.array(teacherSheet).length(4),
  commonMistakes: z.array(text).min(1),
});

export const trainerCasesSchema = z.strictObject({ cases: z.array(teacherCase).length(professionalCaseIds.length) });
export type ProfessionalCase = z.infer<typeof professionalCaseSchema>;
export type TrainerCases = z.infer<typeof trainerCasesSchema>;
