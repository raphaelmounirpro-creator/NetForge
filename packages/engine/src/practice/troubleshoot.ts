import { vlanCommands, type PracticeProtocol } from "./protocol.js";
import type { PracticePlan, PracticeSetting } from "./types.js";

export function initialIncidents({ ipv4 }: PracticePlan): PracticeSetting[] {
  const first = ipv4[0];
  if (!first) return [];
  return [
    { key: "gateways", values: ipv4.map((row, index) => index === 0 ? first.last : row.gateway) },
    { key: "trunk", values: ipv4.filter((_, index) => index !== 1).map(({ vlan }) => String(vlan)) },
    { key: "interfaces", values: ipv4.map((_, index) => index === 2 ? "shutdown" : "up") },
  ];
}

export const troubleshoot: PracticeProtocol = {
  fixedCount: 3, fixedPrefix: 28, fixedHosts: 2,
  configure({ ipv4 }) {
    return { settings: [
      { key: "gateways", values: ipv4.map(({ gateway }) => gateway) },
      { key: "trunk", values: ipv4.map(({ vlan }) => String(vlan)) },
      { key: "interfaces", values: ipv4.map(() => "up") },
    ], commands: vlanCommands(ipv4) };
  },
};
