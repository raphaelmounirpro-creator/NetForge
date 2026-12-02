import { evaluateCriteria, firewallScenario, lanScenario, measurePower, natScenario, ospfScenario, sameDecibel, tracerouteScenario, type Exercise } from "@netforge/engine";
import { addStaticRoute, configureIpv6Interface, repair, replaceCopperCable, setDocsisLink, setSwitchport, type CommandResult, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { exercises, findExercise, invalidExercises } from "./index";

function ok(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(result.errors.map((issue) => issue.code).join(", "));
  return result.document;
}

function fixCriteria(exercise: Exercise) {
  return exercise.steps.flatMap((step) => (step.kind === "fix" ? step.criteria : []));
}

function exercise(id: string): Exercise {
  const found = findExercise(id);
  if (!found) throw new Error(`exercice ${id} absent`);
  return found;
}

describe("catalogue des exercices embarqués", () => {
  it("charge tous les exercices sans erreur de format", () => {
    expect(invalidExercises).toEqual([]);
    expect(exercises.map((item) => item.id)).toEqual([
      "lan-sans-adresse", "retour-manquant", "trajet-interrompu", "paire-ouverte", "voisin-ipv6", "abonne-sans-service", "modem-sans-signal", "vlan-absent", "ospf-sans-voisins",
      "nat-retour", "dmz-sans-zone", "wifi-ssid-et-vlan", "sdwan-sondes",
    ]);
  });

  it("chaque critère de correction échoue sur la topologie de départ", () => {
    for (const item of exercises) {
      const criteria = fixCriteria(item);
      if (criteria.length === 0) {
        expect(item.steps.some((step) => step.kind === "hypothesis")).toBe(true);
        continue;
      }
      const result = evaluateCriteria(item.project, criteria);
      expect(result.ok && result.results.some((criterion) => !criterion.passed), item.id).toBe(true);
    }
  });

  it("« Le retour manquant » est résolu par une route de retour sur R2", () => {
    const item = exercise("retour-manquant");
    const fixed = ok(addStaticRoute(item.project, { deviceId: "r2", route: { destination: "10.0.1.0", prefixLength: 24, nextHop: "10.0.12.1" } }));
    const result = evaluateCriteria(fixed, fixCriteria(item));
    expect(result.ok && result.results.every((criterion) => criterion.passed)).toBe(true);
  });

  it("« La paire ouverte » retrouve la connectivité après remplacement du câble", () => {
    const item = exercise("paire-ouverte");
    const fixed = ok(replaceCopperCable(item.project, { linkId: "l2" }));
    const result = evaluateCriteria(fixed, fixCriteria(item));
    expect(result.ok && result.results.every((criterion) => criterion.passed)).toBe(true);
  });

  it("« Le modem sans signal » retrouve la connectivité après rebranchement du coaxial", () => {
    const item = exercise("modem-sans-signal");
    const fixed = ok(setDocsisLink(item.project, { linkId: "l2", initialCut: false }));
    const result = evaluateCriteria(fixed, fixCriteria(item));
    expect(result.ok && result.results.every((criterion) => criterion.passed)).toBe(true);
  });

  it("« Le VLAN absent du trunk » exige une correction aux deux extrémités", () => {
    const item = exercise("vlan-absent");
    const configure = (doc: NfgDocument, deviceId: string) => ok(setSwitchport(doc, {
      deviceId, portId: "ge24", switchport: { mode: "trunk", nativeVlan: 1, allowedVlans: [10, 20] },
    }));
    const half = configure(item.project, "sw1");
    const unfinished = evaluateCriteria(half, fixCriteria(item));
    expect(unfinished.ok && unfinished.results.every((criterion) => criterion.passed)).toBe(false);
    const complete = evaluateCriteria(configure(half, "sw2"), fixCriteria(item));
    expect(complete.ok && complete.results.every((criterion) => criterion.passed)).toBe(true);
  });

  it("le PC retrouve son voisin après correction de l’adresse IPv6", () => {
    const item = exercise("voisin-ipv6");
    const fixed = ok(configureIpv6Interface(item.project, { deviceId: "pc2", portId: "eth0", input: "2001:db8:1::20/64" }));
    const result = evaluateCriteria(fixed, fixCriteria(item));
    expect(result.ok && result.results.every((criterion) => criterion.passed)).toBe(true);
  });

  it.each([
    ["lan-sans-adresse", lanScenario()],
    ["trajet-interrompu", tracerouteScenario()],
    ["ospf-sans-voisins", ospfScenario()],
    ["nat-retour", natScenario()],
    ["dmz-sans-zone", firewallScenario()],
  ] as const)("%s accepte le réseau corrigé", (id, fixed) => {
    const result = evaluateCriteria(fixed, fixCriteria(exercise(id)));
    expect(result.ok && result.results.every((criterion) => criterion.passed)).toBe(true);
  });

  it("« L'abonné sans service » : la réponse attendue correspond à la mesure du moteur et le nettoyage résout la panne", () => {
    const item = exercise("abonne-sans-service");
    const measureStep = item.steps.find((step) => step.kind === "measure");
    if (measureStep?.answer.kind !== "decibel") throw new Error("étape de mesure en dB attendue");
    const reading = measurePower(item.project, { direction: "downstream", point: { deviceId: "pto3", portId: "out" } });
    expect(reading.deviationDb).not.toBeNull();
    expect(sameDecibel(String(reading.deviationDb), measureStep.answer.value, measureStep.answer.tolerance)).toBe(true);

    // Une intervention au mauvais endroit (jarretière de l'abonné) ne corrige rien.
    expect(repair(item.project, { action: "clean", target: { kind: "port", deviceId: "ont3", portId: "pon" } }).ok).toBe(false);
    const fixed = ok(repair(item.project, { action: "clean", target: { kind: "port", deviceId: "pto3", portId: "out" } }));
    const result = evaluateCriteria(fixed, fixCriteria(item));
    expect(result.ok && result.results.every((criterion) => criterion.passed)).toBe(true);
  });
});
