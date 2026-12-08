import {
  COMMAND_ERROR_CODES,
  appsScenario,
  docsisScenario,
  DEFAULT_PARAMETERS,
  firewallScenario,
  natScenario,
  securityScenario,
  sdwanScenario,
  vpnScenario,
  remoteAccessScenario,
  haScenario,
  domainsScenario,
  cloudScenario,
  wifiScenario,
  copperScenario,
  bgpScenario,
  TRACE_CODES,
  createSimulation,
  dhcpScenario,
  dnsScenario,
  lanScenario,
  ospfAreasScenario,
  ospfLanScenario,
  ospfScenario,
  ripScenario,
  ScenarioBuilder,
  vrrpScenario,
  routedScenario,
  twoRoutersScenario,
  VLAN_SCENARIO,
  stpTriangleScenario,
  vlanScenario,
  type SimCommand,
  type TraceEntry,
} from "@netforge/engine";
import { addStaticRoute, disconnect, getModel, setDefaultGateway, setDnsServer, setFirewallPolicy, setInterfaceIpv4, setListeningPort, setSwitchport, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { firewallLogText, managedLines } from "./firewall";
import { showPoe } from "./poe";
import { copperPortsText, ledText } from "./copper";
import { showInterfaces } from "./console";
import { accessPointClientLines, formatTraffic } from "./wifi";
import {
  buildNameIndex,
  connectionOutcome,
  formatCommandError,
  formatDuration,
  formatSimTime,
  formatTrace,
  isLossOrError,
  lookupLines,
  pingAttemptText,
  pingResolutionLine,
  pingSummary,
  traceCategory,
  pduLayers,
} from "./simulation";

function ok<T extends { ok: boolean }>(result: T): Extract<T, { ok: true }> {
  if (!result.ok) throw new Error("résultat attendu");
  return result as Extract<T, { ok: true }>;
}

/** Exécute un scénario réel du moteur et renvoie toutes ses décisions. */
function run(doc: NfgDocument, commands: SimCommand[], options: Parameters<typeof createSimulation>[1] = {}) {
  const created = createSimulation(doc, options);
  if (!created.ok) throw new Error("document refusé");
  const sim = created.simulation;
  const trace: TraceEntry[] = [];
  for (const command of commands) {
    sim.enqueue(command);
    trace.push(...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace);
  }
  trace.push(...sim.run({ until: 400_000_000_000, maxEvents: 200_000 }).trace);
  return { trace, snapshot: sim.snapshot() };
}

function allScenarios() {
  const loop = ok(
    addStaticRoute(
      ok(addStaticRoute(twoRoutersScenario(), { deviceId: "r1", route: { destination: "10.0.9.0", prefixLength: 24, nextHop: "10.0.12.2" } }))
        .document,
      { deviceId: "r2", route: { destination: "10.0.9.0", prefixLength: 24, nextHop: "10.0.12.1" } },
    ),
  ).document;
  return [
    run(lanScenario(), [
      { type: "ping", deviceId: "pc1", destination: "192.168.1.11", count: 2 },
      { type: "ping", deviceId: "pc1", destination: "127.0.0.1", count: 1 },
      { type: "set-link", linkId: "l2", up: false },
      { type: "set-link", linkId: "l2", up: false },
      { type: "ping", deviceId: "pc1", destination: "192.168.1.11", count: 1 },
      { type: "set-link", linkId: "l2", up: true },
      { type: "set-link", linkId: "l2", up: true },
    ]),
    run(routedScenario(), [
      { type: "ping", deviceId: "pc1", destination: "192.168.2.10", count: 1 },
      { type: "ping", deviceId: "pc1", destination: "192.168.2.99", count: 1 },
      { type: "ping", deviceId: "pc1", destination: "192.168.2.255", count: 1 },
    ]),
    run(ok(setDefaultGateway(routedScenario(), { deviceId: "pc2", gateway: null })).document, [
      { type: "ping", deviceId: "pc1", destination: "192.168.2.10", count: 1 },
      { type: "ping", deviceId: "pc2", destination: "192.168.1.10", count: 1 },
    ]),
    run(ok(setDefaultGateway(routedScenario(), { deviceId: "pc1", gateway: "10.9.9.9" })).document, [
      { type: "ping", deviceId: "pc1", destination: "192.168.2.10", count: 1 },
    ]),
    run(ok(setInterfaceIpv4(lanScenario(), { deviceId: "pc1", portId: "eth0", ipv4: null })).document, [
      { type: "ping", deviceId: "pc1", destination: "192.168.1.11", count: 1 },
      { type: "ping", deviceId: "pc2", destination: "192.168.1.10", count: 1 },
    ]),
    run(ok(disconnect(lanScenario(), { linkId: "l2" })).document, [{ type: "ping", deviceId: "pc1", destination: "192.168.1.11", count: 1 }]),
    run(twoRoutersScenario({ r1Route: false }), [{ type: "ping", deviceId: "pc1", destination: "10.0.2.10", count: 1 }]),
    run(loop, [{ type: "ping", deviceId: "pc1", destination: "10.0.9.9", count: 1 }]),
    run(lanScenario(), [{ type: "ping", deviceId: "pc1", destination: "192.168.1.11", count: 1 }], { parameters: { limits: { maxEvents: 5 } } }),
    // VLAN : trunk étiqueté, routage inter-VLAN, puis chaque refus (accès, trunk, sous-interface, poste).
    run(vlanScenario(), [
      { type: "ping", deviceId: "pc1", destination: VLAN_SCENARIO.pc3, count: 1 },
      { type: "ping", deviceId: "pc1", destination: VLAN_SCENARIO.pc2, count: 1 },
    ]),
    run(vlanScenario({ trunkAllowed: [20] }), [{ type: "ping", deviceId: "pc1", destination: VLAN_SCENARIO.pc3, count: 1 }]),
    run(ok(setSwitchport(vlanScenario({ trunkAllowed: "all" }), { deviceId: "sw2", portId: "ge24", switchport: { mode: "trunk", nativeVlan: 1, allowedVlans: [20] } })).document, [
      { type: "ping", deviceId: "pc1", destination: VLAN_SCENARIO.pc3, count: 1 },
    ]),
    run(ok(setSwitchport(vlanScenario(), { deviceId: "sw2", portId: "ge1", switchport: { mode: "trunk", nativeVlan: 1, allowedVlans: [10] } })).document, [
      { type: "ping", deviceId: "pc1", destination: VLAN_SCENARIO.pc3, count: 1 },
    ]),
    run(
      ok(setSwitchport(ok(setSwitchport(vlanScenario(), { deviceId: "sw1", portId: "ge23", switchport: { mode: "trunk", nativeVlan: 1, allowedVlans: "all" } })).document, { deviceId: "sw1", portId: "ge2", switchport: { mode: "access", vlan: 30 } }))
        .document,
      [{ type: "ping", deviceId: "pc2", destination: "192.168.20.1", count: 1 }],
    ),
    run(ok(setSwitchport(vlanScenario(), { deviceId: "sw2", portId: "ge24", switchport: { mode: "access", vlan: 10 } })).document, [
      { type: "ping", deviceId: "pc1", destination: VLAN_SCENARIO.pc3, count: 1 },
    ]),
    // Spanning Tree : trame écartée par un port bloqué, coupure (écoute, apprentissage, transmission), lien rétabli.
    run(stpTriangleScenario(), [
      { type: "ping", deviceId: "pc1", destination: "192.168.1.11", count: 1 },
      { type: "set-link", linkId: "l3", up: false },
      { type: "ping", deviceId: "pc1", destination: "192.168.1.11", count: 1 },
      { type: "set-link", linkId: "l3", up: true },
    ]),
  ];
}

describe("textes de la trace", () => {
  const scenarios = allScenarios();

  it("produit une phrase complète pour chaque décision réellement émise par le moteur", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of scenarios) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        seen.add(entry.code);
        const text = formatTrace(entry, names);
        expect(text, entry.code).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        expect(text.length, entry.code).toBeGreaterThan(15);
      }
    }
    // Les scénarios couvrent l'essentiel des codes (les autres sont vérifiés par leur gabarit).
    expect(seen.size).toBeGreaterThan(40);
    for (const code of ["vlan.tagged-dropped", "vlan.not-allowed", "vlan.egress-not-allowed", "vlan.no-subinterface", "nic.tagged-dropped", "stp.discarded", "stp.port-state", "stp.topology-change"]) expect(seen, code).toContain(code);
  });

  it("prévoit un gabarit pour chaque code de trace", () => {
    const names = buildNameIndex([]);
    for (const code of TRACE_CODES) {
      const entry: TraceEntry = { event: 1, parent: null, time: 0, deviceId: null, portId: null, exchange: null, code, params: {}, pdu: null };
      expect(() => formatTrace(entry, names), code).not.toThrow();
      expect(formatTrace(entry, names), code).not.toBe("");
    }
  });

  it("explique les états DOCSIS issus du moteur", () => {
    const cases = [
      [docsisScenario(), "docsis.registered"],
      [docsisScenario({ initialCut: true }), "docsis.no-signal"],
      [docsisScenario({ allowed: false }), "docsis.refused"],
    ] as const;
    for (const [doc, code] of cases) {
      const { trace, snapshot } = run(doc, []);
      const entry = trace.find((item) => item.code === code);
      if (!entry) throw new Error(code);
      const text = formatTrace(entry, buildNameIndex(snapshot.devices));
      expect(text).toContain("CM1");
      expect(text).not.toMatch(/\{\w+\}|undefined|null|NaN/);
    }
  });

  it("explique l'absence de route d'un routeur comme le prévoit la spécification", () => {
    const { trace, snapshot } = scenarios[6] ?? { trace: [], snapshot: undefined };
    const entry = trace.find((item) => item.code === "ip.no-route");
    if (!entry || !snapshot) throw new Error("décision attendue");
    expect(formatTrace(entry, buildNameIndex(snapshot.devices))).toBe(
      "R1 abandonne le paquet : aucune route ne correspond à 10.0.2.10 et aucune route par défaut n'est configurée.",
    );
  });

  it("annote les adresses MAC avec leur propriétaire", () => {
    const { trace, snapshot } = scenarios[0] ?? { trace: [], snapshot: undefined };
    const entry = trace.find((item) => item.code === "switch.learn");
    if (!entry || !snapshot) throw new Error("décision attendue");
    expect(formatTrace(entry, buildNameIndex(snapshot.devices))).toMatch(/^SW1 apprend que 02(:[0-9a-f]{2}){5} \(PC1 eth0\) se trouve derrière son port ge1/);
  });

  it("classe chaque code dans une catégorie", () => {
    expect(traceCategory("arp.request-sent")).toBe("arp");
    expect(traceCategory("nic.filtered")).toBe("link");
    expect(traceCategory("ping.reply")).toBe("icmp");
    expect(traceCategory("sim.interrupted")).toBe("system");
  });
});

