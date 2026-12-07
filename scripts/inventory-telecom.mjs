import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const sourcePath = process.argv[2];
if (!sourcePath) {
  console.error('Usage : node scripts/inventory-telecom.mjs "D:/Telecom réseau"');
  process.exit(1);
}

const root = resolve(sourcePath).replaceAll("\\", "/");
const modules = {
  // Le mélange des choix ne change pas le nombre de questions. Garder leur ordre d’origine.
  "node:crypto": { randomInt: (limit) => limit - 1 },
};

for (const name of ["foundations", "professional-cases", "curriculum", "practice-variants", "practice-questions"]) {
  const file = join(root, "api", "src", `${name}.ts`);
  const source = readFileSync(file, "utf8");
  const extraExport = name === "curriculum" ? "\nexport { introductions };\n" : "";
  const { outputText } = ts.transpileModule(source + extraExport, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ESNext },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    structuredClone,
    require(id) {
      if (!Object.hasOwn(modules, id)) throw new Error(`Import inattendu : ${id}`);
      return modules[id];
    },
  }, { filename: file, timeout: 1_000 });
  modules[`./${name}`] = exports;
}

const { foundations } = modules["./foundations"];
const { introductions, lessons } = modules["./curriculum"];
const { professionalCases } = modules["./professional-cases"];
const { practiceQuestions } = modules["./practice-questions"];
const authoredQuestions = new Map([...foundations, ...introductions].map(({ id, questions }) => [id, questions.length]));
const foundationIds = new Set(foundations.map(({ id }) => id));
const lessonCounts = lessons.map((lesson) => ({
  id: lesson.id,
  category: foundationIds.has(lesson.id) ? "base" : "introduction",
  authoredQuestions: authoredQuestions.get(lesson.id),
  publishedQuestions: lesson.questions.length,
  practiceVariants: [0, 1, 2, 3].map((variant) => practiceQuestions(lesson, variant).length),
}));

const workshop = readFileSync(join(root, "dist", "index.html"), "utf8");
const themeSelect = workshop.match(/<select\s+id="theme">([\s\S]*?)<\/select>/u);
if (!themeSelect) throw new Error("Liste des thèmes introuvable dans dist/index.html");
const themes = [...themeSelect[1].matchAll(/<option\s+value="([^"]+)"/gu)].map(([, id]) => id);
if (themes.length === 0 || themes.length !== new Set(themes).size) throw new Error("Thèmes absents ou en double");

const inventory = {
  sourceCommit: execFileSync("git", ["-c", `safe.directory=${root}`, "-C", root, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  lessons: lessonCounts,
  themes,
  professionalCases: Object.entries(professionalCases).map(([lessonId, { questions }]) => ({
    lessonId,
    questions: questions.length,
  })),
};
process.stdout.write(`${JSON.stringify(inventory, null, 2)}\n`);
