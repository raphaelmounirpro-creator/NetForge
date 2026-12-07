import { offset4, type PracticeProtocol } from "./protocol.js";

export const dns: PracticeProtocol = {
  fixedCount: 1, fixedPrefix: 28, fixedHosts: 4,
  configure({ ipv4 }) {
    const row = ipv4[0];
    if (!row) return { settings: [], commands: [] };
    const server = offset4(row.network, 2);
    const web = offset4(row.network, 3);
    const name = "intranet.cedeg.test";
    return {
      settings: [{ key: "dns-client", values: [server] }, { key: "dns-record", values: [name, "A", web] }, { key: "services", values: ["DNS", "HTTP"] }],
      commands: [
        { device: "R1", lines: ["interface GigabitEthernet0/0", `ip address ${row.gateway} ${row.mask}`, "no shutdown"] },
        { device: "DNS1", lines: [`IPv4 ${server} ${row.mask}`, `A ${name} ${web}`] },
        { device: "WEB1", lines: [`IPv4 ${web} ${row.mask}`, "HTTP TCP 80"] },
        { device: "PC1", lines: [`IPv4 ${row.client ?? ""} ${row.mask}`, `DNS ${server}`, `nslookup ${name}`] },
      ],
    };
  },
};