describe("observation DHCP sur des échanges réels", () => {
  it("explique DORA aux deux niveaux et inspecte les couches UDP/DHCP avec leurs seuls champs modélisés", () => {
    const { simulation } = ok(createSimulation(dhcpScenario()));
    const trace = simulation.run({ stopWhenIdle: true, maxEvents: 10_000 }).trace;
    const names = buildNameIndex(simulation.snapshot().devices);
    for (const entry of trace) {
      for (const level of ["beginner", "technical"] as const) {
        expect(formatTrace(entry, names, level)).not.toMatch(/\{\w+\}|undefined/);
      }
    }
    const discover = trace.find((e) => e.code === "eth.transmit" && e.deviceId === "pc1");
    if (!discover?.pdu) throw new Error("DISCOVER attendu");
    const layers = pduLayers(discover.pdu, names);
    expect(layers.map((l) => l.id)).toEqual(["ethernet", "ipv4", "udp", "dhcp"]);
    expect(layers[1]?.fields).toContainEqual(["Protocole transporté", "17 (UDP)"]);
    expect(layers[2]?.fields).toEqual([["Port source", "68"], ["Port destination", "67"]]);
    expect(layers[3]?.fields).toContainEqual(["Type", "DHCPDISCOVER"]);
    expect(layers[3]?.fields.some(([key]) => key === "Serveur (option 54)")).toBe(false);
    expect(traceCategory("dhcp.bound")).toBe("dhcp");
  });
});

describe("observation DNS sur des échanges réels", () => {
  const noRoute = ok(setDefaultGateway(ok(setDnsServer(dnsScenario(), { deviceId: "pc2", server: "10.0.0.1" })).document, { deviceId: "pc2", gateway: null })).document;
  const runs = [
    run(dnsScenario(), [
      { type: "nslookup", deviceId: "pc1", name: "srv.lab" },
      { type: "nslookup", deviceId: "pc1", name: "inconnu.lab" },
      { type: "ping", deviceId: "pc1", destination: "srv.lab", count: 1 },
      { type: "ping", deviceId: "pc1", destination: "inconnu.lab", count: 1 },
      { type: "nslookup", deviceId: "pc2", name: "srv.lab" },
    ]),
    run(dnsScenario({ serviceDisabled: true }), [{ type: "ping", deviceId: "pc1", destination: "srv.lab", count: 1 }]),
    run(noRoute, [{ type: "nslookup", deviceId: "pc2", name: "srv.lab" }]),
  ];
  const first = () => {
    const result = runs[0];
    if (!result) throw new Error("scénario attendu");
    return { ...result, names: buildNameIndex(result.snapshot.devices) };
  };
  const decision = (trace: readonly TraceEntry[], code: TraceEntry["code"], deviceId?: string) => {
    const entry = trace.find((item) => item.code === code && (deviceId === undefined || item.deviceId === deviceId));
    if (!entry) throw new Error(code);
    return entry;
  };

  it("explique chaque décision DNS aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        seen.add(entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of ["command.nslookup", "dns.no-server", "dns.query-sent", "dns.send-failed", "dns.answer-sent", "dns.name-error-sent", "dns.resolved", "dns.name-error", "dns.gave-up", "ping.unresolved", "udp.no-service"]) {
      expect(seen, code).toContain(code);
    }
  });

  it("formule les explications attendues", () => {
    const { trace, names } = first();
    const text = (code: TraceEntry["code"], level: "beginner" | "technical" = "beginner", deviceId?: string) => formatTrace(decision(trace, code, deviceId), names, level);
    expect(text("dns.resolved")).toBe("PC1 apprend que srv.lab correspond à 10.0.0.10 (réponse de 192.168.1.1).");
    expect(text("dns.name-error-sent")).toBe("R1 répond à 192.168.1.10 que inconnu.lab n'existe pas : aucun enregistrement à ce nom.");
    expect(text("ping.unresolved")).toBe("Ping de PC1 vers inconnu.lab abandonné avant le premier écho : nom inexistant (NXDOMAIN).");
    expect(text("command.nslookup", "beginner", "pc1")).toBe("PC1 demande l'adresse de srv.lab à son serveur DNS 192.168.1.1.");
    expect(text("command.nslookup", "beginner", "pc2")).toBe("PC2 cherche l'adresse de srv.lab, mais aucun serveur DNS n'est configuré.");
    expect(text("dns.query-sent", "technical")).toMatch(/^Question DNS : identifiant \d+, QR=0, RD=1, type A, classe IN ; UDP \d+ → 192\.168\.1\.1:53\./);
    expect(traceCategory("dns.resolved")).toBe("dns");
    expect(traceCategory("command.nslookup")).toBe("dns");
    expect(isLossOrError(decision(trace, "dns.name-error"))).toBe(true);
    expect(isLossOrError(decision(trace, "dns.resolved"))).toBe(false);
  });

  it("inspecte question et réponse avec leurs seuls champs modélisés", () => {
    const { trace, names } = first();
    const frames = trace.flatMap((entry) =>
      entry.code === "eth.transmit" && entry.pdu?.kind === "ethernet" && entry.pdu.payload.kind === "ipv4" && entry.pdu.payload.payload.kind === "udp" ? [entry.pdu] : [],
    );
    const query = frames[0];
    const answer = frames.find((frame) => frame.destination === query?.source);
    if (!query || !answer) throw new Error("question et réponse attendues");
    const queryLayers = pduLayers(query, names);
    expect(queryLayers.map((layer) => layer.id)).toEqual(["ethernet", "ipv4", "udp", "dns"]);
    expect(queryLayers[2]?.fields[1]).toEqual(["Port destination", "53"]);
    expect(queryLayers[3]?.fields.slice(1)).toEqual([
      ["QR", "0 (question)"],
      ["Drapeaux", "AA=0, RD=1, RA=0"],
      ["RCODE", "0 (pas d'erreur)"],
      ["Question", "srv.lab, type A (1), classe IN (1)"],
    ]);
    expect(pduLayers(answer, names)[3]?.fields.slice(1)).toEqual([
      ["QR", "1 (réponse)"],
      ["Drapeaux", "AA=1, RD=1, RA=0"],
      ["RCODE", "0 (pas d'erreur)"],
      ["Question", "srv.lab, type A (1), classe IN (1)"],
      ["Réponse", "srv.lab → 10.0.0.10, type A, TTL 300 s"],
    ]);
  });

  it("présente les résultats de nslookup et des pings par nom", () => {
    const { snapshot } = first();
    const [found, unknown, noServer] = snapshot.lookups;
    if (!found || !unknown || !noServer) throw new Error("résolutions attendues");
    expect(lookupLines(found)).toEqual({ lines: ["Serveur : 192.168.1.1", "Nom : srv.lab", "Adresse : 10.0.0.10 (TTL 300 s)"], error: null });
    expect(lookupLines(unknown)).toEqual({ lines: ["Serveur : 192.168.1.1"], error: "*** inconnu.lab : nom inexistant (NXDOMAIN)" });
    expect(lookupLines(noServer)).toEqual({ lines: [], error: "*** srv.lab : aucun serveur DNS configuré sur le poste" });
    const [byName, unresolved] = snapshot.pings;
    if (!byName || !unresolved) throw new Error("pings attendus");
    expect(pingResolutionLine(byName)).toEqual({ text: "srv.lab correspond à 10.0.0.10.", failed: false });
    expect(pingSummary(byName)?.summary).toBe("1 envoyé(s), 1 reçu(s), 0 perdu(s) (0 % de perte)");
    expect(pingResolutionLine(unresolved)).toEqual({ text: "La requête ping n'a pas trouvé l'hôte inconnu.lab : nom inexistant (NXDOMAIN).", failed: true });
    expect(pingSummary(unresolved)).toBeNull();
    const timeout = runs[1]?.snapshot.pings[0];
    expect(timeout && pingResolutionLine(timeout)?.text).toBe("La requête ping n'a pas trouvé l'hôte srv.lab : aucune réponse du serveur DNS.");
  });

  it("explique les commandes DNS refusées", () => {
    expect(formatCommandError("command.invalid-name", { name: "srv_lab" })).toBe("« srv_lab » n'est pas un nom d'hôte valide (exemple : srv.lab).");
    expect(formatCommandError("command.invalid-destination", { destination: "10.0.0", reason: "format" })).toBe(
      "« 10.0.0 » n'est pas une destination valide : ni adresse IPv4 (exemple : 192.168.1.11) ni nom d'hôte (exemple : srv.lab).",
    );
  });
});

describe("observation RIP sur des échanges réels", () => {
  const behindSwitch = new ScenarioBuilder("rip-switch", "RIP derrière un switch")
    .device("r1", "R-200", 0, 0).device("sw1", "S-24", 200, 0).device("r2", "R-200", 400, 0).device("pc2", "PC", 600, 0)
    .link("r1", "ge1", "sw1", "ge1").link("sw1", "ge2", "r2", "ge1").link("r2", "ge0", "pc2", "eth0")
    .ip("r1", "ge1", "10.12.0.1/24").ip("r2", "ge1", "10.12.0.2/24").ip("r2", "ge0", "10.2.0.1/24")
    .rip("r1", "ge1").rip("r2", "ge1").rip("r2", "ge0", "passive")
    .build();
  const mismatch = new ScenarioBuilder("rip-mismatch", "Réseaux différents")
    .device("r1", "R-200", 0, 0).device("r2", "R-200", 200, 0)
    .link("r1", "ge1", "r2", "ge1").ip("r1", "ge1", "10.12.0.1/30").ip("r2", "ge1", "10.99.0.2/30")
    .rip("r1", "ge1").rip("r2", "ge1")
    .build();
  // Première commande neutre (cache ARP vidé) : la convergence initiale est calculée avant la panne.
  const converge: SimCommand = { type: "clear-table", deviceId: "r1", table: "arp" };
  const runs = [
    run(ripScenario(), [converge, { type: "set-link", linkId: "l6", up: false }]),
    run(ripScenario(), [converge, { type: "set-link", linkId: "l6", up: false }, { type: "set-link", linkId: "l6", up: true }]),
    run(behindSwitch, [converge, { type: "set-link", linkId: "l2", up: false }]),
    run(mismatch, []),
  ];

  it("explique chaque décision RIP aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        seen.add(entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of ["rip.request-sent", "rip.request-received", "rip.response-sent", "rip.response-received", "rip.route-learned", "rip.route-updated", "rip.route-unreachable", "rip.route-removed", "rip.network-up", "rip.ignored", "switch.flood-multicast"]) {
      expect(seen, code).toContain(code);
    }
  });

  it("formule les explications attendues et classe RIP dans le routage dynamique", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const names = buildNameIndex(snapshot.devices);
    const text = (predicate: (entry: TraceEntry) => boolean) => {
      const entry = trace.find(predicate);
      if (!entry) throw new Error("décision attendue");
      return formatTrace(entry, names);
    };
    expect(text((entry) => entry.code === "rip.route-learned" && entry.deviceId === "r1" && entry.params["route"] === "10.2.0.0/24")).toBe(
      "R1 apprend la route 10.2.0.0/24 par 10.12.0.2 (ge1), métrique 2.",
    );
    expect(text((entry) => entry.code === "rip.route-unreachable" && entry.deviceId === "r1" && entry.params["route"] === "10.3.0.0/24")).toBe(
      "R1 marque la route 10.3.0.0/24 par 10.13.0.2 inaccessible (interface hors service) : elle n'est plus utilisée.",
    );
    expect(text((entry) => entry.code === "rip.route-unreachable" && entry.deviceId === "r1" && entry.params["route"] === "10.13.0.0/30")).toBe(
      "R1 : son réseau 10.13.0.0/30 devient inaccessible (interface hors service) ; il l'annonce en métrique 16.",
    );
    expect(traceCategory("rip.route-learned")).toBe("routing");
    expect(isLossOrError(trace.find((entry) => entry.code === "rip.route-unreachable") ?? trace[0] ?? ({} as TraceEntry))).toBe(true);
    expect(isLossOrError(trace.find((entry) => entry.code === "rip.route-learned") ?? trace[0] ?? ({} as TraceEntry))).toBe(false);
  });

  it("inspecte une demande RIP avec ses seuls champs modélisés", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const request = trace.find((entry) => entry.code === "eth.transmit" && entry.pdu?.kind === "ethernet" && entry.pdu.destination === "01:00:5e:00:00:09");
    if (!request?.pdu) throw new Error("demande attendue");
    const layers = pduLayers(request.pdu, buildNameIndex(snapshot.devices));
    expect(layers.map((layer) => layer.id)).toEqual(["ethernet", "ipv4", "udp", "rip"]);
    expect(layers[1]?.fields).toContainEqual(["TTL", "1"]);
    expect(layers[2]?.fields).toEqual([["Port source", "520"], ["Port destination", "520"]]);
    expect(layers[3]?.fields).toEqual([["Commande", "1 (demande)"], ["Version", "2"], ["Entrée", "table complète demandée (famille 0, métrique 16)"]]);
    const response = trace.find((entry) => entry.code === "rip.response-sent" && entry.pdu?.kind === "rip");
    if (!response?.pdu) throw new Error("réponse attendue");
    expect(pduLayers(response.pdu, buildNameIndex(snapshot.devices))[0]?.fields.slice(2).every(([label, value]) => label === "Entrée" && / · métrique \d+ · prochain saut 0\.0\.0\.0$/.test(value))).toBe(true);
  });
});

