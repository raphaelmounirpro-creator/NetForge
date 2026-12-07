import { lessonSchema } from "@netforge/engine";
import foundations from "./base.json";
import introductions from "./introduction.json";
import { storageLesson } from "./storage";

const checked = [...foundations, ...introductions, storageLesson].map((raw) => ({ id: raw.id, result: lessonSchema.safeParse(raw) }));

export const lessons = checked.flatMap(({ result }) => result.success ? [result.data] : []);
export const invalidLessons = checked.flatMap(({ id, result }) => result.success ? [] : [id]);
