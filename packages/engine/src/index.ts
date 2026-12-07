/**
 * Point d'entrée public du moteur NetForge.
 *
 * Moteur à événements discrets : horloge virtuelle en nanosecondes, file
 * d'événements stable, générateur pseudo-aléatoire à graine, Ethernet,
 * VLAN, STP, ARP, IPv4, ICMP, routage statique, RIP, OSPF et BGP, VRRP, DHCP et DNS ; bilan optique et activation PON (statiques). Aucune dépendance au DOM ni à React.
 */
/** Version du moteur : change dès que la trace produite pour un même scénario peut changer. */
export const ENGINE_VERSION = "0.44.0";

export * from "./commands.js";
export * from "./defensiveChecks.js";
export * from "./evaluation.js";
export * from "./exercise.js";
export * from "./lesson.js";
export * from "./practice/index.js";
export * from "./host.js";
export * from "./mac.js";
export * from "./optics.js";
export * from "./otdr.js";
export * from "./ospf.js";
export * from "./pon.js";
export * from "./parameters.js";
export * from "./pdu.js";
export * from "./pcap.js";
export * from "./phy.js";
export * from "./wiring.js";
export * from "./cable-test.js";
export * from "./dsl.js";
export * from "./telephony.js";
export * from "./sip.js";
export * from "./quality.js";
export * from "./prng.js";
export * from "./protocol.js";
export * from "./queue.js";
export * from "./routing.js";
export * from "./scenarios.js";
export * from "./simulation.js";
export * from "./time.js";
export * from "./trace.js";
export * from "./tree.js";
export * from "./views.js";