describe("observation OSPF sur des échanges réels", () => {
  const mask = new ScenarioBuilder("ospf-mask", "Masques différents")
    .device("r1", "R-200", 0, 0).device("r2", "R-200", 200, 0)
    .link("r1", "ge0", "r2", "ge0").ip("r1", "ge0", "10.0.0.1/24").ip("r2", "ge0", "10.0.0.2/25")
    .ospf("r1", "ge0").ospf("r2", "ge0")
    .build();
  /** Exécution longue : rafraîchissement des LSA (30 min) ou âge maximal d'un routeur perdu (1 h). */
  const long = (doc: NfgDocument, commands: SimCommand[], until: number) => {
    const created = createSimulation(doc);
    if (!created.ok) throw new Error("document refusé");
    const sim = created.simulation;
    const trace: TraceEntry[] = [];
    for (const command of commands) {
      sim.enqueue(command);
      trace.push(...sim.run({ stopWhenIdle: true, maxEvents: 500_000 }).trace);
    }
    trace.push(...sim.run({ until, maxEvents: 500_000 }).trace);
    return { trace, snapshot: sim.snapshot() };
  };
  const converge: SimCommand = { type: "clear-table", deviceId: "r1", table: "arp" };
  // Triangle : liaison R1–R2 (l4) coupée puis rétablie ; réseau local : R2 (DR) perdu derrière le switch (l2).
  const runs = [
    run(ospfScenario(), [converge, { type: "set-link", linkId: "l4", up: false }, { type: "set-link", linkId: "l4", up: true }]),
    long(ospfLanScenario(), [converge, { type: "set-link", linkId: "l2", up: false }], 3_700_000_000_000),
    long(ospfScenario(), [converge], 1_850_000_000_000),
    run(mask, []),
    run(ospfAreasScenario(), [converge, { type: "set-link", linkId: "l5", up: false }]),
  ];

  it("explique chaque décision OSPF aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("ospf.")) continue;
        seen.add(entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of TRACE_CODES.filter((item) => item.startsWith("ospf."))) expect(seen, code).toContain(code);
  });

  it("formule les explications attendues, nomme les routeurs et classe OSPF dans le routage dynamique", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const names = buildNameIndex(snapshot.devices);
    const text = (predicate: (entry: TraceEntry) => boolean) => {
      const entry = trace.find(predicate);
      if (!entry) throw new Error("décision attendue");
      return formatTrace(entry, names);
    };
    expect(text((entry) => entry.code === "ospf.neighbor-state" && entry.deviceId === "r1" && entry.params["to"] === "down")).toBe(
      "R1 : le voisin 10.23.0.1 (R2) passe de l'état Full à Down (interface hors service).",
    );
    expect(text((entry) => entry.code === "ospf.interface-state" && entry.deviceId === "r1" && entry.portId === "ge1" && entry.params["to"] === "backup")).toBe(
      "R1 ge1 passe en BDR (changement chez un voisin) : DR 10.23.0.1 (R2), BDR 10.13.0.1 (R1).",
    );
    expect(text((entry) => entry.code === "ospf.lsa-originated" && entry.deviceId === "r2" && entry.params["lsaType"] === "network")).toBe(
      "R2, DR du réseau 10.12.0.2, décrit ce réseau dans un LSA réseau (séquence 0x80000001, 2 routeur(s) rattaché(s)).",
    );
    expect(text((entry) => entry.code === "ospf.route-changed" && entry.deviceId === "r1" && entry.params["route"] === "10.3.0.0/24" && entry.params["cost"] === 40)).toBe(
      "R1 change la route OSPF 10.3.0.0/24 : par 10.13.0.2, coût 40 (avant : coût 30 par 10.12.0.2).",
    );
    expect(traceCategory("ospf.spf")).toBe("routing");
    const areas = runs[4];
    if (!areas) throw new Error("scénario multi-zone attendu");
    const areaNames = buildNameIndex(areas.snapshot.devices);
    const interRoute = areas.trace.find((entry) => entry.code === "ospf.route-added" && entry.deviceId === "r1" && entry.params["route"] === "10.4.0.0/24");
    expect(interRoute && formatTrace(interRoute, areaNames)).toBe("R1 ajoute la route OSPF inter-zones 10.4.0.0/24 par 10.12.0.2 (ge1), coût 40, d'après le résumé de 10.23.0.1 (R2).");
    const summary = areas.trace.find((entry) => entry.code === "ospf.lsa-originated" && entry.deviceId === "r2" && entry.params["lsId"] === "10.3.0.0");
    expect(summary && formatTrace(summary, areaNames)).toBe("R2, routeur de bordure, annonce dans la zone 0.0.0.1 le réseau 10.3.0.0 (255.255.255.0) avec un coût de 20 : LSA de résumé (séquence 0x80000001).");
    const mismatch = runs[3]?.trace.find((entry) => entry.code === "ospf.hello-mismatch");
    expect(mismatch && formatTrace(mismatch, names)).toBe(
      "R2 ignore le Hello de 10.0.0.1 : masque de réseau différent (255.255.255.0 au lieu de 255.255.255.128), pas de voisinage possible.",
    );
    expect(mismatch && isLossOrError(mismatch)).toBe(true);
    expect(isLossOrError(trace.find((entry) => entry.code === "ospf.spf") ?? ({} as TraceEntry))).toBe(false);
  });

  it("inspecte un Hello et une mise à jour d'états des liens avec leurs seuls champs modélisés", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const names = buildNameIndex(snapshot.devices);
    const hello = trace.find((entry) => entry.code === "eth.transmit" && entry.deviceId === "r1" && entry.pdu?.kind === "ethernet" && entry.pdu.destination === "01:00:5e:00:00:05");
    if (!hello?.pdu) throw new Error("Hello attendu");
    const layers = pduLayers(hello.pdu, names);
    expect(layers.map((layer) => layer.id)).toEqual(["ethernet", "ipv4", "ospf"]);
    expect(layers[1]?.fields).toContainEqual(["TTL", "1"]);
    expect(layers[1]?.fields).toContainEqual(["Protocole transporté", "89 (OSPF)"]);
    expect(layers[2]?.fields.slice(0, 6)).toEqual([
      ["Version", "2"],
      ["Type", "1 (Hello)"],
      ["Identifiant du routeur", "10.13.0.1 (R1)"],
      ["Zone", "0.0.0.0"],
      ["Masque du réseau", "255.255.255.252"],
      ["Intervalles", "Hello 10 s, mort 40 s"],
    ]);
    const update = trace.find((entry) => entry.code === "ospf.lsu-sent" && entry.pdu?.kind === "ospf" && entry.pdu.type === "lsu" && entry.pdu.lsas[0]?.lsaType === "network");
    if (!update?.pdu) throw new Error("mise à jour attendue");
    const fields = pduLayers(update.pdu, names)[0]?.fields ?? [];
    expect(fields.find(([labelText]) => labelText === "LSA")?.[1]).toMatch(/^réseau \(2\) 10\.\d+\.0\.2, annonceur 10\.23\.0\.[12] \(R[23]\), séquence 0x8000000\d, âge \d+ s$/);
    expect(fields.find(([labelText]) => labelText === "Routeurs rattachés")?.[1]).toMatch(/\(R\d\), .*\(R\d\)/);
  });
});

describe("observation VRRP sur des échanges réels", () => {
  /** Exécution jusqu'à un instant donné, après des commandes appliquées une à une (bascule observable). */
  const until = (doc: NfgDocument, steps: Array<{ command: SimCommand | null; until: number }>) => {
    const created = createSimulation(doc);
    if (!created.ok) throw new Error("document refusé");
    const sim = created.simulation;
    const trace: TraceEntry[] = [];
    for (const step of steps) {
      if (step.command) sim.enqueue(step.command);
      trace.push(...sim.run({ until: step.until, maxEvents: 500_000 }).trace);
    }
    return { trace, snapshot: sim.snapshot() };
  };
  // Lien SW1–R1 (l2) coupé à 41 s puis rétabli à 50 s ; ping vers l'adresse virtuelle (Accept_Mode) et vers PC2.
  const cut: SimCommand = { type: "set-link", linkId: "l2", up: false };
  const runs = [
    until(vrrpScenario(), [
      { command: null, until: 41_000_000_000 },
      { command: { type: "ping", deviceId: "pc1", destination: "192.168.1.1", count: 1 }, until: 46_000_000_000 },
      { command: cut, until: 50_000_000_000 },
      { command: { type: "set-link", linkId: "l2", up: true }, until: 60_000_000_000 },
    ]),
    until(vrrpScenario({ owner: true }), [{ command: { type: "ping", deviceId: "pc1", destination: "10.3.0.10", count: 1 }, until: 45_000_000_000 }]),
  ];

  it("explique chaque décision VRRP aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("vrrp.")) continue;
        seen.add(entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    // « vrrp.ignored » (TTL ou VRID différents) ne se produit pas dans ces scénarios : gabarit vérifié par le test générique.
    for (const code of TRACE_CODES.filter((item) => item.startsWith("vrrp.") && item !== "vrrp.ignored")) expect(seen, code).toContain(code);
  });

  it("formule les explications attendues et met en évidence le paquet refusé", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const names = buildNameIndex(snapshot.devices);
    const text = (predicate: (entry: TraceEntry) => boolean) => {
      const entry = trace.find(predicate);
      if (!entry) throw new Error("décision attendue");
      return formatTrace(entry, names);
    };
    expect(text((entry) => entry.code === "vrrp.state" && entry.deviceId === "r2" && entry.params["to"] === "master")).toBe(
      "R2 ge0 devient maître du groupe VRRP 1 (aucune annonce du maître pendant Master_Down_Interval) : il répond désormais pour 192.168.1.1.",
    );
    expect(text((entry) => entry.code === "vrrp.gratuitous-arp" && entry.deviceId === "r2")).toBe(
      "R2 ge0 diffuse un ARP gratuit : 192.168.1.1 se trouve désormais à 00:00:5e:00:01:01.",
    );
    const refused = trace.find((entry) => entry.code === "vrrp.not-accepted");
    expect(refused && formatTrace(refused, names)).toBe("R1 refuse un paquet pour l'adresse virtuelle 192.168.1.1 : il n'en est pas propriétaire.");
    expect(refused && isLossOrError(refused)).toBe(true);
    expect(traceCategory("vrrp.state")).toBe("routing");
  });

  it("inspecte une annonce VRRP avec ses seuls champs modélisés", () => {
    const { trace, snapshot } = runs[1] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const advert = trace.find((entry) => entry.code === "eth.transmit" && entry.deviceId === "r1" && entry.pdu?.kind === "ethernet" && entry.pdu.destination === "01:00:5e:00:00:12");
    if (!advert?.pdu) throw new Error("annonce attendue");
    const layers = pduLayers(advert.pdu, buildNameIndex(snapshot.devices));
    expect(layers.map((layer) => layer.id)).toEqual(["ethernet", "ipv4", "vrrp"]);
    expect(layers[0]?.fields[0]).toEqual(["MAC source", "00:00:5e:00:01:01"]);
    expect(layers[1]?.fields).toContainEqual(["TTL", "255"]);
    expect(layers[1]?.fields).toContainEqual(["Protocole transporté", "112 (VRRP)"]);
    expect(layers[2]?.fields).toEqual([
      ["Version", "3"],
      ["Type", "1 (annonce)"],
      ["VRID", "1"],
      ["Priorité", "255 (propriétaire de l'adresse)"],
      ["Intervalle maximal", "100 cs (1,00 s)"],
      ["Adresses virtuelles", "192.168.1.1"],
    ]);
  });
});

