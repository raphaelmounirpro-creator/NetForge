import { createSimulation, dslScenario, type TraceEntry } from "@netforge/engine";
import type { NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { dslLedShort, dslLedText, hypothesesLines, lineEstimateLines, showDsl } from "./dsl";
import { buildNameIndex, formatTrace } from "./simulation";

/* Accès xDSL (phase 13, tranche 1) : textes sur de vraies traces et sur la sortie réelle de « show dsl ». */
function run(doc: NfgDocument) {
  const created = createSimulation(doc);
  if (!created.ok) throw new Error("document refusé");
  const trace: TraceEntry[] = [...created.simulation.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace];
  return { trace, names: buildNameIndex(created.simulation.snapshot().devices), snapshot: created.simulation.snapshot() };
}

const text = (doc: NfgDocument, code: string, level: "beginner" | "technical" = "beginner") => {
  const { trace, names } = run(doc);
  const entry = trace.find((item) => item.code === code);
  return entry ? formatTrace(entry, names, level) : "";
};

describe("Accès xDSL : textes", () => {
  it("synchronisation, ligne coupée, ligne trop longue expliquées aux deux niveaux", () => {
    expect(text(dslScenario(), "dsl.sync")).toBe("La ligne DSLAM1 dsl1 ↔ BOX1 dsl0 se synchronise en VDSL2 (17a) : 30,0 Mbit/s descendant, 6,0 Mbit/s montant (affaiblissement estimé 15,0 dB).");
    expect(text(dslScenario(), "dsl.sync", "technical")).toContain("une estimation, pas une mesure");
    expect(text(dslScenario({ cutAtM: 400 }), "phy.no-link")).toBe("Aucun lien sur le câble DSLAM1 dsl1 ↔ BOX1 dsl0 : aucun signal reçu : la ligne est interrompue.");
    expect(text(dslScenario({ line: { length04: 5000 } }), "phy.no-link")).toBe("Aucun lien sur le câble DSLAM1 dsl1 ↔ BOX1 dsl0 : affaiblissement de la ligne trop fort pour se synchroniser (75,0 dB).");
    for (const doc of [dslScenario(), dslScenario({ cutAtM: 400 }), dslScenario({ line: { length04: 5000 } })]) {
      const { trace, names } = run(doc);
      for (const entry of trace.filter((item) => item.code === "dsl.sync" || item.code === "phy.no-link")) {
        for (const level of ["beginner", "technical"] as const) expect(formatTrace(entry, names, level)).not.toMatch(/\{\w+\}|undefined|NaN/);
      }
    }
  });

  it("voyant, estimation de la ligne, hypothèses sourcées et « show dsl »", () => {
    const { snapshot } = run(dslScenario());
    const phy = snapshot.links.find((link) => link.linkId === "l2")?.phy;
    if (!phy) throw new Error("ligne absente");
    expect([dslLedText(phy), dslLedShort(phy)]).toEqual(["VDSL2 (17a) 30,0 ↓ 6,0 ↑ Mbit/s", "30/6M"]);
    expect(lineEstimateLines({ length04: 698, length06: 340 })).toEqual([
      "Affaiblissement estimé : 14,0 dB sur 1 038 m.",
      "ADSL2+ : 17,4 Mbit/s descendant, 0,9 Mbit/s montant.",
      "VDSL2 (17a) : 39,0 Mbit/s descendant, 7,8 Mbit/s montant.",
    ]);
    expect(lineEstimateLines({ length04: 5000, length06: 0 })[1]).toBe("ADSL2+ : pas de synchronisation (au-delà de 60,8 dB).");
    const hypotheses = hypothesesLines();
    expect(hypotheses[0]).toBe("Affaiblissement linéique : environ 15,0 dB/km en 4/10 mm et 10,5 dB/km en 6/10 mm (Wikipédia « ADSL », consultée le 2026-11-21).");
    for (const line of hypotheses) expect(line).not.toMatch(/\{\w+\}|undefined|NaN/);
    expect(showDsl(dslScenario(), "box1")).toEqual([
      "dsl0 ↔ DSLAM1 dsl1 : ligne de 1 000 m, affaiblissement estimé 15,0 dB",
      "  VDSL2 (17a) synchronisé : 30,0 Mbit/s descendant, 6,0 Mbit/s montant (estimation NetForge)",
      "Débits estimés d'après le document (longueurs et diamètres saisis), comme dans les propriétés de la ligne.",
    ]);
    expect(showDsl(dslScenario({ cutAtM: 10 }), "dslam1")[1]).toBe("  aucune synchronisation : perte de signal");
  });
});
