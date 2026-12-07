import { formatIpv4, parseIpv4 } from "@netforge/project";
import type { PracticeCommands, PracticeIpv4, PracticePlan, PracticeSetting } from "./types.js";

export interface PracticeProtocol {
  fixedCount?: number;
  fixedPrefix?: number;
  fixedHosts?: number;
  reservedHosts?: number;
  transits4?: number;
  ipv4?: false;
  ipv6?: true;
  singleVlan?: true;
  configure: (plan: PracticePlan) => PracticeConfiguration;
}

export interface PracticeConfiguration {
  settings: readonly PracticeSetting[];
  commands: readonly PracticeCommands[];
}

export function offset4(network: string, offset: number): string {
  const address = parseIpv4(network);
  if (address === null) throw new Error("Adresse calculée non valide");
  return formatIpv4(address + offset);
}

export const access = (vlan: number, port: string) => [
  `vlan ${String(vlan)}`, `interface ${port}`, "switchport mode access", `switchport access vlan ${String(vlan)}`, "no shutdown", "exit",
];

export function trunk(port: string, vlans: readonly number[]) {
  return [`interface ${port}`, "switchport mode trunk", `switchport trunk allowed vlan ${vlans.join(",")}`, "no shutdown", "exit"];
}

export function routerLan(row: PracticeIpv4, port = "GigabitEthernet0/0") {
  return [`interface ${port}.${String(row.vlan)}`, `encapsulation dot1Q ${String(row.vlan)}`, `ip address ${row.gateway} ${row.mask}`, "no shutdown", "exit"];
}

export function vlanSettings(rows: readonly PracticeIpv4[]): PracticeSetting[] {
  return rows.map(({ vlan }, index) => ({ key: `access-${String(index)}`, values: [String(vlan)] })).concat({ key: "trunk", values: rows.map(({ vlan }) => String(vlan)) });
}

export function vlanCommands(rows: readonly PracticeIpv4[]): PracticeCommands[] {
  return [
    { device: "R1", lines: ["interface GigabitEthernet0/0", "no shutdown", "exit", ...rows.flatMap((row) => routerLan(row))] },
    { device: "SW1", lines: [...rows.flatMap(({ vlan }, index) => access(vlan, `FastEthernet0/${String(index + 1)}`)), ...trunk("GigabitEthernet0/1", rows.map(({ vlan }) => vlan))] },
  ];
}
