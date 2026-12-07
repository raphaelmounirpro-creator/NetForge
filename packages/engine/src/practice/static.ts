import type { PracticeProtocol } from "./protocol.js";

export const staticRouting: PracticeProtocol = {
  fixedCount: 2, transits4: 1, singleVlan: true,
  configure({ ipv4, transits4 }) {
    const transit = transits4[0];
    if (!transit) return { settings: [], commands: [] };
    const settings = ipv4.map((row, index) => ({ key: `route-${String(index)}`, values: [`R${String(2 - index)}`, `${row.network}/${String(row.prefix)}`, index === 0 ? transit.first : transit.last] }));
    const commands = ipv4.map((row, index) => {
      const peer = ipv4[1 - index];
      return { device: `R${String(index + 1)}`, lines: [
        "interface GigabitEthernet0/0", `ip address ${row.gateway} ${row.mask}`, "no shutdown", "exit",
        "interface GigabitEthernet0/1", `ip address ${index === 0 ? transit.first : transit.last} 255.255.255.252`, "no shutdown", "exit",
        ...(peer ? [`ip route ${peer.network} ${peer.mask} ${index === 0 ? transit.last : transit.first}`] : []),
      ] };
    });
    return { settings, commands };
  },
};
