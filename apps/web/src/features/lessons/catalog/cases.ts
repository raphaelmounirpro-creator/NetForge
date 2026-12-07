import { professionalCaseSchema } from "@netforge/contracts";
import { ScenarioBuilder } from "@netforge/engine";
import type { NfgDocument } from "@netforge/project";
import type { LabView } from "../../lab/store";
import rawCases from "./professional-cases.json";

export const professionalCases = rawCases.map((item) => professionalCaseSchema.parse(item));
export const fibreCaseExerciseId = "abonne-sans-service";

function copperCase(): NfgDocument {
  return new ScenarioBuilder("cas-rj45-b12", "Cas RJ45 · Poste B12")
    .device("b12", "PC", 120, 200).device("sw1", "S-24", 300, 200).device("r1", "R-200", 490, 200).device("srv", "PC", 700, 200)
    .link("b12", "eth0", "sw1", "ge1").link("sw1", "ge24", "r1", "ge0").link("r1", "ge1", "srv", "eth0")
    .access("sw1", "ge1", 40).trunk("sw1", "ge24", [40])
    .ip("b12", "eth0", "192.168.40.22/24").gateway("b12", "192.168.50.1").ip("r1", "ge0.40", "192.168.40.1/24")
    .ip("r1", "ge1", "192.168.60.1/24").ip("srv", "eth0", "192.168.60.10/24").gateway("srv", "192.168.60.1")
    .build();
}

function poeCase(): NfgDocument {
  const builder = new ScenarioBuilder("cas-poe-campus", "Cas PoE · Budget Campus").device("sw1", "CAMPUS-CX-8UXG-2X", 350, 100);
  for (let index = 1; index <= 5; index += 1) {
    const load = `pd${String(index)}`;
    builder.device(load, "PD-6", 50 + index * 120, 300).link("sw1", `ge${String(index)}`, load, "eth0");
  }
  return builder.build();
}

export function caseProject(id: "rj45" | "poe"): { project: NfgDocument; view: LabView } {
  switch (id) {
    case "rj45": return { project: copperCase(), view: "configuration" };
    case "poe": return { project: poeCase(), view: "simulation" };
  }
}
