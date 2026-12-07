import type { NfgDocument } from "@netforge/project";
import type { Criterion } from "../exercise.js";
import { ScenarioBuilder } from "../scenarios.js";
import type { PracticeExercise } from "./index.js";
import { offset4 } from "./protocol.js";

const pc = (index: number) => `pc${String(index + 1)}`;

function builderFor(exercise: PracticeExercise): ScenarioBuilder {
  return new ScenarioBuilder(`practice-${exercise.subject.request.theme}-${String(exercise.subject.request.seed)}`, exercise.subject.request.title);
}

function interVlan(exercise: PracticeExercise, corrected: boolean): NfgDocument {
  const { theme } = exercise.subject.request;
  const { ipv4 } = exercise.correction;
  const builder = builderFor(exercise).device("r1", "R-200", 330, 40).device("sw1", "S-24", 330, 175)
    .link("r1", "ge0", "sw1", "ge24");
  if (corrected || theme !== "vlan") builder.trunk("sw1", "ge24", ipv4.map(({ vlan }) => vlan));
  ipv4.forEach((row, index) => {
    const port = `ge${String(index + 1)}`;
    const sub = `ge0.${String(row.vlan)}`;
    builder.device(pc(index), "PC", 50 + index * 145, 325).link(pc(index), "eth0", "sw1", port);
    if (corrected || theme !== "vlan") builder.access("sw1", port, row.vlan);
    if (corrected || theme === "dhcp" || theme === "vlan") builder.ip("r1", sub, `${row.gateway}/${String(row.prefix)}`);
    if (theme === "dhcp") {
      builder.dhcpClient(pc(index));
      if (corrected) builder.dhcpPool("r1", sub, offset4(row.network, 3), row.last, row.gateway);
    } else if (row.client) {
      builder.ip(pc(index), "eth0", `${row.client}/${String(row.prefix)}`).gateway(pc(index), row.gateway);
    }
  });
  return builder.build();
}

function twoRouters(exercise: PracticeExercise, corrected: boolean): NfgDocument {
  const builder = builderFor(exercise).device("r1", "R-200", 230, 120).device("r2", "R-200", 490, 120).link("r1", "ge1", "r2", "ge1");
  const transit = exercise.correction.transits4[0];
  if (transit && exercise.subject.request.theme === "static") {
    builder.ip("r1", "ge1", `${transit.first}/30`).ip("r2", "ge1", `${transit.last}/30`);
  }
  const rows = exercise.correction.ipv4;
  if (exercise.subject.request.theme === "static") {
    rows.forEach((row, index) => {
      const current = index === 0 ? "r1" : "r2";
      const peer = rows[1 - index];
      builder.device(pc(index), "PC", index === 0 ? 50 : 670, 245).link(pc(index), "eth0", current, "ge0");
      builder.ip(current, "ge0", `${row.gateway}/${String(row.prefix)}`);
      if (row.client) builder.ip(pc(index), "eth0", `${row.client}/${String(row.prefix)}`).gateway(pc(index), row.gateway);
      if (corrected && peer && transit) builder.route(current, `${peer.network}/${String(peer.prefix)}`, index === 0 ? transit.last : transit.first);
    });
  } else {
    const count = exercise.correction.ipv6.length;
    for (let index = 0; index < count; index += 1) {
      const side = index < Math.ceil(count / 2) ? "r1" : "r2";
      const local = side === "r1" ? index : index - Math.ceil(count / 2);
      const sw = side === "r1" ? "sw1" : "sw2";
      if (local === 0) builder.device(sw, "S-24", side === "r1" ? 230 : 490, 245).link(side, "ge0", sw, "ge24");
      builder.device(pc(index), "PC", 45 + index * 150, 365).link(sw, `ge${String(local + 1)}`, pc(index), "eth0");
    }
  }
  return builder.build();
}

type Lab = { project: NfgDocument; solved: NfgDocument; criteria: Criterion[] };

/** Projets à corriger selon les critères réseau existants du moteur. */
export function practiceLaboratory(exercise: PracticeExercise): Lab | null {
  const { theme } = exercise.subject.request;
  if (!["ipv4", "vlsm", "vlan", "static", "dhcp"].includes(theme)) return null;
  const build = theme === "static" ? twoRouters : interVlan;
  const rows = exercise.correction.ipv4;
  const criteria: Criterion[] = rows.flatMap((row, index) => {
    const destination = theme === "dhcp" ? row.gateway : rows[(index + 1) % rows.length]?.client;
    return destination ? [{ kind: "ping-succeeds", from: pc(index), to: destination }] : [];
  });
  return { project: build(exercise, false), solved: build(exercise, true), criteria };
}

/** Topologie physique du sujet, sans paramètres du corrigé dans les schémas imprimés. */
export function practiceTopology(exercise: PracticeExercise): NfgDocument {
  const lab = practiceLaboratory(exercise);
  if (lab) return lab.project;
  const { theme } = exercise.subject.request;
  if (theme === "ipv6" || theme === "dual") return twoRouters(exercise, false);
  const builder = builderFor(exercise);
  if (theme === "ospf") {
    builder.device("r1", "R-200", 120, 115).device("r2", "R-200", 420, 115).device("r3", "R-200", 270, 25)
      .link("r1", "ge1", "r2", "ge1").link("r2", "ge2", "r3", "ge1").link("r1", "ge2", "r3", "ge2");
    exercise.subject.needs.forEach((_, index) => {
      const side = index % 3 + 1;
      const sw = `sw${String(side)}`;
      if (index < 3) builder.device(sw, "S-24", side * 180, 230).link(`r${String(side)}`, "ge0", sw, "ge24");
      builder.device(pc(index), "PC", 50 + index * 145, 360).link(sw, `ge${String(Math.floor(index / 3) + 1)}`, pc(index), "eth0");
    });
    return builder.build();
  }
  if (theme === "nat" || theme === "fortigate") {
    const edge = theme === "nat" ? "r-edge" : "fgt";
    builder.device(edge, theme === "nat" ? "R-200" : "NG-100", 310, 120)
      .device("isp", "R-200", 530, 120).device("srv-ext", "PC", 720, 120)
      .link(edge, theme === "nat" ? "ge1" : "ge2", "isp", "ge0").link("isp", "ge1", "srv-ext", "eth0")
      .device("pc1", "PC", 45, 70).device(theme === "nat" ? "pc2" : "web-dmz", "PC", 45, 235);
    if (theme === "nat") builder.device("sw1", "S-24", 165, 145).link("pc1", "eth0", "sw1", "ge1").link("pc2", "eth0", "sw1", "ge2").link(edge, "ge0", "sw1", "ge3");
    else builder.link("pc1", "eth0", edge, "ge0").link("web-dmz", "eth0", edge, "ge1");
    return builder.build();
  }
  const switchId = theme === "multilayer" ? "mls1" : "sw1";
  builder.device(switchId, theme === "multilayer" ? "CAMPUS-24T-4G" : "S-24", 330, 175);
  if (theme !== "multilayer") builder.device("r1", "R-200", 330, 40).link("r1", "ge0", switchId, "ge24");
  const hosts = theme === "dns" ? ["pc1", "dns1", "web1"] : exercise.subject.needs.map((_, index) => pc(index));
  hosts.forEach((host, index) => builder.device(host, "PC", 50 + index * 145, 325).link(host, "eth0", switchId, `ge${String(index + 1)}`));
  return builder.build();
}
