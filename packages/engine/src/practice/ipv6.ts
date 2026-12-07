import { access, trunk, type PracticeProtocol } from "./protocol.js";
import type { PracticePlan, PracticeSetting } from "./types.js";

function configure(plan: PracticePlan) {
  const { ipv6, ipv4, transit6 } = plan;
  if (!transit6) return { settings: [], commands: [] };
  const transit4 = plan.transits4[0];
  const split = Math.ceil(ipv6.length / 2);
  const settings: PracticeSetting[] = ipv6.map((row, index) => {
    const first = index < split;
    return { key: `route6-${String(index)}`, values: [first ? "R2" : "R1", row.prefix, first ? transit6.first : transit6.last] };
  });
  if (transit4) settings.push(...ipv4.map((row, index) => {
    const first = index < split;
    return { key: `route4-${String(index)}`, values: [first ? "R2" : "R1", `${row.network}/${String(row.prefix)}`, first ? transit4.first : transit4.last] };
  }));
  const commands = [1, 2].flatMap((router) => {
    const first = router === 1;
    const local = first ? ipv6.slice(0, split) : ipv6.slice(split);
    const routerName = first ? "R1" : "R2";
    return [{ device: routerName, lines: [
      "ipv6 unicast-routing", "interface GigabitEthernet0/0", "no shutdown", "exit",
      ...local.flatMap((row, i) => {
        const v4 = ipv4[first ? i : split + i];
        return [`interface GigabitEthernet0/0.${String(row.vlan)}`, `encapsulation dot1Q ${String(row.vlan)}`,
          ...(v4 ? [`ip address ${v4.gateway} ${v4.mask}`] : []), `ipv6 address ${row.gateway}/64`, "no shutdown", "exit"];
      }),
      "interface GigabitEthernet0/1", `ipv6 address ${first ? transit6.first : transit6.last}/64`,
      ...(transit4 ? [`ip address ${first ? transit4.first : transit4.last} 255.255.255.252`] : []), "no shutdown", "exit",
      ...settings.flatMap(({ key, values }) => {
        if (values[0] !== routerName || !values[1] || !values[2]) return [];
        if (key.startsWith("route6")) return [`ipv6 route ${values[1]} ${values[2]}`];
        const remote = ipv4.find((row) => `${row.network}/${String(row.prefix)}` === values[1]);
        return remote ? [`ip route ${remote.network} ${remote.mask} ${values[2]}`] : [];
      }),
    ] }, { device: first ? "SW1" : "SW2", lines: [
      ...local.flatMap(({ vlan }, index) => access(vlan, `FastEthernet0/${String(index + 1)}`)),
      ...trunk("GigabitEthernet0/1", local.map(({ vlan }) => vlan)),
    ] }];
  });
  return { settings, commands };
}

export const ipv6: PracticeProtocol = { ipv4: false, ipv6: true, configure };
export const dual: PracticeProtocol = { ipv6: true, transits4: 1, configure };
