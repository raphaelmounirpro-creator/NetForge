import { connectPorts, parseNfgText, serializeNfg, setDocsisLink } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { docsisScenario, ScenarioBuilder } from "./scenarios.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";

describe("accès coaxial DOCSIS", () => {
  it("attend l’enregistrement puis transmet dans les deux sens", () => {
    const doc = docsisScenario();
    expect(parseNfgText(serializeNfg(doc))).toMatchObject({ ok: true, document: doc });
    const sim = start(doc);
    expect(sim.snapshot().links.find(({ linkId }) => linkId === "l2")?.phy.docsis).toBe("registering");
    const trace = settle(sim);
    const registering = find(trace, "docsis.registering")[0];
    const registered = find(trace, "docsis.registered")[0];
    expect(registering?.time).toBe(0);
    expect(registered?.time).toBe(1_000_000_000);
    const result = ping(sim, "pc1", "192.0.2.20");
    settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
  });

  it("garde l’Ethernet local actif pendant une coupure et réenregistre le modem après rétablissement", () => {
    const sim = start(docsisScenario({ initialCut: true }));
    expect(find(settle(sim), "docsis.no-signal")).toHaveLength(1);
    expect(sim.snapshot().links.find(({ linkId }) => linkId === "l1")).toMatchObject({ up: true, phy: { status: "ok" } });
    const lost = ping(sim, "pc1", "192.0.2.20");
    settle(sim);
    expect(lost()?.attempts[0]?.status).not.toBe("reply");

    command(sim, { type: "set-link", linkId: "l2", up: true });
    let trace = settle(sim);
    expect(find(trace, "docsis.registering")).toHaveLength(1);
    expect(find(trace, "docsis.registered")).toHaveLength(1);
    const result = ping(sim, "pc1", "192.0.2.20");
    settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");

    command(sim, { type: "set-link", linkId: "l2", up: false });
    trace = settle(sim);
    expect(find(trace, "docsis.no-signal")).toHaveLength(1);
    expect(sim.snapshot().links.find(({ linkId }) => linkId === "l2")).toMatchObject({ up: false, phy: { docsis: "no-signal" } });
  });

  it("distingue un refus d’enregistrement d’une perte de signal", () => {
    const doc = docsisScenario({ allowed: false });
    const sim = start(doc);
    expect(find(settle(sim), "docsis.refused")).toHaveLength(1);
    expect(sim.snapshot().links.find(({ linkId }) => linkId === "l2")).toMatchObject({ up: true, phy: { docsis: "refused" } });
    const lost = ping(sim, "pc1", "192.0.2.20");
    settle(sim);
    expect(lost()?.attempts[0]?.status).not.toBe("reply");
    const edit = setDocsisLink(doc, { linkId: "l2", allowed: true });
    if (!edit.ok) throw new Error("Autorisation DOCSIS refusée");
    const repaired = start(edit.document);
    expect(find(settle(repaired), "docsis.registered")).toHaveLength(1);
  });

  it("annule une inscription en cours et attend une seconde entière au retour du signal", () => {
    const sim = start(docsisScenario());
    sim.run({ until: 500_000_000, maxEvents: 100 });
    command(sim, { type: "set-link", linkId: "l2", up: false });
    sim.run({ until: 750_000_000, maxEvents: 100 });
    command(sim, { type: "set-link", linkId: "l2", up: true });
    sim.run({ until: 1_000_000_000, maxEvents: 100 });
    expect(sim.snapshot().links.find(({ linkId }) => linkId === "l2")?.phy.docsis).toBe("registering");
    const registered = find(settle(sim), "docsis.registered");
    expect(registered.map(({ time }) => time)).toEqual([1_750_000_000]);
  });

  it("refuse de relier deux modems câble par leurs ports coaxiaux", () => {
    const doc = new ScenarioBuilder("deux-modems", "Deux modems")
      .device("cm1", "MODEM-CABLE", 80, 160).device("cm2", "MODEM-CABLE", 300, 160).build();
    expect(connectPorts(doc, { linkId: "l1", a: { deviceId: "cm1", portId: "rf0" }, b: { deviceId: "cm2", portId: "rf0" } }))
      .toMatchObject({ ok: false, errors: [{ code: "docsis.link-invalid" }] });
  });
});
