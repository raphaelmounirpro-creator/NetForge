import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";

const telecom = process.argv[2];
if (!telecom) throw new Error('Usage : node scripts/compare-telecom-cli.mjs "D:/Telecom réseau"');

function parse(file, source) {
  return ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
}

function visit(node, callback) {
  callback(node);
  ts.forEachChild(node, (child) => visit(child, callback));
}

function literalValues(node, scope) {
  if (!node) return [];
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isIdentifier(node)) return scope.get(node.text) ?? [];
  if (ts.isTemplateExpression(node)) {
    return node.templateSpans.reduce((prefixes, span) =>
      prefixes.flatMap((prefix) => literalValues(span.expression, scope).map((value) => prefix + value + span.literal.text)), [node.head.text]);
  }
  return [];
}

function sourceCommands(node, scope = new Map(), result = new Set()) {
  if (ts.isForOfStatement(node) && ts.isArrayLiteralExpression(node.expression) && ts.isVariableDeclarationList(node.initializer)) {
    const binding = node.initializer.declarations[0]?.name;
      const first = binding && ts.isArrayBindingPattern(binding) ? binding.elements[0] : null;
      const identifier = first && ts.isBindingElement(first) ? first.name : binding;
    if (identifier && ts.isIdentifier(identifier)) {
      const values = node.expression.elements.flatMap((element) =>
        literalValues(ts.isArrayLiteralExpression(element) ? element.elements[0] : element, scope));
      sourceCommands(node.statement, new Map(scope).set(identifier.text, values), result);
      return result;
    }
  }
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && ["add", "setText"].includes(node.expression.text) && node.arguments[0]) {
    for (const syntax of literalValues(node.arguments[0], scope)) result.add(syntax);
  }
  ts.forEachChild(node, (child) => { sourceCommands(child, scope, result); });
  return result;
}

const root = resolve(telecom).replaceAll("\\", "/");
const upstream = execFileSync("git", ["-c", `safe.directory=${root}`, "-C", root, "show", "archive-avant-migration:web/cisco-reference.ts"], { encoding: "utf8" });
const reference = sourceCommands(parse("cisco-reference.ts", upstream));
const local = new Set();
visit(parse("cli.ts", readFileSync(new URL("../packages/project/src/cli.ts", import.meta.url), "utf8")), (node) => {
  if (ts.isPropertyAssignment(node) && node.name.getText() === "words" && ts.isArrayLiteralExpression(node.initializer) &&
      node.initializer.elements.every(ts.isStringLiteralLike)) {
    local.add(node.initializer.elements.map((word) => word.text).join(" "));
  }
});

const prefix = (syntax) => syntax.split(/[<[|]/, 1)[0].trim().toLowerCase();
const missing = [...reference].filter((syntax) => !local.has(prefix(syntax))).sort((a, b) => a.localeCompare(b, "fr"));
console.log(`${missing.length} syntaxes de Telecom réseau sans préfixe identique dans NetForge sur ${reference.size} examinées.`);
for (const syntax of missing) console.log(syntax);
