/**
 * États de sécurité prédéfinis pour comparer des politiques de protection.
 * Les entrées sont des constats de diagnostic, sans génération de trafic.
 */
export const DEFENSIVE_CASES = ["mac-limit", "dhcp-trust", "arp-binding", "inspection"] as const;
export type DefensiveCase = (typeof DEFENSIVE_CASES)[number];

export type DefensiveDecision =
  | { outcome: "observe"; reason: "disabled" }
  | { outcome: "block"; reason: DefensiveCase }
  | { outcome: "allow"; reason: "conform" };

export function checkDefensiveCase(scenario: DefensiveCase, anomaly: boolean, enabled: boolean): DefensiveDecision {
  if (!enabled) return { outcome: "observe", reason: "disabled" };
  return anomaly ? { outcome: "block", reason: scenario } : { outcome: "allow", reason: "conform" };
}
