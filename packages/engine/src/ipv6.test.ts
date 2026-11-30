import { configurationCommands, parseNfgText, parseNfgValue, serializeNfg, addIpv6Route, configureIpv6Interface, enableIpv6Forwarding, interpret, OPERATION_MODE, type CliMode, type CommandResult, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { lanScenario, routedScenario, ScenarioBuilder, twoRoutersScenario } from "./scenarios.js";
import { advanceTo, settle, start } from "./test-support/helpers.js";

function edited(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.document;
}

function address(doc: NfgDocument, deviceId: string, portId: string, input: string) {
  return edited(configureIpv6Interface(doc, { deviceId, portId, input }));
}

function route(doc: NfgDocument, deviceId: string, prefix: string, nextHop: string) {
  return edited(addIpv6Route(doc, { deviceId, prefix, nextHop }));
}

function commands(doc: NfgDocument, deviceId: string, lines: string[]) {
  let mode: CliMode = OPERATION_MODE;
  for (const line of lines) {
    const result = interpret(doc, deviceId, mode, line);
    if (!result.ok) throw new Error(line + " " + JSON.stringify(result));
    mode = result.mode;
    if (result.edit) doc = edited(result.edit(doc));
  }
  return doc;
}

function ping(doc: NfgDocument, source: string, destination: string, count = 1) {
  const sim = start(doc);
  expect(sim.enqueue({ type: "ping", deviceId: source, destination, count }).ok).toBe(true);
  const trace = settle(sim);
  return { trace, snapshot: sim.snapshot() };
}

function twoRoutersIpv6() {
  let doc = twoRoutersScenario();
  for (const [index, router] of ["r1", "r2"].entries()) {
    const n = String(index + 1);
    const pc = "pc" + n;
    doc = address(doc, pc, "eth0", `2001:db8:${n}::10/64`);
    doc = route(doc, pc, "::/0", `2001:db8:${n}::1`);
    doc = commands(doc, router, [
      "configure terminal", "ipv6 unicast-routing",
      "interface ge0", `ipv6 address 2001:db8:${n}::1/64`,
      "interface ge1", `ipv6 address 2001:db8:12::${n}/64`, "end",
    ]);
  }
  return doc;
}

describe("IPv6 simulé", () => {
  it("migre un projet v52 et préserve les configurations v53 au réimport", () => {
    const old = lanScenario();
    expect(parseNfgValue({ ...old, schemaVersion: 52 })).toMatchObject({ ok: true, document: old });
    const doc = twoRoutersIpv6();
    expect(parseNfgText(serializeNfg(doc))).toMatchObject({ ok: true, document: doc });
    const replayed = commands(twoRoutersScenario({ r1Route: false }), "r1", configurationCommands(doc, "r1"));
    expect(replayed.configurations.r1?.ipv6Interfaces).toEqual(doc.configurations.r1?.ipv6Interfaces);
  });

  it("installe les routes statiques saisies dans la console et valide les commandes show et ping", () => {
    let doc = twoRoutersIpv6();
    doc = commands(doc, "r1", ["configure", "ipv6 route 2001:db8:2::/64 2001:db8:12::2", "end"]);
    doc = commands(doc, "r2", ["configure", "ipv6 route ::/0 2001:db8:12::1", "end"]);
    const { snapshot } = ping(doc, "pc1", "2001:db8:2::10");
    expect(snapshot.pings[0]?.attempts[0]).toMatchObject({ status: "reply", ttl: 62 });
    expect(snapshot.devices.find((device) => device.deviceId === "r1")?.ipv6?.routes).toContainEqual({
      kind: "static", destination: "2001:db8:2::", prefixLength: 64, portId: "ge1", nextHop: "2001:db8:12::2",
    });
    for (const table of ["interface brief", "neighbors", "route", "route static"]) {
      expect(interpret(doc, "r1", OPERATION_MODE, "show ipv6 " + table)).toMatchObject({ ok: true, request: { kind: "show-ipv6", table } });
    }
    expect(interpret(doc, "r1", OPERATION_MODE, "ping ipv6 2001:db8:2::10"))
      .toMatchObject({ ok: true, request: { kind: "ping", destination: "2001:db8:2::10" } });
  });

  it("apprend des routes OSPFv3 à partir des Hellos et retire la route à la coupure", () => {
    let doc = twoRoutersIpv6();
    for (const [index, router] of ["r1", "r2"].entries()) {
      const n = String(index + 1);
      doc = commands(doc, router, [
        "configure terminal", "router ospfv3 1", `router-id ${n}.${n}.${n}.${n}`,
        "address-family ipv6 unicast", "exit-address-family", "exit",
        "interface ge0", "ospfv3 1 ipv6 area 0",
        "interface ge1", "ospfv3 1 ipv6 area 0", "end",
      ]);
    }
    expect(parseNfgText(serializeNfg(doc))).toMatchObject({ ok: true, document: doc });
    const sim = start(doc);
    const hello = settle(sim);
    expect(hello.some((entry) => entry.pdu?.kind === "ethernet" && entry.pdu.payload.kind === "ipv6" &&
      entry.pdu.payload.message.type === "ospfv3-hello")).toBe(true);
    const r1 = () => sim.snapshot().devices.find((device) => device.deviceId === "r1")?.ipv6;
    expect(r1()?.ospfv3?.neighbors).toEqual([expect.objectContaining({ routerId: "2.2.2.2", portId: "ge1", area: 0 })]);
    const learned = r1()?.routes.find((route) => route.kind === "ospfv3" && route.destination === "2001:db8:2::");
    expect(learned?.nextHop).toMatch(/^fe80::/);
    expect(r1()?.ospfv3?.database).toContainEqual({ area: 0, routerId: "2.2.2.2", neighbors: ["1.1.1.1"], prefixes: ["2001:db8:12::/64", "2001:db8:2::/64"] });
    for (const table of ["neighbor", "interface brief", "database"]) {
      expect(interpret(doc, "r1", OPERATION_MODE, "show ospfv3 " + table)).toMatchObject({ ok: true, request: { kind: "show-ospfv3", table } });
    }
    expect(sim.enqueue({ type: "ping", deviceId: "pc1", destination: "2001:db8:2::10", count: 1 }).ok).toBe(true);
    settle(sim);
    expect(sim.snapshot().pings[0]?.attempts[0]?.status).toBe("reply");
    expect(sim.enqueue({ type: "ping", deviceId: "r2", destination: "2001:db8:1::1", count: 1 }).ok).toBe(true);
    settle(sim);
    expect(sim.snapshot().pings.at(-1)?.attempts[0]?.status).toBe("reply");
    const interRouter = doc.topology.links.find((link) => link.endpoints.every((end) => end.deviceId === "r1" || end.deviceId === "r2"));
    if (!interRouter) throw new Error("Lien inter-routeurs absent");
    expect(sim.enqueue({ type: "set-link", linkId: interRouter.id, up: false }).ok).toBe(true);
    advanceTo(sim, 50_000_000_000);
    expect(r1()?.ospfv3?.neighbors).toEqual([]);
    expect(r1()?.routes.some((entry) => entry.kind === "ospfv3")).toBe(false);
  });

  it("découvre le voisin sur le LAN et réutilise le cache au deuxième ping", () => {
    const doc = address(address(lanScenario(), "pc1", "eth0", "2001:db8:1::1/64"), "pc2", "eth0", "2001:db8:1::2/64");
    const { snapshot, trace } = ping(doc, "pc1", "2001:DB8:1:0::2", 2);
    expect(snapshot.pings[0]?.attempts.map((item) => item.status)).toEqual(["reply", "reply"]);
    expect(trace.filter((entry) => entry.code === "ipv6.solicit")).toHaveLength(1);
    expect(snapshot.devices.find((item) => item.deviceId === "pc1")?.ipv6?.neighbors).toEqual([
      expect.objectContaining({ address: "2001:db8:1::2", portId: "eth0" }),
    ]);
  });

  it("utilise une route par défaut et ne relaie qu’après activation du routage", () => {
    let doc = address(routedScenario(), "pc1", "eth0", "2001:db8:1::10/64");
    doc = address(doc, "r1", "ge0", "2001:db8:1::1/64");
    doc = address(doc, "r1", "ge1", "2001:db8:2::1/64");
    doc = address(doc, "pc2", "eth0", "2001:db8:2::10/64");
    doc = route(doc, "pc1", "::/0", "2001:db8:1::1");
    doc = route(doc, "pc2", "::/0", "2001:db8:2::1");
    expect(ping(doc, "pc1", "2001:db8:2::10").snapshot.pings[0]?.attempts[0]?.status).toBe("timeout");
    const enabled = edited(enableIpv6Forwarding(doc, "r1"));
    const { snapshot, trace } = ping(enabled, "pc1", "2001:db8:2::10");
    expect(snapshot.pings[0]?.attempts[0]).toMatchObject({ status: "reply", ttl: 63 });
    expect(trace.filter((entry) => entry.code === "ipv6.forward")).toHaveLength(2);
  });

  it("configure deux SVI Campus et route entre leurs VLAN", () => {
    let doc = new ScenarioBuilder("ipv6-svi", "IPv6 SVI")
      .device("sw", "CAMPUS-24T-4G", 0, 0)
      .device("pc1", "PC", 100, 100).device("pc2", "PC", 200, 100)
      .link("pc1", "eth0", "sw", "ge1").link("pc2", "eth0", "sw", "ge2")
      .build();
    doc = commands(doc, "sw", [
      "configure terminal", "ipv6 unicast-routing",
      "interface ge1", "access vlan 10", "exit",
      "interface ge2", "access vlan 20", "exit",
      "interface Vlan10", "ipv6 enable", "ipv6 address 2001:db8:10::1/64", "ipv6 address fe80::1 link-local",
      "interface Vlan20", "ipv6 address 2001:db8:20::1/64", "exit",
      "ipv6 route 2001:db8:40::/64 2001:db8:20::10",
      "router ospfv3 1", "router-id 3.3.3.3", "exit",
      "interface Vlan20", "ospfv3 1 ipv6 area 0", "end",
    ]);
    doc = address(doc, "pc1", "eth0", "2001:db8:10::10/64");
    doc = address(doc, "pc2", "eth0", "2001:db8:20::10/64");
    doc = route(doc, "pc1", "::/0", "fe80::1");
    doc = route(doc, "pc2", "::/0", "2001:db8:20::1");
    const { snapshot } = ping(doc, "pc1", "2001:db8:20::10");
    expect(snapshot.pings[0]?.attempts[0]?.status).toBe("reply");
    const switchIpv6 = snapshot.devices.find((item) => item.deviceId === "sw")?.ipv6;
    expect(switchIpv6?.routes).toContainEqual({
      kind: "static", destination: "2001:db8:40::", prefixLength: 64, portId: "vlan20", nextHop: "2001:db8:20::10",
    });
    expect(switchIpv6?.ospfv3?.interfaces).toEqual([{ portId: "vlan20", area: 0, up: true }]);
    expect(switchIpv6?.interfaces.find((item) => item.portId === "vlan10")).toMatchObject({
      up: true, addresses: [{ address: "2001:db8:10::1", prefixLength: 64 }, { address: "fe80::1", prefixLength: 64 }],
    });
  });
});
