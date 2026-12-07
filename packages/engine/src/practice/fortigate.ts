import type { PracticeProtocol } from "./protocol.js";

const policies = [
  { key: "policy-10", values: ["port1", "port2", "LAN_NET", "DMZ_WEB", "CEDEG_HTTPS", "disable"] },
  { key: "policy-20", values: ["port1", "port3", "LAN_NET", "EXT_SERVER", "CEDEG_DNS", "enable"] },
  { key: "policy-30", values: ["port1", "port3", "LAN_NET", "EXT_SERVER", "CEDEG_HTTPS", "enable"] },
] as const;

export const fortigate: PracticeProtocol = {
  fixedCount: 2, fixedPrefix: 27, fixedHosts: 10, singleVlan: true,
  configure({ ipv4 }) {
    const [lan, dmz] = ipv4;
    if (!lan || !dmz?.client) return { settings: [], commands: [] };
    return { settings: [...policies, { key: "wan", values: ["198.51.100.0/30", "198.51.100.1", "198.51.100.2"] }, { key: "external", values: ["203.0.113.0/24", "203.0.113.1", "203.0.113.10"] }], commands: [{ device: "FortiGate · FortiOS 7.4.9", lines: [
      "config system interface", 'edit "port1"', `set ip ${lan.gateway} ${lan.mask}`, "next",
      'edit "port2"', `set ip ${dmz.gateway} ${dmz.mask}`, "next", 'edit "port3"', "set ip 198.51.100.1 255.255.255.252", "next", "end",
      "config router static", "edit 1", "set gateway 198.51.100.2", 'set device "port3"', "next", "end",
      "config firewall address", 'edit "LAN_NET"', `set subnet ${lan.network} ${lan.mask}`, "next",
      'edit "DMZ_WEB"', `set subnet ${dmz.client} 255.255.255.255`, "next", 'edit "EXT_SERVER"', "set subnet 203.0.113.10 255.255.255.255", "next", "end",
      "config firewall service custom", 'edit "CEDEG_HTTPS"', "set tcp-portrange 443", "next",
      'edit "CEDEG_DNS"', "set tcp-portrange 53", "set udp-portrange 53", "next", "end",
      "config firewall policy", ...policies.flatMap(({ key, values: [from, to, source, destination, service, nat] }) => [
        `edit ${key.slice(7)}`, `set srcintf "${from}"`, `set dstintf "${to}"`, `set srcaddr "${source}"`, `set dstaddr "${destination}"`,
        "set action accept", 'set schedule "always"', `set service "${service}"`, `set nat ${nat}`, "next",
      ]), "end",
    ] }, { device: "ISP", lines: ["interface GigabitEthernet0/0", "ip address 198.51.100.2 255.255.255.252", "no shutdown", "exit", "interface GigabitEthernet0/1", "ip address 203.0.113.1 255.255.255.0", "no shutdown"] }] };
  },
};
