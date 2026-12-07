import { ScenarioBuilder, sipScenario } from "@netforge/engine";

function vlsm() {
  return new ScenarioBuilder("cours-vlsm", "VLSM · Deux LAN de tailles différentes")
    .device("pc1", "PC", 120, 200).device("r1", "R-200", 390, 200).device("pc2", "PC", 660, 200)
    .link("pc1", "eth0", "r1", "ge0").link("r1", "ge1", "pc2", "eth0")
    .ip("r1", "ge0", "192.168.20.1/27").ip("pc1", "eth0", "192.168.20.2/27").gateway("pc1", "192.168.20.1")
    .ip("r1", "ge1", "192.168.20.33/28").ip("pc2", "eth0", "192.168.20.34/28").gateway("pc2", "192.168.20.33")
    .build();
}

function dhcpDns() {
  return new ScenarioBuilder("cours-dhcp-dns", "DHCP et DNS · Du bail au nom")
    .device("pc1", "PC", 120, 200).device("r1", "R-200", 390, 200).device("srv", "PC", 660, 200)
    .link("pc1", "eth0", "r1", "ge0").link("r1", "ge1", "srv", "eth0")
    .ip("r1", "ge0", "192.168.1.1/24").ip("r1", "ge1", "10.0.0.1/24").dhcpClient("pc1")
    .dhcpPool("r1", "ge0", "192.168.1.100", "192.168.1.110", "192.168.1.1").dnsServer("pc1", "192.168.1.1")
    .ip("srv", "eth0", "10.0.0.10/24").gateway("srv", "10.0.0.1").dnsRecord("r1", "srv.lab", "10.0.0.10")
    .build();
}

function storageLan() {
  return new ScenarioBuilder("cours-stockage-lan", "Stockage · Connectivité locale")
    .device("pc1", "PC", 120, 200).device("sw1", "S-24", 390, 200).device("nas", "PC", 660, 200)
    .link("pc1", "eth0", "sw1", "ge1").link("sw1", "ge2", "nas", "eth0")
    .ip("pc1", "eth0", "192.168.42.10/24").ip("nas", "eth0", "192.168.42.20/24").listen("nas", "tcp", 445)
    .build();
}

const models = new Map([
  ["vlsm", vlsm],
  ["dhcp-dns", dhcpDns],
  ["budget-poe", () => sipScenario()],
  ["stockage-lan", storageLan],
]);

export function lessonProject(id: string) {
  return models.get(id)?.();
}