describe("observation BGP sur des échanges réels", () => {
  const silent = new ScenarioBuilder("bgp-hold", "Voisin derrière un switch")
    .device("r1", "R-200", 0, 0).device("sw1", "S-24", 200, 0).device("r2", "R-200", 400, 0)
    .link("r1", "ge0", "sw1", "ge1").link("sw1", "ge2", "r2", "ge0").ip("r1", "ge0", "10.0.0.1/24").ip("r2", "ge0", "10.0.0.2/24")
    .bgp("r1", 65001, [["10.0.0.2", 65002]], []).bgp("r2", 65002, [["10.0.0.1", 65001]], [])
    .build();
  const lonely = new ScenarioBuilder("bgp-rst", "Voisin non configuré")
    .device("r1", "R-200", 0, 0).device("r2", "R-200", 200, 0)
    .link("r1", "ge0", "r2", "ge0").ip("r1", "ge0", "10.0.0.1/30").ip("r2", "ge0", "10.0.0.2/30")
    .bgp("r2", 65002, [["10.0.0.1", 65001]], [])
    .build();
  const wrongAs = new ScenarioBuilder("bgp-as", "AS inattendu")
    .device("r1", "R-200", 0, 0).device("r2", "R-200", 200, 0)
    .link("r1", "ge0", "r2", "ge0").ip("r1", "ge0", "10.0.0.1/30").ip("r2", "ge0", "10.0.0.2/30")
    .bgp("r1", 65001, [["10.0.0.2", 65099]], []).bgp("r2", 65002, [["10.0.0.1", 65001]], [])
    .build();
  const converge: SimCommand = { type: "clear-table", deviceId: "r1", table: "arp" };
  // Triangle : lien R1–R3 (l6) coupé ; voisin muet derrière un switch (l2) ; voisin non configuré ; AS inattendu.
  const runs = [
    run(bgpScenario(), [converge, { type: "set-link", linkId: "l6", up: false }]),
    run(silent, [converge, { type: "set-link", linkId: "l2", up: false }]),
    run(lonely, []),
    run(wrongAs, []),
    // Réseau de PC1 (l1) hors service : R1 cesse de l'annoncer, les autres le retirent.
    run(bgpScenario(), [converge, { type: "set-link", linkId: "l1", up: false }]),
  ];

  it("explique chaque décision BGP et TCP aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("bgp.") && !entry.code.startsWith("tcp.")) continue;
        seen.add(entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of TRACE_CODES.filter((item) => item.startsWith("bgp.") || item.startsWith("tcp."))) expect(seen, code).toContain(code);
  });

  it("formule les explications attendues, classe BGP dans le routage dynamique et inspecte un UPDATE", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const names = buildNameIndex(snapshot.devices);
    const text = (predicate: (entry: TraceEntry) => boolean) => {
      const entry = trace.find(predicate);
      if (!entry) throw new Error("décision attendue");
      return formatTrace(entry, names);
    };
    expect(text((entry) => entry.code === "bgp.loop-rejected" && entry.deviceId === "r3" && entry.params["network"] === "10.3.0.0/24" && entry.params["peer"] === "10.13.0.1")).toBe(
      "R3 rejette 10.3.0.0/24 reçu de 10.13.0.1 : le chemin 65001 65003 contient déjà son AS 65003 (boucle).",
    );
    expect(text((entry) => entry.code === "bgp.best-path" && entry.deviceId === "r1" && entry.params["network"] === "10.3.0.0/24" && entry.params["asPath"] === "65002 65003")).toBe(
      "R1 retient pour 10.3.0.0/24 le chemin 65002 65003 par 10.12.0.2 (0 autre(s) chemin(s) connu(s)).",
    );
    expect(traceCategory("bgp.best-path")).toBe("routing");
    const reset = runs[2]?.trace.find((entry) => entry.code === "tcp.reset" && entry.deviceId === "r1");
    expect(reset && isLossOrError(reset)).toBe(true);
    const update = trace.find((entry) => entry.code === "eth.transmit" && entry.pdu?.kind === "ethernet" && entry.pdu.payload.kind === "ipv4" && entry.pdu.payload.payload.kind === "tcp" && entry.pdu.payload.payload.payload?.type === "update");
    if (!update?.pdu) throw new Error("UPDATE attendu");
    const layers = pduLayers(update.pdu, names);
    expect(layers.map((layer) => layer.id)).toEqual(["ethernet", "ipv4", "tcp", "bgp"]);
    expect(layers[1]?.fields).toContainEqual(["Protocole transporté", "6 (TCP)"]);
    expect(layers[3]?.fields.map(([labelText]) => labelText)).toEqual(["Type", "Réseaux retirés", "ORIGIN", "AS_PATH", "NEXT_HOP", "Réseaux annoncés"]);
  });
});

describe("pertes et erreurs mises en évidence", () => {
  const codesWhere = (predicate: (entry: TraceEntry) => boolean) =>
    new Set(allScenarios().flatMap(({ trace }) => trace.filter(predicate).map((entry) => entry.code)));

  it("signale les pertes et erreurs réellement produites par le moteur", () => {
    const flagged = codesWhere(isLossOrError);
    for (const code of ["arp.failed", "ip.no-route", "ip.ttl-expired", "icmp.error-sent", "ping.error", "ping.failed", "ping.timeout", "command.link-down", "sim.interrupted"]) {
      expect(flagged, code).toContain(code);
    }
  });

  it("ne signale pas le fonctionnement normal", () => {
    const normal = codesWhere((entry) => !isLossOrError(entry));
    for (const code of ["arp.request-sent", "arp.reply-received", "switch.learn", "switch.flood-broadcast", "ip.forward", "ping.reply"]) {
      expect(normal, code).toContain(code);
    }
    expect(codesWhere(isLossOrError)).not.toContain("ping.reply");
  });

  it("classe une trame non émise comme une perte, une trame filtrée par une carte comme normale", () => {
    const entry = (code: TraceEntry["code"]): TraceEntry => ({ event: 1, parent: null, time: 0, deviceId: null, portId: null, exchange: null, code, params: {}, pdu: null });
    expect(isLossOrError(entry("eth.link-down"))).toBe(true);
    expect(isLossOrError(entry("eth.lost-in-transit"))).toBe(true);
    expect(isLossOrError(entry("nic.filtered"))).toBe(false);
    expect(isLossOrError({ ...entry("command.link-down"), params: { changed: false } })).toBe(false);
  });

  it("ne signale un bilan de ping que s'il y a eu des pertes", () => {
    const done = (lost: number): TraceEntry => ({
      event: 1,
      parent: null,
      time: 0,
      deviceId: null,
      portId: null,
      exchange: null,
      code: "ping.done",
      params: { sent: 4, received: 4 - lost, lost },
      pdu: null,
    });
    expect(isLossOrError(done(0))).toBe(false);
    expect(isLossOrError(done(1))).toBe(true);
  });
});

describe("résultats de ping", () => {
  it("décrit chaque écho et le bilan", () => {
    const { snapshot } = run(routedScenario(), [
      { type: "ping", deviceId: "pc1", destination: "192.168.2.10", count: 2 },
      { type: "ping", deviceId: "pc1", destination: "192.168.2.99", count: 1 },
    ]);
    const [success, unreachable] = snapshot.pings;
    const failedAttempt = unreachable?.attempts[0];
    if (!success || !unreachable || !failedAttempt) throw new Error("pings attendus");
    expect(success.attempts.map(pingAttemptText)[0]).toMatch(/^Réponse de 192\.168\.2\.10 : séquence 1, TTL 63, temps \d+,\d{3} µs$/);
    expect(pingSummary(success)?.summary).toBe("2 envoyé(s), 2 reçu(s), 0 perdu(s) (0 % de perte)");
    expect(pingSummary(success)?.hasLoss).toBe(false);
    expect(pingAttemptText(failedAttempt)).toBe(
      "Séquence 1 : hôte de destination inaccessible (signalé par 192.168.1.1)",
    );
    expect(pingSummary(unreachable)).toEqual({ summary: "1 envoyé(s), 0 reçu(s), 1 perdu(s) (100 % de perte)", rtt: null, hasLoss: true });
  });
});

describe("formats", () => {
  it("affiche instants et durées en français", () => {
    expect(formatSimTime(1_000_012_000)).toBe("1,000012 s");
    expect(formatDuration(500)).toBe("500 ns");
    expect(formatDuration(29_136)).toBe("29,136 µs");
    expect(formatDuration(4_000_000_000)).toBe("4,000 s");
  });

  it("explique chaque refus de commande", () => {
    for (const code of COMMAND_ERROR_CODES) {
      expect(formatCommandError(code, { max: 20, deviceName: "SW1", destination: "x", name: "x", reason: "format", table: "arp", url: "x", ssid: "x", portId: "sfp1", module: "SFP+-SR", value: "x" })).not.toMatch(/\{\w+\}/);
    }
    expect(formatCommandError("command.invalid-destination", { destination: "224.0.0.1", reason: "multicast" })).toBe(
      "« 224.0.0.1 » n'est pas une destination valide : plage multicast 224.0.0.0/4.",
    );
  });
});

