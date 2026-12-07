import { access, routerLan, trunk, type PracticeProtocol } from "./protocol.js";

const links = [[1, 1, 2, 1], [2, 2, 3, 1], [1, 2, 3, 2]] as const;

export const ospf: PracticeProtocol = {
  transits4: 3,
  configure({ ipv4, transits4 }) {
    const settings = [1, 2, 3].map((router) => ({ key: `ospf-${String(router)}`, values: ["1", "0", `${String(router)}.${String(router)}.${String(router)}.${String(router)}`] }));
    settings.push(...links.map(([a, aPort, b, bPort], index) => ({ key: `ospf-link-${String(index)}`,
      values: [`R${String(a)}`, `GigabitEthernet0/${String(aPort)}`, `R${String(b)}`, `GigabitEthernet0/${String(bPort)}`, "10"],
    })));
    const commands = [1, 2, 3].flatMap((router) => {
      const local = ipv4.filter((_, index) => index % 3 + 1 === router);
      const transitLines = links.flatMap(([a, aPort, b, bPort], index) => {
        const row = transits4[index];
        if (!row || (router !== a && router !== b)) return [];
        const port = router === a ? aPort : bPort;
        return [`interface GigabitEthernet0/${String(port)}`, `ip address ${router === a ? row.first : row.last} 255.255.255.252`, "ip ospf 1 area 0", "ip ospf cost 10", "no shutdown", "exit"];
      });
      const routerId = settings[router - 1]?.values[2] ?? "";
      return [{ device: `R${String(router)}`, lines: [
        "router ospf 1", `router-id ${routerId}`, ...local.map(({ vlan }) => `passive-interface GigabitEthernet0/0.${String(vlan)}`), "exit",
        "interface GigabitEthernet0/0", "no shutdown", "exit",
        ...local.flatMap((row) => [...routerLan(row).slice(0, -1), "ip ospf 1 area 0", "exit"]), ...transitLines,
      ] }, { device: `SW${String(router)}`, lines: local.length === 0 ? [] : [
        ...local.flatMap(({ vlan }, index) => access(vlan, `FastEthernet0/${String(index + 1)}`)),
        ...trunk("GigabitEthernet0/1", local.map(({ vlan }) => vlan)),
      ] }].filter(({ lines }) => lines.length > 0);
    });
    return { settings, commands };
  },
};
