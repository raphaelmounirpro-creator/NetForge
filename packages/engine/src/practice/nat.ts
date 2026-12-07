import type { PracticeProtocol } from "./protocol.js";

export const nat: PracticeProtocol = {
  fixedCount: 1, fixedPrefix: 28, fixedHosts: 10, singleVlan: true,
  configure({ ipv4 }) {
    const row = ipv4[0];
    if (!row) return { settings: [], commands: [] };
    const inside = "GigabitEthernet0/0";
    const outside = "GigabitEthernet0/1";
    return {
      settings: [{ key: "default-route", values: ["198.51.100.2"] }, { key: "pat", values: [inside, outside, row.network, "0.0.0.15", "overload"] },
        { key: "wan", values: ["198.51.100.0/30", "198.51.100.1", "198.51.100.2"] }, { key: "external", values: ["203.0.113.0/24", "203.0.113.1", "203.0.113.10"] }],
      commands: [{ device: "R-EDGE", lines: [
        `interface ${inside}`, `ip address ${row.gateway} ${row.mask}`, "ip nat inside", "no shutdown", "exit",
        `interface ${outside}`, "ip address 198.51.100.1 255.255.255.252", "ip nat outside", "no shutdown", "exit",
        `access-list 1 permit ${row.network} 0.0.0.15`, `ip nat inside source list 1 interface ${outside} overload`, "ip route 0.0.0.0 0.0.0.0 198.51.100.2",
      ] }, { device: "ISP", lines: ["interface GigabitEthernet0/0", "ip address 198.51.100.2 255.255.255.252", "no shutdown", "exit", "interface GigabitEthernet0/1", "ip address 203.0.113.1 255.255.255.0", "no shutdown"] }],
    };
  },
};
