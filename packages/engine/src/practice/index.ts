import { Prng } from "../prng.js";
import { allocatePracticePlan, minimumPrefix, practiceIpv4Block, practiceIpv6Block, validatePracticePlan } from "./addressing.js";
import { acl } from "./acl.js";
import { dhcp } from "./dhcp.js";
import { dns } from "./dns.js";
import { fortigate } from "./fortigate.js";
import { addressing, vlan } from "./ipv4.js";
import { dual, ipv6 } from "./ipv6.js";
import { multilayer } from "./multilayer.js";
import { nat } from "./nat.js";
import { ospf } from "./ospf.js";
import type { PracticeProtocol } from "./protocol.js";
import { staticRouting } from "./static.js";
import { initialIncidents, troubleshoot } from "./troubleshoot.js";
import { PRACTICE_VERSION, practiceRequestSchema, type PracticeCommands, type PracticeCorrection, type PracticeIssue, type PracticeRequest, type PracticeSetting, type PracticeSubject, type PracticeTheme } from "./types.js";

export * from "./types.js";
export { practiceRubric, type PracticeRubricKey } from "./rubric.js";
export { practiceLaboratory, practiceTopology } from "./laboratory.js";

const protocols: Record<PracticeTheme, PracticeProtocol> = {
  ipv4: addressing, vlsm: addressing, vlan, static: staticRouting, ospf, dhcp, dns, nat, acl, multilayer, ipv6, dual, fortigate, troubleshoot,
};

const difficulty = { beginner: [2, 4, 6, 10], intermediate: [6, 10, 12, 28], advanced: [6, 14, 30, 50] } as const;

export interface PracticeExercise {
  subject: PracticeSubject;
  correction: PracticeCorrection;
  commands: readonly PracticeCommands[];
  initial: readonly PracticeSetting[];
}

export type PracticeResult = { ok: true; exercise: PracticeExercise } | { ok: false; issues: readonly PracticeIssue[] };

export function practiceOptions(theme: PracticeTheme) {
  const protocol = protocols[theme];
  return { fixedCount: protocol.fixedCount, ipv4: protocol.ipv4 !== false, ipv6: protocol.ipv6 === true, acceptsHosts: protocol.fixedHosts === undefined && protocol.ipv4 !== false };
}

/** Produit un sujet autonome, sans dépendance au navigateur ni à l’ancien atelier. */
export function generatePractice(input: unknown): PracticeResult {
  const parsed = practiceRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, issues: [{ code: "request" }] };
  const request = parsed.data;
  const protocol = protocols[request.theme];
  const ipv4Block = protocol.ipv4 === false ? null : practiceIpv4Block(request.ipv4);
  const ipv6Block = protocol.ipv6 ? practiceIpv6Block(request.ipv6) : null;
  if ((protocol.ipv4 !== false && !ipv4Block) || (protocol.ipv6 && !ipv6Block)) return { ok: false, issues: [{ code: "block" }] };
  const count = protocol.fixedCount ?? request.count;
  if (request.hosts && (!practiceOptions(request.theme).acceptsHosts || request.hosts.length !== count)) {
    return { ok: false, issues: [{ code: "count" }] };
  }
  const rng = Prng.fromSeed(request.seed);
  const uniform = request.theme === "ipv4" && ipv4Block ? ipv4Block.prefix + Math.ceil(Math.log2(count)) : null;
  const choices = difficulty[request.level];
  const needs = Array.from({ length: count }, (_, index) => {
    const sampled = choices[rng.nextInt(choices.length)] ?? 2;
    const candidate = uniform !== null && uniform <= 30 ? Math.min(sampled, 2 ** (32 - uniform) - 2) : sampled;
    const hosts = (protocol.fixedHosts ?? request.hosts?.[index] ?? candidate) + (protocol.reservedHosts ?? 0);
    return { hosts, vlan: protocol.singleVlan ? 1 : (index + 1) * 10, prefix: protocol.fixedPrefix ?? uniform ?? minimumPrefix(hosts) };
  });
  const subject: PracticeSubject = { version: PRACTICE_VERSION, request, needs, ipv4Block, ipv6Block, transits4: protocol.transits4 ?? 0 };
  const plan = allocatePracticePlan(subject, rng);
  if (!plan) return { ok: false, issues: [{ code: "capacity" }] };
  const config = protocol.configure(plan);
  return { ok: true, exercise: {
    subject, correction: { ...plan, settings: config.settings },
    commands: config.commands.map((block) => /^(R[1-3]|R-EDGE|SW[1-3]|MLS1|ISP)$/.test(block.device)
      ? { ...block, lines: ["enable", "configure terminal", ...block.lines, "end"] }
      : block),
    initial: request.theme === "troubleshoot" ? initialIncidents(plan) : [],
  } };
}

/** Compare les propriétés du plan à l’énoncé, puis les réglages au plan proposé. */
export function validatePractice(subject: PracticeSubject, answer: PracticeCorrection): PracticeIssue[] {
  const issues = validatePracticePlan(subject, answer);
  if (issues.length > 0) return issues;
  const expected = protocols[subject.request.theme].configure(answer).settings;
  const values = new Map(answer.settings.map((field) => [field.key, field.values]));
  if (expected.length !== answer.settings.length || values.size !== answer.settings.length) return [{ code: "setting" }];
  return expected.flatMap(({ key, values: wanted }): PracticeIssue[] => {
    const actual = values.get(key);
    return actual?.length === wanted.length && wanted.every((value, index) => value === actual[index]) ? [] : [{ code: "setting", field: key }];
  });
}

/** Produit une variante reproductible et différente du sujet courant. */
export function nextPracticeRequest(request: PracticeRequest): PracticeRequest {
  const rng = Prng.fromSeed(request.seed);
  const candidate = rng.nextInt(0xfffffffe) + 1;
  return { ...request, seed: candidate >= request.seed ? candidate + 1 : candidate };
}
