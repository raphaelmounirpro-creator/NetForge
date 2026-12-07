import { vlanCommands, type PracticeProtocol } from "./protocol.js";

export const acl: PracticeProtocol = {
  fixedCount: 3, fixedPrefix: 28, fixedHosts: 10,
  configure({ ipv4 }) {
    const guest = ipv4[1];
    const server = ipv4[2];
    if (!guest || !server?.client) return { settings: [], commands: [] };
    const aclInterface = `GigabitEthernet0/0.${String(guest.vlan)}`;
    const settings = [
      { key: "acl-interface", values: [aclInterface, "in"] },
      { key: "acl-permit", values: ["permit", "tcp", guest.network, "0.0.0.15", server.client, "80"] },
      { key: "acl-deny", values: ["deny", "ip", "any", "any"] },
    ];
    const [router, ...switches] = vlanCommands(ipv4);
    return { settings, commands: router ? [{ ...router, lines: [...router.lines,
      "ip access-list extended INVITES_IN", `permit tcp ${guest.network} 0.0.0.15 host ${server.client} eq 80`, "deny ip any any", "exit",
      `interface ${aclInterface}`, "ip access-group INVITES_IN in", "exit",
    ] }, ...switches] : [] };
  },
};