describe("applications de test : textes", () => {
  const connect = (destination: string, port: number, protocol: "tcp" | "udp" = "tcp", deviceId = "pc1"): SimCommand => ({ type: "connect", deviceId, destination, port, protocol });
  const runs = [
    run(appsScenario(), [connect("10.0.0.10", 80), connect("10.0.0.10", 22), connect("10.0.0.10", 123, "udp"), connect("10.0.0.10", 9, "udp")]),
    run(appsScenario(), [connect("www.lab", 443), connect("nobody.lab", 80), connect("10.0.0.99", 80)]),
    run(appsScenario({ serverGateway: false }), [connect("10.0.0.10", 80), connect("8.8.8.8", 53, "udp", "srv")]),
  ];

  it("explique chaque décision des applications de test aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("app.") && entry.code !== "command.connect" && entry.code !== "tcp.reset") continue;
        seen.add(entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    // « app.reset » survient sur une requête web bloquée : couvert par les textes des profils de sécurité.
    for (const code of TRACE_CODES.filter((item) => (item.startsWith("app.") && item !== "app.reset") || item === "command.connect")) expect(seen, code).toContain(code);
  });

  it("formule les phrases attendues et classe les tests dans « TCP et applications »", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const names = buildNameIndex(snapshot.devices);
    const text = (code: string, protocol: string) => {
      const entry = trace.find((item) => item.code === code && item.params["protocol"] === protocol);
      if (!entry) throw new Error("décision attendue : " + code);
      return formatTrace(entry, names);
    };
    expect(text("app.refused", "tcp")).toBe("PC1 : 10.0.0.10 refuse la connexion TCP sur le port 22 (RST).");
    expect(text("app.refused", "udp")).toBe("PC1 : 10.0.0.10 signale que le port UDP 9 est fermé (ICMP « port inaccessible »).");
    expect(text("command.connect", "udp")).toBe("PC1 teste une connexion UDP vers 10.0.0.10, port 123.");
    expect(["app.sent", "tcp.reset", "command.connect"].map((code) => traceCategory(code as TraceEntry["code"]))).toEqual(["app", "app", "app"]);
  });

  it("détaille la demande UDP et l’erreur ICMP qui cite les ports du datagramme", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const names = buildNameIndex(snapshot.devices);
    const request = trace.find((entry) => entry.code === "app.request-received");
    expect(request?.pdu && pduLayers(request.pdu, names).map((layer) => [layer.id, layer.fields.map(([label, value]) => label + " = " + value)])).toEqual([
      ["udp", ["Port source = " + String(request?.pdu?.kind === "udp" ? request.pdu.sourcePort : ""), "Port destination = 123"]],
      ["app", ["Type = demande", "Données = 48 octets", expect.stringMatching(/^Émission du client \(ns\) = \d+$/)]],
    ]);
    const error = trace.find((entry) => entry.code === "app.refused" && entry.params["protocol"] === "udp");
    const quoted = error?.pdu ? pduLayers(error.pdu, names).find((layer) => layer.id === "quoted") : undefined;
    expect(quoted?.fields.at(-1)?.[1]).toMatch(/^UDP, port source \d+, port destination 9$/);
  });

  it("résume l’issue de chaque test pour la console et le panneau", () => {
    const outcomes = runs.flatMap(({ snapshot }) => snapshot.connections.map((view) => [view.status, connectionOutcome(view)?.failed]));
    expect(outcomes).toEqual([
      ["connected", false],
      ["refused", true],
      ["connected", false],
      ["refused", true],
      ["connected", false],
      ["unresolved", true],
      ["unreachable", true],
      ["timeout", true],
      ["failed", true],
    ]);
    const timeout = runs[2]?.snapshot.connections[0];
    expect(timeout && connectionOutcome(timeout)?.text).toBe("Aucune réponse de 10.0.0.10, port 80, après 3 émission(s) : délai dépassé.");
    expect(formatCommandError("command.too-many-connections", { max: 16 })).toBe("Déjà 16 tests de connexion en cours : attendez la fin de l'un d'eux.");
  });
});

describe("pare-feu : textes", () => {
  const connect = (deviceId: string, destination: string, port: number, protocol: "tcp" | "udp" = "tcp"): SimCommand => ({ type: "connect", deviceId, destination, port, protocol });
  const base = firewallScenario();
  const deny = ok(setFirewallPolicy(base, { deviceId: "fw1", policy: { id: 40, name: "", enabled: true, from: ["lan"], to: ["dmz"], sources: ["all"], destinations: ["all"], services: ["ALL"], action: "deny", log: true, sourceNat: null, schedule: null, profile: null } })).document;
  const closedDns = ok(setListeningPort(base, { deviceId: "ext", protocol: "udp", port: 53, listening: false })).document;
  const runs = [
    run(base, [connect("pc1", "10.0.0.10", 80), connect("pc1", "10.0.0.10", 22), connect("ext", "10.0.0.10", 443), { type: "ping", deviceId: "ext", destination: "203.0.113.2", count: 1 }]),
    run(deny, [connect("pc1", "10.0.0.10", 22)]),
    run(closedDns, [connect("pc1", "198.51.100.10", 53, "udp")]),
    run(firewallScenario({ dmzZone: false }), [connect("pc1", "10.0.0.10", 80)]),
    run(base, [connect("pc1", "10.0.0.10", 80)], { parameters: { firewallTimeouts: { ...DEFAULT_PARAMETERS.firewallTimeouts, tcpSynRecv: 1 } } }),
    // NAT : source par l'interface et par plage (ARP mandataire), publication, erreur liée traduite, horaire écarté.
    run(natScenario(), [connect("pc1", "198.51.100.10", 80), connect("srv", "198.51.100.10", 80), connect("ext", "203.0.113.2", 80), connect("pc1", "198.51.100.10", 123, "udp")]),
    run(natScenario({ clock: ["sat", 600] }), [connect("ext", "203.0.113.4", 443)]),
  ];

  it("explique chaque décision du pare-feu aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("fw.")) continue;
        seen.add(entry.code === "fw.deny" ? `fw.deny/${String(entry.params["reason"])}` : entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    // Inspection et blocage par un profil : couverts par les textes des profils de sécurité.
    // Codes couverts par leurs propres scénarios (profils, pare-feux logiques).
    const profileCodes = new Set(["fw.deny", "fw.inspected", "fw.blocked", "fw.domain-isolated"]);
    for (const code of TRACE_CODES.filter((item) => item.startsWith("fw.") && !profileCodes.has(item))) expect(seen, code).toContain(code);
    for (const variant of ["fw.deny/policy", "fw.deny/implicit", "fw.deny/no-zone"]) expect(seen, variant).toContain(variant);
  });

  it("formule les décisions attendues et les classe dans « Pare-feu »", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const names = buildNameIndex(snapshot.devices);
    const text = (code: string) => {
      const entry = trace.find((item) => item.code === code);
      if (!entry) throw new Error("décision attendue : " + code);
      return formatTrace(entry, names);
    };
    expect(text("fw.accept")).toBe("FW1 accepte le flux TCP 192.168.1.10 → 10.0.0.10, port 80 (LAN → DMZ) par la politique 20 ; session n° 1 créée.");
    expect(text("fw.reject")).toBe("FW1 rejette le flux TCP 192.168.1.10 → 10.0.0.10, port 22 (LAN → DMZ) par la politique 40 et prévient la source (ICMP « communication interdite »).");
    expect(text("fw.deny")).toBe("FW1 refuse le flux TCP 198.51.100.10 → 10.0.0.10, port 443 (WAN → DMZ) : aucune politique ne correspond (refus implicite).");
    expect(traceCategory("fw.accept")).toBe("firewall");
  });
});

describe("profils de sécurité : textes", () => {
  const web = (url: string): SimCommand => ({ type: "web", deviceId: "pc1", url });
  const runs = [
    run(securityScenario(), [web("http://actu.example/index.html"), web("http://www.jeu.example/"), web("https://www.jeu.example/"), web("http://stockage.example/eicar.com"), web("https://actu.example/../x")]),
    run(securityScenario({ tlsInspection: true }), [web("https://actu.example/../x")]),
  ];

  it("explique chaque décision web et chaque blocage aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        const relevant = entry.code.startsWith("web.") || entry.code === "command.web" || entry.code === "app.reset" || entry.code === "fw.inspected" || entry.code === "fw.blocked";
        if (!relevant) continue;
        seen.add(entry.code === "fw.blocked" ? `fw.blocked/${String(entry.params["action"])}` : entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of ["command.web", "web.request-sent", "web.request-received", "web.response-received", "app.reset", "fw.inspected", "fw.blocked/page", "fw.blocked/reset"]) expect(seen, code).toContain(code);
  });

  it("formule le blocage, la page reçue et l'issue de la requête", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const names = buildNameIndex(snapshot.devices);
    const blocked = trace.find((entry) => entry.code === "web.response-received" && entry.params["reason"] === "category");
    expect(blocked && formatTrace(blocked, names)).toBe("PC1 reçoit une page de blocage de FW1 (catégorie : Jeux).");
    const inspected = trace.find((entry) => entry.code === "fw.inspected" && entry.params["host"] === "actu.example" && entry.params["encrypted"] === true);
    expect(inspected && formatTrace(inspected, names)).toBe("FW1 inspecte la requête vers actu.example : Actualités, Navigation web, chemin illisible (chiffré).");
    const outcomes = snapshot.connections.map((view) => connectionOutcome(view)?.text);
    expect(outcomes).toEqual([
      "Réponse 200 de 198.51.100.10 : index.html (1664 octets annoncés).",
      "Bloquée par FW1 (catégorie : Jeux) : page de blocage reçue.",
      "Connexion réinitialisée par 198.51.100.10 après son ouverture (RST).",
      "Bloquée par FW1 (antivirus : eicar.com) : page de blocage reçue.",
      "Réponse 200 de 198.51.100.10 : x (1088 octets annoncés).",
    ]);
  });
});

describe("SD-WAN : textes", () => {
  const second = 1_000_000_000;
  function sdwanRun(cuts: readonly string[]) {
    const created = createSimulation(sdwanScenario());
    if (!created.ok) throw new Error("document refusé");
    const sim = created.simulation;
    const trace: TraceEntry[] = [...sim.run({ until: second, maxEvents: 200_000 }).trace];
    for (const linkId of cuts) sim.enqueue({ type: "set-link", linkId, up: false });
    trace.push(...sim.run({ until: 9 * second, maxEvents: 200_000 }).trace);
    sim.enqueue({ type: "ping", deviceId: "pc1", destination: "198.51.100.10", count: 1 });
    trace.push(...sim.run({ until: 12 * second, maxEvents: 200_000 }).trace);
    for (const linkId of cuts) sim.enqueue({ type: "set-link", linkId, up: true });
    trace.push(...sim.run({ until: 20 * second, maxEvents: 200_000 }).trace);
    return { trace, snapshot: sim.snapshot() };
  }
  const runs = [sdwanRun(["l4"]), sdwanRun(["l2", "l3"])];

  it("explique sondes, pannes, rétablissements et bascules aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("sdwan.")) continue;
        seen.add(entry.code === "sdwan.switch" && entry.params["to"] === null ? "sdwan.switch/none" : entry.code === "sdwan.switch" && entry.params["from"] === null ? "sdwan.switch/restored" : entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of ["sdwan.probe-sent", "sdwan.probe-reply", "sdwan.probe-lost", "sdwan.member-down", "sdwan.member-up", "sdwan.switch", "sdwan.switch/none", "sdwan.switch/restored"]) expect(seen, code).toContain(code);
    expect(traceCategory("sdwan.switch")).toBe("firewall");
  });

  it("formule la panne d'un lien et la bascule", () => {
    const { trace, snapshot } = runs[0] ?? { trace: [], snapshot: undefined };
    if (!snapshot) throw new Error("scénario attendu");
    const names = buildNameIndex(snapshot.devices);
    const text = (code: string, index = 0) => {
      const entry = trace.filter((item) => item.code === code)[index];
      return entry ? formatTrace(entry, names) : "";
    };
    expect(text("sdwan.member-down")).toBe("FW1 déclare le lien ge2 hors service après 3 sondes perdues de suite.");
    expect(text("sdwan.switch")).toBe("FW1 fait passer le trafic sortant du lien ge2 au lien ge3.");
    expect(text("sdwan.switch", 1)).toBe("FW1 fait passer le trafic sortant du lien ge3 au lien ge2 ; sessions supprimées : 1.");
  });
});

