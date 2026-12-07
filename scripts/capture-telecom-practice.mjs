import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const sourcePath = process.argv[2];
if (!sourcePath) throw new Error('Usage : node scripts/capture-telecom-practice.mjs "D:/Telecom réseau"');
const root = resolve(sourcePath).replaceAll("\\", "/");
const git = (...args) => execFileSync("git", ["-c", `safe.directory=${root}`, "-C", root, ...args], { encoding: "utf8" }).trim();
const inventory = JSON.parse(readFileSync(new URL("../docs/telecom-inventory.json", import.meta.url), "utf8"));
const commit = git("rev-parse", "HEAD");
if (commit !== inventory.sourceCommit || git("status", "--porcelain", "--", "dist")) {
  throw new Error("Le corpus doit partir des fichiers dist du commit Telecom réseau inventorié.");
}

const definitions = {
  vlsm: ["ipv6", "generateExercise", "exerciseCommands"],
  ipv4: ["ipv6", "generateExercise", "exerciseCommands"],
  vlan: ["ipv6", "generateExercise", "exerciseCommands"],
  ipv6: ["ipv6", "generateExercise", "exerciseCommands", "ipv6CsvRows"],
  dual: ["ipv6", "generateExercise", "exerciseCommands", "ipv6CsvRows"],
  dhcp: ["dhcp", "generateDhcp", "dhcpCommands", "dhcpCsvRows"],
  nat: ["nat", "generateNat", "natCommands", "natCsvRows"],
  static: ["static", "generateStatic", "staticCommands", "staticCsvRows"],
  acl: ["acl", "generateAcl", "aclCommands", "aclCsvRows"],
  multilayer: ["multilayer", "generateMultilayer", "multilayerCommands", "multilayerCsvRows"],
  troubleshoot: ["troubleshoot", "generateTroubleshoot", "troubleshootCommands", "troubleshootCsvRows"],
  dns: ["dns", "generateDns", "dnsCommands", "dnsCsvRows"],
  ospf: ["ospf", "generateOspf", "ospfCommands", "ospfCsvRows"],
  fortigate: ["fortigate", "generateFortigate", "fortigateCommands", "fortigateCsvRows"],
};

const load = (module) => import(pathToFileURL(join(root, "dist", `${module}.mjs`)).href);
const { defaultRubric } = await load("rubric");
const out = fileURLToPath(new URL("../packages/engine/test-fixtures/telecom-practice/", import.meta.url));
const levels = ["Débutant", "Intermédiaire", "Avancé"];
const captured = new Map();

for (const theme of inventory.themes) {
  const [filename, generator, commands, table] = definitions[theme];
  const legacy = await load(filename);
  const entries = [];
  for (let seed = 1; seed <= 50; seed += 1) {
    const request = {
      theme, seed, title: `Référence ${theme} ${seed}`, context: "Réseau fictif de formation.",
      level: levels[(seed - 1) % levels.length], count: 2 + (seed - 1) % 4,
      network: "192.168.240.0/22", ipv6Prefix: "2001:db8:240::/48", custom: false, hosts: "", subnetStart: "0",
    };
    const solution = legacy[generator](request);
    if (!Array.isArray(solution.validation) || solution.validation.length !== 0) {
      throw new Error(`L’ancien atelier rejette sa correction (${theme}, graine ${seed}).`);
    }
    const subject = table
      ? legacy[table](solution, false)
      : solution.rows.map(({ name, hosts, vlan }) => ({ name, hosts, vlan }));
    entries.push({
      request, subject,
      correction: { solution, commands: legacy[commands](solution), rubric: defaultRubric(theme) },
    });
  }
  captured.set(theme, entries);
}

mkdirSync(out, { recursive: true });
for (const [theme, entries] of captured) {
  const lines = entries.map((entry) => `  ${JSON.stringify(entry)}`);
  writeFileSync(join(out, `${theme}.json`), `[\n${lines.join(",\n")}\n]\n`);
  process.stdout.write(`${theme} : ${entries.length}\n`);
}
