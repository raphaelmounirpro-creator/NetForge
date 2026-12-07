import { access, type PracticeProtocol } from "./protocol.js";

export const multilayer: PracticeProtocol = {
  fixedCount: 3,
  configure({ ipv4 }) {
    const settings = [{ key: "routing", values: ["ip routing"] }, ...ipv4.map(({ vlan }, index) => ({ key: `svi-${String(index)}`, values: [`Vlan${String(vlan)}`] }))];
    return { settings, commands: [{ device: "MLS1", lines: [
      "ip routing", ...ipv4.flatMap((row, index) => [
        ...access(row.vlan, `FastEthernet0/${String(index + 1)}`), `interface Vlan${String(row.vlan)}`, `ip address ${row.gateway} ${row.mask}`, "no shutdown", "exit",
      ]),
    ] }] };
  },
};
