import { offset4, vlanCommands, type PracticeProtocol } from "./protocol.js";

export const dhcp: PracticeProtocol = {
  reservedHosts: 2,
  configure({ ipv4 }) {
    const settings = ipv4.map((row, index) => ({ key: `pool-${String(index)}`, values: [row.gateway, offset4(row.network, 2), offset4(row.network, 3), row.last] }));
    const [router, ...switches] = vlanCommands(ipv4);
    if (!router) return { settings, commands: [] };
    const pools = ipv4.flatMap((row) => [
      `ip dhcp excluded-address ${row.gateway} ${offset4(row.network, 2)}`,
      `ip dhcp pool VLAN_${String(row.vlan)}`, `network ${row.network} ${row.mask}`, `default-router ${row.gateway}`, "exit",
    ]);
    return { settings, commands: [{ ...router, lines: [...router.lines, ...pools] }, ...switches] };
  },
};
