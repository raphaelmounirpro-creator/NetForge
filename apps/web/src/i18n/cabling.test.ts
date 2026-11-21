import { cableFaultScenario, copperScenario, createSimulation, moduleScenario, patchingScenario, testCable, wifiScenario, type CableFaultSpec, type TestProfileId, type TraceEntry } from "@netforge/engine";
import { addFault, COPPER_FAULT_KINDS, type CommandResult, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { cableTestLines, checkCells, copperFaultText, findingText, hypothesesLines, portText, tdrText, wiremapStatus } from "./cabling";
import { formatIssue } from "./index";
import { buildNameIndex, formatTrace } from "./simulation";

/*
 * Défauts de paires et testeur de câble (phase 12, tranche 2) : textes produits
 * sur de vraies traces du moteur, de vrais rapports du testeur et la vraie
 * sortie de la commande cable-test.
 */
function ok(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(result.errors.map((issue) => issue.code).join(", "));
  return result.document;
}

const withFaults = (doc: NfgDocument, faults: readonly CableFaultSpec[]) =>
  faults.reduce((current, { id, kind, linkId, ...params }) => ok(addFault(current, { id, kind, target: { kind: "link", linkId }, extraLoss: null, ...params })), doc);

function run(doc: NfgDocument) {
  const created = createSimulation(doc);
  if (!created.ok) throw new Error("document refusé");
  const trace: TraceEntry[] = [...created.simulation.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace];
  return { trace, names: buildNameIndex(created.simulation.snapshot().devices) };
}

const runs = {
  pairs: run(
    cableFaultScenario([
      { id: "d1", kind: "pair-open", linkId: "l1", pair: "brown", positionM: 12 },
      { id: "d2", kind: "pair-open", linkId: "l2", pair: "blue", positionM: 30 },
      { id: "d3", kind: "pair-open", linkId: "l3", pair: "orange", positionM: 5 },
    ]),
  ),
  quality: run(
    cableFaultScenario([
      { id: "d1", kind: "split-pair", linkId: "l1", end: 0 },
      { id: "d2", kind: "split-pair", linkId: "l1", end: 1 },
      { id: "d3", kind: "crushed", linkId: "l2", positionM: 10 },
      { id: "d4", kind: "pairs-crossed", linkId: "l3", pair: "orange", otherPair: "blue", end: 1 },
    ]),
  ),
  fast: run(
    withFaults(copperScenario({ uplinkCrossover: true }), [
      { id: "d1", kind: "split-pair", linkId: "l1", end: 0 },
      { id: "d2", kind: "split-pair", linkId: "l1", end: 1 },
      { id: "d3", kind: "pair-reversed", linkId: "l2", pair: "green", end: 0 },
    ]),
  ),
  poe: run(withFaults(wifiScenario(), [{ id: "d1", kind: "pair-open", linkId: "l4", pair: "orange", positionM: 2 }])),
};

function texts(name: keyof typeof runs, code: string, level: "beginner" | "technical" = "beginner"): string[] {
  const { trace, names } = runs[name];
  return trace.filter((entry) => entry.code === code).map((entry) => formatTrace(entry, names, level));
}

describe("Défauts de paires : textes des traces", () => {
  it("chaque cause nouvelle est expliquée aux deux niveaux, sans paramètre manquant", () => {
    const reasons = new Set<unknown>();
    for (const { trace, names } of Object.values(runs)) {
      for (const entry of trace.filter((item) => item.code.startsWith("phy.") || item.code.startsWith("poe."))) {
        reasons.add(entry.params["reason"]);
        for (const level of ["beginner", "technical"] as const) expect(formatTrace(entry, names, level), `${entry.code} ${level}`).not.toMatch(/\{\w+\}|undefined|null|NaN/);
      }
    }
    for (const reason of ["pairs", "wiring", "polarity", "four-pairs", "next", "return-loss"]) expect(reasons, reason).toContain(reason);
  });

  it("formule le repli de débit, son absence, une paire 1-2 ou 3-6 coupée, la diaphonie, les réflexions, le brochage, la polarité", () => {
    expect(texts("pairs", "phy.limited")).toEqual([
      "Le câble PC1 eth0 ↔ SW1 ge1 établit le lien à 100 Mb/s au lieu de 1 Gb/s : les paires 4-5 ou 7-8 ne permettent pas 1 Gb/s ; un des ports se replie sur un débit inférieur.",
    ]);
    expect(texts("pairs", "phy.no-link")).toEqual([
      "Aucun lien sur le câble SW1 ge24 ↔ SW2 ge24 : les paires 4-5 ou 7-8 ne permettent pas 1 Gb/s, et aucun des deux ports ne se replie sur un débit inférieur.",
      "Aucun lien sur le câble PC2 eth0 ↔ SW2 ge1 : une paire utilisée par tous les débits (1-2 ou 3-6) est coupée ou en court-circuit.",
    ]);
    expect(texts("pairs", "phy.no-link", "technical")[0]).toContain("sans repli de débit (downshift), les ports réessaient sans fin");
    expect(texts("quality", "phy.out-of-spec")).toEqual([
      "Le câble PC1 eth0 ↔ SW1 ge1 est hors spécification (diaphonie (NEXT) trop forte) : le lien s'établit quand même au plus bas débit commun, 10 Mb/s.",
    ]);
    expect(texts("quality", "phy.limited")).toEqual(["Le câble SW1 ge24 ↔ SW2 ge24 établit le lien à 100 Mb/s au lieu de 1 Gb/s : réflexions (return loss) trop fortes pour 1 Gb/s."]);
    expect(texts("quality", "phy.limited", "technical")[0]).toContain("transmet dans les deux sens sur chaque paire (circuits hybrides)");
    expect(texts("quality", "phy.no-link")).toEqual([
      "Aucun lien sur le câble PC2 eth0 ↔ SW2 ge1 : les paires 1-2 et 3-6 n'arrivent pas sur les paires 1-2 et 3-6 de l'autre extrémité (erreur de brochage).",
    ]);
    expect(texts("fast", "phy.no-link")).toEqual([
      "Aucun lien sur le câble PC1 eth0 ↔ SW1 fe1 : diaphonie (NEXT) trop forte pour tous les débits communs, et le profil d'un des ports refuse alors le lien.",
      "Aucun lien sur le câble PC2 eth0 ↔ SW2 fe1 : une paire est inversée et l'un des ports ne corrige pas la polarité.",
    ]);
    expect(texts("poe", "poe.denied")).toEqual(["AP1 reste éteint : paires d'alimentation 1-2 ou 3-6 du câble coupées ou en court-circuit."]);
  });
});

describe("Testeur de câble : textes", () => {
  const doc = cableFaultScenario([
    { id: "d1", kind: "pair-open", linkId: "l1", pair: "brown", positionM: 12 },
    { id: "d2", kind: "pair-short", linkId: "l1", pair: "orange", otherPair: "green", positionM: 15 },
    { id: "d3", kind: "crushed", linkId: "l1", positionM: 8 },
    { id: "d4", kind: "pairs-crossed", linkId: "l2", pair: "blue", otherPair: "brown", end: 0 },
    { id: "d5", kind: "pair-reversed", linkId: "l2", pair: "orange", end: 1 },
    { id: "d6", kind: "split-pair", linkId: "l3", end: 0 },
    { id: "d7", kind: "split-pair", linkId: "l3", end: 1 },
    { id: "d8", kind: "pair-short", linkId: "l3", pair: "orange", positionM: 4 },
  ]);
  const report = (linkId: string, end: 0 | 1, profile: TestProfileId) => {
    const result = testCable(doc, linkId, end, profile);
    if (!result) throw new Error("aucun rapport");
    return result;
  };

  it("constats, schéma de câblage, réflectométrie et contrôles en clair ; position depuis le testeur", () => {
    const first = report("l1", 0, "1000BASE-T");
    expect(first.findings.map(findingText)).toEqual([
      "Court-circuit entre les paires 1-2 et 3-6 à 15 m du testeur.",
      "Paire 7-8 ouverte à 12 m du testeur.",
      "Anomalie d'impédance à 8 m du testeur (câble écrasé ou pincé).",
    ]);
    expect(first.tdr.map(tdrText)).toEqual([
      "✕ court-circuit avec la paire 3-6 à 15 m · anomalie d'impédance à 8 m",
      "✕ court-circuit avec la paire 1-2 à 15 m · anomalie d'impédance à 8 m",
      "✓ conforme, 20 m · anomalie d'impédance à 8 m",
      "✕ ouverte à 12 m · anomalie d'impédance à 8 m",
    ]);
    expect(first.wiremap.map(wiremapStatus)).toEqual(["✕ court-circuit avec 3", "✕ court-circuit avec 6", "✕ court-circuit avec 1", "✓ conforme", "✓ conforme", "✕ court-circuit avec 2", "✕ ouvert", "✕ ouvert"]);
    const second = report("l2", 0, "1000BASE-T");
    expect(second.findings.map(findingText)).toEqual([
      "Paire 1-2 inversée : ses deux fils sont permutés à une extrémité (le testeur ne dit pas laquelle).",
      "Paires 4-5 et 7-8 croisées : chacune arrive à la place de l'autre.",
    ]);
    expect(second.wiremap.map(wiremapStatus).slice(0, 2)).toEqual(["✕ arrive sur 2", "✕ arrive sur 1"]);
    expect(report("l3", 1, "100BASE-TX").findings.map(findingText)).toEqual([
      "Court-circuit dans la paire 1-2 à 16 m du testeur.",
      "Paire dédoublée sur les broches 3-6, 4-5 : continuité correcte broche à broche, mais fils de paires torsadées différentes (diaphonie).",
    ]);
    expect(report("l2", 0, "10GBASE-T").checks.map((check) => Object.values(checkCells(check, report("l2", 0, "10GBASE-T"))).join(" | "))).toEqual([
      "— | — | ✕ échec",
      "6 | admise | ✓ réussi",
      "40 m | ≤ 55 m | ✓ réussi",
      "17,0 dB | ≤ 40,5 dB | ✓ réussi",
      "33,5 dB | ≥ 33,0 dB | ✓ réussi",
      "7,0 dB | ≥ 6,0 dB | ✓ réussi",
    ]);
  });

  it("hypothèses du modèle NetForge : coefficients de la catégorie et limites du profil, sans paramètre manquant", () => {
    const lines = hypothesesLines(report("l1", 0, "100BASE-TX"));
    expect(lines.slice(0, 4)).toEqual([
      "Atténuation : proportionnelle à la longueur et à √f ; catégorie 6 : 1,9 × √f dB pour 100 m.",
      "NEXT : 44 dB à 100 MHz en catégorie 6, moins 15 dB par décade de fréquence, plafonné à 70 dB ; paire dédoublée : 20 dB à 100 MHz.",
      "Return loss : 14 dB à 100 MHz en catégorie 6, moins 10 dB par décade, plafonnée à 30 dB ; câble écrasé : 7 dB à 100 MHz.",
      "Limites du profil 100BASE-TX à 100 MHz : atténuation ≤ 20,5 dB, NEXT ≥ 32 dB, return loss sans limite (une paire par sens de transmission).",
    ]);
    for (const line of lines) expect(line).not.toMatch(/\{\w+\}|undefined|NaN/);
  });

  it("défauts du formateur et problèmes du format en clair", () => {
    expect(doc.faults.map((fault) => copperFaultText(doc, fault))).toEqual([
      "Paire marron ouverte à 12 m de PC1 eth0",
      "Court-circuit entre les paires orange et verte à 15 m de PC1 eth0",
      "Câble écrasé à 8 m de PC1 eth0",
      "Paires bleue et marron croisées au connecteur de SW1 ge24",
      "Paire orange inversée au connecteur de SW2 ge24",
      "Paire dédoublée (broches 4 et 6 permutées) au connecteur de PC2 eth0",
      "Paire dédoublée (broches 4 et 6 permutées) au connecteur de SW2 ge1",
      "Court-circuit dans la paire orange à 4 m de PC2 eth0",
    ]);
    expect(COPPER_FAULT_KINDS.length).toBe(6);
    expect(formatIssue({ severity: "error", code: "fault.invalid-parameters", params: { faultId: "d1", kind: "pairs-crossed" } })).toContain("« Paires croisées »");
  });

  it("commande cable-test : réflectométrie depuis le port, sans schéma de câblage ni mesures", () => {
    expect(cableTestLines(doc, "sw1", "ge1")).toEqual([
      "Test de câble de ge1 (réflectométrie du port, vers PC1 eth0) :",
      // Depuis SW1, l'écrasement (à 12 m) est au-delà du court-circuit (5 m) et de la coupure (8 m) : seule la paire 4-5 le voit.
      "  Paire 1-2 : ✕ court-circuit avec la paire 3-6 à 5 m",
      "  Paire 3-6 : ✕ court-circuit avec la paire 1-2 à 5 m",
      "  Paire 4-5 : ✓ conforme, 20 m · anomalie d'impédance à 12 m",
      "  Paire 7-8 : ✕ ouverte à 8 m",
      "Diagnostic du port : ni schéma de câblage ni mesures de transmission (testeur de câble de la vue Câblage).",
    ]);
    expect(cableTestLines(doc, "sw1", "ge5")).toEqual(["ge5 : aucun câble cuivre branché."]);
  });
});

describe("Brassage : textes", () => {
  const doc = patchingScenario({ permanentLength: 95 });
  const patched = run(doc);

  it("canal incomplet expliqué aux deux niveaux ; ports étiquetés ; lien permanent et canal dans les hypothèses", () => {
    const entry = patched.trace.find((item) => item.code === "phy.no-link");
    if (!entry) throw new Error("trace absente");
    expect(formatTrace(entry, patched.names, "beginner")).toBe(
      "Aucun lien sur le câble PC3 eth0 ↔ PM1 p2 : la chaîne de câbles s'arrête sur un panneau ou une prise dont la prise ou le raccordement correspondant est libre (canal incomplet).",
    );
    expect(formatTrace(entry, patched.names, "technical")).toContain("un lien Ethernet relie deux ports actifs");
    expect(portText(doc, { deviceId: "pp1", portId: "p1" })).toBe("PP1 p1 (B1-12)");
    expect(portText(doc, { deviceId: "sw1", portId: "ge1" })).toBe("SW1 ge1");
    const permanent = testCable(doc, "l2", 0, "1000BASE-T");
    const channel = testCable(doc, "l2", 0, "1000BASE-T", "channel");
    if (!permanent || !channel) throw new Error("rapport absent");
    expect(hypothesesLines(permanent)).toContain(
      "Lien permanent (câble d'installation entre deux raccordements arrière) : 10 m de moins que le canal du débit, réservés aux cordons (90 m pour un canal de 100 m).",
    );
    expect(hypothesesLines(channel).some((line) => line.startsWith("Canal : cordons, liens permanents et prises traversés broche à broche"))).toBe(true);
    const length = permanent.checks.find((check) => check.id === "length");
    if (!length) throw new Error("contrôle absent");
    expect(checkCells(length, permanent)).toEqual({ measured: "95 m", limit: "≤ 90 m", result: "✕ échec" });
  });
});

describe("Modules : textes", () => {
  const noLink = (options: Parameters<typeof moduleScenario>[0], level: "beginner" | "technical" = "beginner") => {
    const { trace, names } = run(moduleScenario(options));
    const entry = trace.find((item) => item.code === "phy.no-link" && item.params["linkId"] === "l2");
    return entry ? formatTrace(entry, names, level) : "";
  };

  it("incompatibilités d'un lien optique expliquées aux deux niveaux : fibre, modules, portée", () => {
    expect(noLink({ fiber: { type: "G.652.D" } })).toBe("Aucun lien sur le câble SW1 sfp1 ↔ SW2 sfp1 : SFP-SX (1000BASE-SX, multimode 850 nm) n'admet pas une fibre G.652.D.");
    expect(noLink({ fiber: { type: "G.652.D" } }, "technical")).toContain("1000BASE-SX (850 nm) n'est spécifié que pour certains types de fibre");
    expect(noLink({ moduleA: "SFP-SX", moduleB: "SFP-LX" })).toBe(
      "Aucun lien sur le câble SW1 sfp1 ↔ SW2 sfp1 : modules de types différents aux deux extrémités (SFP-SX (1000BASE-SX, multimode 850 nm) et SFP-LX (1000BASE-LX, 1 310 nm)).",
    );
    expect(noLink({ moduleA: "SFP+-SR", fiber: { type: "OM2", length: 100 } })).toBe(
      "Aucun lien sur le câble SW1 sfp1 ↔ SW2 sfp1 : fibre OM2 de 100 m, au-delà de la portée de SFP+-SR (10GBASE-SR, multimode 850 nm) (82 m).",
    );
    for (const options of [{ fiber: { type: "G.652.D" as const } }, { moduleA: "SFP-SX" as const, moduleB: "SFP-LX" as const }, { moduleA: "SFP+-SR" as const, fiber: { type: "OM2" as const, length: 100 } }]) {
      expect(noLink(options, "technical")).not.toMatch(/\{\w+\}|undefined|NaN/);
    }
  });

  it("remplacement à chaud : retrait et insertion expliqués", () => {
    const created = createSimulation(moduleScenario());
    if (!created.ok) throw new Error("document refusé");
    const sim = created.simulation;
    sim.run({ stopWhenIdle: true, maxEvents: 200_000 });
    const trace: TraceEntry[] = [];
    for (const module of [null, "SFP-SX"] as const) {
      if (!sim.enqueue({ type: "set-module", deviceId: "sw2", portId: "sfp1", module }).ok) throw new Error("commande refusée");
      trace.push(...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace);
    }
    const names = buildNameIndex(sim.snapshot().devices);
    const text = (code: string, level: "beginner" | "technical" = "beginner") => {
      const entry = trace.find((item) => item.code === code);
      return entry ? formatTrace(entry, names, level) : "";
    };
    expect(text("module.removed")).toBe("Module SFP-SX (1000BASE-SX, multimode 850 nm) retiré à chaud de SW2 sfp1 : ce port perd son lien.");
    expect(text("module.inserted")).toBe("Module SFP-SX (1000BASE-SX, multimode 850 nm) inséré à chaud dans SW2 sfp1.");
    expect(text("module.inserted", "technical")).toContain("le reste de l'équipement continue sans interruption");
  });
});
