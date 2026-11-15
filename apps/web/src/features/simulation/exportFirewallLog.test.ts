import type { FirewallLogView } from "@netforge/engine";
import { describe, expect, it } from "vitest";
import { firewallLogCsv, firewallLogFileName } from "./exportFirewallLog";

const entry = (overrides: Partial<FirewallLogView>): FirewallLogView => ({
  time: 1_500_000_000,
  event: "traffic",
  detail: null,
  policyId: 10,
  action: "accept",
  protocol: "tcp",
  source: "10.1.0.10",
  destination: "198.51.100.10",
  port: 80,
  fromZone: "lan",
  toZone: "wan",
  domain: "root",
  ...overrides,
});

describe("export CSV du journal du pare-feu", () => {
  it("écrit l'en-tête puis une ligne par entrée : temps en secondes à virgule, décision, zones, pare-feu logique, événement", () => {
    const csv = firewallLogCsv([
      entry({}),
      entry({ time: 2_000_123_000, event: "isolation", detail: "CLIENT-B", policyId: 0, action: "deny", protocol: "icmp", port: null, fromZone: null, toZone: null, domain: "CLIENT-A" }),
    ]);
    expect(csv.split("\r\n")).toEqual([
      "Temps (s);Action;Politique;Protocole;Source;Destination;Port;Zone d'entrée;Zone de sortie;Pare-feu logique;Événement;Détail",
      "1,500000;Accepter;10;TCP;10.1.0.10;198.51.100.10;80;LAN;WAN;root;trafic;",
      "2,000123;Refuser;refus implicite;ICMP;10.1.0.10;198.51.100.10;;;;CLIENT-A;isolement vers le pare-feu logique;CLIENT-B",
      "",
    ]);
  });

  it("neutralise un détail qui ressemblerait à une formule de tableur", () => {
    const csv = firewallLogCsv([entry({ event: "ips", detail: "=1+1", action: "deny" })]);
    expect(csv.split("\r\n")[1]?.endsWith(";'=1+1")).toBe(true);
  });

  it("nomme le fichier d'après l'équipement, sans caractère gênant", () => {
    expect(firewallLogFileName("FW1")).toBe("fw1-journal.csv");
    expect(firewallLogFileName("Pare-feu été / site 2")).toBe("pare-feu-ete-site-2-journal.csv");
    expect(firewallLogFileName("…")).toBe("pare-feu-journal.csv");
  });
});
