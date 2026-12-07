import { parseExercise, type Exercise } from "@netforge/engine";

/**
 * Exercices du compte essayés par leur auteur et exercices de l'atelier.
 * Les deux collections locales sont distinctes et relues comme des données externes.
 */
const KEY = "netforge.exercise.tried";
const PRACTICE_KEY = "netforge.exercise.practice";
const MAX_TRIED = 10;

const cache = new Map<string, { raw: string; exercises: Map<string, Exercise> }>();
const keyOf = (id: string) => id.startsWith("pratique-") ? PRACTICE_KEY : KEY;

function readAll(key: string): Map<string, Exercise> {
  let raw = "{}";
  try {
    raw = localStorage.getItem(key) ?? "{}";
  } catch {
    // Stockage indisponible.
  }
  const cached = cache.get(key);
  if (cached?.raw === raw) return cached.exercises;
  const exercises = new Map<string, Exercise>();
  try {
    const stored = JSON.parse(raw) as unknown;
    if (typeof stored === "object" && stored !== null) {
      for (const value of Object.values(stored)) {
        const parsed = parseExercise(value);
        if (parsed.ok) exercises.set(parsed.exercise.id, parsed.exercise);
      }
    }
  } catch {
    // Contenu illisible : ignoré.
  }
  cache.set(key, { raw, exercises });
  return exercises;
}

export function findTried(id: string): Exercise | undefined {
  return readAll(keyOf(id)).get(id);
}

export function rememberTried(exercise: Exercise): void {
  const key = keyOf(exercise.id);
  const entries = [...readAll(key).entries()].filter(([id]) => id !== exercise.id).slice(-(MAX_TRIED - 1));
  try {
    localStorage.setItem(key, JSON.stringify(Object.fromEntries([...entries, [exercise.id, exercise]])));
  } catch {
    // Stockage indisponible : l'essai ne sera pas guidé après rechargement.
  }
}
