import type { PracticeTheme } from "./types.js";

const rubrics = {
  ipv4: [["prefix", 6], ["range", 6], ["gateway", 4], ["reasoning", 4]],
  vlsm: [["prefix", 6], ["range", 6], ["gateway", 4], ["reasoning", 4]],
  vlan: [["addressing", 6], ["vlan", 4], ["routing", 6], ["checks", 4]],
  static: [["addressing", 6], ["interfaces", 4], ["routing", 6], ["checks", 4]],
  ospf: [["addressing", 5], ["vlan", 4], ["ospf", 6], ["checks", 5]],
  dhcp: [["addressing", 5], ["vlan", 4], ["dhcp", 6], ["checks", 5]],
  dns: [["addressing", 4], ["interfaces", 4], ["dns", 6], ["checks", 6]],
  nat: [["addressing", 4], ["routing", 4], ["pat", 6], ["checks", 4], ["reasoning", 2]],
  acl: [["addressing", 4], ["vlan", 4], ["acl", 6], ["checks", 4], ["reasoning", 2]],
  multilayer: [["addressing", 5], ["vlan", 4], ["svi", 6], ["checks", 5]],
  ipv6: [["addressing", 6], ["vlan", 4], ["routing", 6], ["checks", 4]],
  dual: [["addressing", 6], ["vlan", 4], ["routing", 6], ["checks", 4]],
  fortigate: [["addressing", 4], ["routing", 4], ["policy", 8], ["checks", 4]],
  troubleshoot: [["observations", 4], ["reasoning", 6], ["repairs", 6], ["checks", 4]],
} as const satisfies Record<PracticeTheme, readonly (readonly [string, number])[]>;

export type PracticeRubricKey = (typeof rubrics)[PracticeTheme][number][0];

export function practiceRubric(theme: PracticeTheme) {
  return rubrics[theme].map(([key, points]) => ({ key, points }));
}
