import { LESSON_VERSION, checkLessonAnswer, createSimulation, evaluateCriteria, lessonSchema, measurePower, nextLessonVariant } from "@netforge/engine";
import { setDefaultGateway, validateDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import inventory from "../../../../../../docs/telecom-inventory.json";
import { exercises } from "../../exercises/catalog";
import { migrateLessonProgress } from "../progress";
import { caseProject, fibreCaseExerciseId, professionalCases } from "./cases";
import { invalidLessons, lessons } from "./index";
import { lessonProject } from "./projects";

describe("catalogue des cours repris de Telecom réseau", () => {
  it("conserve toutes les leçons, les questions d’origine et les quatre variantes", () => {
    expect(invalidLessons).toEqual([]);
    expect(lessons.map(({ id }) => id)).toEqual([...inventory.lessons.map(({ id }) => id), "stockage-das-nas-san"]);
    for (const [index, reference] of inventory.lessons.entries()) {
      const lesson = lessonSchema.parse(lessons[index]);
      expect(lesson.category, lesson.id).toBe(reference.category);
      expect(lesson.version).toBe(LESSON_VERSION);
      expect(lesson.quiz.questions).toHaveLength(reference.authoredQuestions);
      const associated = professionalCases.find(({ id }) => id === lesson.id);
      expect((associated?.variants ?? lesson.variants).map(({ questions }) => questions.length)).toEqual(reference.practiceVariants);
      if (associated) {
        expect(lesson.variants).toEqual([]);
        expect(associated.initial.questions).toHaveLength(reference.publishedQuestions);
        for (const sheet of [associated.initial, ...associated.variants]) {
          expect(sheet.observations).toMatch(/^Cas fictif/);
          sheet.questions.forEach((question) => { expect(Object.keys(question)).toEqual(["prompt", "choices"]); });
        }
      }
      for (const quiz of [lesson.quiz, ...lesson.variants]) {
        for (const question of quiz.questions) {
          expect(question.choices.filter((_, choice) => checkLessonAnswer(question, choice).correct)).toHaveLength(1);
        }
      }
    }
  });

  it("préserve les réponses de l’ancienne introduction sans les confondre avec les réponses au cas", () => {
    const progress = { version: 1, variant: 1, previousVariant: 1, draws: 2, answers: { "lesson:0": 0, "introduction:0": 1, "variant-1:0": 2 } };
    const rj45 = lessonSchema.parse(lessons.find(({ id }) => id === "rj45"));
    const poe = lessonSchema.parse(lessons.find(({ id }) => id === "poe"));
    const base = lessonSchema.parse(lessons[0]);
    expect(migrateLessonProgress(rj45, progress)).toEqual({ version: LESSON_VERSION, variant: null, previousVariant: null, draws: 0, answers: { "lesson:0": 1 } });
    expect(migrateLessonProgress(poe, progress)).toEqual({ version: LESSON_VERSION, variant: null, previousVariant: null, draws: 0, answers: { "lesson:0": 0 } });
    expect(migrateLessonProgress(base, progress)).toEqual({ ...progress, version: LESSON_VERSION });
  });

  it("signale la passerelle du poste B12, qui atteint le second LAN après correction", () => {
    const { project } = caseProject("rj45");
    const criterion = { kind: "ping-succeeds", from: "b12", to: "192.168.60.10" } as const;
    expect(validateDocument(project).some(({ code }) => code === "gateway.outside-subnet")).toBe(true);
    expect(evaluateCriteria(project, [criterion])).toMatchObject({ ok: true, results: [{ passed: false }] });
    const fixed = setDefaultGateway(project, { deviceId: "b12", gateway: "192.168.40.1" });
    if (!fixed.ok) throw new Error("Configuration du scénario RJ45 refusée");
    expect(evaluateCriteria(fixed.document, [criterion])).toMatchObject({ ok: true, results: [{ passed: true }] });
  });

  it("observe un refus par budget sur le Campus et un écart au photomètre FTTH", () => {
    const started = createSimulation(caseProject("poe").project);
    if (!started.ok) throw new Error("Topologie PoE invalide");
    started.simulation.run({ stopWhenIdle: true, maxEvents: 2_000 });
    const devices = started.simulation.snapshot().devices;
    expect(devices.find(({ deviceId }) => deviceId === "sw1")?.poe).toMatchObject({ budgetW: 240, usedW: 240 });
    expect(devices.filter(({ poe }) => poe?.role === "pd" && poe.reason === "budget")).toHaveLength(1);
    const fibre = exercises.find(({ id }) => id === fibreCaseExerciseId);
    if (!fibre) throw new Error("Atelier optique absent");
    const reading = measurePower(fibre.project, { direction: "downstream", point: { deviceId: "pto3", portId: "out" } });
    expect(reading.outcome).toBe("light");
    expect(reading.deviationDb).toBeCloseTo(4.5);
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