describe("VPN : textes", () => {
  const second = 1_000_000_000;
  function vpnRun(options: Parameters<typeof vpnScenario>[0], steps: (sim: ReturnType<typeof startSim>) => TraceEntry[]) {
    const sim = startSim(vpnScenario(options));
    const trace = [...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace, ...steps(sim)];
    return { trace, snapshot: sim.snapshot() };
  }
  function startSim(doc: NfgDocument) {
    const created = createSimulation(doc);
    if (!created.ok) throw new Error("document refusé");
    return created.simulation;
  }
  const pingAndSettle = (sim: ReturnType<typeof startSim>, from: string) => {
    sim.enqueue({ type: "ping", deviceId: from, destination: "192.168.2.10", count: 1 });
    return sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace;
  };
  const runs = [
    vpnRun({}, (sim) => [...pingAndSettle(sim, "pc1"), ...sim.run({ until: 6 * second, maxEvents: 200_000 }).trace]),
    vpnRun({ keyMismatch: true }, (sim) => [...sim.run({ until: 6 * second, maxEvents: 200_000 }).trace, ...pingAndSettle(sim, "pc1")]),
    vpnRun({ selectorMismatch: true }, () => []),
    vpnRun({ outsider: true }, (sim) => pingAndSettle(sim, "srv")),
    vpnRun({}, (sim) => {
      sim.enqueue({ type: "set-link", linkId: "l3", up: false });
      return [...sim.run({ until: 21 * second, maxEvents: 200_000 }).trace, ...pingAndSettle(sim, "pc1")];
    }),
  ];

  it("explique négociation, refus, vivacité, encapsulation et refus sans tunnel aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("vpn.")) continue;
        const variant = entry.code === "vpn.ike-sent" || entry.code === "vpn.ike-received" ? String(entry.params["type"]) : entry.code === "vpn.esp-dropped" ? String(entry.params["reason"]) : null;
        seen.add(variant === null ? entry.code : `${entry.code}/${variant}`);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of [
      "vpn.ike-sent/init",
      "vpn.ike-sent/accept",
      "vpn.ike-sent/reject",
      "vpn.ike-sent/dpd",
      "vpn.ike-received/dpd-ack",
      "vpn.tunnel-up",
      "vpn.refused",
      "vpn.rejected",
      "vpn.dpd-missed",
      "vpn.tunnel-down",
      "vpn.encapsulated",
      "vpn.decapsulated",
      "vpn.esp-dropped/selectors",
      "vpn.no-tunnel",
    ]) expect(seen, code).toContain(code);
    expect(traceCategory("vpn.tunnel-up")).toBe("firewall");
  });

  it("formule le refus d'authentification, l'encapsulation et le refus sans tunnel", () => {
    const text = (index: number, code: string, level: "beginner" | "technical" = "beginner") => {
      const run = runs[index];
      const entry = run?.trace.find((item) => item.code === code);
      return run && entry ? formatTrace(entry, buildNameIndex(run.snapshot.devices), level) : "";
    };
    expect(text(1, "vpn.refused")).toBe("FW1 refuse le tunnel demandé par 198.51.100.2 : identifiant de clé différent.");
    expect(text(1, "vpn.refused", "technical")).toMatch(/^Demande refusée par une notification AUTHENTICATION_FAILED \(24\)/);
    expect(text(0, "vpn.encapsulated")).toBe("FW1 encapsule le paquet 192.168.1.10 → 192.168.2.10 dans le tunnel SITE-B, vers 198.51.100.2.");
    expect(text(4, "vpn.no-tunnel")).toBe("FW1 n'envoie rien vers 192.168.2.10 : le tunnel SITE-B n'est pas établi (hors service).");
  });

  it("inspecteur : en-tête ESP, puis le paquet protégé ; message IKE avec ses sélecteurs", () => {
    const run = runs[0];
    if (!run) throw new Error("scénario attendu");
    const names = buildNameIndex(run.snapshot.devices);
    const encapsulated = run.trace.find((entry) => entry.code === "vpn.encapsulated");
    const init = run.trace.find((entry) => entry.code === "vpn.ike-sent" && entry.params["type"] === "init");
    if (!encapsulated?.pdu || !init?.pdu) throw new Error("PDU attendues");
    const esp = pduLayers(encapsulated.pdu, names);
    expect(esp.map((layer) => layer.id)).toEqual(["esp", "ipv4", "icmp"]);
    expect(esp[0]?.fields.find(([label]) => label === "Numéro de séquence")?.[1]).toBe("1");
    const ike = pduLayers(init.pdu, names);
    expect(ike[0]?.fields.find(([label]) => label === "Sélecteurs de trafic")?.[1]).toBe("192.168.2.0/24 → 192.168.1.0/24");
    expect(ike[0]?.fields.find(([label]) => label === "Identifiant de clé")?.[1]).toBe("« CLE-AB » (authentification simulée, aucune clé)");
  });
});

describe("VPN d'accès distant : textes", () => {
  const second = 1_000_000_000;
  function remoteRun(options: Parameters<typeof remoteAccessScenario>[0], commands: readonly SimCommand[], until: number | null = null, cut: string | null = null) {
    const created = createSimulation(remoteAccessScenario(options));
    if (!created.ok) throw new Error("document refusé");
    const sim = created.simulation;
    const trace: TraceEntry[] = [];
    for (const command of commands) {
      sim.enqueue(command);
      trace.push(...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace);
    }
    if (cut) sim.enqueue({ type: "set-link", linkId: cut, up: false });
    if (until !== null) trace.push(...sim.run({ until, maxEvents: 200_000 }).trace);
    return { trace, snapshot: sim.snapshot() };
  }
  const connectNom = (deviceId: string, keyId = "NOMADE"): SimCommand => ({ type: "vpn-connect", deviceId, gateway: "203.0.113.2", keyId });
  const runs = [
    remoteRun({}, [connectNom("nom1"), { type: "ping", deviceId: "nom1", destination: "192.168.1.10", count: 1 }, { type: "vpn-disconnect", deviceId: "nom1" }, { type: "ping", deviceId: "pc1", destination: "10.8.0.10", count: 1 }]),
    remoteRun({}, [connectNom("nom1", "AUTRE")]),
    remoteRun({ singleAddress: true }, [connectNom("nom1"), connectNom("nom2")]),
    remoteRun({}, [connectNom("nom1")], 21 * second, "l4"),
  ];

  it("explique connexion, attribution, refus, déconnexion et perte du poste aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("vpn.") && !entry.code.startsWith("command.vpn-")) continue;
        seen.add(entry.params["remote"] === true ? `${entry.code}/remote` : entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of [
      "command.vpn-connect",
      "command.vpn-disconnect",
      "vpn.client-up",
      "vpn.client-rejected",
      "vpn.client-down",
      "vpn.client-assigned",
      "vpn.client-removed",
      "vpn.refused/remote",
      "vpn.ike-sent/remote",
      "vpn.ike-received/remote",
      "vpn.encapsulated/remote",
      "vpn.decapsulated/remote",
      "vpn.dpd-missed/remote",
      "vpn.no-tunnel/remote",
    ]) expect(seen, code).toContain(code);
    expect(traceCategory("command.vpn-connect")).toBe("firewall");
  });

  it("formule l'attribution, la connexion, le refus faute d'adresse et la perte du poste", () => {
    const text = (index: number, code: string, level: "beginner" | "technical" = "beginner") => {
      const run = runs[index];
      const entry = run?.trace.find((item) => item.code === code);
      return run && entry ? formatTrace(entry, buildNameIndex(run.snapshot.devices), level) : "";
    };
    expect(text(0, "vpn.client-assigned")).toBe("FW1 attribue l'adresse 10.8.0.10 au poste distant 192.0.2.10.");
    expect(text(0, "vpn.client-up")).toBe("NOM1 est connecté au VPN de 203.0.113.2 avec l'adresse 10.8.0.10 (réseaux joignables : 192.168.1.0/24).");
    expect(text(0, "vpn.no-tunnel")).toBe("FW1 n'envoie rien vers 10.8.0.10 : aucun poste distant connecté n'utilise cette adresse.");
    expect(text(2, "vpn.client-rejected")).toBe("NOM2 : la connexion VPN est refusée par 203.0.113.2 (plus aucune adresse libre dans la plage).");
    expect(text(2, "vpn.client-rejected", "technical")).toMatch(/^Notification INTERNAL_ADDRESS_FAILURE \(36\) reçue/);
    expect(text(3, "vpn.client-removed")).toBe("FW1 libère l'adresse 10.8.0.10 du poste distant 192.0.2.10 : le poste ne répond plus.");
  });
});

describe("Haute disponibilité : textes", () => {
  const second = 1_000_000_000;
  function haRun(steps: ReadonlyArray<readonly [number, SimCommand | null]>, until: number) {
    const created = createSimulation(haScenario());
    if (!created.ok) throw new Error("document refusé");
    const sim = created.simulation;
    const trace: TraceEntry[] = [];
    for (const [time, command] of steps) {
      trace.push(...sim.run({ until: time, maxEvents: 200_000 }).trace);
      if (command) sim.enqueue(command);
    }
    trace.push(...sim.run({ until, maxEvents: 200_000 }).trace);
    return { trace, snapshot: sim.snapshot() };
  }
  const runs = [
    haRun(
      [
        [1 * second, { type: "ping", deviceId: "pc1", destination: "198.51.100.10", count: 6 }],
        [2 * second, { type: "ping", deviceId: "pc2", destination: "198.51.100.10", count: 1 }],
        [3.5 * second, { type: "set-link", linkId: "l3", up: false }],
        [8 * second, { type: "set-link", linkId: "l3", up: true }],
      ],
      11 * second,
    ),
    haRun([[1.5 * second, { type: "set-link", linkId: "l9", up: false }]], 6 * second),
  ];

  it("explique battements, élection, bascule, adresses virtuelles et refus du passif aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("ha.")) continue;
        seen.add(entry.code === "ha.role" ? `ha.role/${String(entry.params["to"])}` : entry.code === "ha.priority" ? `ha.priority/${entry.params["effective"] === 0 ? "down" : "up"}` : entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of ["ha.heartbeat-sent", "ha.heartbeat-received", "ha.role/active", "ha.role/passive", "ha.peer-lost", "ha.priority/down", "ha.priority/up", "ha.gratuitous-arp", "ha.arp-reply", "ha.standby-dropped"]) {
      expect(seen, code).toContain(code);
    }
    expect(traceCategory("ha.role")).toBe("firewall");
  });

  it("formule l'élection, la bascule et le refus du passif ; l'inspecteur montre le battement", () => {
    const run = runs[0];
    if (!run) throw new Error("scénario attendu");
    const names = buildNameIndex(run.snapshot.devices);
    const text = (code: string, deviceId: string, index = 0) => {
      const entry = run.trace.filter((item) => item.code === code && item.deviceId === deviceId)[index];
      return entry ? formatTrace(entry, names) : "";
    };
    expect(text("ha.role", "fw1")).toBe("FW1 devient le membre actif : sa priorité (200) l'emporte sur celle du pair (100).");
    expect(text("ha.role", "fw2")).toBe("FW2 devient membre passif : le pair a la priorité (200 contre 100).");
    expect(text("ha.priority", "fw1")).toBe("FW1 : l'interface surveillée ge0 est inactive, sa priorité tombe à 0.");
    expect(text("ha.standby-dropped", "fw2")).toMatch(/^FW2, passif, ignore le paquet 192\.168\.1\.11 → 198\.51\.100\.10/);
    const heartbeat = run.trace.find((entry) => entry.code === "ha.heartbeat-sent" && entry.deviceId === "fw1" && typeof entry.params["sessions"] === "number" && entry.params["sessions"] > 0);
    if (!heartbeat?.pdu) throw new Error("battement attendu");
    const layers = pduLayers(heartbeat.pdu, names);
    expect(layers.map((layer) => layer.id)).toEqual(["ha"]);
    expect(layers[0]?.fields.find(([label]) => label === "Sessions recopiées")?.[1]).toBe("1");
  });
});

