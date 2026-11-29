import { z } from "zod";
import { PUBLICATION_CODE_PATTERN } from "./exercises.js";

export const MAX_CLASSROOMS = 20;
export const MAX_CLASS_MEMBERS = 64;
export const MAX_CLASS_ASSIGNMENTS = 20;

const role = z.enum(["trainer", "learner"]);
export const createClassSchema = z.strictObject({ name: z.string().trim().min(1).max(120) });
export const classMemberRequestSchema = z.strictObject({ email: z.string().trim().min(3).max(254) });
export const classAssignmentRequestSchema = z.strictObject({ code: z.string().regex(PUBLICATION_CODE_PATTERN) });
export const classSummarySchema = z.strictObject({ id: z.uuid(), name: z.string(), role });
export const classListSchema = z.strictObject({ classes: z.array(classSummarySchema).max(200) });
const assignmentSchema = z.strictObject({ code: z.string().regex(PUBLICATION_CODE_PATTERN), title: z.string(), closed: z.boolean() });
const gradeRowSchema = z.strictObject({
  email: z.string(), code: z.string(), title: z.string(),
  attempts: z.int().min(0), score: z.int().min(0).nullable(), maxScore: z.int().min(0).nullable(),
});
export const classDetailSchema = z.strictObject({
  id: z.uuid(), name: z.string(), role,
  members: z.array(z.string()).max(MAX_CLASS_MEMBERS),
  assignments: z.array(assignmentSchema).max(MAX_CLASS_ASSIGNMENTS),
  grades: z.array(gradeRowSchema).max(MAX_CLASS_MEMBERS * MAX_CLASS_ASSIGNMENTS),
});

export type ClassSummary = z.infer<typeof classSummarySchema>;
export type ClassList = z.infer<typeof classListSchema>;
export type ClassDetail = z.infer<typeof classDetailSchema>;
