import { parseNfgValue } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { evaluateCriteria } from "../exercise.js";
import { generatePractice, nextPracticeRequest, practiceLaboratory, practiceRubric, practiceThemes, practiceTopology, validatePractice, type PracticeTheme } from "./index.js";

const request = (theme: PracticeTheme) => ({ theme, seed: 78213, count: 4, title: "Réseau école", context: "", level: "advanced" as const, ipv4: "192.168.240.0/22", ipv6: "2001:db8:240::/48" });
const exercise = (theme: PracticeTheme) => {
  const result = generatePractice(request(theme));
  if (!result.ok) throw new Error(`Impossible de produire ${theme}`);
  return result.exercise;
};

describe("Atelier NetForge", () => {
  it.each(practiceThemes)("reproduit %s, valide le corrigé et construit le schéma", (theme) => {
    const item = exercise(theme);
    expect(exercise(theme)).toEqual(item);
    expect(validatePractice(item.subject, item.correction)).toEqual([]);
    expect(parseNfgValue(practiceTopology(item)).ok).toBe(true);
    expect(practiceRubric(theme).reduce((total, { points }) => total + points, 0)).toBe(20);
    const variant = nextPracticeRequest(item.subject.request);
    expect(variant.seed).not.toBe(item.subject.request.seed);
    expect(nextPracticeRequest(item.subject.request)).toEqual(variant);
    expect(generatePractice(variant).ok).toBe(true);
  });

  it("refuse masque, passerelle, VLAN et réseau dupliqué", () => {
    const { subject, correction } = exercise("vlan");
    for (const [patch, code] of [[{ mask: "255.0.255.0" }, "mask"], [{ gateway: "10.0.0.1" }, "gateway"], [{ vlan: 0 }, "vlan"]] as const) {
      const ipv4 = correction.ipv4.map((row, index) => index === 0 ? { ...row, ...patch } : row);
      expect(validatePractice(subject, { ...correction, ipv4 })).toContainEqual({ code, index: 0 });
    }
    const settings = correction.settings.filter(({ key }) => key !== "trunk");
    expect(validatePractice(subject, { ...correction, settings })).toEqual([{ code: "setting" }]);
    const ipv6 = exercise("ipv6");
    const [first, second, ...rest] = ipv6.correction.ipv6;
    if (!first || !second) throw new Error("Deux LAN IPv6 requis");
    expect(validatePractice(ipv6.subject, { ...ipv6.correction, ipv6: [first, { ...first, vlan: second.vlan }, ...rest] })).toContainEqual({ code: "overlap", index: 1 });
  });

  it("refuse les blocs mal alignés et les besoins impossibles à loger", () => {
    expect(generatePractice({ ...request("vlsm"), ipv4: "192.168.2.1/24" })).toMatchObject({ ok: false, issues: [{ code: "block" }] });
    expect(generatePractice({ ...request("vlsm"), ipv4: "192.168.2.0/28", hosts: [12, 12, 12, 12] })).toMatchObject({ ok: false, issues: [{ code: "capacity" }] });
    expect(generatePractice({ ...request("ipv6"), ipv6: "2001:db8:240:abcd::/48" })).toMatchObject({ ok: false, issues: [{ code: "block" }] });
    expect(generatePractice({ ...request("dual"), subnetStart: 65535 })).toMatchObject({ ok: false, issues: [{ code: "capacity" }] });
  });

  it.each(["ipv4", "vlsm", "vlan", "static", "dhcp"] as const)("le moteur refuse le projet de départ %s et accepte le projet corrigé", (theme) => {
    const lab = practiceLaboratory(exercise(theme));
    if (!lab) throw new Error(`Projet absent (${theme})`);
    const initial = evaluateCriteria(lab.project, lab.criteria);
    const solution = evaluateCriteria(lab.solved, lab.criteria);
    expect(initial.ok && initial.results.some(({ passed }) => !passed)).toBe(true);
    expect(solution.ok && solution.results.length > 0 && solution.results.every(({ passed }) => passed)).toBe(true);
  });
});