describe("Pare-feux logiques : textes", () => {
  const created = createSimulation(domainsScenario());
  if (!created.ok) throw new Error("document refusé");
  const sim = created.simulation;
  sim.enqueue({ type: "ping", deviceId: "pca", destination: "10.2.0.10", count: 1 });
  sim.enqueue({ type: "ping", deviceId: "pca", destination: "10.2.0.1", count: 1 });
  sim.enqueue({ type: "ping", deviceId: "pca", destination: "198.51.100.10", count: 1 });
  const trace = sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace;
  const snapshot = sim.snapshot();
  const names = buildNameIndex(snapshot.devices);

  it("explique l'isolement aux deux niveaux, sans paramètre manquant ; le journal nomme le pare-feu logique", () => {
    const isolated = trace.filter((entry) => entry.code === "fw.domain-isolated");
    expect(isolated).toHaveLength(2);
    for (const entry of isolated) {
      for (const level of ["beginner", "technical"] as const) expect(formatTrace(entry, names, level)).not.toMatch(/\{\w+\}|undefined|null|NaN/);
    }
    expect(isolated[0] && formatTrace(isolated[0], names)).toBe("FW1 refuse le flux ICMP 10.1.0.10 → 10.2.0.10 : il passerait du pare-feu logique CLIENT-A à CLIENT-B, isolés l'un de l'autre.");
    expect(traceCategory("fw.domain-isolated")).toBe("firewall");
    const log = snapshot.devices.find((device) => device.deviceId === "fw1")?.firewall?.log ?? [];
    expect(log.map(firewallLogText)[0]).toMatch(/isolement vers le pare-feu logique : CLIENT-B · pare-feu logique CLIENT-A$/);
  });
});

describe("Cloud Manager : textes", () => {
  const second = 1_000_000_000;
  function cloudRun(options: Parameters<typeof cloudScenario>[0], outage: boolean) {
    const created = createSimulation(cloudScenario(options));
    if (!created.ok) throw new Error("document refusé");
    const sim = created.simulation;
    const trace = [...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace];
    if (outage) {
      sim.enqueue({ type: "set-link", linkId: "l1", up: false });
      trace.push(...sim.run({ until: 41 * second, maxEvents: 200_000 }).trace);
      sim.enqueue({ type: "set-link", linkId: "l1", up: true });
      trace.push(...sim.run({ until: 51 * second, maxEvents: 200_000 }).trace);
    }
    return { trace, snapshot: sim.snapshot() };
  }
  /** Mise à jour fictive d'AP1 : ordre, téléchargement, redémarrage, retour. */
  function updateRun() {
    const created = createSimulation(wifiScenario({ firmware: { "AP-1": "1.1.0" } }));
    if (!created.ok) throw new Error("document refusé");
    const trace = [...created.simulation.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace];
    return { trace, snapshot: created.simulation.snapshot() };
  }
  const runs = [cloudRun({}, true), cloudRun({ claimed: false }, false), updateRun()];

  it("explique rendez-vous, adoption, non-revendication, perte et retour du contrôleur aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of runs) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("cloud.")) continue;
        seen.add(entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of TRACE_CODES.filter((item) => item.startsWith("cloud."))) expect(seen, code).toContain(code);
    expect(traceCategory("cloud.config-applied")).toBe("cloud");
  });

  it("formule l'adoption et la perte du contrôleur ; l'inspecteur montre le message de gestion", () => {
    const run = runs[0];
    if (!run) throw new Error("scénario attendu");
    const names = buildNameIndex(run.snapshot.devices);
    const text = (code: string) => {
      const entry = run.trace.find((item) => item.code === code);
      return entry ? formatTrace(entry, names) : "";
    };
    expect(text("cloud.checkin-received")).toBe("CLOUD reçoit le rendez-vous de NFS-0000-0001 depuis 203.0.113.2 (revendiqué).");
    expect(text("cloud.controller-lost")).toBe("SW1 ne joint plus le contrôleur (3 rendez-vous sans réponse) ; il continue avec sa dernière configuration.");
    const sent = run.trace.find((entry) => entry.code === "cloud.config-sent");
    if (!sent?.pdu) throw new Error("message attendu");
    const layer = pduLayers(sent.pdu, names)[0];
    expect(layer?.id).toBe("cloud");
    expect(layer?.fields.find(([label]) => label === "Ports configurés")?.[1]).toBe("ge4 : accès VLAN 20");
  });
});

describe("Wi-Fi : textes", () => {
  const second = 1_000_000_000;
  /** Parcours couvrant les décisions Wi-Fi : refus, association, 802.1X, portail captif, trame perdue en vol. */
  function wifiRun() {
    const created = createSimulation(wifiScenario());
    if (!created.ok) throw new Error("document refusé");
    const sim = created.simulation;
    const trace: TraceEntry[] = [];
    const run = (command?: SimCommand) => {
      if (command && !sim.enqueue(command).ok) throw new Error(`commande refusée : ${command.type}`);
      trace.push(...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace);
    };
    const connect = (deviceId: string, ssid: string, passphrase: string | null, identity: string | null = null, password: string | null = null) => {
      run({ type: "wifi-connect", deviceId, ssid, passphrase, identity, password });
    };
    run();
    connect("lap1", "Eleves", "mauvaise-phrase");
    connect("lap1", "Eleves", "phrase-eleves");
    run({ type: "ping", deviceId: "pc1", destination: "192.168.20.100", count: 1 });
    connect("lap2", "Inexistant", null);
    connect("lap2", "Profs", null, "alice", "Prof-2026");
    connect("lap2", "Profs", null, "bob", "Prof-2026");
    run({ type: "set-link", linkId: "l1", up: false });
    connect("lap2", "Profs", null, "alice", "Prof-2026");
    run({ type: "set-link", linkId: "l1", up: true });
    connect("lap2", "Invites", null);
    run({ type: "ping", deviceId: "lap2", destination: "192.168.30.1", count: 1 });
    run({ type: "wifi-accept", deviceId: "lap2" });
    // Trame en vol vers LAP1 au moment où il se déconnecte, puis échos vers un client parti.
    if (!sim.enqueue({ type: "ping", deviceId: "pc1", destination: "192.168.20.100", count: 1 }).ok) throw new Error("ping refusé");
    for (let index = 0; index < 1_000; index += 1) {
      const step = sim.run({ maxEvents: 1 }).trace;
      trace.push(...step);
      if (step.some((entry) => entry.code === "wifi.transmit" && entry.params["toDeviceId"] === "lap1")) break;
    }
    run({ type: "wifi-disconnect", deviceId: "lap1" });
    run({ type: "ping", deviceId: "pc1", destination: "192.168.20.100", count: 2 });
    trace.push(...sim.run({ until: sim.snapshot().time + 11 * second, maxEvents: 200_000 }).trace);
    return { trace, snapshot: sim.snapshot() };
  }
  const run = wifiRun();
  const names = buildNameIndex(run.snapshot.devices);

  it("explique chaque décision Wi-Fi aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const entry of run.trace) {
      if (!entry.code.startsWith("wifi.") && !entry.code.startsWith("command.wifi-")) continue;
      seen.add(entry.code);
      for (const level of ["beginner", "technical"] as const) {
        expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
      }
    }
    // « wifi.not-associated » est un garde-fou (comme « eth.no-link ») : tout émetteur vérifie d'abord que l'interface est active.
    for (const code of TRACE_CODES.filter((item) => (item.startsWith("wifi.") || item.startsWith("command.wifi-")) && item !== "wifi.not-associated" && item !== "wifi.ap-lost" && item !== "wifi.policy-blocked")) expect(seen, code).toContain(code);
    expect([traceCategory("wifi.associated"), traceCategory("command.wifi-connect")]).toEqual(["wifi", "wifi"]);
  });

  it("formule association, refus et 802.1X ; l'inspecteur montre les SSID envoyés sans phrase", () => {
    const text = (code: string, match: (entry: TraceEntry) => boolean = () => true) => {
      const entry = run.trace.find((item) => item.code === code && match(item));
      return entry ? formatTrace(entry, names) : "";
    };
    expect(text("wifi.associated")).toBe("AP1 associe LAP1 au SSID Eleves (VLAN 20).");
    expect(text("wifi.key-checked", (entry) => entry.params["ok"] === false)).toMatch(/^AP1 compare la phrase de .+ à celle du SSID Eleves : elle ne correspond pas\.$/);
    expect(text("wifi.failed")).toBe("LAP1 n'a pas pu rejoindre le SSID Eleves : phrase incorrecte.");
    expect(text("wifi.auth-checked", (entry) => entry.params["accepted"] === false)).toBe("CLOUD refuse l'identité bob présentée par le point d'accès NFS-0000-0002 : identité inconnue.");
    expect(text("wifi.associated", (entry) => entry.params["ssid"] === "Invites")).toBe("AP1 associe LAP2 au SSID Invites (VLAN 30), portail captif à accepter.");
    expect(text("command.wifi-connect", (entry) => entry.params["identity"] === "alice")).toBe("LAP2 demande à rejoindre le réseau Wi-Fi Profs avec l'identité alice.");
    const sent = run.trace.find((entry) => entry.code === "cloud.config-sent" && entry.params["serial"] === "NFS-0000-0002");
    if (!sent?.pdu) throw new Error("message attendu");
    const fields = pduLayers(sent.pdu, names)[0]?.fields ?? [];
    expect(fields.find(([label]) => label === "SSID envoyés")?.[1]).toBe("Eleves (WPA2 personnel, VLAN 20, politique Lycee), Invites (ouvert, VLAN 30), Profs (802.1X, VLAN 20)");
    expect(JSON.stringify(fields)).not.toContain("phrase-eleves");
  });

  it("explique les refus de commande Wi-Fi", () => {
    expect(formatCommandError("command.not-wireless", { deviceId: "pc1", deviceName: "PC1" })).toBe("PC1 n'a pas d'interface Wi-Fi : utilisez un portable.");
    expect(formatCommandError("command.no-portal", { deviceId: "lap1", deviceName: "LAP1" })).toBe("LAP1 n'a aucun portail captif à accepter.");
  });
});

