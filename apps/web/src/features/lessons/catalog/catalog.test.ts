import { LESSON_VERSION, checkLessonAnswer, evaluateCriteria, lessonSchema, nextLessonVariant } from "@netforge/engine";
import { describe, expect, it } from "vitest";
import inventory from "../../../../../../docs/telecom-inventory.json";
import { exercises } from "../../exercises/catalog";
import { invalidLessons, lessons } from "./index";
import { lessonProject } from "./projects";

describe("catalogue des cours repris de Telecom réseau", () => {
  it("conserve toutes les leçons, les questions d’origine et les quatre variantes", () => {
    expect(invalidLessons).toEqual([]);
    expect(lessons.map(({ id }) => id)).toEqual(inventory.lessons.map(({ id }) => id));
    for (const [index, reference] of inventory.lessons.entries()) {
      const lesson = lessonSchema.parse(lessons[index]);
      expect(lesson.category, lesson.id).toBe(reference.category);
      expect(lesson.version).toBe(LESSON_VERSION);
      expect(lesson.quiz.questions).toHaveLength(reference.publishedQuestions);
      expect((lesson.introductoryQuiz ?? lesson.quiz).questions).toHaveLength(reference.authoredQuestions);
      expect(lesson.introductoryQuiz !== undefined).toBe(inventory.professionalCases.some(({ lessonId }) => lessonId === lesson.id));
      expect(lesson.variants.map(({ questions }) => questions.length)).toEqual(reference.practiceVariants);
      for (const quiz of [lesson.quiz, lesson.introductoryQuiz, ...lesson.variants]) {
        for (const question of quiz?.questions ?? []) {
          expect(question.choices.filter((_, choice) => checkLessonAnswer(question, choice).correct)).toHaveLength(1);
        }
      }
    }
  });

  it("refuse une correction absente ou un choix en double", () => {
    const lesson = lessonSchema.parse(lessons[0]);
    const question = lesson.quiz.questions[0];
    for (const invalid of [{ ...question, correct: 7 }, { ...question, choices: ["Même choix", "Même choix"] }]) {
      expect(lessonSchema.safeParse({ ...lesson, quiz: { questions: [invalid] } }).success).toBe(false);
    }
  });

  it("reproduit les variantes à graine donnée en évitant la dernière", () => {
    const lesson = lessonSchema.parse(lessons[0]);
    const draws = [0, 1, 2, 3].map((seed) => nextLessonVariant(lesson, 1, seed));
    expect(draws).not.toContain(1);
    expect(draws).toEqual([0, 1, 2, 3].map((seed) => nextLessonVariant(lesson, 1, seed)));
  });

  it("associe chaque leçon à un exercice embarqué ou à un projet modèle", () => {
    for (const { id, activity } of lessons) {
      if (activity.kind === "exercise") expect(exercises.some((exercise) => exercise.id === activity.id), id).toBe(true);
      else expect(lessonProject(activity.id), id).toBeDefined();
    }
  });

  it("le moteur atteint le second LAN VLSM et le serveur par nom après DHCP", () => {
    for (const [id, destination] of [["vlsm", "192.168.20.34"], ["dhcp-dns", "srv.lab"]] as const) {
      const project = lessonProject(id);
      if (!project) throw new Error(`Projet absent (${id})`);
      const result = evaluateCriteria(project, [{ kind: "ping-succeeds", from: "pc1", to: destination }]);
      expect(result.ok && result.results[0]?.passed, id).toBe(true);
    }
  });
});