describe("PoE : textes", () => {
  function poeRun(options: Parameters<typeof wifiScenario>[0], steps: readonly SimCommand[]) {
    const created = createSimulation(wifiScenario(options));
    if (!created.ok) throw new Error("document refusé");
    const sim = created.simulation;
    const trace: TraceEntry[] = [...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace];
    for (const step of steps) {
      if (!sim.enqueue(step).ok) throw new Error(`commande refusée : ${step.type}`);
      trace.push(...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace);
    }
    return { trace, snapshot: sim.snapshot() };
  }
  const cut = poeRun({ secondAp: true, thirdAp: true }, [
    { type: "wifi-connect", deviceId: "lap1", ssid: "Eleves", passphrase: "phrase-eleves", identity: null, password: null },
    { type: "set-link", linkId: "l4", up: false },
    { type: "set-link", linkId: "l4", up: true },
  ]);
  const configured = poeRun({ secondAp: true, thirdAp: true, poeOff: ["ge2"], disabled: ["ge3"] }, []);

  it("explique alimentation, refus, extinction et ports désactivés aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of [cut, configured]) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("poe.") && entry.code !== "switch.port-disabled" && entry.code !== "wifi.ap-lost") continue;
        seen.add(entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of TRACE_CODES.filter((item) => item.startsWith("poe.") || item === "switch.port-disabled" || item === "wifi.ap-lost")) expect(seen, code).toContain(code);
    expect(traceCategory("poe.powered")).toBe("link");
  });

  it("formule le budget épuisé et la coupure ; « show poe » liste les ports qui alimentent", () => {
    const names = buildNameIndex(cut.snapshot.devices);
    const text = (code: string, deviceId: string) => {
      const entry = cut.trace.find((item) => item.code === code && item.deviceId === deviceId);
      return entry ? formatTrace(entry, names) : "";
    };
    expect(text("poe.denied", "ap3")).toBe("AP3 reste éteint : budget PoE de SW1 insuffisant (60 W sur 60 W déjà réservés, 30 W demandés).");
    expect(text("poe.power-lost", "ap1")).toBe("AP1 s'éteint : câble coupé.");
    expect(text("wifi.ap-lost", "lap1")).toBe("LAP1 perd sa connexion au SSID Eleves : AP1 s'est éteint.");
    const sw1 = cut.snapshot.devices.find((device) => device.deviceId === "sw1");
    expect(showPoe(sw1?.poe ?? null, names)).toEqual(["Budget 60 W · 60 W réservés", "ge2 · refusé · AP1", "ge4 · alimente · AP2 · 30 W", "ge5 · alimente · AP3 · 30 W"]);
    const ap1 = cut.snapshot.devices.find((device) => device.deviceId === "ap1");
    expect(showPoe(ap1?.poe ?? null, names)).toEqual(["Éteint : budget PoE de SW1 insuffisant (30 W demandés)"]);
  });
});

describe("Câblage cuivre : textes", () => {
  function copperRun(doc: NfgDocument, steps: readonly SimCommand[] = []) {
    const created = createSimulation(doc);
    if (!created.ok) throw new Error("document refusé");
    const sim = created.simulation;
    const trace: TraceEntry[] = [...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace];
    for (const step of steps) {
      if (!sim.enqueue(step).ok) throw new Error(`commande refusée : ${step.type}`);
      trace.push(...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace);
    }
    return { trace, snapshot: sim.snapshot() };
  }
  /** Poste relié à un switch par le câble donné (catégorie 6, longueur, brochages). */
  function cabled(pc: "PC" | "PC-100", sw: "S-24" | "S-8", length: number, ends: readonly ["T568A" | "T568B", "T568A" | "T568B"]) {
    return new ScenarioBuilder("cable", "Câble")
      .device("pc1", pc, 100, 100)
      .device("sw1", sw, 300, 100)
      .link("pc1", "eth0", "sw1", sw === "S-8" ? "fe1" : "ge1")
      .copper({ length, ends: [...ends] })
      .build();
  }
  const runs = {
    workshop: copperRun(copperScenario(), [{ type: "ping", deviceId: "pc1", destination: "192.168.10.2", count: 1 }]),
    long: copperRun(cabled("PC", "S-24", 150, ["T568B", "T568B"])),
    strict: copperRun(cabled("PC-100", "S-8", 150, ["T568B", "T568B"])),
    crossed: copperRun(cabled("PC-100", "S-8", 3, ["T568A", "T568B"])),
  };
  const text = (run: keyof typeof runs, code: string, level: "beginner" | "technical" = "beginner") => {
    const { trace, snapshot } = runs[run];
    const entry = trace.find((item) => item.code === code);
    return entry ? formatTrace(entry, buildNameIndex(snapshot.devices), level) : "";
  };

  it("explique chaque état de la couche physique aux deux niveaux, sans paramètre manquant", () => {
    const seen = new Set<string>();
    for (const { trace, snapshot } of Object.values(runs)) {
      const names = buildNameIndex(snapshot.devices);
      for (const entry of trace) {
        if (!entry.code.startsWith("phy.")) continue;
        seen.add(entry.code);
        for (const level of ["beginner", "technical"] as const) {
          expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
        }
      }
    }
    for (const code of TRACE_CODES.filter((item) => item.startsWith("phy."))) expect(seen, code).toContain(code);
    expect([traceCategory("phy.no-link"), traceCategory("phy.limited")]).toEqual(["link", "link"]);
  });

  it("formule le croisement, le débit limité par la catégorie, le câble trop long", () => {
    expect(text("workshop", "phy.no-link")).toBe(
      "Aucun lien sur le câble SW1 fe8 ↔ SW2 fe8 : câble droit entre deux ports de même brochage, sans croisement automatique : il faut un câble croisé.",
    );
    expect(text("crossed", "phy.no-link")).toBe(
      "Aucun lien sur le câble PC1 eth0 ↔ SW1 fe1 : câble croisé entre un port MDI et un port MDI-X, sans croisement automatique : il faut un câble droit.",
    );
    expect(text("workshop", "phy.limited")).toBe(
      "Le câble X1 te1 ↔ X2 te1 établit le lien à 1 Gb/s au lieu de 10 Gb/s : en catégorie 6, 70 m, le câble ne remplit pas les conditions de 10 Gb/s.",
    );
    expect(text("workshop", "phy.limited", "technical")).toContain("10 Gb/s exige pour la catégorie 6 une longueur d'au plus 55 m ; câble de 70 m");
    expect(text("long", "phy.out-of-spec")).toBe(
      "Le câble PC1 eth0 ↔ SW1 ge1 est hors spécification (catégorie 6, 150 m) : le lien s'établit quand même au plus bas débit commun, 10 Mb/s.",
    );
    expect(text("strict", "phy.no-link")).toBe(
      "Aucun lien sur le câble PC1 eth0 ↔ SW1 fe1 : en catégorie 6, 150 m, le câble ne remplit les conditions d'aucun débit commun et le profil d'un des ports refuse alors le lien.",
    );
  });

  it("voyants, « show interfaces » et ports d'un modèle", () => {
    const { snapshot } = runs.workshop;
    const phy = Object.fromEntries(snapshot.links.map((link) => [link.linkId, link.phy]));
    const up = Object.fromEntries(snapshot.links.map((link) => [link.linkId, link.up]));
    const led = (linkId: string, cableUp: boolean) => {
      const value = phy[linkId];
      if (!value) throw new Error(`câble absent : ${linkId}`);
      return ledText(value, cableUp);
    };
    expect([led("l1", true), led("l3", true), led("l6", true), led("l1", false)]).toEqual([
      "lien établi à 100 Mb/s",
      "aucun lien",
      "lien limité à 1 Gb/s (ports jusqu'à 10 Gb/s)",
      "câble coupé",
    ]);
    const sw1 = snapshot.devices.find((device) => device.deviceId === "sw1");
    if (!sw1) throw new Error("SW1 absent");
    const lines = showInterfaces(sw1, phy, up);
    expect(lines[0]).toContain("Lien physique");
    expect(lines.find((line) => line.startsWith("fe1"))).toContain("lien établi à 100 Mb/s");
    expect(lines.find((line) => line.startsWith("fe8"))).toContain("aucun lien");
    expect(copperPortsText(getModel("S-24X"))).toBe(
      "24 port(s) RJ45 10 Mb/s / 100 Mb/s / 1 Gb/s, MDI-X, croisement automatique ; 4 port(s) RJ45 100 Mb/s / 1 Gb/s / 10 Gb/s, MDI-X, croisement automatique",
    );
    expect(copperPortsText(getModel("PC-100"))).toBe("1 port(s) RJ45 10 Mb/s / 100 Mb/s, MDI, sans croisement automatique");
  });
});

describe("Politiques de groupe : textes", () => {
  const created = createSimulation(wifiScenario());
  if (!created.ok) throw new Error("document refusé");
  const sim = created.simulation;
  const trace: TraceEntry[] = [...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace];
  for (const step of [
    { type: "wifi-connect", deviceId: "lap1", ssid: "Eleves", passphrase: "phrase-eleves", identity: null, password: null },
    { type: "web", deviceId: "lap1", url: "http://jeu.example/" },
    { type: "web", deviceId: "lap1", url: "https://social.example/" },
  ] as const satisfies readonly SimCommand[]) {
    if (!sim.enqueue(step).ok) throw new Error(`commande refusée : ${step.type}`);
    trace.push(...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace);
  }
  const snapshot = sim.snapshot();
  const names = buildNameIndex(snapshot.devices);

  it("explique le blocage (page ou réinitialisation) et la limite de débit aux deux niveaux, sans paramètre manquant", () => {
    const blocked = trace.filter((entry) => entry.code === "wifi.policy-blocked");
    expect(blocked.map((entry) => entry.params["action"])).toEqual(["page", "reset"]);
    for (const entry of [...blocked, ...trace.filter((item) => item.code === "wifi.transmit")]) {
      for (const level of ["beginner", "technical"] as const) expect(formatTrace(entry, names, level), entry.code + " " + level).not.toMatch(/\{\w+\}|undefined|null|NaN/);
    }
    expect(blocked[0] && formatTrace(blocked[0], names)).toBe("AP1 bloque la requête vers jeu.example (Jeux) : catégorie interdite par la politique Lycee du SSID Eleves.");
    const limited = trace.find((entry) => entry.code === "wifi.transmit" && entry.params["limitMbps"] === 10);
    expect(limited && formatTrace(limited, names)).toMatch(/débit limité à 10 Mb\/s par la politique de groupe\)\.$/);
  });

  it("affiche le trafic par catégorie du client, en octets ou kilo-octets", () => {
    expect(formatTraffic([{ category: "news", bytes: 12_345 }, { category: "dns", bytes: 420 }])).toBe("Actualités 12,3 ko · DNS 420 o");
    const client = snapshot.devices.find((device) => device.deviceId === "ap1")?.accessPoint?.clients[0];
    expect(client && accessPointClientLines({ ssids: [], clients: [client] })[0]?.detail).toMatch(/ · politique Lycee \(10 Mb\/s\) · depuis .+ · trafic : .*Jeux/);
  });
});

describe("Micrologiciels : textes", () => {
  it("formule l'ordre, le redémarrage et le retour ; l'état de gestion montre la version installée", () => {
    const created = createSimulation(wifiScenario({ firmware: { "AP-1": "1.1.0" } }));
    if (!created.ok) throw new Error("document refusé");
    const trace = created.simulation.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace;
    const snapshot = created.simulation.snapshot();
    const names = buildNameIndex(snapshot.devices);
    const text = (code: string) => {
      const entry = trace.find((item) => item.code === code);
      return entry ? formatTrace(entry, names) : "";
    };
    expect(text("cloud.update-ordered")).toBe("CLOUD ordonne à NFS-0000-0002 de passer son micrologiciel de 1.0.0 à 1.1.0.");
    expect(text("cloud.update-reboot")).toBe("AP1 redémarre pour installer le micrologiciel 1.1.0 : hors service pendant 45 s.");
    expect(text("cloud.update-done")).toBe("AP1 a redémarré avec le micrologiciel 1.1.0.");
    const managed = snapshot.devices.find((device) => device.deviceId === "ap1")?.managed;
    expect(managed && managedLines(managed).detail).toMatch(/ · micrologiciel 1\.1\.0 · /);
  });
});
