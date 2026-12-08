import { powerPairsIntact } from "./wiring.js";
import { INCOMPLETE_PHY } from "./phy.js";
import { DTMF_FREQUENCIES, dialedDigits } from "./telephony.js";
import { SIP_REGISTER_EXPIRES, SIP_RTP_PORT, SIP_T1, SIP_T2, SIP_TRANSACTION_TIMEOUT, sipBytes, sipLabel, type SipMessage, type SipStatus } from "./sip.js";
import { voiceScore } from "./quality.js";
import { SIP_PORT } from "@netforge/project";
import { phyOfLink } from "./network.js";
import { MODULES, POE_CLASS_PSE_W, canSourcePoe, getModel, isCage, lineAttenuationDb, poePortLimitW, supportsPortModule, type DeviceModelId, type FiberType, type ModuleId } from "@netforge/project";

/** Portée d'un module sur un type de fibre (m), ou undefined s'il ne l'admet pas. */
const moduleReach = (module: ModuleId, type: FiberType): number | undefined => {
  const spec = MODULES[module];
  return spec.kind === "optical" ? spec.reachM[type] : undefined;
};
import {
  addressInSet,
  carriesVlan,
  ipsMatch,
  isAntivirusTestFile,
  siteOf,
  type FirewallProfile,
  parseWebUrl,
  requestedFile,
  NAT_INTERFACE,
  scheduleActive,
  WEEK_DAYS,
  VPN_KEY_PATTERN,
  ROOT_DOMAIN,
  CLOUD_CHECKIN_SECONDS,
  CLOUD_MISSED_CHECKINS,
  CLOUD_PORT,
  MANAGEMENT_INTERFACE,
  SSID_PATTERN,
  credentialDigest,
  isBridge,
  type SsidSecurity,
  type Switchport,
  type WebCategory,
  type WeekDay,
  DEFAULT_SWITCHPORT,
  formatIpv4,
  isForwarding,
  networkAddress,
  normalizeDnsName,
  parseIpv4,
  parsePrefixOrMask,
  prefixToMask,
  serviceMatches,
  unassignableReason,
  validateDocument,
  type FirewallZone,
  type Issue,
  type NfgDocument,
} from "@netforge/project";
import type { CommandErrorCode, CommandOutcome, SimCommand } from "./commands.js";
import { OSPFV3_ALL_ROUTERS_MAC, ospfv3Port, ospfv3Topology, type Ospfv3Neighbor } from "./ospfv3.js";
import { ipv6InterfaceIdentifier, ipv6RoutingTable, ipv6SolicitedNode, type Ipv6RuntimeRoute } from "./ipv6-lan.js";
import { canRouteIpv6, formatIpv6, ipv6Network, isIpv6LinkLocal, isIpv6Unicast, parseIpv6 } from "@netforge/project";
import { BROADCAST_MAC, isGroupMac, multicastMac, vrrpMac, type MacAddress } from "./mac.js";
import { buildNetwork, carries, isPortUp, peerOf, runtimeAddress, ssidPortId, type RuntimeDevice, type RuntimeDhcpPool, type RuntimeLink, type RuntimeNetwork, type RuntimePort, type RuntimeSsid, type RuntimeTunnel } from "./network.js";
import { DEFAULT_PARAMETERS, PING_DEFAULTS, type SimulationLimits, type SimulationParameters } from "./parameters.js";
import {
  DHCP_CLIENT_PORT,
  DHCP_SERVER_PORT,
  DNS_SERVER_PORT,
  EPHEMERAL_PORT_MAX,
  EPHEMERAL_PORT_MIN,
  ETHERNET_WIRE_OVERHEAD_BYTES,
  LIMITED_BROADCAST,
  OSPF_ALL_DROUTERS,
  OSPF_ALL_ROUTERS,
  OSPF_BACKBONE,
  OSPF_INITIAL_SEQUENCE,
  OSPF_INTERFACE_MTU,
  OSPF_LS_REFRESH_TIME,
  OSPF_MAX_AGE,
  BGP_PORT,
  bgpBytes,
  VRRP_MULTICAST,
  VRRP_TTL,
  RIP_INFINITY,
  RIP_MAX_ENTRIES,
  RIP_MULTICAST,
  RIP_PORT,
  IKE_PORT,
  HA_PORT,
  UNSPECIFIED_ADDRESS,
  ZERO_MAC,
  frameBytes,
  ipv4Bytes,
  isIcmpError,
  type ArpPacket,
  type DhcpMessage,
  type DhcpMessageType,
  type Dhcpv6Message,
  type DhcpOptions,
  type DnsMessage,
  type EthernetFrame,
  type IcmpError,
  type Ipv6Packet,
  type Ipv4Packet,
  type Ipv4Payload,
  type QuotedHeader,
  type OspfDatabaseDescription,
  type OspfHello,
  type OspfLinkStateRequest,
  type OspfLinkStateUpdate,
  type OspfLsa,
  type OspfLsaHeader,
  type OspfPacket,
  type OspfRouterLink,
  type Pdu,
  type RipEntry,
  type RipMessage,
  type UdpDatagram,
  type VrrpAdvertisement,
  type BgpMessage,
  type BgpPathAttributes,
  type BgpPrefix,
  type TcpSegment,
  type BlockReason,
  type HttpMessage,
  httpBytes,
  type HttpRequest,
  type HttpResponse,
  type EspPacket,
  type IkeMessage,
  type IkeRejectReason,
  type HaHeartbeat,
  type HaSessionRecord,
  type CloudMessage,
  type LoadMessage,
  type RtpPacket,
  RTP_HEADER_BYTES,
  type CloudClientReport,
} from "./pdu.js";
import { compareLsa, compareLsaKeys, compareRouterIds, electDesignatedRouter, lsaHeader, lsaKey, sameLsaContent, shortestPaths, type SpfRoute } from "./ospf.js";
import { Prng } from "./prng.js";
import { EventQueue } from "./queue.js";
import { lookup, routeCidr, routingTable, type Route } from "./routing.js";
import { bridgeIdOf, computeSpanningTree, formatBridgeId, stableState, stpPortKey, type SpanningTree, type StpRole, type StpState } from "./stp.js";
import { aggregatePortKey, selectAggregateMember } from "./aggregation.js";
import { MAX_SIM_TIME, fromMilliseconds, fromSeconds, type SimTime } from "./time.js";
import type { Diagnostic, TraceCode, TraceEntry, TraceParams } from "./trace.js";
import type {
  ConnectionStatus,
  FirewallLogView,
  FirewallSessionState,
  FirewallView,
  ConnectionView,
  DeviceView,
  DhcpClientPhase,
  DnsLookupStatus,
  DnsLookupView,
  LinkView,
  OspfInterfaceStateView,
  OspfNeighborStateView,
  OspfView,
  BgpPeerStateView,
  PingAttemptView,
  VrrpStateView,
  PingFailure,
  PingStatus,
  PingView,
  RipView,
  SimulationChanges,
  SimulationSnapshot,
  SocketView,
  AccessPointView,
  WifiClientView,
  WifiPortalState,
  WifiReason,
  TrafficClass,
  TrafficView,
  PoeReason,
  PoeUplinkView,
  PoeView,
  ControllerEventKind,
  ExchangeLineState,
  ExchangeView,
  PbxExtensionView,
  SipFailureView,
  SipRegistrationView,
  PhoneServiceView,
  PhoneTone,
  PhoneView,
} from "./views.js";

// ---------------------------------------------------------------- Événements

type EventValue =
  | { readonly type: "ospfv3-hello" }
  | { readonly type: "serial-packet"; readonly to: { deviceId: string; portId: string }; readonly linkId: string; readonly packet: Ipv4Packet; readonly exchange: string | null }
  | { readonly type: "ipv6-router-advertise" }
  | { readonly type: "ipv6-dad-complete"; readonly key: string; readonly address: string }
  | { readonly type: "ipv6-slaac-expire"; readonly key: string; readonly expiresAt: SimTime }
  | { readonly type: "ipv6-dhcp"; readonly key: string; readonly stage: "start" | "retry" | "dad" | "renew" | "expire"; readonly token: number }
  | { readonly type: "lldp-advertise" }
  | { readonly type: "command"; readonly command: SimCommand; readonly sessionId: string | null }
  | {
      readonly type: "frame";
      readonly deviceId: string;
      readonly portId: string;
      readonly linkId: string;
      readonly frame: EthernetFrame;
      readonly exchange: string | null;
    }
  | { readonly type: "loopback"; readonly deviceId: string; readonly packet: Ipv4Packet; readonly exchange: string | null }
  | { readonly type: "mac-aging"; readonly deviceId: string; readonly key: string }
  | { readonly type: "stp-timer"; readonly deviceId: string; readonly portId: string; readonly generation: number }
  | { readonly type: "arp-expiry"; readonly deviceId: string; readonly key: string }
  | { readonly type: "arp-retry"; readonly deviceId: string; readonly key: string }
  | { readonly type: "ping-send"; readonly sessionId: string }
  | { readonly type: "ping-timeout"; readonly sessionId: string; readonly sequence: number }
  | { readonly type: "dhcp-start"; readonly deviceId: string; readonly portId: string }
  | { readonly type: "dhcp-retry"; readonly deviceId: string; readonly portId: string; readonly generation: number }
  | {
      readonly type: "dhcp-lease";
      readonly deviceId: string;
      readonly portId: string;
      readonly stage: "renew" | "rebind" | "expire";
      readonly generation: number;
    }
  | { readonly type: "dhcp-server-expiry"; readonly deviceId: string; readonly address: string; readonly generation: number }
  | { readonly type: "dns-retry"; readonly queryId: string; readonly attempt: number }
  | { readonly type: "sip-start"; readonly deviceId: string }
    | { readonly type: "sip-retry"; readonly key: string; readonly attempt: number }
  | { readonly type: "port-tx"; readonly deviceId: string; readonly portId: string }
  | { readonly type: "rtp-send"; readonly deviceId: string; readonly callId: string }
  | { readonly type: "rtp-report"; readonly senderId: string; readonly receiverId: string; readonly sent: number }
  | { readonly type: "traffic-send"; readonly sessionId: string }
  | { readonly type: "app-retry"; readonly connectionId: string; readonly attempt: number }
  | { readonly type: "app-expiry"; readonly side: "client" | "server"; readonly key: string }
  | { readonly type: "app-wait"; readonly connectionId: string }
  | { readonly type: "sdwan-probe"; readonly deviceId: string }
  | { readonly type: "vpn-start"; readonly deviceId: string }
  | { readonly type: "ha-tick"; readonly deviceId: string }
  | { readonly type: "mgmt-in"; readonly deviceId: string; readonly frame: EthernetFrame; readonly exchange: string | null }
  | { readonly type: "mgmt-out"; readonly deviceId: string; readonly frame: EthernetFrame; readonly exchange: string | null }
  | { readonly type: "cloud-tick"; readonly deviceId: string }
  | { readonly type: "poe-start" }
  | { readonly type: "phy-start" }
  | { readonly type: "docsis-register"; readonly linkId: string }
  | { readonly type: "cloud-update"; readonly deviceId: string; readonly generation: number }
  | {
      readonly type: "wifi-assoc";
      readonly deviceId: string;
      readonly clientId: string;
      readonly ssid: string;
      readonly keyDigest: string | null;
      readonly identity: string | null;
      readonly digest: string | null;
      readonly generation: number;
      readonly exchange: string;
    }
  | {
      readonly type: "wifi-reply";
      readonly deviceId: string;
      readonly apId: string;
      readonly ssid: RuntimeSsid | null;
      readonly reason: WifiReason | null;
      readonly generation: number;
      readonly exchange: string;
    }
  | { readonly type: "wifi-frame"; readonly deviceId: string; readonly portId: string; readonly from: string; readonly frame: EthernetFrame; readonly exchange: string | null }
  | { readonly type: "wifi-leave"; readonly deviceId: string; readonly mac: MacAddress; readonly exchange: string }
  | { readonly type: "wifi-portal"; readonly deviceId: string; readonly mac: MacAddress; readonly exchange: string }
  | { readonly type: "wifi-auth-timeout"; readonly deviceId: string; readonly mac: MacAddress; readonly generation: number }
  | { readonly type: "controller-tick"; readonly deviceId: string }
  | { readonly type: "vpn-tick"; readonly deviceId: string }
  | { readonly type: "vpn-client-tick"; readonly deviceId: string; readonly generation: number }
  | { readonly type: "sdwan-timeout"; readonly deviceId: string; readonly portId: string; readonly sequence: number }
  | { readonly type: "fw-expiry"; readonly deviceId: string; readonly key: string; readonly generation: number }
  | { readonly type: "rip-start"; readonly deviceId: string }
  | { readonly type: "rip-periodic"; readonly deviceId: string }
  | { readonly type: "rip-triggered"; readonly deviceId: string }
  | { readonly type: "rip-timer"; readonly deviceId: string; readonly key: string; readonly stage: "timeout" | "garbage"; readonly generation: number }
  | { readonly type: "ospf-start"; readonly deviceId: string }
  | { readonly type: "ospf-periodic"; readonly deviceId: string }
  | { readonly type: "ospf-hello"; readonly deviceId: string; readonly portId: string }
  | { readonly type: "ospf-wait"; readonly deviceId: string; readonly portId: string; readonly generation: number }
  | { readonly type: "ospf-dead"; readonly deviceId: string; readonly portId: string; readonly routerId: string; readonly generation: number }
  | { readonly type: "ospf-rxmt"; readonly deviceId: string; readonly portId: string; readonly routerId: string; readonly generation: number }
  | { readonly type: "ospf-spf"; readonly deviceId: string }
  | { readonly type: "bgp-start"; readonly deviceId: string }
  | { readonly type: "bgp-retry" | "bgp-hold" | "bgp-keepalive"; readonly deviceId: string; readonly address: string; readonly generation: number }
  | { readonly type: "bgp-decision"; readonly deviceId: string }
  | { readonly type: "vrrp-start"; readonly deviceId: string }
  | { readonly type: "vrrp-advert"; readonly deviceId: string; readonly portId: string; readonly generation: number }
  | { readonly type: "vrrp-down"; readonly deviceId: string; readonly portId: string; readonly generation: number }
  | { readonly type: "ospf-lsa-timer"; readonly deviceId: string; readonly area: string; readonly key: string; readonly stage: "refresh" | "max-age"; readonly generation: number };

interface QueuedEvent {
  readonly value: EventValue;
  readonly parent: number | null;
  /** Temporisation d'expiration : ne compte pas comme un échange en cours. */
  readonly housekeeping: boolean;
}

// ---------------------------------------------------------------- État des équipements

/** Entrée de table MAC, propre à un VLAN (clé « vlan|mac »). */
interface MacEntry {
  readonly vlan: number;
  readonly mac: MacAddress;
  portId: string;
  updatedAt: SimTime;
}

interface ArpEntry {
  readonly ip: string;
  readonly portId: string;
  mac: MacAddress;
  updatedAt: SimTime;
}

type PacketOrigin =
  | { readonly kind: "ping"; readonly sessionId: string; readonly sequence: number }
  | { readonly kind: "local" }
  | { readonly kind: "forwarded" }
  | { readonly kind: "dns"; readonly queryId: string }
  | { readonly kind: "app"; readonly connectionId: string }
  | { readonly kind: "sip"; readonly key: string };

interface QueuedPacket {
  readonly packet: Ipv4Packet;
  readonly origin: PacketOrigin;
  readonly exchange: string | null;
}

interface PendingResolution {
  readonly ip: string;
  readonly portId: string;
  attempts: number;
  retrySeq: number;
  readonly queue: QueuedPacket[];
}

const macKey = (vlan: number, mac: MacAddress): string => `${String(vlan)}|${mac}`;

/** État STP courant d'un port de switch participant (generation : annule les temporisations périmées). */
interface StpPortState {
  readonly deviceId: string;
  readonly portId: string;
  role: StpRole;
  state: StpState;
  cost: number;
  generation: number;
}

/** Bail tenu par un serveur DHCP (routeur), indexé par adresse. */
interface ServerLease {
  readonly address: string;
  readonly mac: MacAddress;
  /** Interface (et donc plage) qui a reçu la demande. */
  readonly portId: string;
  /** « offered » : adresse réservée par une offre, en attente de la demande du client. */
  state: "offered" | "bound";
  expiresAt: SimTime | null;
  generation: number;
}

interface DhcpScope {
  readonly id: string;
  readonly port: RuntimePort;
  readonly address: string;
  readonly prefixLength: number;
  readonly pool: RuntimeDhcpPool;
}

interface SlaacAddress {
  readonly port: RuntimePort;
  readonly address: string;
  readonly router: string;
  phase: "tentative" | "ready" | "duplicate";
  expiresAt: SimTime;
  expiry: number;
}

interface Dhcpv6Client {
  readonly port: RuntimePort;
  readonly key: string;
  readonly clientId: string;
  phase: "init" | "solicit" | "request" | "tentative" | "bound" | "renew" | "failed";
  transaction: number;
  attempts: number;
  address?: string;
  serverId?: string;
  expiresAt: SimTime;
  lifetime: number;
}

interface Dhcpv6Lease {
  readonly address: string;
  readonly clientId: string;
  expiresAt: SimTime;
  bound: boolean;
}

interface DeviceState {
  readonly macTable: Map<string, MacEntry>;
  readonly macTimers: Set<string>;
  readonly arp: Map<string, ArpEntry>;
  readonly arpTimers: Set<string>;
  readonly pending: Map<string, PendingResolution>;
  readonly dhcpLeases: Map<string, ServerLease>;
  nextIdentification: number;
  /** Service DNS : réponses données (avec adresse) et noms inconnus (NXDOMAIN). */
  dnsAnswered: number;
  dnsNameErrors: number;
}

interface DhcpOffer {
  readonly address: string;
  readonly prefixLength: number;
  readonly gateway: string | null;
  readonly server: string;
  readonly leaseSeconds: number;
}

interface DhcpLease extends DhcpOffer {
  readonly obtainedAt: SimTime;
  readonly renewAt: SimTime;
  readonly rebindAt: SimTime;
  readonly expiresAt: SimTime;
}

/** Client DHCP d'un port de PC (generation : invalide les temporisations périmées). */
interface DhcpClient {
  readonly deviceId: string;
  readonly portId: string;
  phase: DhcpClientPhase;
  xid: number;
  attempts: number;
  retrySeq: number;
  generation: number;
  exchange: string | null;
  offer: DhcpOffer | null;
  lease: DhcpLease | null;
}

const NO_DHCP_OPTIONS: DhcpOptions = { serverId: null, requestedIp: null, subnetMask: null, router: null, leaseSeconds: null };
const dhcpClientKey = (deviceId: string, portId: string) => `${deviceId}/${portId}`;

/**
 * Test de connexion d'un PC (v17). TCP : SYN, attente du SYN,ACK, ACK, puis
 * fermeture active immédiate (FIN,ACK, FIN,ACK du serveur, ACK). UDP : une
 * demande, attente de la réponse du service. Retransmission à 1 s puis 2 s
 * (RTO initial et doublement de RFC 6298), abandon après la troisième émission.
 */
interface AppConnection {
  readonly id: string;
  readonly deviceId: string;
  readonly protocol: "tcp" | "udp";
  readonly destination: string;
  address: string | null;
  readonly port: number;
  localPort: number;
  resolution: DnsLookupStatus | null;
  status: ConnectionStatus;
  /** Côté TCP : ouverture en cours, connexion établie en attente de réponse (requête web), fermeture en cours (FIN envoyé) ou rien. */
  tcp: "none" | "syn-sent" | "established" | "fin-wait";
  /** Requête web (v20), sinon null ; réponse reçue. */
  readonly request: { readonly host: string; readonly path: string; readonly encrypted: boolean } | null;
  response: Omit<HttpResponse, "kind" | "type"> | null;
  /** Prochain numéro de séquence à émettre (TCP). */
  sendNext: number;
  attempts: number;
  sentAt: SimTime;
  retrySeq: number;
  /** Numéro de séquence initial (TCP), tiré par le générateur à graine. */
  iss: number;
  receiveNext: number;
  /** Fermeture sans réponse : abandon (temporisation d'expiration). */
  expirySeq: number;
  rtt: SimTime | null;
  from: string | null;
  errorType: IcmpError["type"] | null;
  errorCode: number | null;
  failure: PingFailure | null;
  closed: boolean;
}

/** Connexion TCP acceptée par un PC serveur (fermeture passive : FIN reçu, FIN,ACK, dernier ACK). */
interface ServerConnection {
  readonly deviceId: string;
  readonly localAddress: string;
  readonly localPort: number;
  readonly remoteAddress: string;
  readonly remotePort: number;
  state: "syn-received" | "established" | "last-ack";
  readonly iss: number;
  receiveNext: number;
  sendNext: number;
  /** Abandon d'une connexion à moitié ouverte ou fermée (temporisation d'expiration). */
  expirySeq: number;
}

const serverConnectionKey = (deviceId: string, localAddress: string, localPort: number, remoteAddress: string, remotePort: number) =>
  `${deviceId}|${localAddress}:${String(localPort)}|${remoteAddress}:${String(remotePort)}`;

/** Session du pare-feu, indexée par le quintuplet du sens aller (« protocole|source|port|destination|port »). */
interface FirewallSession {
  readonly id: number;
  readonly protocol: "tcp" | "udp" | "icmp";
  readonly source: string;
  readonly sourcePort: number;
  readonly destination: string;
  readonly destinationPort: number;
  /** Flux tel qu'il repart (NAT source et de destination appliqués) ; identique sans NAT. */
  readonly natSource: string;
  readonly natSourcePort: number;
  readonly natDestination: string;
  readonly natDestinationPort: number;
  readonly fromZone: FirewallZone;
  readonly toZone: FirewallZone;
  readonly policyId: number;
  /** Profil de sécurité de la politique qui a accepté le flux (null : aucune inspection). */
  readonly profile: FirewallProfile | null;
  /** Pare-feu logique d'entrée du flux. */
  readonly domain: string;
  state: FirewallSessionState;
  /** Sens qui a envoyé le premier FIN (TCP). */
  firstFin: "original" | "reply" | null;
  packets: number;
  expiresAt: SimTime;
  generation: number;
}

interface FirewallState {
  readonly sessions: Map<string, FirewallSession>;
  /** Quintuplet du sens retour → clé de la session. */
  readonly replies: Map<string, string>;
  readonly hits: Map<number, number>;
  implicitHits: number;
  readonly log: FirewallLogView[];
  nextSession: number;
}

/** Membre SD-WAN : état selon ses sondes (échecs et réussites consécutifs), sonde en attente. */
interface SdwanMemberState {
  readonly portId: string;
  readonly gateway: string;
  readonly priority: number;
  readonly identifier: number;
  state: "up" | "down";
  failures: number;
  successes: number;
  lastRtt: SimTime | null;
  sequence: number;
  /** Sonde en attente : numéro de séquence et instant d'émission. */
  pending: { readonly sequence: number; readonly sentAt: SimTime } | null;
}

interface SdwanState {
  readonly members: SdwanMemberState[];
  active: string | null;
}

/** État d'un tunnel IPsec : négociation, SPI des deux sens, contrôle de vivacité, compteurs. */
interface TunnelState {
  readonly initiator: boolean;
  status: "down" | "connecting" | "up" | "failed";
  reason: IkeRejectReason | "dpd" | null;
  inboundSpi: number | null;
  outboundSpi: number | null;
  sendSequence: number;
  messageId: number;
  dpdPending: boolean;
  dpdMisses: number;
  packetsOut: number;
  packetsIn: number;
}

/** Agent de gestion d'un équipement géré : état vis-à-vis du contrôleur, configuration appliquée. */
/** Alimentation PoE d'un équipement alimenté : source, ou cause du refus. */
interface PowerState {
  powered: boolean;
  source: { readonly deviceId: string; readonly portId: string } | null;
  reason: PoeReason | null;
}

const POE_PASSTHROUGH_MODEL = "CAMPUS-CX-8PT-2G";
const POE_UPLINK_CLASSES = [8, 7, 6, 5, 4] as const;
const POE_UPLINK_CONVERSION_W = { 8: 60.5, 7: 49, 6: 40, 5: 31, 4: 20 } as const;

interface ManagedState {
  status: "off" | "rebooting" | "no-address" | "contacting" | "unclaimed" | "adopted" | "lost";
  /** Micrologiciel installé ; mise à jour en cours (génération : une extinction l'annule). */
  firmware: string;
  update: { version: string; phase: "download" | "reboot"; until: SimTime; generation: number } | null;
  site: string | null;
  appliedVersion: string | null;
  lastContact: SimTime | null;
  pending: boolean;
  missed: number;
  sequence: number;
}

/** Équipement vu par le contrôleur : dernier rendez-vous, adresses, versions, clients sans fil rapportés. */
interface ControllerEntry {
  lastSeen: SimTime;
  publicAddress: string;
  managementAddress: string | null;
  model: string | null;
  reportedVersion: string | null;
  online: boolean;
  clients: readonly CloudClientReport[];
  firmware: string | null;
  /** Ports actifs au dernier rendez-vous (diagnostic). */
  portsUp: readonly string[] | null;
  /** Instant du passage hors ligne (alerte active). */
  offlineSince: SimTime | null;
  /** Version dont la mise à jour est déjà ordonnée (ordre répété sans être journalisé). */
  upgradeOrdered: string | null;
}

/** Durées fictives d'une mise à jour de micrologiciel (choix NetForge). */
const FIRMWARE_DOWNLOAD_SECONDS = 10;
const FIRMWARE_REBOOT_SECONDS = 45;
/** Taille du journal du contrôleur. */
const CONTROLLER_LOG_LIMIT = 200;

/** Délai de la vérification 802.1X par le contrôleur (choix NetForge). */
const WIFI_AUTH_TIMEOUT_SECONDS = 5;

/** Poste sans fil : état de son association. */
interface WifiClientState {
  status: "associating" | "associated" | "failed" | "disconnected";
  ssid: string;
  apId: string | null;
  vlan: number | null;
  security: SsidSecurity | null;
  identity: string | null;
  portal: WifiPortalState;
  reason: WifiReason | null;
  generation: number;
  policy: { readonly name: string; readonly rateLimitMbps: number | null } | null;
}

/** Client associé, vu par le point d'accès. */
interface ApClient {
  readonly deviceId: string;
  readonly mac: MacAddress;
  readonly portId: string;
  readonly ssid: string;
  readonly identity: string | null;
  portal: WifiPortalState;
  address: string | null;
  readonly since: SimTime;
  readonly generation: number;
  /** Octets par catégorie, et catégorie web connue de chaque adresse distante (réponses DNS, requêtes web). */
  readonly traffic: Map<TrafficClass, number>;
  readonly hosts: Map<string, WebCategory>;
}

/** Vérification 802.1X en attente de la réponse du contrôleur. */
interface PendingAuth {
  readonly deviceId: string;
  readonly ssid: string;
  readonly identity: string;
  readonly generation: number;
  readonly exchange: string;
  readonly timer: number;
}

/** Haute disponibilité d'un pare-feu : rôle, pair vu par ses battements, dernière priorité effective. */
interface HaState {
  role: "init" | "active" | "passive";
  peer: { priority: number; role: HaHeartbeat["role"]; serial: MacAddress; lastSeen: SimTime } | null;
  effective: number;
  synced: number;
}

/** Battement toutes les secondes, pair perdu après 3 s de silence (valeurs NetForge). */
const HA_INTERVAL_SECONDS = 1;
const HA_DEAD_SECONDS = 3;

/** Client VPN d'accès distant d'un PC. */
interface VpnClientState {
  readonly gateway: string;
  readonly keyId: string;
  status: "connecting" | "up" | "failed" | "down";
  reason: IkeRejectReason | "dpd" | "local" | null;
  address: string | null;
  networks: Array<{ readonly network: number; readonly prefixLength: number; readonly text: string }>;
  inboundSpi: number | null;
  outboundSpi: number | null;
  sendSequence: number;
  messageId: number;
  dpdPending: boolean;
  dpdMisses: number;
  packetsOut: number;
  packetsIn: number;
  /** Incrémentée à chaque connexion ou déconnexion : arrête les contrôles programmés pour une connexion précédente. */
  generation: number;
}

/** Poste connecté à l'accès distant d'un pare-feu. */
interface RemoteClientState {
  readonly address: string;
  readonly peer: string;
  readonly inboundSpi: number;
  readonly outboundSpi: number | null;
  sendSequence: number;
  messageId: number;
  dpdPending: boolean;
  dpdMisses: number;
  packetsOut: number;
  packetsIn: number;
}

/** Réseaux « adresse/préfixe » reçus dans une réponse IKE. */
function parseNetworkTexts(texts: readonly string[]): Array<{ network: number; prefixLength: number; text: string }> {
  return texts.flatMap((text) => {
    const [address = "", prefix = ""] = text.split("/");
    const value = parseIpv4(address);
    const prefixLength = Number(prefix);
    return value === null || !Number.isInteger(prefixLength) || prefixLength < 0 || prefixLength > 32 ? [] : [{ network: networkAddress(value, prefixLength) >>> 0, prefixLength, text }];
  });
}

const inNetworks = (networks: ReadonlyArray<{ readonly network: number; readonly prefixLength: number }>, value: number) =>
  networks.some((network) => networkAddress(value, network.prefixLength) >>> 0 === network.network);

/** Tunnels : négociation et contrôle de vivacité toutes les 5 s ; pair déclaré mort après 3 contrôles sans réponse (valeurs NetForge). */
const VPN_TICK_SECONDS = 5;
/** Tunnel du client VPN d'un PC, et préfixe des tunnels vers les postes distants d'un pare-feu (route par adresse attribuée). */
const CLIENT_TUNNEL = "client";
const REMOTE_TUNNEL_PREFIX = "client:";
/** Champs neutres d'un message IKE (complétés par chaque émission). */
const ikeBase: Omit<IkeMessage, "type" | "messageId"> = { kind: "ike", keyId: null, localNetworks: [], remoteNetworks: [], spi: null, reason: null, configRequest: false, assignedAddress: null };
const VPN_DPD_MISSES = 3;

/** Identifiant ICMP des sondes SD-WAN : base fixe, plus le rang du membre (documenté). */
const SDWAN_IDENTIFIER_BASE = 0x5d00;

/** Taille annoncée de la page de blocage simulée (octets). */
const BLOCK_PAGE_BYTES = 512;
/** Journal du trafic conservé par pare-feu. */
const FIREWALL_LOG_LIMIT = 100;
/** Code ICMP « communication administrativement interdite » d'une destination inaccessible (RFC 1812 §5.2.7.1). */
const ICMP_ADMIN_PROHIBITED = 13;

const tupleKey = (protocol: string, source: string, sourcePort: number, destination: string, destinationPort: number) =>
  `${protocol}|${source}|${String(sourcePort)}|${destination}|${String(destinationPort)}`;

/** Quintuplet d'un paquet pour le suivi de connexions (écho ICMP : identifiant en guise de ports) ; null s'il n'est pas suivi. */
function flowOf(packet: Ipv4Packet): { protocol: "tcp" | "udp" | "icmp"; sourcePort: number; destinationPort: number } | null {
  const payload = packet.payload;
  if (payload.kind === "tcp" || payload.kind === "udp") return { protocol: payload.kind, sourcePort: payload.sourcePort, destinationPort: payload.destinationPort };
  if (payload.kind === "icmp" && !isIcmpError(payload)) return { protocol: "icmp", sourcePort: payload.identifier, destinationPort: payload.identifier };
  return null;
}

/** Paquet réécrit (adresses et ports ; identifiant d'un écho ICMP : port source à l'aller, port de destination au retour). */
function rewritePacket(packet: Ipv4Packet, source: string, sourcePort: number, destination: string, destinationPort: number): Ipv4Packet {
  const payload = packet.payload;
  if (payload.kind === "tcp" || payload.kind === "udp") return { ...packet, source, destination, payload: { ...payload, sourcePort, destinationPort } };
  if (payload.kind === "icmp" && !isIcmpError(payload)) return { ...packet, source, destination, payload: { ...payload, identifier: payload.type === "echo-request" ? sourcePort : destinationPort } };
  return { ...packet, source, destination };
}

/** 8 premiers octets cités, avec d'autres ports (identifiant pour un écho ICMP). */
function rewriteHeader(header: QuotedHeader, sourcePort: number, destinationPort: number): QuotedHeader {
  return header.kind === "icmp" ? { ...header, identifier: sourcePort } : { ...header, sourcePort, destinationPort };
}

/** Premier port libre à partir de « preferred » (conservé s'il est libre), puis au-dessus de 1024 (PAT). */
function freePort(preferred: number, taken: (port: number) => boolean): number | null {
  if (!taken(preferred)) return preferred;
  for (let port = 1024; port <= 65535; port += 1) if (!taken(port)) return port;
  return null;
}

/** Octets de données d'une demande UDP de test (contenu non modélisé, comme l'écho d'un ping). */
const APP_DATA_LENGTH = 32;
const SNMP_UPTIME_OID = "1.3.6.1.2.1.1.3.0";
const IPV6_ALL_NODES = "ff02::1";
const IPV6_ALL_NODES_MAC = "33:33:00:00:00:01";
const DHCPV6_SERVERS = "ff02::1:2";
const DHCPV6_SERVERS_MAC = "33:33:00:01:00:02";
const SLAAC_LIFETIME_SECONDS = 90;
/** Code ICMP « port inaccessible » d'une destination inaccessible (RFC 792). */
const ICMP_PORT_UNREACHABLE = 3;

/**
 * Résolution DNS d'un nom par un PC : nslookup (pingSessionId null) ou
 * préalable d'un ping par nom. Identifiant de message et port source sont
 * tirés au démarrage ; la réponse est reconnue par port, identifiant,
 * serveur et question (RFC 1035 §7.3).
 */
interface DnsQuery {
  readonly id: string;
  readonly deviceId: string;
  readonly name: string;
  readonly server: string | null;
  readonly pingSessionId: string | null;
  /** Test de connexion par nom (v17), sinon null. */
  readonly connectionId: string | null;
  messageId: number;
  sourcePort: number;
  attempts: number;
  retrySeq: number;
  status: DnsLookupStatus;
  address: string | null;
  ttl: number | null;
}

/** Entrée de la table RIP d'un routeur, indexée par « réseau/préfixe ». */
interface RipRoute {
  readonly destination: number;
  readonly prefixLength: number;
  /** null : réseau d'une interface RIP du routeur lui-même (métrique 1). */
  nextHop: number | null;
  /** Interface de sortie, qui est aussi celle d'apprentissage (horizon partagé). */
  portId: string;
  metric: number;
  /** Drapeau de changement : la route part dans la prochaine mise à jour déclenchée. */
  changed: boolean;
  expiresAt: SimTime | null;
  garbageAt: SimTime | null;
  /** Invalide les temporisations périmées. */
  generation: number;
}

interface RipState {
  readonly routes: Map<string, RipRoute>;
  /** Pas de nouvelle mise à jour déclenchée avant cet instant (RFC 2453 §3.10.1). */
  holdUntil: SimTime;
  triggerPending: boolean;
  nextPeriodicAt: SimTime;
}

/** Voisin OSPF sur une interface (RFC 2328 §10) ; état Down : voisin retiré. */
interface OspfNeighbor {
  readonly routerId: string;
  address: string;
  priority: number;
  /** DR et BDR déclarés dans son dernier Hello. */
  dr: string;
  bdr: string;
  state: OspfNeighborStateView;
  deadAt: SimTime;
  deadGeneration: number;
  /** Échange de base : vrai si ce routeur est le maître ; numéro de séquence courant. */
  master: boolean;
  ddSequence: number;
  /** Dernière description envoyée (renvoyée en cas de doublon ou de retransmission). */
  lastDd: OspfDatabaseDescription | null;
  /** Le maître attend la réponse de l'esclave à lastDd. */
  awaiting: boolean;
  rxmtCount: number;
  rxmtSeq: number;
  /** Invalide les temporisations d'une adjacence abandonnée. */
  adjacency: number;
  /** LSA plus récents que les nôtres, à demander (liste de demandes, RFC 2328 §10). */
  readonly requests: Map<string, OspfLsaHeader>;
}

interface OspfInterfaceState {
  readonly portId: string;
  readonly mode: "active" | "passive";
  readonly cost: number;
  readonly priority: number;
  readonly area: string;
  state: OspfInterfaceStateView;
  /** Adresses d'interface du DR et du BDR élus (0.0.0.0 : aucun). */
  dr: string;
  bdr: string;
  waitGeneration: number;
  helloPending: boolean;
  readonly neighbors: Map<string, OspfNeighbor>;
}

interface StoredLsa {
  readonly lsa: OspfLsa;
  readonly installedAt: SimTime;
  readonly generation: number;
}

/** Route OSPF retenue : intra-zone, ou inter-zones (résumé d'un routeur de bordure). */
interface OspfRoute extends SpfRoute {
  readonly inter: boolean;
  readonly area: string;
  readonly advertisingRouter: string | null;
}

interface OspfState {
  readonly routerId: string;
  readonly interfaces: Map<string, OspfInterfaceState>;
  /** Base d'états des liens de chaque zone configurée. */
  readonly lsdbs: Map<string, Map<string, StoredLsa>>;
  /** Routeur de bordure : relié à plusieurs zones (bit B). */
  abr: boolean;
  routes: OspfRoute[];
  spfPending: boolean;
  nextHelloAt: SimTime;
}

const NO_ROUTER = "0.0.0.0";
/** Voisins avec qui la base est échangée ou synchronisée (RFC 2328 §13 : état Exchange au moins). */
const OSPF_SYNCING: ReadonlySet<OspfNeighborStateView> = new Set(["exchange", "loading", "full"]);
/** Retransmissions d'une description comptées comme échanges en cours ; les suivantes sont des temporisations de fond. */
const OSPF_ACTIVE_RETRANSMISSIONS = 3;

/** Groupe VRRP d'une interface de routeur et son état (RFC 5798 §6.4). */
interface VrrpRuntime {
  readonly vrid: number;
  readonly address: string;
  readonly value: number;
  readonly mac: MacAddress;
  /** Priorité effective : 255 pour le propriétaire de l'adresse virtuelle (RFC 5798 §5.2.4). */
  readonly priority: number;
  readonly owner: boolean;
  readonly preempt: boolean;
  state: VrrpStateView;
  /** Intervalle annoncé par le maître (Master_Adver_Interval). */
  masterAdverInterval: SimTime;
  master: string | null;
  downAt: SimTime | null;
  nextAdvertAt: SimTime | null;
  generation: number;
}

/** Chemin reçu d'un voisin BGP (Adj-RIB-In). */
interface BgpPath {
  readonly prefix: BgpPrefix;
  readonly asPath: readonly number[];
  readonly nextHop: string;
}

/** Chemin candidat d'un réseau : local (from null) ou reçu d'un voisin. */
interface BgpCandidate {
  readonly prefix: BgpPrefix;
  readonly asPath: readonly number[];
  readonly nextHop: string | null;
  readonly from: string | null;
  readonly peerId: string;
}

/** Voisin BGP : automate de session, connexion TCP réduite, tables reçue et envoyée. */
interface BgpPeer {
  readonly address: string;
  readonly remoteAs: number;
  state: BgpPeerStateView;
  initiator: boolean;
  localAddress: string | null;
  tcp: "closed" | "syn-sent" | "syn-received" | "established";
  localPort: number;
  remotePort: number;
  sendNext: number;
  receiveNext: number;
  holdTime: SimTime;
  holdExpiresAt: SimTime | null;
  nextKeepaliveAt: SimTime | null;
  peerId: string | null;
  generation: number;
  readonly ribIn: Map<string, BgpPath>;
  /** Dernières annonces envoyées (attributs sérialisés), par réseau. */
  readonly ribOut: Map<string, string>;
}

interface BgpState {
  readonly as: number;
  readonly routerId: string;
  readonly peers: Map<string, BgpPeer>;
  locRib: Map<string, BgpCandidate>;
  candidates: Map<string, BgpCandidate[]>;
  decisionPending: boolean;
}

const prefixKey = (prefix: BgpPrefix) => `${prefix.address}/${String(prefix.prefixLength)}`;

function parsePrefixKey(key: string): BgpPrefix {
  const [address = "0.0.0.0", length = "0"] = key.split("/");
  return { address, prefixLength: Number(length) };
}

function comparePrefixKeys(a: string, b: string): number {
  const x = parsePrefixKey(a);
  const y = parsePrefixKey(b);
  return (parseIpv4(x.address) ?? 0) - (parseIpv4(y.address) ?? 0) || x.prefixLength - y.prefixLength;
}

/** Ordre de préférence : réseau local, AS_PATH le plus court, plus petit identifiant BGP, plus petite adresse du voisin. */
function compareBgpCandidates(a: BgpCandidate, b: BgpCandidate): number {
  if ((a.from === null) !== (b.from === null)) return a.from === null ? -1 : 1;
  return (
    a.asPath.length - b.asPath.length ||
    (parseIpv4(a.peerId) ?? 0) - (parseIpv4(b.peerId) ?? 0) ||
    (parseIpv4(a.from ?? "0.0.0.0") ?? 0) - (parseIpv4(b.from ?? "0.0.0.0") ?? 0)
  );
}

const vrrpKey = (deviceId: string, portId: string) => `${deviceId}/${portId}`;

const ripKey = (destination: number, prefixLength: number) => `${formatIpv4(destination)}/${String(prefixLength)}`;

interface PingAttempt {
  readonly sequence: number;
  status: PingStatus;
  readonly sentAt: SimTime;
  timeoutSeq: number;
  rtt: SimTime | null;
  ttl: number | null;
  from: string | null;
  errorType: IcmpError["type"] | null;
  errorCode: number | null;
  failure: PingFailure | null;
}

interface PingSession {
  readonly traceroute: boolean;
  readonly ipv6: boolean;
  readonly id: string;
  readonly deviceId: string;
  /** Adresse IPv4 ou nom canonique demandé. */
  readonly destination: string;
  /** Adresse visée : la destination, ou celle obtenue par DNS (null avant la résolution). */
  address: string | null;
  resolution: DnsLookupStatus | null;
  readonly count: number;
  identifier: number;
  started: boolean;
  done: boolean;
  readonly attempts: PingAttempt[];
}

/** Paquet IP à émettre ; source null : adresse de l'interface de sortie. */
interface PacketDraft {
  readonly source: string | null;
  readonly destination: string;
  readonly ttl: number;
  readonly payload: Ipv4Payload;
  /** Champ DS (v42) : EF pour la voix, CS5 pour la signalisation ; absent = meilleur effort. */
  readonly dscp?: number;
}

type NoRouteReason = "no-address" | "interfaces-down" | "no-gateway" | "gateway-unreachable" | "no-match";

interface Where {
  readonly device?: RuntimeDevice | undefined;
  readonly port?: RuntimePort | undefined;
  readonly exchange?: string | null | undefined;
  readonly pdu?: Pdu | null | undefined;
}

export interface RunOptions {
  /** Ne traite pas d'événement postérieur à cet instant ; l'horloge avance jusqu'à lui. */
  readonly until?: SimTime | undefined;
  /** Nombre maximal d'événements traités par appel (découpage en lots). */
  readonly maxEvents: number;
  /** S'arrête dès qu'il ne reste que des temporisations d'expiration. */
  readonly stopWhenIdle?: boolean | undefined;
}

export type RunStop = "horizon" | "budget" | "idle" | "empty" | "interrupted";

export interface RunResult {
  readonly trace: TraceEntry[];
  readonly processed: number;
  readonly stop: RunStop;
}

export interface SimulationOptions {
  /** Graine du générateur pseudo-aléatoire (entier 32 bits non signé). */
  readonly seed?: number | undefined;
  readonly parameters?: Partial<Omit<SimulationParameters, "limits">> & { readonly limits?: Partial<SimulationLimits> };
}

export type CreateSimulationResult = { readonly ok: true; readonly simulation: Simulation } | { readonly ok: false; readonly issues: Issue[] };

export const DEFAULT_SEED = 1;

/**
 * Crée une simulation à partir d'un document. Un document comportant des
 * erreurs de validation est refusé : le moteur ne simule jamais un état
 * incohérent.
 */
export function createSimulation(doc: NfgDocument, options: SimulationOptions = {}): CreateSimulationResult {
  const issues = validateDocument(doc).filter((issue) => issue.severity === "error");
  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, simulation: new Simulation(doc, options) };
}

const arpKey = (portId: string, ip: string) => `${portId}|${ip}`;

/** Poste analogique pendant la simulation (v40). */
interface PhoneState {
  hook: "on" | "off";
  tone: PhoneTone;
  ringing: boolean;
  call: string | null;
  dialed: string | null;
}

/** Appel établi par le central entre deux lignes (v40). */
interface CallState {
  readonly id: string;
  readonly caller: string;
  readonly callerNumber: string;
  readonly callerLine: string;
  /** Poste appelé qui sonne (null : la ligne sonne sans poste joignable). */
  callee: string | null;
  readonly calleeLine: string;
  readonly number: string;
  status: "ringing" | "connected";
}

/** Téléphone IP (v41) : enregistrement auprès de son IPBX et dialogue d'appel. */
interface SipPhone {
  registration: SipRegistrationView;
  failure: SipFailureView | null;
  dialog: SipDialog | null;
}

/** Dialogue d'un téléphone IP avec l'IPBX : appel sortant (caller) ou entrant (callee). */
interface SipDialog {
  readonly callId: string;
  readonly role: "caller" | "callee";
  /** Extension du correspondant. */
  readonly peer: string;
  state: "calling" | "ringing" | "confirmed";
  /** Requête INVITE du dialogue : émise (appelant) ou reçue (appelé, pour y répondre). */
  readonly invite: SipMessage;
  readonly localTag: string;
  remoteTag: string | null;
  /** Appel annulé par l'appelant (CANCEL envoyé) : on attend 487 pour l'acquitter. */
  cancelled: boolean;
}

/** IPBX (v41) : contacts enregistrés par extension et appels relayés. */
interface PbxState {
  readonly bindings: Map<string, string>;
  readonly calls: Map<string, PbxCall>;
}

/** Appel relayé par l'IPBX (agent dos à dos) : un dialogue avec l'appelant, un autre avec l'appelé. */
interface PbxCall {
  readonly id: string;
  readonly caller: string;
  readonly callee: string;
  readonly callerAddress: string;
  readonly calleeAddress: string;
  readonly callerInvite: SipMessage;
  readonly calleeInvite: SipMessage;
  /** Étiquette de l'IPBX dans le dialogue avec l'appelant. */
  readonly pbxTag: string;
  calleeTag: string | null;
  state: "ringing" | "connected" | "cancelled";
}

/** Transaction SIP cliente (REGISTER, INVITE) en attente de réponse : retransmissions puis abandon (RFC 3261 §17.1). */
interface SipTransaction {
  readonly key: string;
  readonly deviceId: string;
  readonly destination: string;
  readonly message: SipMessage;
  readonly started: SimTime;
  attempts: number;
  timer: number;
}

/** Trame en attente sur un port à priorité voix (v42). */
interface PendingTx {
  readonly frame: EthernetFrame;
  readonly linkId: string;
  readonly peer: { readonly deviceId: string; readonly portId: string };
  readonly bytes: number;
  readonly serialization: SimTime;
  /** Instant où la trame est prête (latence de l'équipement écoulée). */
  readonly ready: SimTime;
  readonly tag: number | null;
  readonly exchange: string | null;
}

/** File d'un port à priorité voix : voix (EF) et autres trames, fin de l'émission en cours. */
interface PortScheduler {
  busyUntil: SimTime;
  readonly high: PendingTx[];
  readonly low: PendingTx[];
  timer: number | null;
}

/** DSCP EF, téléphonie (RFC 3246, RFC 4594) ; CS5, signalisation téléphonique (RFC 4594). */
const DSCP_EF = 46;
const DSCP_CS5 = 40;
/** Flux de voix d'un appel (v42) : 5 s de G.711, un paquet toutes les 20 ms (RFC 3551) — durée fixée par NetForge. */
const RTP_PACKETS = 250;
const RTP_INTERVAL = fromMilliseconds(20);
/** Attente après le dernier paquet attendu avant le rapport de qualité (NetForge). */
const RTP_REPORT_DELAY = fromSeconds(1);
/** Générateur de trafic (v42) : 1 250 octets de données par datagramme (choix NetForge), débit et durée bornés. */
const LOAD_BYTES = 1250;
const LOAD_MAX_MBPS = 20;
const LOAD_MAX_SECONDS = 10;
const DISCARD_PORT = 9;

/** Flux RTP émis par un téléphone pendant un appel. */
interface RtpStream {
  readonly deviceId: string;
  readonly callId: string;
  readonly remote: string;
  readonly ssrc: number;
  sent: number;
}

/** Réception d'un flux RTP : statistiques du simulateur (retards, gigue RFC 3550 A.8). */
interface RtpReception {
  received: number;
  delaySum: number;
  jitter: number;
  lastTransit: number | null;
}

/** Session d'un générateur de trafic. */
interface TrafficSession {
  readonly id: string;
  readonly deviceId: string;
  readonly destination: string;
  readonly interval: SimTime;
  readonly total: number;
  sent: number;
}

/** Partie utilisateur d'une URI SIP (« 202 » dans « sip:202@10.0.10.1 »). */
const sipUser = (uri: string) => uri.slice(4, uri.includes("@") ? uri.indexOf("@") : undefined);

export class Simulation {
  readonly seed: number;
  readonly parameters: SimulationParameters;
  private readonly network: RuntimeNetwork;
  private readonly configurations: NfgDocument["configurations"];
  private readonly prng: Prng;
  private readonly queue = new EventQueue<QueuedEvent>();
  private readonly cancelled = new Set<number>();
  private readonly states = new Map<string, DeviceState>();
  private readonly sessions = new Map<string, PingSession>();
  private readonly ospfv3Neighbors = new Map<string, Ospfv3Neighbor>();
  private readonly ipv6Neighbors = new Map<string, { mac: MacAddress; expiresAt: SimTime }>();
  private readonly slaacAddresses = new Map<string, SlaacAddress>();
  private readonly dhcpv6Clients = new Map<string, Dhcpv6Client>();
  private readonly dhcpv6Leases = new Map<string, Map<string, Dhcpv6Lease>>();
  private readonly ipv6Pending = new Map<string, { port: RuntimePort; nextHop: string; packet: Ipv6Packet; exchange: string }>();
  private readonly log: Array<{ readonly time: SimTime; readonly command: SimCommand }> = [];
  private readonly dirtyDevices = new Set<string>();
  private readonly dirtyPings = new Set<string>();
  private readonly dirtyLinks = new Set<string>();
  /** Câbles coupés qui ne forment aucun lien entre ports actifs (v36), ou qui ne portent que la voix (v40). */
  private readonly looseDown = new Set<string>();
  /** Postes analogiques (v40) : crochet, tonalité, sonnerie ; créés à la première action. */
  private readonly phones = new Map<string, PhoneState>();
  /** Appels en cours (sonnerie ou conversation), par identifiant « call-n ». */
  private readonly calls = new Map<string, CallState>();
  private nextCallNumber = 1;
  /** Téléphones IP (v41) : enregistrement et dialogue avec l'IPBX. */
  private readonly sipPhones = new Map<string, SipPhone>();
  /** IPBX (v41) : enregistrements et appels relayés. */
  private readonly pbxStates = new Map<string, PbxState>();
  /** Transactions SIP clientes en attente de réponse, par « équipement|branche ». */
  private readonly sipTransactions = new Map<string, SipTransaction>();
  /** Compteur des identifiants SIP (branches, étiquettes, Call-ID) : déterministe. */
  private nextSipId = 1;
  /** File d'émission (v42) : départs prévus des trames acceptées, par « équipement/port » (file FIFO bornée). */
  private readonly txDepartures = new Map<string, { times: SimTime[]; head: number }>();
  /** Flux RTP en cours, par téléphone émetteur (v42). */
  private readonly rtpStreams = new Map<string, RtpStream>();
  /** Réception des flux RTP, par téléphone récepteur (v42). */
  private readonly rtpReceptions = new Map<string, RtpReception>();
  /** Dernier rapport de qualité, par téléphone (v42). */
  private readonly voiceQuality = new Map<string, NonNullable<PhoneView["quality"]>>();
  /** Générateurs de trafic en cours (v42). */
  private readonly trafficSessions = new Map<string, TrafficSession>();
  private nextTrafficNumber = 1;
  /** Ports d'un équipement à priorité voix (v42) : trames en attente, voix d'abord, et fin de l'émission en cours. */
  private readonly txSchedulers = new Map<string, PortScheduler>();
  private nextSeq = 1;
  private nextSessionNumber = 1;
  /** Événements programmés hors temporisations d'expiration, non encore traités ni annulés. */
  private readonly active = new Set<number>();
  private clock: SimTime = 0;
  private processed = 0;
  private diagnosticValue: Diagnostic | null = null;
  private timeOverflow = false;
  private current: { readonly id: number; readonly parent: number | null } | null = null;
  private out: TraceEntry[] = [];
  /** Spanning Tree courant et état de chaque port participant. */
  private tree: SpanningTree;
  private readonly stpPorts = new Map<string, StpPortState>();
  private readonly lldpNeighbors = new Map<string, Map<string, NonNullable<DeviceView["lldp"]>[number]>>();
  /** Clients DHCP (ports de PC en adressage automatique). */
  private readonly dhcpClients = new Map<string, DhcpClient>();
  private nextDhcpExchange = 1;
  /** Résolutions DNS (nslookup et pings par nom), par identifiant d'échange « dns-N ». */
  private readonly dnsQueries = new Map<string, DnsQuery>();
  private nextDnsQuery = 1;
  private readonly dirtyLookups = new Set<string>();
  /** RIP : état des routeurs ayant au moins une interface RIP. */
  private readonly rip = new Map<string, RipState>();
  private nextRipExchange = 1;
  /** OSPF : état des routeurs ayant au moins une interface OSPF. */
  private readonly ospf = new Map<string, OspfState>();
  private nextOspfExchange = 1;
  /** VRRP : groupe de chaque interface de routeur qui en a un. */
  private readonly vrrp = new Map<string, VrrpRuntime>();
  private nextVrrpExchange = 1;
  /** BGP : état des routeurs où BGP est activé. */
  private readonly bgp = new Map<string, BgpState>();
  private nextBgpExchange = 1;

  private readonly connections = new Map<string, AppConnection>();
  private readonly dirtyConnections = new Set<string>();
  private nextConnection = 1;
  private readonly serverConnections = new Map<string, ServerConnection>();
  private readonly firewalls = new Map<string, FirewallState>();
  private readonly sdwan = new Map<string, SdwanState>();
  /** Tunnels par pare-feu, puis par nom. */
  private readonly vpn = new Map<string, Map<string, TunnelState>>();
  /** Client VPN des PC, par PC. */
  private readonly vpnClients = new Map<string, VpnClientState>();
  private readonly ha = new Map<string, HaState>();
  /** Équipements gérés : agent de gestion et ports reçus du contrôleur (superposés à la configuration d'usine). */
  private readonly managed = new Map<string, ManagedState>();
  private readonly cloudPorts = new Map<string, Map<string, Switchport>>();
  /** Contrôleur : équipements vus, par numéro de série. */
  private readonly controllerDevices = new Map<string, ControllerEntry>();
  /** Wi-Fi : association des postes, SSID appliqués et clients des points d'accès, vérifications 802.1X en attente. */
  private readonly wifiClients = new Map<string, WifiClientState>();
  private readonly cloudSsids = new Map<string, readonly RuntimeSsid[]>();
  private readonly apClients = new Map<string, Map<MacAddress, ApClient>>();
  private readonly pendingAuth = new Map<string, Map<MacAddress, PendingAuth>>();
  /** Ports désactivés et ports au PoE coupé reçus du contrôleur, par équipement ; alimentation des équipements PoE. */
  private readonly portDisabled = new Map<string, ReadonlySet<string>>();
  private readonly poeOffPorts = new Map<string, ReadonlySet<string>>();
  private readonly power = new Map<string, PowerState>();
  private readonly poeUplinkInputs = new Map<string, { readonly budget: number; readonly inputs: readonly PoeUplinkView[] }>();
  private readonly poeUplinkOutputs = new Map<string, { readonly deviceId: string; readonly demandW: number }>();
  private readonly poePassthroughs: RuntimeDevice[] = [];
  /** Équipements en redémarrage (mise à jour), hors service comme un équipement sans courant. */
  private readonly rebooting = new Set<string>();
  /** Journal des événements du contrôleur. */
  private readonly controllerLog: Array<{ time: SimTime; serial: string; kind: ControllerEventKind; detail: string | null }> = [];
  private nextUpdate = 1;
  /** Postes de l'accès distant, par pare-feu puis par adresse attribuée. */
  private readonly remoteClients = new Map<string, Map<string, RemoteClientState>>();

  constructor(doc: NfgDocument, options: SimulationOptions = {}) {
    this.seed = options.seed ?? DEFAULT_SEED;
    const { limits, ...rest } = options.parameters ?? {};
    this.parameters = { ...DEFAULT_PARAMETERS, ...rest, limits: { ...DEFAULT_PARAMETERS.limits, ...limits } };
    this.prng = Prng.fromSeed(this.seed);
    this.network = buildNetwork(doc);
    this.configurations = doc.configurations;
    for (const device of this.network.devices.values()) {
      this.states.set(device.id, {
        macTable: new Map(),
        macTimers: new Set(),
        arp: new Map(),
        arpTimers: new Set(),
        pending: new Map(),
        dhcpLeases: new Map(),
        nextIdentification: this.prng.nextInt(0x10000),
        dnsAnswered: 0,
        dnsNameErrors: 0,
      });
    }
    // PoE : alimentation au démarrage (PoE d'usine activé), avant l'arbre et les clients DHCP.
    for (const device of this.network.devices.values()) {
      if (device.poeDemandW !== null) this.power.set(device.id, { powered: false, source: null, reason: null });
      if (device.model === POE_PASSTHROUGH_MODEL) this.poePassthroughs.push(device);
    }
    for (const [deviceId, state] of this.computePower()) this.power.set(deviceId, state);
    if (this.power.size > 0) this.schedule(0, { type: "poe-start" });
    // Téléphones IP (v41) : enregistrement auprès de l'IPBX dès le démarrage.
    for (const device of this.network.devices.values()) if (device.sip !== null) this.schedule(0, { type: "sip-start", deviceId: device.id });
    // Couche physique : seuls les câbles sans lien, limités ou hors spécification sont expliqués à 0 s.
    if ([...this.network.links.values()].some((link) => link.phy.status !== "ok" || link.phy.dsl !== undefined || link.phy.docsis !== undefined) || this.network.incomplete.length > 0) this.schedule(0, { type: "phy-start" });
    this.tree = computeSpanningTree(this.network, this.switchPortUp);
    this.initStp();
    for (const device of this.network.devices.values()) {
      if (this.configurations[device.id]?.lldp) this.lldpNeighbors.set(device.id, new Map());
    }
    if (this.lldpNeighbors.size > 0) this.schedule(0, { type: "lldp-advertise" });
    if (Object.values(this.configurations).some((config) => config.ospfv3)) this.schedule(0, { type: "ospfv3-hello" });
    if (Object.values(this.configurations).some((config) => Object.values(config.ipv6Interfaces ?? {}).some((item) => item.advertise))) {
      this.schedule(0, { type: "ipv6-router-advertise" });
    }
    // Les postes en DHCP demandent une adresse dès le démarrage (sans l'attente aléatoire de 1 à 10 s).
    for (const device of this.network.devices.values()) {
      for (const port of device.ports) {
        if (this.configurations[device.id]?.ipv6Interfaces?.[port.portId]?.dhcpClient) {
          const key = device.id + "/" + port.portId;
          this.dhcpv6Clients.set(key, { port, key, clientId: this.dhcpv6Identifier(port), phase: "init", attempts: 0, transaction: 0, expiresAt: 0, lifetime: 0 });
          this.schedule(0, { type: "ipv6-dhcp", key, stage: "start", token: 0 });
        }
        if (!port.dhcp) continue;
        this.dhcpClients.set(dhcpClientKey(device.id, port.portId), {
          deviceId: device.id,
          portId: port.portId,
          phase: "init",
          xid: 0,
          attempts: 0,
          retrySeq: -1,
          generation: 0,
          exchange: null,
          offer: null,
          lease: null,
        });
        if (port.role !== "wireless" && this.powered(device.id)) this.schedule(0, { type: "dhcp-start", deviceId: device.id, portId: port.portId });
      }
    }
    // RIP : table initiale des réseaux locaux, demande de table complète au démarrage, annonces toutes les 30 s.
    for (const device of this.network.devices.values()) {
      if (device.kind !== "router" || device.ripInterfaces.size === 0) continue;
      this.rip.set(device.id, { routes: new Map(), holdUntil: 0, triggerPending: false, nextPeriodicAt: this.parameters.ripUpdateInterval });
      this.syncRipNetworks(device, false);
      this.schedule(0, { type: "rip-start", deviceId: device.id });
      this.schedule(this.parameters.ripUpdateInterval, { type: "rip-periodic", deviceId: device.id }, true);
    }
    // BGP : identifiant = plus grande adresse IPv4 du routeur (choix NetForge) ; sessions ouvertes à l'instant 0.
    for (const device of this.network.devices.values()) {
      const config = device.bgp;
      const addresses = device.ports.flatMap((port) => (port.ipv4 ? [port.ipv4.value] : []));
      if (device.kind !== "router" || !config || addresses.length === 0) continue;
      const peers = new Map<string, BgpPeer>();
      for (const neighbor of config.neighbors) {
        peers.set(neighbor.address, {
          address: neighbor.address,
          remoteAs: neighbor.remoteAs,
          state: "idle",
          initiator: false,
          localAddress: null,
          tcp: "closed",
          localPort: 0,
          remotePort: 0,
          sendNext: 0,
          receiveNext: 0,
          holdTime: this.parameters.bgpHoldTime,
          holdExpiresAt: null,
          nextKeepaliveAt: null,
          peerId: null,
          generation: 0,
          ribIn: new Map(),
          ribOut: new Map(),
        });
      }
      this.bgp.set(device.id, { as: config.as, routerId: formatIpv4(Math.max(...addresses)), peers, locRib: new Map(), candidates: new Map(), decisionPending: false });
      this.schedule(0, { type: "bgp-start", deviceId: device.id });
    }
    // VRRP : groupes des routeurs, démarrage à l'instant 0.
    for (const device of this.network.devices.values()) {
      if (device.kind !== "router" || device.vrrpGroups.size === 0) continue;
      for (const [portId, config] of device.vrrpGroups) {
        const port = device.portById.get(portId);
        const value = parseIpv4(config.address);
        if (!port || value === null) continue;
        const owner = port.ipv4?.value === value;
        this.vrrp.set(vrrpKey(device.id, portId), {
          vrid: config.vrid,
          address: config.address,
          value,
          mac: vrrpMac(config.vrid),
          priority: owner ? 255 : config.priority,
          owner,
          preempt: config.preempt,
          state: "initialize",
          masterAdverInterval: this.parameters.vrrpAdvertisementInterval,
          master: null,
          downAt: null,
          nextAdvertAt: null,
          generation: 0,
        });
      }
      this.schedule(0, { type: "vrrp-start", deviceId: device.id });
    }
    // OSPF : identifiant = plus grande adresse IPv4 du routeur (choix NetForge) ; démarrage à 0, Hello toutes les 10 s.
    for (const device of this.network.devices.values()) {
      if (device.kind !== "router" || device.ospfInterfaces.size === 0) continue;
      const addresses = device.ports.flatMap((port) => (port.ipv4 ? [port.ipv4.value] : []));
      if (addresses.length === 0) continue;
      const interfaces = new Map<string, OspfInterfaceState>();
      for (const [portId, config] of device.ospfInterfaces) {
        interfaces.set(portId, { portId, ...config, state: "down", dr: NO_ROUTER, bdr: NO_ROUTER, waitGeneration: 0, helloPending: false, neighbors: new Map() });
      }
      const lsdbs = new Map([...new Set([...interfaces.values()].map((iface) => iface.area))].sort(compareRouterIds).map((area) => [area, new Map<string, StoredLsa>()] as const));
      this.ospf.set(device.id, { routerId: formatIpv4(Math.max(...addresses)), interfaces, lsdbs, abr: false, routes: [], spfPending: false, nextHelloAt: this.parameters.ospfHelloInterval });
      this.schedule(0, { type: "ospf-start", deviceId: device.id });
      this.schedule(this.parameters.ospfHelloInterval, { type: "ospf-periodic", deviceId: device.id }, true);
    }
    // SD-WAN : membres réputés en service au départ. La première série de sondes est un échange (comme le
    // démarrage OSPF) : « Terminer les échanges » la calcule ; les suivantes sont des tâches de fond.
    for (const device of this.network.devices.values()) {
      const config = device.firewall?.sdwan;
      if (!config) continue;
      const members = config.members.map((member, index) => ({
        portId: member.interface,
        gateway: member.gateway,
        priority: member.priority,
        identifier: SDWAN_IDENTIFIER_BASE + index,
        state: "up" as const,
        failures: 0,
        successes: 0,
        lastRtt: null,
        sequence: 0,
        pending: null,
      }));
      const state: SdwanState = { members, active: null };
      state.active = bestSdwanMember(state);
      this.sdwan.set(device.id, state);
      this.schedule(0, { type: "sdwan-probe", deviceId: device.id });
    }
    // Cloud Manager : premier rendez-vous à 0 s (échange), puis toutes les 10 s ; le contrôleur vérifie les absences toutes les 10 s.
    for (const device of this.network.devices.values()) {
      if (device.serial === null) continue;
      this.managed.set(device.id, {
        status: this.powered(device.id) ? "no-address" : "off",
        site: null,
        appliedVersion: null,
        lastContact: null,
        pending: false,
        missed: 0,
        sequence: 0,
        firmware: device.firmware ?? "",
        update: null,
      });
      this.schedule(0, { type: "cloud-tick", deviceId: device.id });
    }
    const controllerId = this.network.cloud?.controller ?? null;
    if (controllerId !== null && this.network.devices.has(controllerId)) {
      this.schedule(fromSeconds(CLOUD_CHECKIN_SECONDS), { type: "controller-tick", deviceId: controllerId }, true);
    }
    // HA : premier battement à 0 s (échange : l'élection est calculée par « Terminer les échanges »), puis chaque seconde.
    for (const device of this.network.devices.values()) {
      const config = device.firewall?.ha;
      if (!config) continue;
      this.ha.set(device.id, { role: "init", peer: null, effective: config.priority, synced: 0 });
      this.schedule(0, { type: "ha-tick", deviceId: device.id });
    }
    // Tunnels : l'extrémité d'adresse la plus petite négocie (choix NetForge, évite deux demandes croisées) ;
    // première négociation à 0 s (échange), puis contrôle toutes les 5 s (tâche de fond).
    for (const device of this.network.devices.values()) {
      const tunnels = device.firewall?.tunnels ?? [];
      if (tunnels.length === 0 && !device.firewall?.remoteAccess) continue;
      const states = new Map<string, TunnelState>();
      for (const tunnel of tunnels) {
        const own = device.portById.get(tunnel.portId)?.ipv4;
        const peer = parseIpv4(tunnel.peer);
        const initiator = own !== undefined && own !== null && peer !== null && own.value >>> 0 < peer >>> 0;
        states.set(tunnel.name, { initiator, status: "down", reason: null, inboundSpi: null, outboundSpi: null, sendSequence: 0, messageId: 0, dpdPending: false, dpdMisses: 0, packetsOut: 0, packetsIn: 0 });
      }
      this.vpn.set(device.id, states);
      this.schedule(0, { type: "vpn-start", deviceId: device.id });
      this.schedule(fromSeconds(VPN_TICK_SECONDS), { type: "vpn-tick", deviceId: device.id }, true);
    }
  }

  // ---------------------------------------------------------------- API publique

  get time(): SimTime {
    return this.clock;
  }

  get diagnostic(): Diagnostic | null {
    return this.diagnosticValue;
  }

  get processedEvents(): number {
    return this.processed;
  }

  get pendingEvents(): number {
    return this.queue.size - this.cancelled.size;
  }

  /** Vrai tant que des échanges restent à calculer (hors temporisations d'expiration). */
  hasActivity(): boolean {
    return this.active.size > 0;
  }

  nextEventTime(): SimTime | null {
    return this.queue.peek()?.time ?? null;
  }

  /** Commandes acceptées, avec leur instant d'application : permet de rejouer une session. */
  get commandLog(): ReadonlyArray<{ readonly time: SimTime; readonly command: SimCommand }> {
    return this.log;
  }

  /** Valide une commande et la programme à l'instant courant. */
  enqueue(command: SimCommand): CommandOutcome {
    if (this.diagnosticValue) return reject("command.interrupted", {});
    if (command.type === "set-link") {
      // Un câble du document : direct, tronçon d'une chaîne (v36) ou câble qui ne relie aucun port actif.
      if (!this.network.linkOfSegment.has(command.linkId) && !this.network.looseSegments.includes(command.linkId) && !this.network.voiceSegments.has(command.linkId)) {
        return reject("command.unknown-link", { linkId: command.linkId });
      }
      const normalized: SimCommand = { type: "set-link", linkId: command.linkId, up: command.up };
      this.schedule(this.clock, { type: "command", command: normalized, sessionId: null });
      this.log.push({ time: this.clock, command: normalized });
      return { ok: true, sessionId: null };
    }

    const device = this.network.devices.get(command.deviceId);
    if (!device) return reject("command.unknown-device", { deviceId: command.deviceId });
    if (command.type === "set-module") {
      // Remplacement à chaud (v38) : seulement sur un emplacement d'un modèle qui l'admet.
      const hardware = { model: device.model as DeviceModelId, bay: device.bay };
      if (!isCage(hardware, command.portId)) return reject("command.not-a-cage", { deviceName: device.name, portId: command.portId });
      if (command.module !== null && !supportsPortModule(hardware, command.portId, command.module)) {
        return reject("command.unsupported-module", { deviceName: device.name, portId: command.portId, module: command.module });
      }
      if (getModel(device.model as DeviceModelId).cages?.hotSwap !== true) return reject("command.not-hot-swappable", { deviceName: device.name, portId: command.portId });
      const normalized: SimCommand = { type: "set-module", deviceId: device.id, portId: command.portId, module: command.module };
      this.schedule(this.clock, { type: "command", command: normalized, sessionId: null });
      this.log.push({ time: this.clock, command: normalized });
      return { ok: true, sessionId: null };
    }
    if (command.type === "phone") return this.enqueuePhone(device, command);
    if (command.type === "traffic") return this.enqueueTraffic(device, command);
    if (command.type === "clear-table") {
      // Un switch n'a qu'une table MAC ; un PC ou un routeur, qu'un cache ARP.
      if ((command.table === "mac") !== isBridge(device.kind)) {
        return reject("command.wrong-table", { deviceId: device.id, deviceName: device.name, table: command.table });
      }
      const normalized: SimCommand = { type: "clear-table", deviceId: device.id, table: command.table };
      this.schedule(this.clock, { type: "command", command: normalized, sessionId: null });
      this.log.push({ time: this.clock, command: normalized });
      return { ok: true, sessionId: null };
    }
    if (command.type === "dhcp") {
      if (device.kind !== "pc") return reject("command.not-a-pc", { deviceId: device.id, deviceName: device.name });
      if (!device.ports.some((port) => port.dhcp)) return reject("command.not-dhcp-client", { deviceId: device.id, deviceName: device.name });
      const normalized: SimCommand = { type: "dhcp", deviceId: device.id, action: command.action };
      this.schedule(this.clock, { type: "command", command: normalized, sessionId: null });
      this.log.push({ time: this.clock, command: normalized });
      return { ok: true, sessionId: null };
    }
    // Diagnostic : un équipement géré (par son interface de gestion) ou le contrôleur peut aussi lancer un ping.
    const diagnosticPing = command.type === "ping" && (device.serial !== null || device.kind === "cloud" || (canRouteIpv6(device.model as DeviceModelId) && command.destination.includes(":")));
    if (device.kind !== "pc" && !diagnosticPing) return reject("command.not-a-pc", { deviceId: device.id, deviceName: device.name });
    if (command.type === "wifi-connect" || command.type === "wifi-disconnect" || command.type === "wifi-accept") return this.enqueueWifi(device, command);
    if (command.type === "nslookup") {
      const name = normalizeDnsName(command.name);
      if (name === null) return reject("command.invalid-name", { name: command.name.trim() });
      const pending = [...this.dnsQueries.values()].filter((query) => query.pingSessionId === null && query.connectionId === null && query.status === "pending").length;
      if (pending >= this.parameters.limits.maxDnsLookups) return reject("command.too-many-lookups", { max: this.parameters.limits.maxDnsLookups });
      const query = this.newQuery(device, name, null);
      const normalized: SimCommand = { type: "nslookup", deviceId: device.id, name };
      this.schedule(this.clock, { type: "command", command: normalized, sessionId: query.id });
      this.log.push({ time: this.clock, command: normalized });
      return { ok: true, sessionId: query.id };
    }
    if (command.type === "vpn-connect") {
      const gateway = command.gateway.trim();
      const invalid = parseIpv4(gateway) === null ? "format" : this.invalidDestination(device, gateway);
      if (invalid) return reject("command.invalid-destination", { destination: gateway, reason: invalid });
      if (!VPN_KEY_PATTERN.test(command.keyId)) return reject("command.invalid-key", {});
      const normalized: SimCommand = { type: "vpn-connect", deviceId: device.id, gateway, keyId: command.keyId };
      this.schedule(this.clock, { type: "command", command: normalized, sessionId: null });
      this.log.push({ time: this.clock, command: normalized });
      return { ok: true, sessionId: null };
    }
    if (command.type === "vpn-disconnect") {
      const client = this.vpnClients.get(device.id);
      if (!client || client.status === "down") return reject("command.no-vpn-client", { deviceId: device.id, deviceName: device.name });
      const normalized: SimCommand = { type: "vpn-disconnect", deviceId: device.id };
      this.schedule(this.clock, { type: "command", command: normalized, sessionId: null });
      this.log.push({ time: this.clock, command: normalized });
      return { ok: true, sessionId: null };
    }
    if (command.type === "connect") return this.enqueueConnect(device, command, null);
    if (command.type === "web") {
      const url = parseWebUrl(command.url);
      if (!url) return reject("command.invalid-url", { url: command.url.trim() });
      return this.enqueueConnect(device, { destination: url.host, protocol: "tcp", port: url.port }, { url: command.url.trim(), request: { host: url.host, path: url.path, encrypted: url.scheme === "https" } });
    }
    const typed = command.destination.trim();
    const traceroute = command.type === "traceroute";
    const ipv6 = !traceroute && typed.includes(":");
    const address6 = ipv6 ? parseIpv6(typed) : null;
    const name = !ipv6 && !traceroute && parseIpv4(typed) === null ? normalizeDnsName(typed) : null;
    const invalid = ipv6 ? (isIpv6Unicast(typed) ? null : "ipv6-format") : name === null ? this.invalidDestination(device, typed) : null;
    if (invalid) return reject("command.invalid-destination", { destination: typed, reason: invalid });
    const destination = address6 === null ? (name ?? typed) : formatIpv6(address6);
    const count = command.type === "traceroute" ? (command.maxHops ?? PING_DEFAULTS.maxCount) : (command.count ?? PING_DEFAULTS.count);
    if (!Number.isInteger(count) || count < 1 || count > PING_DEFAULTS.maxCount) {
      return reject("command.invalid-count", { max: PING_DEFAULTS.maxCount });
    }
    const active = [...this.sessions.values()].filter((session) => !session.done).length;
    if (active >= this.parameters.limits.maxPingSessions) {
      return reject("command.too-many-pings", { max: this.parameters.limits.maxPingSessions });
    }
    const sessionId = `${traceroute ? "traceroute" : "ping"}-${String(this.nextSessionNumber)}`;
    this.nextSessionNumber += 1;
    this.sessions.set(sessionId, {
      traceroute,
      ipv6,
      id: sessionId,
      deviceId: device.id,
      destination,
      address: name === null ? destination : null,
      resolution: null,
      count,
      identifier: 0,
      started: false,
      done: false,
      attempts: [],
    });
    this.dirtyPings.add(sessionId);
    const normalized: SimCommand = traceroute
      ? { type: "traceroute", deviceId: device.id, destination, maxHops: count }
      : { type: "ping", deviceId: device.id, destination, count };
    this.schedule(this.clock, { type: "command", command: normalized, sessionId });
    this.log.push({ time: this.clock, command: normalized });
    return { ok: true, sessionId };
  }

  /** Commandes du poste sans fil : association, dissociation, acceptation du portail captif. */
  private enqueueWifi(device: RuntimeDevice, command: Extract<SimCommand, { type: "wifi-connect" | "wifi-disconnect" | "wifi-accept" }>): CommandOutcome {
    const who = { deviceId: device.id, deviceName: device.name };
    if (!this.wirelessPort(device)) return reject("command.not-wireless", who);
    const client = this.wifiClients.get(device.id);
    let normalized: SimCommand;
    if (command.type === "wifi-connect") {
      const ssid = command.ssid.trim();
      if (!SSID_PATTERN.test(ssid)) return reject("command.invalid-ssid", { ssid });
      normalized = { type: "wifi-connect", deviceId: device.id, ssid, passphrase: command.passphrase, identity: command.identity, password: command.password };
    } else if (command.type === "wifi-disconnect") {
      if (client?.status !== "associated" && client?.status !== "associating") return reject("command.no-wifi", who);
      normalized = { type: "wifi-disconnect", deviceId: device.id };
    } else {
      if (client?.status !== "associated" || client.portal !== "pending") return reject("command.no-portal", who);
      normalized = { type: "wifi-accept", deviceId: device.id };
    }
    this.schedule(this.clock, { type: "command", command: normalized, sessionId: null });
    this.log.push({ time: this.clock, command: normalized });
    return { ok: true, sessionId: null };
  }

  /** Test de connexion : destination comme pour un ping (adresse ou nom), port de 1 à 65535. */
  private enqueueConnect(
    device: RuntimeDevice,
    command: { readonly destination: string; readonly protocol: "tcp" | "udp"; readonly port: number },
    web: { readonly url: string; readonly request: { readonly host: string; readonly path: string; readonly encrypted: boolean } } | null,
  ): CommandOutcome {
    const typed = command.destination.trim();
    const name = parseIpv4(typed) === null ? normalizeDnsName(typed) : null;
    const invalid = name === null ? this.invalidDestination(device, typed) : null;
    if (invalid) return reject("command.invalid-destination", { destination: typed, reason: invalid });
    if (!Number.isInteger(command.port) || command.port < 1 || command.port > 65535) return reject("command.invalid-port", { port: command.port });
    const active = [...this.connections.values()].filter((connection) => connection.status === "pending").length;
    if (active >= this.parameters.limits.maxConnections) return reject("command.too-many-connections", { max: this.parameters.limits.maxConnections });
    const destination = name ?? typed;
    const id = `conn-${String(this.nextConnection)}`;
    this.nextConnection += 1;
    this.connections.set(id, {
      id,
      deviceId: device.id,
      protocol: command.protocol,
      destination,
      address: name === null ? destination : null,
      port: command.port,
      localPort: 0,
      resolution: null,
      status: "pending",
      tcp: "none",
      attempts: 0,
      sentAt: 0,
      retrySeq: -1,
      iss: 0,
      receiveNext: 0,
      expirySeq: -1,
      rtt: null,
      from: null,
      errorType: null,
      errorCode: null,
      failure: null,
      closed: false,
      request: web?.request ?? null,
      response: null,
      sendNext: 0,
    });
    this.dirtyConnections.add(id);
    const normalized: SimCommand = web ? { type: "web", deviceId: device.id, url: web.url } : { type: "connect", deviceId: device.id, destination, protocol: command.protocol, port: command.port };
    this.schedule(this.clock, { type: "command", command: normalized, sessionId: id });
    this.log.push({ time: this.clock, command: normalized });
    return { ok: true, sessionId: id };
  }

  /**
   * Traite les événements dans l'ordre (instant, numéro d'ordre) jusqu'à
   * l'horizon, au budget d'événements ou à l'inactivité demandés.
   */
  run(options: RunOptions): RunResult {
    this.out = [];
    let processed = 0;
    let stop: RunStop;
    for (;;) {
      if (this.diagnosticValue) {
        stop = "interrupted";
        break;
      }
      if (options.stopWhenIdle && this.active.size === 0) {
        stop = "idle";
        break;
      }
      const next = this.peekLive();
      if (!next) {
        stop = "empty";
        break;
      }
      if (options.until !== undefined && next.time > options.until) {
        stop = "horizon";
        break;
      }
      if (processed >= options.maxEvents) {
        stop = "budget";
        break;
      }
      this.processNext();
      processed += 1;
    }
    if ((stop === "horizon" || stop === "empty") && options.until !== undefined && options.until > this.clock) {
      this.clock = Math.min(options.until, MAX_SIM_TIME);
    }
    return { trace: this.out, processed, stop };
  }

  /**
   * Pas à pas : traite le prochain événement qui produit au moins une
   * décision observable (les vérifications internes sans effet sont passées).
   */
  step(): RunResult {
    this.out = [];
    let processed = 0;
    while (!this.diagnosticValue && this.peekLive()) {
      this.processNext();
      processed += 1;
      if (this.out.length > 0) break;
    }
    const stop: RunStop = this.diagnosticValue ? "interrupted" : this.peekLive() ? "budget" : "empty";
    return { trace: this.out, processed, stop };
  }

  snapshot(): SimulationSnapshot {
    return {
      time: this.clock,
      status: this.diagnosticValue ? "interrupted" : "ready",
      diagnostic: this.diagnosticValue,
      processedEvents: this.processed,
      pendingEvents: this.pendingEvents,
      activity: this.hasActivity(),
      devices: [...this.network.devices.values()].map((device) => this.deviceView(device)),
      pings: [...this.sessions.values()].map((session) => pingView(session)),
      lookups: [...this.dnsQueries.values()].filter((query) => query.pingSessionId === null && query.connectionId === null).map((query) => lookupView(query)),
      connections: [...this.connections.values()].map((connection) => connectionView(connection)),
      links: [...this.network.linkOfSegment.keys(), ...this.network.looseSegments, ...this.network.voiceSegments.keys()].sort().map((id) => this.segmentView(id)),
    };
  }

  /** Éléments modifiés depuis le dernier appel (envoi par lots vers l'interface). */
  takeChanges(): SimulationChanges {
    const devices: DeviceView[] = [];
    for (const id of this.dirtyDevices) {
      const device = this.network.devices.get(id);
      if (device) devices.push(this.deviceView(device));
    }
    const pings: PingView[] = [];
    for (const id of this.dirtyPings) {
      const session = this.sessions.get(id);
      if (session) pings.push(pingView(session));
    }
    const lookups: DnsLookupView[] = [];
    for (const id of this.dirtyLookups) {
      const query = this.dnsQueries.get(id);
      if (query) lookups.push(lookupView(query));
    }
    const connections: ConnectionView[] = [];
    for (const id of this.dirtyConnections) {
      const connection = this.connections.get(id);
      if (connection) connections.push(connectionView(connection));
    }
    const links: LinkView[] = [];
    for (const id of this.dirtyLinks) links.push(this.segmentView(id));
    this.dirtyDevices.clear();
    this.dirtyPings.clear();
    this.dirtyLookups.clear();
    this.dirtyConnections.clear();
    this.dirtyLinks.clear();
    return { devices, pings, lookups, connections, links };
  }

  // ---------------------------------------------------------------- Boucle d'événements

  private peekLive() {
    for (;;) {
      const next = this.queue.peek();
      if (!next || !this.cancelled.has(next.seq)) return next;
      this.queue.pop();
      this.cancelled.delete(next.seq);
    }
  }

  private schedule(time: SimTime, value: EventValue, housekeeping = false): number {
    if (time > MAX_SIM_TIME) {
      this.timeOverflow = true;
      return -1;
    }
    const seq = this.nextSeq;
    this.nextSeq += 1;
    this.queue.push({ time, seq, value: { value, parent: this.current?.id ?? null, housekeeping } });
    if (!housekeeping) this.active.add(seq);
    return seq;
  }

  /** Annule un événement non encore traité (réponse arrivée avant l'expiration, etc.). */
  private cancel(seq: number): void {
    // Seul un événement encore en attente peut être annulé.
    if (this.active.delete(seq)) this.cancelled.add(seq);
  }

  private processNext(): void {
    const item = this.peekLive();
    if (!item) return;
    this.queue.pop();
    this.active.delete(item.seq);
    this.clock = item.time;
    this.current = { id: item.seq, parent: item.value.parent };
    this.handle(item.value.value);
    this.processed += 1;
    this.checkLimits();
    this.current = null;
  }

  private checkLimits(): void {
    const { limits } = this.parameters;
    if (this.timeOverflow) this.interrupt("limit.time", MAX_SIM_TIME);
    else if (this.processed >= limits.maxEvents) this.interrupt("limit.events", limits.maxEvents);
    else if (this.pendingEvents > limits.maxPendingEvents) this.interrupt("limit.pending-events", limits.maxPendingEvents);
  }

  /** Interruption propre : l'événement en cours est terminé, les suivants ne sont pas calculés. */
  private interrupt(code: Diagnostic["code"], limit: number): void {
    const diagnostic: Diagnostic = {
      code,
      time: this.clock,
      limit,
      pendingEvents: this.pendingEvents,
      nextEventTime: this.peekLive()?.time ?? null,
    };
    this.diagnosticValue = diagnostic;
    this.emit("sim.interrupted", { code, limit, pendingEvents: diagnostic.pendingEvents });
  }

  private emit(code: TraceCode, params: TraceParams, where: Where = {}): void {
    this.out.push({
      event: this.current?.id ?? 0,
      parent: this.current?.parent ?? null,
      time: this.clock,
      deviceId: where.device?.id ?? where.port?.deviceId ?? null,
      portId: where.port?.portId ?? null,
      exchange: where.exchange ?? null,
      code,
      params,
      pdu: where.pdu ?? null,
    });
  }

  private handle(value: EventValue): void {
    // Équipement éteint (PoE) : ce qui lui parvient est perdu, y compris ce qui était déjà en route.
    if ((value.type === "frame" || value.type === "wifi-frame" || value.type === "mgmt-in" || value.type === "mgmt-out" || value.type === "loopback") && !this.powered(value.deviceId)) {
      if (value.type !== "loopback") {
        const device = this.device(value.deviceId);
        this.emit("poe.frame-lost", {}, { device, port: "portId" in value ? device.portById.get(value.portId) : undefined, exchange: value.exchange, pdu: value.frame });
      }
      return;
    }
    switch (value.type) {
      case "command":
        this.applyCommand(value.command, value.sessionId);
        return;
      case "frame":
        this.onFrame(value.deviceId, value.portId, value.linkId, value.frame, value.exchange);
        return;
      case "serial-packet": {
        const link = this.network.links.get(value.linkId);
        const device = this.device(value.to.deviceId);
        const port = device.portById.get(value.to.portId);
        if (!link || !port || !carries(link)) return;
        this.emit("serial.received", { linkId: link.id, destination: value.packet.destination }, { device, port, exchange: value.exchange, pdu: value.packet });
        this.onIpv4(device, port, value.packet, value.exchange);
        return;
      }
      case "loopback": {
        const device = this.network.devices.get(value.deviceId);
        if (device) this.deliverLocal(device, value.packet, value.exchange);
        return;
      }
      case "mac-aging":
        this.onMacAging(value.deviceId, value.key);
        return;
      case "stp-timer":
        this.onStpTimer(value.deviceId, value.portId, value.generation);
        return;
      case "arp-expiry":
        this.onArpExpiry(value.deviceId, value.key);
        return;
      case "arp-retry":
        this.onArpRetry(value.deviceId, value.key);
        return;
      case "ping-send": {
        const session = this.sessions.get(value.sessionId);
        if (session) this.sendEcho(session);
        return;
      }
      case "ping-timeout":
        this.onPingTimeout(value.sessionId, value.sequence);
        return;
      case "dhcp-start": {
        const client = this.dhcpClients.get(dhcpClientKey(value.deviceId, value.portId));
        if (client?.phase === "init") this.startDiscover(client);
        return;
      }
      case "dhcp-retry":
        this.onDhcpRetry(value.deviceId, value.portId, value.generation);
        return;
      case "dhcp-lease":
        this.onDhcpLeaseTimer(value.deviceId, value.portId, value.stage, value.generation);
        return;
      case "dhcp-server-expiry":
        this.onServerLeaseExpiry(value.deviceId, value.address, value.generation);
        return;
      case "sip-start":
        this.sipStart(this.device(value.deviceId));
        return;
      case "sip-retry":
        this.onSipRetry(value.key, value.attempt);
        return;
      case "port-tx":
        this.onPortTx(value.deviceId, value.portId);
        return;
      case "rtp-send":
        this.onRtpSend(value.deviceId, value.callId);
        return;
      case "rtp-report":
        this.onRtpReport(value.senderId, value.receiverId, value.sent);
        return;
      case "traffic-send":
        this.onTrafficSend(value.sessionId);
        return;
      case "dns-retry":
        this.onDnsRetry(value.queryId, value.attempt);
        return;
      case "app-retry":
        this.onAppRetry(value.connectionId, value.attempt);
        return;
      case "app-expiry":
        this.onAppExpiry(value.side, value.key);
        return;
      case "app-wait":
        this.onAppWait(value.connectionId);
        return;
      case "sdwan-probe":
        this.onSdwanProbe(value.deviceId);
        return;
      case "vpn-start":
        this.onVpnStart(value.deviceId);
        return;
      case "ha-tick":
        this.onHaTick(value.deviceId);
        return;
      case "ospfv3-hello":
        this.sendOspfv3Hellos();
        return;
      case "ipv6-router-advertise":
        this.advertiseIpv6Routers();
        return;
      case "ipv6-dad-complete":
        this.finishIpv6Dad(value.key, value.address);
        return;
      case "ipv6-slaac-expire":
        this.expireSlaac(value.key, value.expiresAt);
        return;
      case "ipv6-dhcp":
        this.dhcpv6Timer(value.key, value.stage, value.token);
        return;
      case "lldp-advertise":
        this.advertiseLldp();
        return;
      case "mgmt-in":
        this.onManagementFrame(value.deviceId, value.frame, value.exchange);
        return;
      case "mgmt-out":
        this.fromManagement(value.deviceId, value.frame, value.exchange);
        return;
      case "cloud-tick":
        this.onCloudTick(value.deviceId);
        return;
      case "poe-start":
        this.onPoeStart();
        return;
      case "phy-start":
        this.onPhyStart();
        return;
      case "docsis-register": {
        const link = this.network.links.get(value.linkId);
        if (link?.up && link.docsisRegistrationAt === this.clock && link.phy.docsis === "registering") {
          delete link.docsisRegistrationAt;
          if (link.docsisAllowed) {
            this.setDocsisState(link, "registered");
            this.linkStateChanged(link, true);
          } else {
            this.setDocsisState(link, "refused");
          }
        }
        return;
      }
      case "cloud-update":
        this.onCloudUpdate(value.deviceId, value.generation);
        return;
      case "wifi-assoc":
        this.onWifiAssoc(value);
        return;
      case "wifi-reply":
        this.onWifiReply(value);
        return;
      case "wifi-frame":
        this.onWifiFrame(value.deviceId, value.portId, value.from, value.frame, value.exchange);
        return;
      case "wifi-leave":
        this.onWifiLeave(value.deviceId, value.mac, value.exchange);
        return;
      case "wifi-portal":
        this.onWifiPortal(value.deviceId, value.mac, value.exchange);
        return;
      case "wifi-auth-timeout":
        this.onWifiAuthTimeout(value.deviceId, value.mac, value.generation);
        return;
      case "controller-tick":
        this.onControllerTick(value.deviceId);
        return;
      case "vpn-tick":
        this.onVpnTick(value.deviceId);
        return;
      case "vpn-client-tick":
        this.onVpnClientTick(value.deviceId, value.generation);
        return;
      case "sdwan-timeout":
        this.onSdwanTimeout(value.deviceId, value.portId, value.sequence);
        return;
      case "fw-expiry":
        this.onFirewallExpiry(value.deviceId, value.key, value.generation);
        return;
      case "rip-start":
        this.onRipStart(value.deviceId);
        return;
      case "rip-periodic":
        this.onRipPeriodic(value.deviceId);
        return;
      case "rip-triggered":
        this.onRipTriggered(value.deviceId);
        return;
      case "rip-timer":
        this.onRipTimer(value.deviceId, value.key, value.stage, value.generation);
        return;
      case "ospf-start":
        this.onOspfStart(value.deviceId);
        return;
      case "ospf-periodic":
        this.onOspfPeriodic(value.deviceId);
        return;
      case "ospf-hello":
        this.onOspfHelloTimer(value.deviceId, value.portId);
        return;
      case "ospf-wait":
        this.onOspfWait(value.deviceId, value.portId, value.generation);
        return;
      case "ospf-dead":
        this.onOspfDead(value.deviceId, value.portId, value.routerId, value.generation);
        return;
      case "ospf-rxmt":
        this.onOspfRxmt(value.deviceId, value.portId, value.routerId, value.generation);
        return;
      case "ospf-spf":
        this.onOspfSpf(value.deviceId);
        return;
      case "bgp-start":
        this.onBgpStart(value.deviceId);
        return;
      case "bgp-retry":
        this.onBgpTimer(value.deviceId, value.address, "retry", value.generation);
        return;
      case "bgp-hold":
        this.onBgpTimer(value.deviceId, value.address, "hold", value.generation);
        return;
      case "bgp-keepalive":
        this.onBgpTimer(value.deviceId, value.address, "keepalive", value.generation);
        return;
      case "bgp-decision":
        this.onBgpDecision(value.deviceId);
        return;
      case "vrrp-start":
        this.onVrrpStart(value.deviceId);
        return;
      case "vrrp-advert":
        this.onVrrpAdvertTimer(value.deviceId, value.portId, value.generation);
        return;
      case "vrrp-down":
        this.onVrrpDown(value.deviceId, value.portId, value.generation);
        return;
      case "ospf-lsa-timer":
        this.onOspfLsaTimer(value.deviceId, value.area, value.key, value.stage, value.generation);
        return;
    }
  }

  // ---------------------------------------------------------------- Accès

  private device(id: string): RuntimeDevice {
    const device = this.network.devices.get(id);
    if (!device) throw new Error(`équipement inconnu du moteur : ${id}`);
    return device;
  }

  private state(id: string): DeviceState {
    const state = this.states.get(id);
    if (!state) throw new Error(`état absent : ${id}`);
    return state;
  }

  /** Port SSID : actif quand le SSID est diffusé ; interface sans fil : active une fois associée. */
  private isUp = (port: RuntimePort): boolean => {
    if (!this.powered(port.deviceId)) return false;
    if (port.role === "ssid") return this.ssidOfPort(port) !== null;
    if (port.role === "svi") {
      const device = this.device(port.deviceId);
      const vlan = port.vlan;
      return vlan !== null && device.ports.some((member) => {
        const config = this.switchportOf(device, member);
        return member.role === "physical" && config !== null && carriesVlan(config, vlan) && this.isUp(member) && this.stpForwards(device, member);
      });
    }
    if (port.role === "wireless") return this.wifiClients.get(port.deviceId)?.status === "associated";
    if (!isPortUp(this.network, port)) return false;
    if (this.portDisabled.size === 0 && this.power.size === 0) return true;
    // Port désactivé ou équipement éteint à l'une des extrémités : plus de lien.
    if (this.portOff(port.deviceId, port.parent ?? port.portId)) return false;
    const link = port.linkId === null ? undefined : this.network.links.get(port.linkId);
    const peer = link ? peerOf(link, port.deviceId, port.parent ?? port.portId) : null;
    return peer === null || (this.powered(peer.deviceId) && !this.portOff(peer.deviceId, peer.portId));
  };

  private powered(deviceId: string): boolean {
    return !this.rebooting.has(deviceId) && (this.power.get(deviceId)?.powered ?? true);
  }

  /** Port désactivé à distance (Cloud Manager). */
  private portOff(deviceId: string, portId: string): boolean {
    return this.portDisabled.get(deviceId)?.has(portId) === true;
  }

  private routes(device: RuntimeDevice): Route[] {
    return routingTable(device, this.isUp, [...this.sdwanRoutes(device), ...this.vpnRoutes(device), ...this.bgpRoutes(device), ...this.ospfRoutes(device), ...this.ripRoutes(device)]);
  }

  /** Routes des tunnels : réseaux distants par le pair, actives tant que le tunnel est établi et son interface active. */
  private vpnRoutes(device: RuntimeDevice): Route[] {
    const client = this.vpnClients.get(device.id);
    if (client?.status === "up") {
      const gateway = parseIpv4(client.gateway);
      const port = gateway === null ? undefined : lookup(routingTable(device, this.isUp), gateway)?.port;
      if (gateway === null || !port) return [];
      return client.networks.map((network) => ({ kind: "vpn" as const, destination: network.network, prefixLength: network.prefixLength, nextHop: gateway, port, active: true, reason: null, metric: null, tunnel: CLIENT_TUNNEL }));
    }
    const remote = device.firewall?.remoteAccess;
    const remotePort = remote ? device.portById.get(remote.portId) : undefined;
    const remoteRoutes: Route[] = remotePort
      ? [...(this.remoteClients.get(device.id)?.values() ?? [])].flatMap((item) => {
          const peer = parseIpv4(item.peer);
          const address = parseIpv4(item.address);
          if (peer === null || address === null) return [];
          const up = this.isUp(remotePort);
          return [{ kind: "vpn" as const, destination: address >>> 0, prefixLength: 32, nextHop: peer, port: remotePort, active: up, reason: up ? null : ("interface-down" as const), metric: null, tunnel: `${REMOTE_TUNNEL_PREFIX}${item.address}` }];
        })
      : [];
    const states = this.vpn.get(device.id);
    if (!states) return remoteRoutes;
    return [...remoteRoutes, ...(device.firewall?.tunnels ?? []).flatMap((tunnel) => {
      const state = states.get(tunnel.name);
      const port = device.portById.get(tunnel.portId);
      const peer = parseIpv4(tunnel.peer);
      if (!state || !port || peer === null) return [];
      const portUp = this.isUp(port);
      const up = state.status === "up";
      return tunnel.remote.map((network) => ({
        kind: "vpn" as const,
        destination: network.network,
        prefixLength: network.prefixLength,
        nextHop: peer,
        port,
        active: up && portUp,
        reason: !up ? ("tunnel-down" as const) : portUp ? null : ("interface-down" as const),
        metric: null,
        tunnel: tunnel.name,
      }));
    })];
  }

  private tunnelState(deviceId: string, name: string): TunnelState | undefined {
    return this.vpn.get(deviceId)?.get(name);
  }

  /** Premier tunnel dont les réseaux distants contiennent cette destination, s'il n'est pas établi (aucun envoi en clair). */
  private tunnelDown(device: RuntimeDevice, destination: number): { readonly name: string | null; readonly status: TunnelState["status"]; readonly remote: boolean } | null {
    const remote = device.firewall?.remoteAccess;
    const value = destination >>> 0;
    if (remote && value >= remote.start && value <= remote.end && !this.remoteClients.get(device.id)?.has(formatIpv4(value))) return { name: null, status: "down", remote: true };
    for (const tunnel of device.firewall?.tunnels ?? []) {
      if (!tunnel.remote.some((network) => networkAddress(destination, network.prefixLength) >>> 0 === network.network)) continue;
      const state = this.tunnelState(device.id, tunnel.name);
      return state && state.status !== "up" ? { name: tunnel.name, status: state.status, remote: false } : null;
    }
    return null;
  }

  /** SPI aléatoire hors des valeurs réservées 0 à 255 (RFC 4303 §2.1). */
  private newSpi(): number {
    return 0x100 + this.prng.nextInt(0xffffff00);
  }

  private onVpnStart(deviceId: string): void {
    const device = this.device(deviceId);
    for (const tunnel of device.firewall?.tunnels ?? []) {
      const state = this.tunnelState(deviceId, tunnel.name);
      if (state?.initiator) this.sendIkeInit(device, tunnel, state);
    }
  }

  /** Toutes les 5 s : nouvelle négociation par l'initiateur d'un tunnel non établi ; contrôle de vivacité d'un tunnel établi. */
  private onVpnTick(deviceId: string): void {
    const device = this.device(deviceId);
    for (const tunnel of device.firewall?.tunnels ?? []) {
      const state = this.tunnelState(deviceId, tunnel.name);
      if (!state) continue;
      if (state.status === "up") {
        if (state.dpdPending) {
          state.dpdMisses += 1;
          this.emit("vpn.dpd-missed", { tunnel: tunnel.name, peer: tunnel.peer, misses: state.dpdMisses, limit: VPN_DPD_MISSES }, { device });
          if (state.dpdMisses >= VPN_DPD_MISSES) {
            this.closeTunnel(device, tunnel, state, "dpd");
            continue;
          }
        }
        state.dpdPending = true;
        state.messageId += 1;
        this.sendIke(device, tunnel, tunnel.peer, null, { ...ikeBase, type: "dpd", messageId: state.messageId });
      } else if (state.initiator) {
        this.sendIkeInit(device, tunnel, state);
      }
    }
    const remote = device.firewall?.remoteAccess;
    const clients = this.remoteClients.get(deviceId);
    if (remote && clients) {
      const from = device.portById.get(remote.portId)?.ipv4?.address ?? null;
      for (const client of [...clients.values()]) {
        if (client.dpdPending) {
          client.dpdMisses += 1;
          this.emit("vpn.dpd-missed", { tunnel: null, peer: client.peer, misses: client.dpdMisses, limit: VPN_DPD_MISSES, remote: true, address: client.address }, { device });
          if (client.dpdMisses >= VPN_DPD_MISSES) {
            clients.delete(client.address);
            this.emit("vpn.client-removed", { address: client.address, peer: client.peer, reason: "dpd" }, { device });
            this.dirtyDevices.add(deviceId);
            continue;
          }
        }
        client.dpdPending = true;
        client.messageId += 1;
        this.sendIke(device, null, client.peer, from, { ...ikeBase, type: "dpd", messageId: client.messageId }, null, true);
      }
    }
    this.schedule(this.clock + fromSeconds(VPN_TICK_SECONDS), { type: "vpn-tick", deviceId }, true);
  }

  private sendIkeInit(device: RuntimeDevice, tunnel: RuntimeTunnel, state: TunnelState): void {
    state.status = "connecting";
    state.inboundSpi = this.newSpi();
    state.messageId += 1;
    this.dirtyDevices.add(device.id);
    this.sendIke(device, tunnel, tunnel.peer, null, {
      kind: "ike",
      type: "init",
      messageId: state.messageId,
      keyId: tunnel.keyId,
      localNetworks: tunnel.local.map((item) => item.text),
      remoteNetworks: tunnel.remote.map((item) => item.text),
      spi: state.inboundSpi,
      reason: null,
      configRequest: false,
      assignedAddress: null,
    });
  }

  /** Message IKE émis par le pare-feu depuis l'adresse de l'interface du tunnel (ou celle qui a reçu la demande). */
  private sendIke(device: RuntimeDevice, tunnel: RuntimeTunnel | null, destination: string, source: string | null, message: IkeMessage, exchange: string | null = null, remote = false): void {
    const from = source ?? (tunnel ? (device.portById.get(tunnel.portId)?.ipv4?.address ?? null) : null);
    const id = exchange ?? `ike-${device.id}-${tunnel?.name ?? destination}#${String(message.messageId)}`;
    this.emit("vpn.ike-sent", { tunnel: tunnel?.name ?? null, type: message.type, peer: destination, reason: message.reason, remote }, { device, exchange: id, pdu: message });
    this.sendLocal(device, { source: from, destination, ttl: this.initialTtl(device), payload: { kind: "udp", sourcePort: IKE_PORT, destinationPort: IKE_PORT, payload: message } }, { kind: "local" }, id, false);
  }

  // ------------------------------------------------------------ Cloud Manager (v26)

  private managementPort(device: RuntimeDevice): RuntimePort | undefined {
    return device.portById.get(MANAGEMENT_INTERFACE);
  }

  /** Commutation → interface de gestion (après le temps de traitement d'un hôte). */
  private toManagement(device: RuntimeDevice, frame: EthernetFrame, exchange: string | null): void {
    this.schedule(this.clock + this.parameters.hostLatency, { type: "mgmt-in", deviceId: device.id, frame, exchange });
  }

  /** Trame remise à l'interface de gestion : filtrage comme une carte réseau, puis pile IP de l'équipement. */
  private onManagementFrame(deviceId: string, frame: EthernetFrame, exchange: string | null): void {
    const device = this.device(deviceId);
    const port = this.managementPort(device);
    if (!port) return;
    if (frame.destination !== port.mac && frame.destination !== BROADCAST_MAC && !this.joinsGroup(device, port, frame.destination)) {
      this.emit("nic.filtered", { destination: frame.destination, own: port.mac }, { device, port, exchange, pdu: frame });
      return;
    }
    if (frame.payload.kind === "arp") this.onArp(device, port, frame.payload, exchange);
    else if (frame.payload.kind === "ipv4") this.onIpv4(device, port, frame.payload, exchange);
  }

  /** Trame émise par l'interface de gestion : commutée dans le VLAN de gestion. */
  private fromManagement(deviceId: string, frame: EthernetFrame, exchange: string | null): void {
    const device = this.device(deviceId);
    const port = this.managementPort(device);
    const switchport = port ? this.switchportOf(device, port) : null;
    if (!port || switchport?.mode !== "access") return;
    this.switchFrame(device, port, frame, exchange, switchport.vlan);
  }

  /** Rendez-vous périodique de l'équipement géré avec le contrôleur ; trois rendez-vous sans réponse : contrôleur perdu. */
  private onCloudTick(deviceId: string): void {
    const device = this.device(deviceId);
    const state = this.managed.get(deviceId);
    if (!state) return;
    if (!this.powered(deviceId)) {
      this.schedule(this.clock + fromSeconds(CLOUD_CHECKIN_SECONDS), { type: "cloud-tick", deviceId }, true);
      return;
    }
    if (state.pending) {
      state.missed += 1;
      if (state.missed >= CLOUD_MISSED_CHECKINS && state.status !== "lost" && state.status !== "no-address") {
        state.status = "lost";
        // Le plan de données continue avec la dernière configuration appliquée.
        this.emit("cloud.controller-lost", { serial: device.serial, missed: state.missed, lastContact: state.lastContact, version: state.appliedVersion }, { device });
        this.dirtyDevices.add(deviceId);
      }
    }
    this.cloudCheckin(device, state);
    this.schedule(this.clock + fromSeconds(CLOUD_CHECKIN_SECONDS), { type: "cloud-tick", deviceId }, true);
  }

  private cloudCheckin(device: RuntimeDevice, state: ManagedState): void {
    const port = this.managementPort(device);
    const controller = this.controllerAddress();
    if (!port?.ipv4 || device.serial === null || controller === null) {
      if (state.status !== "no-address" && !port?.ipv4) {
        state.status = "no-address";
        this.dirtyDevices.add(device.id);
      }
      return;
    }
    if (state.status === "no-address") {
      state.status = "contacting";
      this.dirtyDevices.add(device.id);
    }
    state.pending = true;
    state.sequence += 1;
    const message: CloudMessage = {
      kind: "cloud",
      type: "checkin",
      serial: device.serial,
      model: device.model,
      version: state.appliedVersion,
      managementAddress: port.ipv4.address,
      site: null,
      ports: null,
      firmware: state.firmware,
      portsUp: device.ports.filter((item) => item.role === "physical" && item.parent === null && this.isUp(item)).map((item) => item.portId),
      ...(device.kind === "ap" ? { clients: this.clientReports(device.id) } : {}),
    };
    const exchange = `cloud-${device.id}#${String(state.sequence)}`;
    this.emit("cloud.checkin-sent", { serial: device.serial, controller, version: state.appliedVersion }, { device, port, exchange, pdu: message });
    this.sendLocal(device, { source: port.ipv4.address, destination: controller, ttl: this.initialTtl(device), payload: { kind: "udp", sourcePort: CLOUD_PORT, destinationPort: CLOUD_PORT, payload: message } }, { kind: "local" }, exchange);
  }

  /** Adresse du contrôleur : celle de l'équipement CLOUD-1 désigné (inscrite d'usine dans l'équipement géré, choix NetForge). */
  private controllerAddress(): string | null {
    const id = this.network.cloud?.controller ?? null;
    const device = id === null ? undefined : this.network.devices.get(id);
    return device?.ports.find((port) => port.ipv4)?.ipv4?.address ?? null;
  }

  /** Message de gestion reçu (UDP) : rendez-vous côté contrôleur, réponse côté équipement géré. */
  private onCloudMessage(device: RuntimeDevice, port: RuntimePort | null, packet: Ipv4Packet, datagram: UdpDatagram, message: CloudMessage, exchange: string | null): boolean {
    if (message.type === "checkin" || message.type === "auth-request") {
      if (device.kind !== "cloud" || this.network.cloud?.controller !== device.id) return false;
      if (message.type === "auth-request") this.onControllerAuth(device, port, packet, datagram, message, exchange);
      else this.onControllerCheckin(device, port, packet, datagram, message, exchange);
      return true;
    }
    const state = this.managed.get(device.id);
    if (!state || device.serial !== message.serial) return false;
    if (message.type === "auth-accept" || message.type === "auth-reject") this.onAuthReply(device, message);
    else this.onControllerReply(device, port, state, message, exchange);
    return true;
  }

  private onControllerCheckin(device: RuntimeDevice, port: RuntimePort | null, packet: Ipv4Packet, datagram: UdpDatagram, message: CloudMessage, exchange: string | null): void {
    const entry = this.network.cloud?.inventory.get(message.serial);
    const known = this.controllerDevices.get(message.serial);
    this.controllerDevices.set(message.serial, {
      lastSeen: this.clock,
      publicAddress: packet.source,
      managementAddress: message.managementAddress,
      model: message.model,
      reportedVersion: message.version,
      online: true,
      clients: message.clients ?? [],
      firmware: message.firmware ?? null,
      portsUp: message.portsUp ?? null,
      offlineSince: null,
      upgradeOrdered: message.firmware !== undefined && known?.upgradeOrdered === message.firmware ? null : (known?.upgradeOrdered ?? null),
    });
    if (!known?.online) this.logController(message.serial, "online", packet.source);
    if (!known && !entry) this.logController(message.serial, "unclaimed", null);
    if (known?.firmware && message.firmware && known.firmware !== message.firmware) this.logController(message.serial, "updated", message.firmware);
    const target = message.model === null ? undefined : this.network.cloud?.firmware.get(message.model);
    this.dirtyDevices.add(device.id);
    this.emit("cloud.checkin-received", { serial: message.serial, from: packet.source, managementAddress: message.managementAddress, claimed: entry !== undefined }, { device, port: port ?? undefined, exchange, pdu: message });
    if (!known?.online) this.emit("cloud.device-online", { serial: message.serial, from: packet.source, site: entry?.site ?? null }, { device, exchange });
    const reply: CloudMessage = !entry
      ? { kind: "cloud", type: "unclaimed", serial: message.serial, model: null, version: null, managementAddress: null, site: null, ports: null }
      : target !== undefined && message.firmware !== undefined && message.firmware !== target
        ? { kind: "cloud", type: "upgrade", serial: message.serial, model: null, version: entry.version, managementAddress: null, site: entry.site, ports: null, firmware: target }
      : message.version === entry.version
        ? { kind: "cloud", type: "current", serial: message.serial, model: null, version: entry.version, managementAddress: null, site: entry.site, ports: null }
        : {
            kind: "cloud",
            type: "config",
            serial: message.serial,
            model: null,
            version: entry.version,
            managementAddress: null,
            site: entry.site,
            ports: entry.ports,
            disabledPorts: entry.disabledPorts,
            poeOff: entry.poeOff,
            ...(entry.ssids ? { ssids: entry.ssids } : {}),
          };
    if (reply.type === "config") {
      this.emit("cloud.config-sent", { serial: message.serial, version: entry?.version ?? null, site: entry?.site ?? null, ports: entry?.ports.length ?? 0, to: packet.source }, { device, exchange, pdu: reply });
      this.logController(message.serial, "config", entry?.version ?? null);
    }
    const seen = this.controllerDevices.get(message.serial);
    if (reply.type === "upgrade" && target !== undefined && seen && seen.upgradeOrdered !== target) {
      seen.upgradeOrdered = target;
      this.emit("cloud.update-ordered", { serial: message.serial, from: message.firmware ?? null, to: target }, { device, exchange, pdu: reply });
      this.logController(message.serial, "update-ordered", target);
    }
    this.sendLocal(device, { source: packet.destination, destination: packet.source, ttl: this.initialTtl(device), payload: { kind: "udp", sourcePort: CLOUD_PORT, destinationPort: datagram.sourcePort, payload: reply } }, { kind: "local" }, exchange);
  }

  private onControllerReply(device: RuntimeDevice, port: RuntimePort | null, state: ManagedState, message: CloudMessage, exchange: string | null): void {
    const wasLost = state.status === "lost";
    state.pending = false;
    state.missed = 0;
    state.lastContact = this.clock;
    this.dirtyDevices.add(device.id);
    if (wasLost) this.emit("cloud.controller-reachable", { serial: device.serial }, { device, exchange });
    if (message.type === "unclaimed") {
      if (state.status !== "unclaimed") this.emit("cloud.unclaimed", { serial: device.serial }, { device, port: port ?? undefined, exchange, pdu: message });
      state.status = state.appliedVersion === null ? "unclaimed" : "adopted";
      return;
    }
    state.status = "adopted";
    state.site = message.site;
    if (message.type === "upgrade" && message.firmware !== undefined) {
      this.startUpdate(device, state, message.firmware, exchange);
      return;
    }
    if (message.type !== "config" || !message.ports) return;
    // Configuration reçue : remplace celle des ports (les ports absents reviennent au réglage d'usine).
    this.cloudPorts.set(device.id, new Map(message.ports.map((item) => [item.port, item.switchport])));
    state.appliedVersion = message.version;
    this.emit("cloud.config-applied", { serial: device.serial, version: message.version, site: message.site, ports: message.ports.length, ssids: message.ssids?.length ?? null }, { device, port: port ?? undefined, exchange, pdu: message });
    // Point d'accès : SSID diffusés. La configuration est figée pendant une simulation (D-022) : elle n'arrive qu'une fois par démarrage.
    if (message.ssids) this.cloudSsids.set(device.id, message.ssids);
    this.applyPortStates(device, message.disabledPorts ?? [], message.poeOff ?? [], exchange);
  }

  /** Contrôleur : un équipement sans rendez-vous depuis 30 s passe hors ligne. */
  private onControllerTick(deviceId: string): void {
    const device = this.device(deviceId);
    const limit = fromSeconds(CLOUD_CHECKIN_SECONDS * CLOUD_MISSED_CHECKINS);
    for (const [serial, entry] of this.controllerDevices) {
      if (entry.online && this.clock - entry.lastSeen > limit) {
        entry.online = false;
        entry.offlineSince = this.clock;
        this.logController(serial, "offline", null);
        this.dirtyDevices.add(deviceId);
        this.emit("cloud.device-offline", { serial, lastSeen: entry.lastSeen }, { device });
      }
    }
    this.schedule(this.clock + fromSeconds(CLOUD_CHECKIN_SECONDS), { type: "controller-tick", deviceId }, true);
  }

  // ------------------------------------------------------------ PoE et état des ports (v28)

  /**
   * Alimentation PoE : chaque équipement alimenté demande la puissance de sa
   * classe au port auquel il est relié. La source la réserve si le câble est
   * en place, le port actif, son PoE activé et le budget suffisant. Elle ne
   * retire jamais une puissance déjà accordée : les équipements alimentés
   * passent d'abord, puis les autres dans l'ordre des ports de la source.
   */
  private computePower(): Map<string, PowerState> {
    const result = new Map<string, PowerState>();
    const used = new Map<string, number>();
    const candidates = [...this.power.keys()].map((deviceId) => {
      const device = this.device(deviceId);
      const port = device.ports.find((item) => item.role === "physical" && item.linkId !== null);
      const link = port?.linkId ? this.network.links.get(port.linkId) : undefined;
      const peer = link && port ? peerOf(link, deviceId, port.portId) : null;
      const pse = peer ? this.network.devices.get(peer.deviceId) : undefined;
      const order = pse && peer ? pse.ports.findIndex((item) => item.portId === peer.portId) : -1;
      return { device, link, peer, pse, order, wasPowered: this.power.get(deviceId)?.powered === true };
    });
    candidates.sort((a, b) => Number(b.wasPowered) - Number(a.wasPowered) || (a.pse?.id ?? "").localeCompare(b.pse?.id ?? "") || a.order - b.order || a.device.id.localeCompare(b.device.id));
    const allocate = ({ device, link, peer, pse }: (typeof candidates)[number]) => {
      const demand = device.poeDemandW ?? 0;
      const portLimit = pse && peer ? poePortLimitW(pse.model as DeviceModelId, peer.portId) : null;
      const budget = portLimit === null || !pse ? null : this.poeBudget(pse);
      const reason: PoeReason | null =
        !link || !peer
          ? "no-link"
          : !link.up
            ? "link-down"
            : !pse || budget === null
              ? "no-pse"
              : !this.powered(pse.id)
                ? "pse-off"
                : this.portOff(pse.id, peer.portId)
                ? "port-disabled"
                : this.poeOffPorts.get(pse.id)?.has(peer.portId) === true
                  ? "poe-off"
                  : portLimit !== null && demand > portLimit
                    ? "port-power"
                  : link.cable && !powerPairsIntact(link.cable, link.ends[0].deviceId === pse.id && link.ends[0].portId === peer.portId ? 0 : 1, demand > 30)
                    ? (demand > 30 ? "four-pairs" : "pairs")
                    : (used.get(pse.id) ?? 0) + demand > budget + 1e-9
                    ? "budget"
                    : null;
      const source = pse && peer && budget !== null ? { deviceId: pse.id, portId: peer.portId } : null;
      if (reason === null && pse) used.set(pse.id, (used.get(pse.id) ?? 0) + demand);
      result.set(device.id, { powered: reason === null, source, reason });
    };
    for (const candidate of candidates) if (candidate.pse?.model !== POE_PASSTHROUGH_MODEL) allocate(candidate);
    this.allocatePoeUplinks(used);
    for (const candidate of candidates) if (candidate.pse?.model === POE_PASSTHROUGH_MODEL) allocate(candidate);
    return result;
  }

  private poeBudget(device: RuntimeDevice): number | null {
    return this.poeUplinkInputs.get(device.id)?.budget ?? device.poeBudgetW;
  }

  /** Les sorties déjà réservées aux terminaux priment sur les apports au compact. */
  private allocatePoeUplinks(used: Map<string, number>): void {
    for (const key of this.poeUplinkOutputs.keys()) {
      const deviceId = key.slice(0, key.lastIndexOf("/"));
      this.dirtyDevices.add(deviceId);
    }
    this.poeUplinkOutputs.clear();
    this.poeUplinkInputs.clear();
    for (const device of this.poePassthroughs) {
      const inputs: PoeUplinkView[] = [];
      const classes: Array<(typeof POE_UPLINK_CLASSES)[number]> = [];
      for (const portId of ["up1", "up2"]) {
        const linkId = device.portById.get(portId)?.linkId;
        const link = linkId ? this.network.links.get(linkId) : undefined;
        const cable = link?.cable;
        if (!link?.up || !cable || this.portOff(device.id, portId)) continue;
        const source = peerOf(link, device.id, portId);
        const pse = this.device(source.deviceId);
        // Réservation sur une source indépendante. Un compact ne recharge pas un autre compact.
        if (pse.model === POE_PASSTHROUGH_MODEL || !this.powered(pse.id) || this.portOff(pse.id, source.portId) || this.poeOffPorts.get(pse.id)?.has(source.portId)) continue;
        const portLimit = poePortLimitW(pse.model as DeviceModelId, source.portId);
        if (portLimit === null || pse.poeBudgetW === null) continue;
        const available = Math.min(portLimit, pse.poeBudgetW - (used.get(pse.id) ?? 0));
        const sourceEnd = link.ends[0].deviceId === source.deviceId ? 0 : 1;
        const poeClass = POE_UPLINK_CLASSES.find((candidate) =>
          POE_CLASS_PSE_W[candidate] <= available && powerPairsIntact(cable, sourceEnd, candidate > 4),
        );
        if (poeClass === undefined) continue;
        const demandW = POE_CLASS_PSE_W[poeClass];
        used.set(pse.id, (used.get(pse.id) ?? 0) + demandW);
        this.poeUplinkOutputs.set(`${pse.id}/${source.portId}`, { deviceId: device.id, demandW });
        this.dirtyDevices.add(pse.id);
        inputs.push({ portId, source, demandW });
        classes.push(poeClass);
      }
      const converted = classes.reduce((total, poeClass) => total + POE_UPLINK_CONVERSION_W[poeClass], 0);
      const sharingLoss = converted > 0 && !(classes.includes(4) && classes.some((poeClass) => poeClass > 4)) ? 1 : 0;
      const budget = Math.min(240, (device.poeBudgetW ?? 0) + converted - sharingLoss);
      this.poeUplinkInputs.set(device.id, { budget, inputs });
      this.dirtyDevices.add(device.id);
    }
  }

  /** Puissance réservée sur une source PoE. */
  private poeUsed(pseId: string): number {
    let used = 0;
    for (const [deviceId, state] of this.power) if (state.powered && state.source?.deviceId === pseId) used += this.device(deviceId).poeDemandW ?? 0;
    for (const port of this.device(pseId).ports) used += this.poeUplinkOutputs.get(`${pseId}/${port.portId}`)?.demandW ?? 0;
    return used;
  }

  private poeParams(device: RuntimeDevice, state: PowerState): TraceParams {
    const pse = state.source ? this.network.devices.get(state.source.deviceId) : undefined;
    return {
      reason: state.reason,
      demandW: device.poeDemandW,
      toDeviceId: state.source?.deviceId ?? null,
      toPortId: state.source?.portId ?? null,
      usedW: pse ? this.poeUsed(pse.id) : null,
      budgetW: pse ? this.poeBudget(pse) : null,
    };
  }

  /** État initial de la couche physique, expliqué à 0 s : câbles sans lien, à débit limité ou hors spécification. */
  private onPhyStart(): void {
    for (const link of this.network.links.values()) {
      if (link.phy.docsis !== undefined) {
        if (link.up) this.startDocsisRegistration(link);
        else this.setDocsisState(link, "no-signal");
      }
      if (link.phy.status !== "ok") this.emitPhy(link);
      else if (link.phy.dsl) {
        // Ligne xDSL synchronisée : technologie, affaiblissement et débits estimés, du côté du DSLAM.
        const { dsl } = link.phy;
        const dslamEnd = getModel(this.device(link.ends[0].deviceId).model as DeviceModelId).dsl?.role === "dslam" ? 0 : 1;
        const [own, other] = dslamEnd === 0 ? link.ends : [link.ends[1], link.ends[0]];
        const device = this.device(own.deviceId);
        this.emit(
          "dsl.sync",
          { linkId: link.id, deviceName: device.name, portId: own.portId, otherDeviceName: this.device(other.deviceId).name, otherPortId: other.portId, technology: dsl.technology, attenuationDb: dsl.attenuationDb, downMbps: dsl.downMbps, upMbps: dsl.upMbps },
          { device, port: device.portById.get(own.portId) },
        );
      }
    }
    // Chaîne interrompue sur un panneau ou une prise (v36) : le port actif n'a aucun lien.
    for (const chain of this.network.incomplete) {
      const device = this.device(chain.start.deviceId);
      const params = {
        linkId: chain.segments[0] ?? "",
        deviceName: device.name,
        portId: chain.start.portId,
        otherDeviceName: chain.lastName,
        otherPortId: chain.last.portId,
        speedMbps: null,
        maxSpeedMbps: null,
        reason: chain.reason,
        crossover: false,
        category: null,
        lengthM: null,
      };
      this.emit("phy.no-link", params, { device, port: device.portById.get(chain.start.portId) });
    }
  }

  private setDocsisState(link: RuntimeLink, state: NonNullable<RuntimeLink["phy"]["docsis"]>): void {
    link.phy = { ...link.phy, docsis: state };
    for (const segment of link.segments) this.dirtyLinks.add(segment);
    const modem = link.ends.find((end) => this.device(end.deviceId).model === "MODEM-CABLE");
    const device = modem ? this.device(modem.deviceId) : undefined;
    this.emit(`docsis.${state}`, { linkId: link.id }, { device });
  }

  private startDocsisRegistration(link: RuntimeLink): void {
    if (!link.up) return;
    this.setDocsisState(link, "registering");
    link.docsisRegistrationAt = this.clock + fromSeconds(1);
    this.schedule(link.docsisRegistrationAt, { type: "docsis-register", linkId: link.id });
  }

  /** Explication d'une couche physique limitée, hors spécification ou absente (câble cuivre ou fibre entre modules). */
  private emitPhy(link: RuntimeLink): void {
    const { phy } = link;
    const [a, b] = link.ends;
    const device = this.device(a.deviceId);
    const moduleA = this.network.modules.get(`${a.deviceId}/${a.portId}`) ?? null;
    const moduleB = this.network.modules.get(`${b.deviceId}/${b.portId}`) ?? null;
    const params = {
      linkId: link.id,
      deviceName: device.name,
      portId: a.portId,
      otherDeviceName: this.device(b.deviceId).name,
      otherPortId: b.portId,
      speedMbps: phy.speedMbps,
      maxSpeedMbps: phy.maxSpeedMbps,
      reason: phy.reason,
      crossover: phy.crossover,
      category: link.copper?.category ?? null,
      lengthM: link.copper?.length ?? link.fiber?.length ?? (link.line ? link.line.line.length04 + link.line.line.length06 : null),
      attenuationDb: link.line ? lineAttenuationDb(link.line.line) : null,
      positionM: link.line?.faults[0]?.positionM ?? null,
      fiberType: link.fiber?.type ?? null,
      module: moduleA,
      otherModule: moduleB,
      reachM: moduleA !== null && link.fiber ? (moduleReach(moduleA, link.fiber.type) ?? null) : null,
    };
    const code = phy.status === "no-link" ? "phy.no-link" : phy.status === "limited" ? "phy.limited" : "phy.out-of-spec";
    this.emit(code, params, { device, port: device.portById.get(a.portId) });
  }

  /**
   * Remplacement à chaud d'un module (v38) : le port perd son lien, puis le
   * rétablit avec le nouveau module si la couche physique le permet ; rien
   * d'autre ne s'arrête sur l'équipement.
   */
  private setModule(deviceId: string, portId: string, module: ModuleId | null): void {
    const key = `${deviceId}/${portId}`;
    const previous = this.network.modules.get(key) ?? null;
    if (previous === module) return;
    if (module === null) this.network.modules.delete(key);
    else this.network.modules.set(key, module);
    const device = this.device(deviceId);
    this.emit(module === null ? "module.removed" : "module.inserted", { deviceName: device.name, portId, module: module ?? previous, previous }, { device, port: device.portById.get(portId) });
    this.dirtyDevices.add(deviceId);
    const port = device.portById.get(portId);
    const link = port?.linkId ? this.network.links.get(port.linkId) : undefined;
    if (!link) return;
    const carried = carries(link);
    link.phy = phyOfLink(link, (id) => this.network.devices.get(id)?.model as DeviceModelId | undefined, this.network.modules);
    for (const end of link.ends) {
      const own = this.device(end.deviceId).portById.get(end.portId);
      if (own && link.phy.speedMbps !== null) own.speedMbps = link.phy.speedMbps;
      this.dirtyDevices.add(end.deviceId);
    }
    for (const segment of link.segments) this.dirtyLinks.add(segment);
    if (link.phy.status !== "ok") this.emitPhy(link);
    if (carries(link) !== carried) this.linkStateChanged(link, carries(link));
    this.updatePower(null);
  }

  /** État initial, expliqué à 0 s : équipements alimentés ou restés éteints. */
  private onPoeStart(): void {
    for (const [deviceId, state] of this.power) {
      const device = this.device(deviceId);
      this.emit(state.powered ? "poe.powered" : "poe.denied", this.poeParams(device, state), { device });
    }
  }

  /** Nouvelle répartition après un changement (câble, port, PoE) : équipements éteints ou rallumés. */
  private updatePower(exchange: string | null): void {
    if (this.power.size === 0 && this.poePassthroughs.length === 0) return;
    for (const [deviceId, state] of this.computePower()) {
      const previous = this.power.get(deviceId);
      this.power.set(deviceId, state);
      const device = this.device(deviceId);
      if (state.source) this.dirtyDevices.add(state.source.deviceId);
      if (previous?.source) this.dirtyDevices.add(previous.source.deviceId);
      if (previous?.powered === true && !state.powered) this.powerDown(device, state, exchange);
      else if (previous?.powered !== true && state.powered) this.powerUp(device, state, exchange);
      else if (!state.powered && previous?.reason !== state.reason) this.emit("poe.denied", this.poeParams(device, state), { device, exchange });
    }
  }

  /**
   * Équipement privé de courant : il s'éteint. Ses clients sans fil perdent
   * leur association, et il oublie configuration reçue, bail et tables. Au
   * retour du courant, il redemande sa configuration au contrôleur.
   */
  private powerDown(device: RuntimeDevice, state: PowerState, exchange: string | null): void {
    this.emit("poe.power-lost", this.poeParams(device, state), { device, exchange });
    if (device.kind === "ip-phone") this.sipPowerLost(device);
    this.shutDown(device, exchange);
  }

  /**
   * Équipement hors service (sans courant ou en redémarrage) : clients sans
   * fil perdus, configuration reçue, bail et tables oubliés, liens tombés ;
   * une source PoE qui s'arrête prive de courant les équipements qu'elle alimente.
   */
  private shutDown(device: RuntimeDevice, exchange: string | null): void {
    for (const entry of this.apClients.get(device.id)?.values() ?? []) {
      const laptop = this.network.devices.get(entry.deviceId);
      const port = laptop ? this.wirelessPort(laptop) : undefined;
      const client = this.wifiClients.get(entry.deviceId);
      if (!laptop || !port || client?.apId !== device.id || client.generation !== entry.generation || client.status !== "associated") continue;
      client.status = "disconnected";
      client.reason = "ap-lost";
      client.portal = "none";
      this.emit("wifi.ap-lost", { ssid: client.ssid, ap: device.name }, { device: laptop, port, exchange });
      this.resetWireless(laptop, port);
    }
    this.apClients.delete(device.id);
    // Vérifications 802.1X en cours : le poste apprend l'échec.
    for (const pending of this.pendingAuth.get(device.id)?.values() ?? []) {
      this.cancel(pending.timer);
      this.schedule(this.clock + this.airDelay(), { type: "wifi-reply", deviceId: pending.deviceId, apId: device.id, ssid: null, reason: "ap-lost", generation: pending.generation, exchange: pending.exchange });
    }
    this.pendingAuth.delete(device.id);
    this.cloudSsids.delete(device.id);
    this.cloudPorts.delete(device.id);
    this.portDisabled.delete(device.id);
    this.poeOffPorts.delete(device.id);
    const managed = this.managed.get(device.id);
    if (managed) {
      Object.assign(managed, { status: this.rebooting.has(device.id) ? "rebooting" : "off", site: null, appliedVersion: null, lastContact: null, pending: false, missed: 0 });
      // Sans courant, une mise à jour en cours est abandonnée ; un redémarrage la poursuit.
      if (!this.rebooting.has(device.id)) managed.update = null;
    }
    for (const port of device.ports) {
      const client = this.dhcpClients.get(dhcpClientKey(device.id, port.portId));
      if (!client) continue;
      this.cancel(client.retrySeq);
      client.generation += 1;
      client.phase = "init";
      client.offer = null;
      client.attempts = 0;
      this.dropLease(client, device, port);
    }
    const tables = this.state(device.id);
    tables.arp.clear();
    tables.pending.clear();
    tables.macTable.clear();
    this.dirtyDevices.add(device.id);
    for (const link of this.linksOf(device)) if (carries(link)) this.linkStateChanged(link, false);
    if (device.poeBudgetW !== null) this.updatePower(exchange);
  }

  private powerUp(device: RuntimeDevice, state: PowerState, exchange: string | null): void {
    this.emit("poe.powered", this.poeParams(device, state), { device, exchange });
    this.startUp(device, exchange);
    // Téléphone IP (v41) : nouvel enregistrement au retour du courant.
    if (device.sip !== null && this.clock > 0) this.schedule(this.clock, { type: "sip-start", deviceId: device.id });
  }

  /** Démarrage : liens rétablis, client DHCP de l'interface de gestion, ou rendez-vous immédiat avec une adresse fixe. */
  private startUp(device: RuntimeDevice, exchange: string | null): void {
    const managed = this.managed.get(device.id);
    if (managed) managed.status = "no-address";
    this.dirtyDevices.add(device.id);
    for (const link of this.linksOf(device)) if (carries(link)) this.linkStateChanged(link, true);
    for (const port of device.ports) {
      const client = this.dhcpClients.get(dhcpClientKey(device.id, port.portId));
      if (client) this.startDiscover(client);
    }
    if (managed) this.cloudCheckin(device, managed);
    if (device.poeBudgetW !== null) this.updatePower(exchange);
  }

  /** Câbles d'un équipement. */
  private linksOf(device: RuntimeDevice): RuntimeLink[] {
    return device.ports.flatMap((port) => {
      const link = port.role === "physical" && port.parent === null && port.linkId !== null ? this.network.links.get(port.linkId) : undefined;
      return link ? [link] : [];
    });
  }

  /** Mise à jour ordonnée : téléchargement (l'équipement reste en service), puis redémarrage hors service. */
  private startUpdate(device: RuntimeDevice, state: ManagedState, version: string, exchange: string | null): void {
    if (state.update !== null) return;
    const generation = this.nextUpdate;
    this.nextUpdate += 1;
    state.update = { version, phase: "download", until: this.clock + fromSeconds(FIRMWARE_DOWNLOAD_SECONDS), generation };
    this.emit("cloud.update-download", { serial: device.serial, from: state.firmware, to: version, seconds: FIRMWARE_DOWNLOAD_SECONDS }, { device, exchange });
    this.schedule(state.update.until, { type: "cloud-update", deviceId: device.id, generation });
  }

  private onCloudUpdate(deviceId: string, generation: number): void {
    const device = this.device(deviceId);
    const state = this.managed.get(deviceId);
    const update = state?.update;
    if (!state || update?.generation !== generation) return;
    if (update.phase === "download") {
      update.phase = "reboot";
      update.until = this.clock + fromSeconds(FIRMWARE_REBOOT_SECONDS);
      this.emit("cloud.update-reboot", { serial: device.serial, to: update.version, seconds: FIRMWARE_REBOOT_SECONDS }, { device });
      this.rebooting.add(deviceId);
      this.shutDown(device, null);
      this.schedule(update.until, { type: "cloud-update", deviceId, generation });
      return;
    }
    state.firmware = update.version;
    state.update = null;
    this.rebooting.delete(deviceId);
    this.emit("cloud.update-done", { serial: device.serial, version: state.firmware }, { device });
    // Un point d'accès privé de courant entre-temps reste éteint.
    if (this.powered(deviceId)) this.startUp(device, null);
    else if (state.status === "rebooting") state.status = "off";
    this.dirtyDevices.add(deviceId);
  }

  private logController(serial: string, kind: ControllerEventKind, detail: string | null): void {
    this.controllerLog.push({ time: this.clock, serial, kind, detail });
    if (this.controllerLog.length > CONTROLLER_LOG_LIMIT) this.controllerLog.shift();
    const controller = this.network.cloud?.controller;
    if (controller) this.dirtyDevices.add(controller);
  }

  /** État des ports reçu du contrôleur : ports désactivés (lien coupé aux deux bouts) et PoE ; puis nouvelle répartition du courant. */
  private applyPortStates(device: RuntimeDevice, disabled: readonly string[], poeOff: readonly string[], exchange: string | null): void {
    const before = this.portDisabled.get(device.id) ?? new Set<string>();
    const after = new Set(disabled);
    this.portDisabled.set(device.id, after);
    if (device.poeBudgetW !== null) this.poeOffPorts.set(device.id, new Set(poeOff));
    // La configuration n'arrive qu'une fois par démarrage : seuls des ports passent de actif à désactivé.
    for (const port of device.ports) {
      if (port.role !== "physical" || port.parent !== null || before.has(port.portId) || !after.has(port.portId)) continue;
      this.emit("switch.port-disabled", {}, { device, port, exchange });
      const link = port.linkId === null ? undefined : this.network.links.get(port.linkId);
      if (link && carries(link)) this.linkStateChanged(link, false);
    }
    this.dirtyDevices.add(device.id);
    this.updatePower(exchange);
  }

  private poeView(device: RuntimeDevice): PoeView | null {
    if (device.poeDemandW !== null) {
      const state = this.power.get(device.id);
      return { role: "pd", powered: state?.powered ?? false, demandW: device.poeDemandW, source: state?.source ?? null, reason: state?.reason ?? null };
    }
    const budget = this.poeBudget(device);
    if (budget === null) return null;
    const ports: Array<{ portId: string; poe: boolean; deviceId: string | null; powerW: number; status: "powered" | "denied" | "off" }> = [];
    for (const port of device.ports) {
      if (port.role !== "physical" || !canSourcePoe(device.model as DeviceModelId, port.portId)) continue;
      const uplink = this.poeUplinkOutputs.get(`${device.id}/${port.portId}`);
      if (uplink) {
        ports.push({ portId: port.portId, poe: true, deviceId: uplink.deviceId, powerW: uplink.demandW, status: "powered" });
        continue;
      }
      const poe = this.poeOffPorts.get(device.id)?.has(port.portId) !== true;
      const link = port.linkId === null ? undefined : this.network.links.get(port.linkId);
      const peer = link ? peerOf(link, device.id, port.portId) : null;
      const pd = peer ? this.network.devices.get(peer.deviceId) : undefined;
      const demand = pd?.poeDemandW ?? null;
      if (demand === null && poe) continue;
      const state = pd ? this.power.get(pd.id) : undefined;
      const fed = state?.powered === true && state.source?.deviceId === device.id && state.source.portId === port.portId;
      ports.push({ portId: port.portId, poe, deviceId: demand === null || !pd ? null : pd.id, powerW: fed ? (demand ?? 0) : 0, status: fed ? "powered" : !poe ? "off" : "denied" });
    }
    const uplinks = this.poeUplinkInputs.get(device.id)?.inputs;
    return { role: "pse", budgetW: budget, usedW: this.poeUsed(device.id), ports, ...(uplinks ? { uplinks } : {}) };
  }


  // ------------------------------------------------------------ Wi-Fi pédagogique (v27)
  // Sans modèle radio : un poste s'associe au point d'accès le plus proche sur le canevas qui diffuse
  // le SSID demandé ; les trames sans fil sont des trames Ethernet (le point d'accès fait le pont).

  private wirelessPort(device: RuntimeDevice): RuntimePort | undefined {
    return device.ports.find((port) => port.role === "wireless");
  }

  /** SSID diffusé par un port interne de point d'accès (null : port inactif). */
  private ssidOfPort(port: RuntimePort): RuntimeSsid | null {
    const index = Number(port.portId.slice("ssid".length)) - 1;
    return this.cloudSsids.get(port.deviceId)?.[index] ?? null;
  }

  private ssidPort(device: RuntimeDevice, name: string): { readonly ssid: RuntimeSsid; readonly port: RuntimePort } | null {
    const ssids = this.cloudSsids.get(device.id) ?? [];
    const index = ssids.findIndex((item) => item.name === name);
    const ssid = ssids[index];
    const port = device.portById.get(ssidPortId(index));
    return ssid && port ? { ssid, port } : null;
  }

  private apClientsOf(deviceId: string): Map<MacAddress, ApClient> {
    let clients = this.apClients.get(deviceId);
    if (!clients) {
      clients = new Map();
      this.apClients.set(deviceId, clients);
    }
    return clients;
  }

  private clientReports(deviceId: string): CloudClientReport[] {
    return [...(this.apClients.get(deviceId)?.values() ?? [])]
      .sort((a, b) => (a.mac < b.mac ? -1 : a.mac > b.mac ? 1 : 0))
      .map((entry) => ({ mac: entry.mac, address: entry.address, ssid: entry.ssid, identity: entry.identity, portal: entry.portal, traffic: trafficOf(entry) }));
  }

  /** Changement de clients (association, départ, adresse) : le point d'accès se signale aussitôt au contrôleur. */
  private reportClients(device: RuntimeDevice): void {
    const state = this.managed.get(device.id);
    if (state && state.status !== "no-address") this.cloudCheckin(device, state);
  }

  /** Adresse IPv4 d'un client apprise par le point d'accès (DHCPACK ou trafic du client). */
  private learnClientAddress(device: RuntimeDevice, entry: ApClient, address: string): void {
    if (address === UNSPECIFIED_ADDRESS || address === entry.address) return;
    entry.address = address;
    this.dirtyDevices.add(device.id);
    this.reportClients(device);
  }

  /** Délai d'une trame de gestion sans fil (association, dissociation) : traitement puis propagation. */
  private airDelay(): SimTime {
    return this.parameters.hostLatency + this.parameters.propagationDelay;
  }

  /** Point d'accès le plus proche sur le canevas (au démarrage) qui diffuse ce SSID ; égalité : plus petit identifiant. */
  private nearestAccessPoint(device: RuntimeDevice, name: string): { readonly device: RuntimeDevice; readonly ssid: RuntimeSsid; readonly port: RuntimePort } | null {
    const origin = this.network.positions.get(device.id) ?? { x: 0, y: 0 };
    let best: { readonly device: RuntimeDevice; readonly ssid: RuntimeSsid; readonly port: RuntimePort } | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const candidate of this.network.devices.values()) {
      if (candidate.kind !== "ap") continue;
      const found = this.ssidPort(candidate, name);
      if (!found) continue;
      const position = this.network.positions.get(candidate.id) ?? { x: 0, y: 0 };
      const distance = (position.x - origin.x) ** 2 + (position.y - origin.y) ** 2;
      if (distance < bestDistance) {
        best = { device: candidate, ...found };
        bestDistance = distance;
      }
    }
    return best;
  }

  private wifiConnect(device: RuntimeDevice, command: { readonly ssid: string; readonly passphrase: string | null; readonly identity: string | null; readonly password: string | null }): void {
    const port = this.wirelessPort(device);
    if (!port) return;
    const previous = this.wifiClients.get(device.id);
    const generation = (previous?.generation ?? 0) + 1;
    const exchange = `wifi-${device.id}#${String(generation)}`;
    this.emit("command.wifi-connect", { ssid: command.ssid, identity: command.identity }, { device, port, exchange });
    if (previous && (previous.status === "associated" || previous.status === "associating")) this.leaveAccessPoint(device, port, previous, exchange);
    const ap = this.nearestAccessPoint(device, command.ssid);
    const state: WifiClientState = {
      status: "associating",
      ssid: command.ssid,
      apId: ap?.device.id ?? null,
      vlan: null,
      security: ap?.ssid.security ?? null,
      identity: ap?.ssid.security === "wpa2-enterprise" ? command.identity : null,
      portal: "none",
      reason: null,
      generation,
      policy: null,
    };
    this.wifiClients.set(device.id, state);
    this.dirtyDevices.add(device.id);
    if (!ap) {
      state.status = "failed";
      state.reason = "not-found";
      this.emit("wifi.not-found", { ssid: command.ssid }, { device, port, exchange });
      return;
    }
    // Seules des empreintes quittent le poste : la phrase et le mot de passe ne sont jamais transmis.
    const keyDigest = command.passphrase === null ? null : credentialDigest(command.ssid, command.passphrase);
    const digest = command.identity !== null && command.password !== null ? credentialDigest(command.identity, command.password) : null;
    this.emit("wifi.association-request", { ssid: command.ssid, ap: ap.device.name, bssid: ap.port.mac, security: ap.ssid.security }, { device, port, exchange });
    this.schedule(this.clock + this.airDelay(), {
      type: "wifi-assoc",
      deviceId: ap.device.id,
      clientId: device.id,
      ssid: command.ssid,
      keyDigest,
      identity: command.identity,
      digest,
      generation,
      exchange,
    });
  }

  /** Le poste quitte son point d'accès : dissociation annoncée, bail DHCP et cache ARP de l'interface oubliés. */
  private leaveAccessPoint(device: RuntimeDevice, port: RuntimePort, state: WifiClientState, exchange: string): void {
    if (state.apId !== null) this.schedule(this.clock + this.airDelay(), { type: "wifi-leave", deviceId: state.apId, mac: port.mac, exchange });
    state.status = "disconnected";
    state.reason = "client";
    state.portal = "none";
    this.resetWireless(device, port);
  }

  private resetWireless(device: RuntimeDevice, port: RuntimePort): void {
    const client = this.dhcpClients.get(dhcpClientKey(device.id, port.portId));
    if (client) {
      this.cancel(client.retrySeq);
      client.generation += 1;
      client.phase = "init";
      client.offer = null;
      client.attempts = 0;
      this.dropLease(client, device, port);
    }
    const state = this.state(device.id);
    for (const [key, entry] of state.arp) if (entry.portId === port.portId) state.arp.delete(key);
    this.dirtyDevices.add(device.id);
  }

  private wifiDisconnect(device: RuntimeDevice): void {
    const port = this.wirelessPort(device);
    const state = this.wifiClients.get(device.id);
    if (!port || (state?.status !== "associated" && state?.status !== "associating")) return;
    const exchange = `wifi-${device.id}#${String(state.generation)}`;
    this.emit("command.wifi-disconnect", { ssid: state.ssid }, { device, port, exchange });
    this.leaveAccessPoint(device, port, state, exchange);
    // Une réponse tardive du point d'accès sera ignorée.
    state.generation += 1;
  }

  private wifiAccept(device: RuntimeDevice): void {
    const port = this.wirelessPort(device);
    const state = this.wifiClients.get(device.id);
    if (!port || state?.status !== "associated" || state.portal !== "pending" || state.apId === null) return;
    const exchange = `wifi-${device.id}#${String(state.generation)}-portal`;
    this.emit("command.wifi-accept", { ssid: state.ssid }, { device, port, exchange });
    this.schedule(this.clock + this.airDelay(), { type: "wifi-portal", deviceId: state.apId, mac: port.mac, exchange });
  }

  /** Demande d'association reçue par le point d'accès : SSID, puis phrase (personnel) ou vérification par le contrôleur (802.1X). */
  private onWifiAssoc(value: Extract<EventValue, { type: "wifi-assoc" }>): void {
    const device = this.device(value.deviceId);
    const client = this.network.devices.get(value.clientId);
    const clientPort = client ? this.wirelessPort(client) : undefined;
    if (!client || !clientPort) return;
    // Point d'accès éteint pendant le trajet de la demande : aucune réponse utile, échec immédiat (simplification).
    if (!this.powered(device.id)) {
      this.schedule(this.clock + this.airDelay(), { type: "wifi-reply", deviceId: client.id, apId: device.id, ssid: null, reason: "ap-lost", generation: value.generation, exchange: value.exchange });
      return;
    }
    const found = this.ssidPort(device, value.ssid);
    const where = { device, port: found?.port, exchange: value.exchange };
    if (!found) {
      this.rejectClient(device, client, clientPort.mac, value.ssid, "not-found", value.generation, value.exchange);
      return;
    }
    const { ssid, port } = found;
    if (ssid.security === "wpa2-psk" || ssid.security === "wpa3-sae") {
      const ok = value.keyDigest !== null && value.keyDigest === ssid.keyDigest;
      this.emit("wifi.key-checked", { ssid: ssid.name, mac: clientPort.mac, security: ssid.security, ok }, where);
      if (!ok) {
        this.rejectClient(device, client, clientPort.mac, ssid.name, "passphrase", value.generation, value.exchange, port);
        return;
      }
    }
    if (ssid.security === "wpa2-enterprise") {
      this.requestAuth(device, port, ssid, client, clientPort, value);
      return;
    }
    this.admitClient(device, port, ssid, client, clientPort, null, value.generation, value.exchange);
  }

  private rejectClient(device: RuntimeDevice, client: RuntimeDevice, mac: MacAddress, ssid: string, reason: WifiReason, generation: number, exchange: string, port?: RuntimePort): void {
    this.emit("wifi.rejected", { ssid, mac, client: client.name, reason }, { device, port, exchange });
    this.schedule(this.clock + this.airDelay(), { type: "wifi-reply", deviceId: client.id, apId: device.id, ssid: null, reason, generation, exchange });
  }

  /** 802.1X pédagogique : le point d'accès transmet l'identité et l'empreinte au contrôleur, qui vérifie le compte. */
  private requestAuth(device: RuntimeDevice, port: RuntimePort, ssid: RuntimeSsid, client: RuntimeDevice, clientPort: RuntimePort, value: Extract<EventValue, { type: "wifi-assoc" }>): void {
    if (value.identity === null || value.digest === null) {
      this.rejectClient(device, client, clientPort.mac, ssid.name, "credentials", value.generation, value.exchange, port);
      return;
    }
    const management = this.managementPort(device);
    const controller = this.controllerAddress();
    if (!management?.ipv4 || device.serial === null || controller === null) {
      this.rejectClient(device, client, clientPort.mac, ssid.name, "controller", value.generation, value.exchange, port);
      return;
    }
    const message: CloudMessage = {
      kind: "cloud",
      type: "auth-request",
      serial: device.serial,
      model: null,
      version: null,
      managementAddress: management.ipv4.address,
      site: null,
      ports: null,
      auth: { client: clientPort.mac, identity: value.identity, digest: value.digest },
    };
    const previous = this.pendingAuth.get(device.id)?.get(clientPort.mac);
    if (previous) this.cancel(previous.timer);
    const timer = this.schedule(this.clock + fromSeconds(WIFI_AUTH_TIMEOUT_SECONDS), { type: "wifi-auth-timeout", deviceId: device.id, mac: clientPort.mac, generation: value.generation });
    let pending = this.pendingAuth.get(device.id);
    if (!pending) {
      pending = new Map();
      this.pendingAuth.set(device.id, pending);
    }
    pending.set(clientPort.mac, { deviceId: client.id, ssid: ssid.name, identity: value.identity, generation: value.generation, exchange: value.exchange, timer });
    this.emit("wifi.auth-request", { ssid: ssid.name, identity: value.identity, controller }, { device, port: management, exchange: value.exchange, pdu: message });
    this.sendLocal(
      device,
      { source: management.ipv4.address, destination: controller, ttl: this.initialTtl(device), payload: { kind: "udp", sourcePort: CLOUD_PORT, destinationPort: CLOUD_PORT, payload: message } },
      { kind: "local" },
      value.exchange,
    );
  }

  /** Contrôleur : compte connu et empreinte identique ; seul un équipement revendiqué peut demander une vérification. */
  private onControllerAuth(device: RuntimeDevice, port: RuntimePort | null, packet: Ipv4Packet, datagram: UdpDatagram, message: CloudMessage, exchange: string | null): void {
    const auth = message.auth;
    if (!auth) return;
    const claimed = this.network.cloud?.inventory.has(message.serial) === true;
    const expected = this.network.cloud?.users.get(auth.identity);
    const accepted = claimed && expected !== undefined && auth.digest === expected;
    this.emit("wifi.auth-checked", { identity: auth.identity, serial: message.serial, accepted, reason: accepted ? null : !claimed ? "unclaimed" : expected === undefined ? "unknown-user" : "password" }, { device, port: port ?? undefined, exchange, pdu: message });
    const reply: CloudMessage = {
      kind: "cloud",
      type: accepted ? "auth-accept" : "auth-reject",
      serial: message.serial,
      model: null,
      version: null,
      managementAddress: null,
      site: null,
      ports: null,
      auth: { client: auth.client, identity: auth.identity, digest: null },
    };
    this.sendLocal(device, { source: packet.destination, destination: packet.source, ttl: this.initialTtl(device), payload: { kind: "udp", sourcePort: CLOUD_PORT, destinationPort: datagram.sourcePort, payload: reply } }, { kind: "local" }, exchange);
  }

  private takePendingAuth(deviceId: string, mac: MacAddress): PendingAuth | null {
    const pending = this.pendingAuth.get(deviceId)?.get(mac);
    if (!pending) return null;
    this.pendingAuth.get(deviceId)?.delete(mac);
    this.cancel(pending.timer);
    return pending;
  }

  /** Réponse du contrôleur à une vérification 802.1X. */
  private onAuthReply(device: RuntimeDevice, message: CloudMessage): void {
    const auth = message.auth;
    const pending = auth ? this.takePendingAuth(device.id, auth.client) : null;
    const client = pending ? this.network.devices.get(pending.deviceId) : undefined;
    const clientPort = client ? this.wirelessPort(client) : undefined;
    if (!auth || !pending || !client || !clientPort) return;
    const found = this.ssidPort(device, pending.ssid);
    if (message.type === "auth-reject" || !found) {
      this.rejectClient(device, client, auth.client, pending.ssid, found ? "credentials" : "not-found", pending.generation, pending.exchange, found?.port);
      return;
    }
    this.admitClient(device, found.port, found.ssid, client, clientPort, pending.identity, pending.generation, pending.exchange);
  }

  private onWifiAuthTimeout(deviceId: string, mac: MacAddress, generation: number): void {
    const pending = this.pendingAuth.get(deviceId)?.get(mac);
    if (pending?.generation !== generation) return;
    this.pendingAuth.get(deviceId)?.delete(mac);
    const device = this.device(deviceId);
    const client = this.network.devices.get(pending.deviceId);
    if (!client) return;
    this.emit("wifi.auth-timeout", { identity: pending.identity, seconds: WIFI_AUTH_TIMEOUT_SECONDS }, { device, exchange: pending.exchange });
    this.rejectClient(device, client, mac, pending.ssid, "timeout", generation, pending.exchange);
  }

  private admitClient(device: RuntimeDevice, port: RuntimePort, ssid: RuntimeSsid, client: RuntimeDevice, clientPort: RuntimePort, identity: string | null, generation: number, exchange: string): void {
    const portal: WifiPortalState = ssid.captivePortal ? "pending" : "none";
    this.apClientsOf(device.id).set(clientPort.mac, { deviceId: client.id, mac: clientPort.mac, portId: port.portId, ssid: ssid.name, identity, portal, address: null, since: this.clock, generation, traffic: new Map(), hosts: new Map() });
    this.dirtyDevices.add(device.id);
    this.emit("wifi.associated", { ssid: ssid.name, mac: clientPort.mac, client: client.name, vlan: ssid.vlan, identity, portal: ssid.captivePortal }, { device, port, exchange });
    this.schedule(this.clock + this.airDelay(), { type: "wifi-reply", deviceId: client.id, apId: device.id, ssid, reason: null, generation, exchange });
    this.reportClients(device);
  }

  /** Réponse d'association reçue par le poste ; une fois associé, il demande une adresse s'il est en DHCP. */
  private onWifiReply(value: Extract<EventValue, { type: "wifi-reply" }>): void {
    const device = this.device(value.deviceId);
    const port = this.wirelessPort(device);
    const state = this.wifiClients.get(device.id);
    if (!port || state?.generation !== value.generation || state.status !== "associating") return;
    this.dirtyDevices.add(device.id);
    const ap = this.network.devices.get(value.apId);
    if (!value.ssid) {
      state.status = "failed";
      state.reason = value.reason;
      this.emit("wifi.failed", { ssid: state.ssid, ap: ap?.name ?? value.apId, reason: value.reason }, { device, port, exchange: value.exchange });
      return;
    }
    state.status = "associated";
    state.vlan = value.ssid.vlan;
    state.security = value.ssid.security;
    state.portal = value.ssid.captivePortal ? "pending" : "none";
    state.policy = value.ssid.policy ? { name: value.ssid.policy.name, rateLimitMbps: value.ssid.policy.rateLimitMbps } : null;
    this.emit("wifi.connected", { ssid: state.ssid, ap: ap?.name ?? value.apId, security: value.ssid.security, portal: value.ssid.captivePortal }, { device, port, exchange: value.exchange });
    const dhcp = this.dhcpClients.get(dhcpClientKey(device.id, port.portId));
    if (dhcp) this.startDiscover(dhcp);
  }

  private onWifiLeave(deviceId: string, mac: MacAddress, exchange: string): void {
    this.takePendingAuth(deviceId, mac);
    const entry = this.apClients.get(deviceId)?.get(mac);
    if (!entry) return;
    const device = this.device(deviceId);
    this.apClients.get(deviceId)?.delete(mac);
    this.forgetStation(device, mac);
    this.emit("wifi.disassociated", { ssid: entry.ssid, mac, reason: "client" }, { device, port: device.portById.get(entry.portId), exchange });
    this.reportClients(device);
  }

  /** Le point d'accès oublie l'adresse MAC d'un client parti (table MAC). */
  private forgetStation(device: RuntimeDevice, mac: MacAddress): void {
    const state = this.state(device.id);
    for (const [key, entry] of state.macTable) if (entry.mac === mac) state.macTable.delete(key);
    this.dirtyDevices.add(device.id);
  }

  private onWifiPortal(deviceId: string, mac: MacAddress, exchange: string): void {
    const entry = this.apClients.get(deviceId)?.get(mac);
    if (entry?.portal !== "pending") return;
    const device = this.device(deviceId);
    entry.portal = "accepted";
    this.dirtyDevices.add(deviceId);
    this.emit("wifi.portal-accepted", { ssid: entry.ssid, mac }, { device, port: device.portById.get(entry.portId), exchange });
    // Page du portail : la réponse confirme l'acceptation au poste.
    const client = this.wifiClients.get(entry.deviceId);
    if (client?.apId === deviceId && client.generation === entry.generation) {
      client.portal = "accepted";
      this.dirtyDevices.add(entry.deviceId);
    }
  }

  /** Commutation du point d'accès → clients d'un SSID (un seul pour une trame individuelle). */
  private toWireless(device: RuntimeDevice, port: RuntimePort, frame: EthernetFrame, exchange: string | null, except: MacAddress | null = null): void {
    const { vlan: _tag, ...bare } = frame;
    // Suivi DHCP : l'accusé de réception donne l'adresse attribuée au client.
    const dhcp = bare.payload.kind === "ipv4" && bare.payload.payload.kind === "udp" && bare.payload.payload.payload.kind === "dhcp" ? bare.payload.payload.payload : null;
    const acked = dhcp?.type === "ack" ? this.apClients.get(device.id)?.get(dhcp.clientMac) : undefined;
    if (dhcp && acked) this.learnClientAddress(device, acked, dhcp.yourIp);
    const group = bare.destination === BROADCAST_MAC || isGroupMac(bare.destination);
    const targets = [...(this.apClients.get(device.id)?.values() ?? [])].filter(
      (entry) => entry.portId === port.portId && entry.mac !== except && (group || entry.mac === bare.destination),
    );
    if (targets.length === 0 && !group) {
      this.emit("wifi.unknown-client", { mac: bare.destination }, { device, port, exchange, pdu: bare });
      return;
    }
    for (const entry of targets) {
      const client = this.network.devices.get(entry.deviceId);
      const clientPort = client ? this.wirelessPort(client) : undefined;
      if (!client || !clientPort) continue;
      this.accountTraffic(device, entry, bare, false);
      this.airTransmit(device, port, client, clientPort, bare, exchange, this.ssidOfPort(port)?.policy?.rateLimitMbps ?? null);
    }
  }

  private toInternal(device: RuntimeDevice, port: RuntimePort, frame: EthernetFrame, exchange: string | null): void {
    if (port.role === "ssid") this.toWireless(device, port, frame, exchange);
    else if (port.role === "svi") {
      const { vlan: _tag, ...untagged } = frame;
      if (frame.payload.kind === "ipv6" && this.isUp(port) && (frame.destination === port.mac || isGroupMac(frame.destination))) {
        this.receiveOnHost(device, port, untagged, exchange);
      }
    }
    else this.toManagement(device, frame, exchange);
  }

  /** Émission d'un poste sans fil : vers le SSID de son point d'accès, s'il est associé. */
  private transmitWireless(device: RuntimeDevice, port: RuntimePort, untagged: EthernetFrame, exchange: string | null): boolean {
    const { vlan: _tag, ...frame } = untagged;
    const state = this.wifiClients.get(device.id);
    const ap = state?.status === "associated" && state.apId !== null ? this.network.devices.get(state.apId) : undefined;
    const entry = ap ? this.apClients.get(ap.id)?.get(port.mac) : undefined;
    const apPort = ap && entry ? ap.portById.get(entry.portId) : undefined;
    if (!ap || !apPort) {
      this.emit("wifi.not-associated", { ssid: state?.ssid ?? null }, { device, port, exchange, pdu: frame });
      return false;
    }
    this.airTransmit(device, port, ap, apPort, frame, exchange, this.ssidOfPort(apPort)?.policy?.rateLimitMbps ?? null);
    return true;
  }

  /**
   * Trame dans l'air : sérialisation au débit le plus faible des deux
   * extrémités, ou à la limite de la politique de groupe du client, puis propagation.
   */
  private airTransmit(from: RuntimeDevice, fromPort: RuntimePort, to: RuntimeDevice, toPort: RuntimePort, frame: EthernetFrame, exchange: string | null, limitMbps: number | null): void {
    const bytes = frameBytes(frame);
    const speed = Math.min(fromPort.speedMbps, toPort.speedMbps, limitMbps ?? Number.POSITIVE_INFINITY);
    const serialization = Math.ceil(((bytes + ETHERNET_WIRE_OVERHEAD_BYTES) * 8 * 1000) / speed);
    const departure = Math.max(this.clock + this.latency(from), fromPort.txFreeAt);
    fromPort.txFreeAt = departure + serialization;
    const arrival = departure + serialization + this.parameters.propagationDelay;
    this.emit("wifi.transmit", { toDeviceId: to.id, toPortId: toPort.portId, bytes, departure, arrival, limitMbps }, { device: from, port: fromPort, exchange, pdu: frame });
    this.schedule(arrival, { type: "wifi-frame", deviceId: to.id, portId: toPort.portId, from: from.id, frame, exchange });
  }

  private onWifiFrame(deviceId: string, portId: string, from: string, frame: EthernetFrame, exchange: string | null): void {
    const device = this.device(deviceId);
    const port = device.portById.get(portId);
    if (!port) return;
    if (port.role === "ssid") {
      this.onStationFrame(device, port, from, frame, exchange);
      return;
    }
    // Poste : la trame n'est reçue que s'il est toujours associé à ce point d'accès.
    const state = this.wifiClients.get(deviceId);
    if (state?.status !== "associated" || state.apId !== from) {
      this.emit("wifi.lost-in-transit", {}, { device, port, exchange, pdu: frame });
      return;
    }
    this.receiveOnHost(device, port, frame, exchange);
  }

  /** Trame d'un client reçue par le point d'accès : client associé, portail captif, relais entre clients du SSID, puis commutation. */
  private onStationFrame(device: RuntimeDevice, port: RuntimePort, from: string, frame: EthernetFrame, exchange: string | null): void {
    const where = { device, port, exchange, pdu: frame };
    const entry = this.apClients.get(device.id)?.get(frame.source);
    const ssid = this.ssidOfPort(port);
    if (entry?.portId !== port.portId || entry.deviceId !== from || !ssid) {
      this.emit("wifi.unknown-client", { mac: frame.source }, where);
      return;
    }
    // Adresse IPv4 du client, apprise de ses trames (rapportée au contrôleur).
    this.learnClientAddress(device, entry, frame.payload.kind === "arp" ? frame.payload.senderIp : frame.payload.source);
    if (entry.portal === "pending" && !portalAllows(frame)) {
      this.emit("wifi.portal-blocked", { ssid: entry.ssid, destination: frame.payload.kind === "ipv4" ? frame.payload.destination : null }, where);
      return;
    }
    this.accountTraffic(device, entry, frame, true);
    if (this.blockedByPolicy(device, port, ssid, frame, exchange)) return;
    // Relais entre clients du même SSID : individuel, il ne quitte pas l'air ; diffusé, il est aussi commuté.
    const group = frame.destination === BROADCAST_MAC || isGroupMac(frame.destination);
    const peer = group ? undefined : this.apClients.get(device.id)?.get(frame.destination);
    if (peer?.portId === port.portId) {
      this.learnMac(device, this.state(device.id), port, frame.source, ssid.vlan, where);
      this.emit("switch.forward", { mac: frame.destination, outPort: port.portId, vlan: ssid.vlan }, where);
      this.toWireless(device, port, frame, exchange);
      return;
    }
    if (group) this.toWireless(device, port, frame, exchange, frame.source);
    this.switchFrame(device, port, frame, exchange, ssid.vlan);
  }

  /**
   * Catégorie d'une trame d'un client (choix NetForge) : ICMP, DHCP, DNS, ou
   * catégorie web de l'adresse distante, apprise des réponses DNS remises au
   * client et des requêtes web qu'il envoie ; sinon « autre ».
   */
  private accountTraffic(device: RuntimeDevice, entry: ApClient, frame: EthernetFrame, uplink: boolean): void {
    let category: TrafficClass = "other";
    if (frame.payload.kind === "ipv4") {
      const packet = frame.payload;
      const payload = packet.payload;
      const remote = uplink ? packet.destination : packet.source;
      if (payload.kind === "icmp") category = "icmp";
      else if (payload.kind === "udp") {
        const ports = [payload.sourcePort, payload.destinationPort];
        category = ports.includes(DHCP_SERVER_PORT) || ports.includes(DHCP_CLIENT_PORT) ? "dhcp" : ports.includes(DNS_SERVER_PORT) ? "dns" : "other";
        const message = payload.payload;
        if (!uplink && message.kind === "dns" && message.response) for (const answer of message.answers) entry.hosts.set(answer.address, siteOf(answer.name).category);
      } else if (payload.kind === "tcp") {
        const message = payload.payload;
        if (uplink && message?.kind === "http" && message.type === "request") entry.hosts.set(remote, siteOf(message.host).category);
        category = entry.hosts.get(remote) ?? "other";
      }
    }
    entry.traffic.set(category, (entry.traffic.get(category) ?? 0) + frameBytes(frame));
    this.dirtyDevices.add(device.id);
  }

  /**
   * Politique de groupe : une requête web vers une catégorie bloquée est
   * arrêtée par le point d'accès, qui renvoie au client une page de blocage
   * (ou une réinitialisation en HTTPS, contenu illisible) et réinitialise la
   * connexion côté serveur, comme le pare-feu (phase 10).
   */
  private blockedByPolicy(device: RuntimeDevice, port: RuntimePort, ssid: RuntimeSsid, frame: EthernetFrame, exchange: string | null): boolean {
    const policy = ssid.policy;
    if (!policy || policy.blockedCategories.length === 0 || frame.payload.kind !== "ipv4") return false;
    const packet = frame.payload;
    const segment = packet.payload;
    if (segment.kind !== "tcp" || segment.payload?.kind !== "http" || segment.payload.type !== "request") return false;
    const request = segment.payload;
    const category = siteOf(request.host).category;
    if (!policy.blockedCategories.includes(category)) return false;
    const readable = !request.encrypted;
    this.emit("wifi.policy-blocked", { ssid: ssid.name, policy: policy.name, host: request.host, category, action: readable ? "page" : "reset", encrypted: request.encrypted }, { device, port, exchange, pdu: frame });
    const page: HttpResponse = { kind: "http", type: "response", status: 403, file: null, bytes: BLOCK_PAGE_BYTES, encrypted: request.encrypted, block: { device: device.name, reason: "category", detail: category } };
    const flags = (rst: boolean) => ({ syn: false, ack: true, rst, fin: false });
    const toClient: EthernetFrame = {
      kind: "ethernet",
      source: frame.destination,
      destination: frame.source,
      payload: { kind: "ipv4", source: packet.destination, destination: packet.source, ttl: 64, identification: 0, payload: { kind: "tcp", sourcePort: segment.destinationPort, destinationPort: segment.sourcePort, sequence: 0, acknowledgment: 0, flags: flags(!readable), payload: readable ? page : null } },
    };
    const toServer: EthernetFrame = {
      kind: "ethernet",
      source: frame.source,
      destination: frame.destination,
      payload: { kind: "ipv4", source: packet.source, destination: packet.destination, ttl: 64, identification: 0, payload: { kind: "tcp", sourcePort: segment.sourcePort, destinationPort: segment.destinationPort, sequence: 0, acknowledgment: 0, flags: flags(true), payload: null } },
    };
    this.toWireless(device, port, toClient, exchange);
    this.switchFrame(device, port, toServer, exchange, ssid.vlan);
    return true;
  }

  /** Politique de groupe du SSID d'un client. */
  private clientPolicy(device: RuntimeDevice, entry: ApClient): RuntimeSsid["policy"] {
    const port = device.portById.get(entry.portId);
    return port ? (this.ssidOfPort(port)?.policy ?? null) : null;
  }

  private wifiView(device: RuntimeDevice): WifiClientView | null {
    if (!this.wirelessPort(device)) return null;
    const state = this.wifiClients.get(device.id);
    if (!state) return { status: "idle", ssid: null, apId: null, apName: null, bssid: null, security: null, vlan: null, identity: null, portal: "none", reason: null, policy: null, rateLimitMbps: null };
    const associated = state.status === "associated";
    const ap = state.apId === null ? undefined : this.network.devices.get(state.apId);
    return {
      status: state.status,
      ssid: state.ssid,
      apId: state.apId,
      apName: ap?.name ?? null,
      bssid: associated && ap ? (this.ssidPort(ap, state.ssid)?.port.mac ?? null) : null,
      security: state.security,
      vlan: associated ? state.vlan : null,
      identity: state.identity,
      portal: associated ? state.portal : "none",
      reason: state.reason,
      policy: associated ? (state.policy?.name ?? null) : null,
      rateLimitMbps: associated ? (state.policy?.rateLimitMbps ?? null) : null,
    };
  }

  private accessPointView(device: RuntimeDevice): AccessPointView | null {
    if (device.kind !== "ap") return null;
    const clients = [...(this.apClients.get(device.id)?.values() ?? [])].sort((a, b) => (a.mac < b.mac ? -1 : a.mac > b.mac ? 1 : 0));
    return {
      ssids: (this.cloudSsids.get(device.id) ?? []).map((ssid, index) => {
        const portId = ssidPortId(index);
        return {
          name: ssid.name,
          security: ssid.security,
          vlan: ssid.vlan,
          captivePortal: ssid.captivePortal,
          portId,
          bssid: device.portById.get(portId)?.mac ?? "",
          clients: clients.filter((entry) => entry.portId === portId).length,
        };
      }),
      clients: clients.map((entry) => ({
        deviceId: entry.deviceId,
        deviceName: this.network.devices.get(entry.deviceId)?.name ?? entry.deviceId,
        mac: entry.mac,
        address: entry.address,
        ssid: entry.ssid,
        identity: entry.identity,
        portal: entry.portal,
        since: entry.since,
        policy: this.clientPolicy(device, entry)?.name ?? null,
        rateLimitMbps: this.clientPolicy(device, entry)?.rateLimitMbps ?? null,
        traffic: trafficOf(entry),
      })),
    };
  }

  // ------------------------------------------------------------ Haute disponibilité (v24)

  private haRole(device: RuntimeDevice): HaState["role"] | null {
    return this.ha.get(device.id)?.role ?? null;
  }

  /** Adresse virtuelle tenue par ce pare-feu (membre actif) sur ce port, ou sur n'importe quel port. */
  private haVirtual(device: RuntimeDevice, portId: string | null, value: number): { readonly mac: MacAddress; readonly address: string } | null {
    if (this.haRole(device) !== "active") return null;
    return device.firewall?.ha?.virtual.find((item) => item.value === value >>> 0 && (portId === null || item.portId === portId)) ?? null;
  }

  private haVirtualPort(device: RuntimeDevice, value: number): string | null {
    return this.haVirtual(device, null, value) ? (device.firewall?.ha?.virtual.find((item) => item.value === value >>> 0)?.portId ?? null) : null;
  }

  /** Priorité effective : 0 si une interface surveillée est inactive. */
  private haEffective(device: RuntimeDevice): { readonly priority: number; readonly down: string | null } {
    const config = device.firewall?.ha;
    if (!config) return { priority: 0, down: null };
    const down = config.monitored.find((portId) => {
      const port = device.portById.get(portId);
      return !port || !this.isUp(port);
    });
    return { priority: down === undefined ? config.priority : 0, down: down ?? null };
  }

  private onHaTick(deviceId: string): void {
    const device = this.device(deviceId);
    const config = device.firewall?.ha;
    const state = this.ha.get(deviceId);
    if (!config || !state) return;
    if (state.peer && this.clock - state.peer.lastSeen > fromSeconds(HA_DEAD_SECONDS)) {
      this.emit("ha.peer-lost", { lastSeen: state.peer.lastSeen, dead: HA_DEAD_SECONDS }, { device });
      state.peer = null;
    }
    const effective = this.haEffective(device);
    if (effective.priority !== state.effective) {
      this.emit("ha.priority", { priority: config.priority, effective: effective.priority, interface: effective.down }, { device });
      state.effective = effective.priority;
    }
    // Seul au démarrage : on attend une seconde un éventuel battement du pair avant de se déclarer actif.
    const wasActive = state.role === "active";
    if (state.role !== "init" || state.peer || this.clock >= fromSeconds(HA_INTERVAL_SECONDS)) this.haElect(device, state);
    // Un membre qui vient de perdre la main transmet une dernière fois ses sessions au nouvel actif.
    this.sendHeartbeat(device, state, wasActive);
    this.schedule(this.clock + fromSeconds(HA_INTERVAL_SECONDS), { type: "ha-tick", deviceId }, true);
  }

  /** Élection : actif sans pair vivant, ou avec la plus haute priorité effective ; à égalité, le plus petit numéro de départage. */
  private haElect(device: RuntimeDevice, state: HaState): void {
    const config = device.firewall?.ha;
    const port = config ? device.portById.get(config.heartbeat) : undefined;
    if (!config || !port) return;
    const peer = state.peer;
    const mine = state.effective;
    const active = !peer || mine > peer.priority || (mine === peer.priority && port.mac < peer.serial);
    const role = active ? "active" : "passive";
    if (role === state.role) return;
    const reason = !peer ? (state.role === "init" ? "alone" : "peer-lost") : active ? "higher" : "lower";
    this.emit("ha.role", { from: state.role, to: role, reason, priority: mine, peerPriority: peer?.priority ?? null }, { device });
    state.role = role;
    this.dirtyDevices.add(device.id);
    if (role !== "active") return;
    // Nouveau membre actif : sessions recopiées réarmées, ARP gratuit pour chaque adresse virtuelle (les switches apprennent son port).
    const firewall = this.firewallState(device.id);
    for (const [key, session] of firewall.sessions) this.armFirewallExpiry(device, key, session);
    for (const item of config.virtual) {
      const out = device.portById.get(item.portId);
      if (!out || !this.isUp(out)) continue;
      const frame: EthernetFrame = {
        kind: "ethernet",
        source: item.mac,
        destination: BROADCAST_MAC,
        payload: { kind: "arp", operation: "request", senderMac: item.mac, senderIp: item.address, targetMac: ZERO_MAC, targetIp: item.address },
      };
      this.emit("ha.gratuitous-arp", { address: item.address, mac: item.mac }, { device, port: out, pdu: frame.payload });
      this.transmit(device, out, frame, null);
    }
  }

  private sendHeartbeat(device: RuntimeDevice, state: HaState, wasActive = false): void {
    const config = device.firewall?.ha;
    const port = config ? device.portById.get(config.heartbeat) : undefined;
    if (!config || !port || !this.isUp(port)) return;
    const sessions = state.role === "active" || wasActive ? [...this.firewallState(device.id).sessions.values()].map(sessionRecord) : null;
    const message: HaHeartbeat = { kind: "ha", group: config.group, priority: state.effective, role: state.role, serial: port.mac, sessions };
    this.emit("ha.heartbeat-sent", { priority: state.effective, role: state.role, sessions: sessions?.length ?? null }, { device, port, pdu: message });
    this.broadcastUdp(device, port, port.ipv4?.address ?? UNSPECIFIED_ADDRESS, HA_PORT, HA_PORT, message, null);
  }

  /** Battement du pair reçu sur l'interface dédiée : pair vivant, sessions recopiées par un membre non actif, nouvelle élection. */
  private onHaHeartbeat(device: RuntimeDevice, port: RuntimePort, message: HaHeartbeat, exchange: string | null): boolean {
    const config = device.firewall?.ha;
    const state = this.ha.get(device.id);
    if (!config || !state || port.portId !== config.heartbeat || message.group !== config.group || message.serial === port.mac) return false;
    state.peer = { priority: message.priority, role: message.role, serial: message.serial, lastSeen: this.clock };
    this.emit("ha.heartbeat-received", { priority: message.priority, role: message.role, sessions: message.sessions?.length ?? null }, { device, port, exchange, pdu: message });
    if (state.role !== "active" && message.sessions) this.haSync(device, state, message.sessions);
    this.haElect(device, state);
    this.dirtyDevices.add(device.id);
    return true;
  }

  /** Table des sessions remplacée par celle de l'actif (sans temporisation tant que ce membre n'est pas actif). */
  private haSync(device: RuntimeDevice, state: HaState, records: readonly HaSessionRecord[]): void {
    const firewall = this.firewallState(device.id);
    const policies = device.firewall?.policies ?? [];
    firewall.sessions.clear();
    firewall.replies.clear();
    for (const record of records) {
      const key = tupleKey(record.protocol, record.source, record.sourcePort, record.destination, record.destinationPort);
      const profile = policies.find((policy) => policy.id === record.policyId)?.profile ?? null;
      firewall.sessions.set(key, { ...record, profile, expiresAt: 0, generation: 0 });
      firewall.replies.set(tupleKey(record.protocol, record.natDestination, record.natDestinationPort, record.natSource, record.natSourcePort), key);
      firewall.nextSession = Math.max(firewall.nextSession, record.id + 1);
    }
    state.synced = records.length;
  }

  // ------------------------------------------------------------ Accès distant : client VPN d'un PC

  private vpnConnect(device: RuntimeDevice, gateway: string, keyId: string): void {
    const previous = this.vpnClients.get(device.id);
    if (previous?.status === "up") this.sendClientDelete(device, previous);
    const client: VpnClientState = {
      gateway,
      keyId,
      status: "connecting",
      reason: null,
      address: null,
      networks: [],
      inboundSpi: null,
      outboundSpi: null,
      sendSequence: 0,
      messageId: previous?.messageId ?? 0,
      dpdPending: false,
      dpdMisses: 0,
      packetsOut: 0,
      packetsIn: 0,
      generation: (previous?.generation ?? 0) + 1,
    };
    this.vpnClients.set(device.id, client);
    this.emit("command.vpn-connect", { gateway }, { device });
    this.sendClientInit(device, client);
    this.schedule(this.clock + fromSeconds(VPN_TICK_SECONDS), { type: "vpn-client-tick", deviceId: device.id, generation: client.generation }, true);
  }

  private sendClientInit(device: RuntimeDevice, client: VpnClientState): void {
    client.status = "connecting";
    client.inboundSpi = this.newSpi();
    client.messageId += 1;
    this.dirtyDevices.add(device.id);
    this.sendIke(device, null, client.gateway, null, { ...ikeBase, type: "init", messageId: client.messageId, keyId: client.keyId, spi: client.inboundSpi, configRequest: true }, null, true);
  }

  private sendClientDelete(device: RuntimeDevice, client: VpnClientState): void {
    client.messageId += 1;
    this.sendIke(device, null, client.gateway, null, { ...ikeBase, type: "delete", messageId: client.messageId, spi: client.inboundSpi }, null, true);
  }

  private vpnDisconnect(device: RuntimeDevice): void {
    const client = this.vpnClients.get(device.id);
    if (!client) return;
    this.emit("command.vpn-disconnect", { gateway: client.gateway }, { device });
    if (client.status === "up") this.sendClientDelete(device, client);
    this.closeVpnClient(device, client, "local");
  }

  private closeVpnClient(device: RuntimeDevice, client: VpnClientState, reason: "dpd" | "local"): void {
    client.status = "down";
    client.reason = reason;
    client.inboundSpi = null;
    client.outboundSpi = null;
    client.generation += 1;
    this.emit("vpn.client-down", { gateway: client.gateway, address: client.address, reason }, { device });
    this.dirtyDevices.add(device.id);
  }

  /** Contrôle du client toutes les 5 s : vivacité d'une connexion établie, nouvelle demande d'une connexion sans réponse. */
  private onVpnClientTick(deviceId: string, generation: number): void {
    const client = this.vpnClients.get(deviceId);
    if (client?.generation !== generation) return;
    const device = this.device(deviceId);
    if (client.status === "up") {
      if (client.dpdPending) {
        client.dpdMisses += 1;
        this.emit("vpn.dpd-missed", { tunnel: null, peer: client.gateway, misses: client.dpdMisses, limit: VPN_DPD_MISSES, remote: true, address: client.address }, { device });
        if (client.dpdMisses >= VPN_DPD_MISSES) {
          this.closeVpnClient(device, client, "dpd");
          return;
        }
      }
      client.dpdPending = true;
      client.messageId += 1;
      this.sendIke(device, null, client.gateway, null, { ...ikeBase, type: "dpd", messageId: client.messageId }, null, true);
    } else if (client.status === "connecting") {
      this.sendClientInit(device, client);
    } else {
      return;
    }
    this.schedule(this.clock + fromSeconds(VPN_TICK_SECONDS), { type: "vpn-client-tick", deviceId, generation }, true);
  }

  /** Message IKE reçu par un PC : réponse de la passerelle de son client VPN. */
  private onClientIke(device: RuntimeDevice, port: RuntimePort | null, packet: Ipv4Packet, message: IkeMessage, exchange: string | null): void {
    const client = this.vpnClients.get(device.id);
    this.emit("vpn.ike-received", { tunnel: null, type: message.type, from: packet.source, reason: message.reason, remote: true }, { device, port: port ?? undefined, exchange, pdu: message });
    if (client?.gateway !== packet.source) return;
    this.dirtyDevices.add(device.id);
    switch (message.type) {
      case "accept":
        if (client.status !== "connecting" || message.messageId !== client.messageId || message.assignedAddress === null) return;
        client.status = "up";
        client.reason = null;
        client.address = message.assignedAddress;
        client.networks = parseNetworkTexts(message.remoteNetworks);
        client.outboundSpi = message.spi;
        client.sendSequence = 0;
        client.dpdPending = false;
        client.dpdMisses = 0;
        this.emit("vpn.client-up", { gateway: client.gateway, address: client.address, networks: client.networks.map((item) => item.text).join(", "), inboundSpi: client.inboundSpi, outboundSpi: client.outboundSpi }, { device, exchange });
        return;
      case "reject":
        if (client.status !== "connecting") return;
        client.status = "failed";
        client.reason = message.reason;
        client.inboundSpi = null;
        client.generation += 1;
        this.emit("vpn.client-rejected", { gateway: client.gateway, reason: message.reason }, { device, exchange });
        return;
      case "dpd":
        if (client.status === "up") {
          this.sendIke(device, null, client.gateway, packet.destination, { ...ikeBase, type: "dpd-ack", messageId: message.messageId }, exchange, true);
        }
        return;
      case "dpd-ack":
        if (client.status === "up") {
          client.dpdPending = false;
          client.dpdMisses = 0;
        }
        return;
      default:
        return;
    }
  }

  // ------------------------------------------------------------ Accès distant : pare-feu

  private remoteClientByPeer(deviceId: string, peer: string): RemoteClientState | undefined {
    return [...(this.remoteClients.get(deviceId)?.values() ?? [])].find((client) => client.peer === peer);
  }

  /** Demande d'un poste distant : identifiant de clé, adresse de la plage (la même pour un poste déjà connecté), réseaux accessibles. */
  private onRemoteIke(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, message: IkeMessage, exchange: string | null): void {
    const remote = device.firewall?.remoteAccess;
    if (!remote) return;
    this.emit("vpn.ike-received", { tunnel: null, type: message.type, from: packet.source, reason: message.reason, remote: true }, { device, port, exchange, pdu: message });
    this.dirtyDevices.add(device.id);
    let clients = this.remoteClients.get(device.id);
    if (!clients) {
      clients = new Map();
      this.remoteClients.set(device.id, clients);
    }
    const existing = this.remoteClientByPeer(device.id, packet.source);
    const reply = (fields: Partial<IkeMessage> & Pick<IkeMessage, "type">) => {
      this.sendIke(device, null, packet.source, packet.destination, { ...ikeBase, messageId: message.messageId, ...fields }, exchange, true);
    };
    switch (message.type) {
      case "init": {
        let reason: IkeRejectReason | null = message.keyId === remote.keyId ? null : "auth";
        let address = existing?.address ?? null;
        if (reason === null && address === null) {
          for (let value = remote.start; value <= remote.end && address === null; value += 1) {
            const candidate = formatIpv4(value);
            if (!clients.has(candidate) && !this.ownsAddress(device, value)) address = candidate;
          }
          if (address === null) reason = "no-address";
        }
        if (reason !== null || address === null) {
          this.emit("vpn.refused", { tunnel: null, peer: packet.source, reason: reason ?? "no-address", remote: true }, { device, port, exchange });
          reply({ type: "reject", reason: reason ?? "no-address" });
          return;
        }
        const client: RemoteClientState = { address, peer: packet.source, inboundSpi: this.newSpi(), outboundSpi: message.spi, sendSequence: 0, messageId: 0, dpdPending: false, dpdMisses: 0, packetsOut: 0, packetsIn: 0 };
        clients.set(address, client);
        this.emit("vpn.client-assigned", { address, peer: packet.source, inboundSpi: client.inboundSpi, outboundSpi: client.outboundSpi }, { device, port, exchange });
        reply({ type: "accept", spi: client.inboundSpi, assignedAddress: address, remoteNetworks: remote.networks.map((item) => item.text) });
        return;
      }
      case "dpd":
        if (existing) reply({ type: "dpd-ack" });
        return;
      case "dpd-ack":
        if (existing) {
          existing.dpdPending = false;
          existing.dpdMisses = 0;
        }
        return;
      case "delete":
        if (existing) {
          clients.delete(existing.address);
          this.emit("vpn.client-removed", { address: existing.address, peer: existing.peer, reason: "delete" }, { device, port, exchange });
        }
        return;
      default:
        return;
    }
  }

  /** Message IKE reçu par le pare-feu (UDP 500 vers l'une de ses adresses). */
  private onIke(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, message: IkeMessage, exchange: string | null): void {
    const tunnel = device.firewall?.tunnels.find((item) => item.peer === packet.source) ?? null;
    if (!tunnel && device.firewall?.remoteAccess && (message.configRequest || this.remoteClientByPeer(device.id, packet.source))) {
      this.onRemoteIke(device, port, packet, message, exchange);
      return;
    }
    const state = tunnel ? this.tunnelState(device.id, tunnel.name) : undefined;
    this.emit("vpn.ike-received", { tunnel: tunnel?.name ?? null, type: message.type, from: packet.source, reason: message.reason }, { device, port, exchange, pdu: message });
    this.dirtyDevices.add(device.id);
    const reply = (fields: Partial<IkeMessage> & Pick<IkeMessage, "type">) => {
      this.sendIke(device, tunnel, packet.source, packet.destination, { ...ikeBase, messageId: message.messageId, ...fields }, exchange);
    };
    switch (message.type) {
      case "init": {
        const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((item) => b.includes(item));
        const reason: IkeRejectReason | null = !tunnel || !state
          ? "no-tunnel"
          : message.keyId !== tunnel.keyId
            ? "auth"
            : !sameSet(message.localNetworks, tunnel.remote.map((item) => item.text)) || !sameSet(message.remoteNetworks, tunnel.local.map((item) => item.text))
              ? "selectors"
              : null;
        if (reason !== null || !tunnel || !state) {
          this.emit("vpn.refused", { tunnel: tunnel?.name ?? null, peer: packet.source, reason: reason ?? "no-tunnel" }, { device, port, exchange });
          if (state) {
            state.status = "failed";
            state.reason = reason;
          }
          reply({ type: "reject", reason: reason ?? "no-tunnel" });
          return;
        }
        state.status = "up";
        state.reason = null;
        state.inboundSpi = this.newSpi();
        state.outboundSpi = message.spi;
        state.sendSequence = 0;
        state.dpdPending = false;
        state.dpdMisses = 0;
        this.emit("vpn.tunnel-up", { tunnel: tunnel.name, peer: tunnel.peer, inboundSpi: state.inboundSpi, outboundSpi: state.outboundSpi, role: "responder" }, { device, port, exchange });
        reply({ type: "accept", spi: state.inboundSpi, localNetworks: tunnel.local.map((item) => item.text), remoteNetworks: tunnel.remote.map((item) => item.text) });
        return;
      }
      case "accept":
        if (!tunnel || state?.status !== "connecting" || message.messageId !== state.messageId) return;
        state.status = "up";
        state.reason = null;
        state.outboundSpi = message.spi;
        state.sendSequence = 0;
        state.dpdPending = false;
        state.dpdMisses = 0;
        this.emit("vpn.tunnel-up", { tunnel: tunnel.name, peer: tunnel.peer, inboundSpi: state.inboundSpi, outboundSpi: state.outboundSpi, role: "initiator" }, { device, port, exchange });
        return;
      case "reject":
        if (!tunnel || state?.status !== "connecting") return;
        state.status = "failed";
        state.reason = message.reason;
        state.inboundSpi = null;
        this.emit("vpn.rejected", { tunnel: tunnel.name, peer: tunnel.peer, reason: message.reason }, { device, port, exchange });
        return;
      case "dpd":
        // Un pair qui ne connaît plus le tunnel ne répond pas : l'autre extrémité finira par le déclarer mort.
        if (state?.status === "up") reply({ type: "dpd-ack" });
        return;
      case "dpd-ack":
        if (state?.status === "up") {
          state.dpdPending = false;
          state.dpdMisses = 0;
        }
        return;
    }
  }

  private closeTunnel(device: RuntimeDevice, tunnel: RuntimeTunnel, state: TunnelState, reason: "dpd"): void {
    state.status = "down";
    state.reason = reason;
    state.inboundSpi = null;
    state.outboundSpi = null;
    state.dpdPending = false;
    state.dpdMisses = 0;
    this.emit("vpn.tunnel-down", { tunnel: tunnel.name, peer: tunnel.peer, reason }, { device });
    this.dirtyDevices.add(device.id);
  }

  /** Encapsulation ESP d'un paquet routé vers un tunnel, puis émission vers le pair comme un paquet du pare-feu. */
  private vpnSend(device: RuntimeDevice, tunnelName: string, inner: Ipv4Packet, exchange: string | null): void {
    if (tunnelName === CLIENT_TUNNEL) {
      const client = this.vpnClients.get(device.id);
      if (client?.status !== "up" || client.outboundSpi === null) return;
      client.sendSequence += 1;
      client.packetsOut += 1;
      this.dirtyDevices.add(device.id);
      const esp: EspPacket = { kind: "esp", spi: client.outboundSpi, sequence: client.sendSequence, inner };
      this.emit("vpn.encapsulated", { tunnel: null, peer: client.gateway, spi: esp.spi, sequence: esp.sequence, source: inner.source, destination: inner.destination, remote: true }, { device, exchange, pdu: esp });
      this.sendLocal(device, { source: null, destination: client.gateway, ttl: this.initialTtl(device), payload: esp }, { kind: "local" }, exchange, false);
      return;
    }
    if (tunnelName.startsWith(REMOTE_TUNNEL_PREFIX)) {
      const remote = device.firewall?.remoteAccess;
      const record = this.remoteClients.get(device.id)?.get(tunnelName.slice(REMOTE_TUNNEL_PREFIX.length));
      if (!remote || !record || record.outboundSpi === null) return;
      record.sendSequence += 1;
      record.packetsOut += 1;
      this.dirtyDevices.add(device.id);
      const esp: EspPacket = { kind: "esp", spi: record.outboundSpi, sequence: record.sendSequence, inner };
      this.emit("vpn.encapsulated", { tunnel: null, peer: record.peer, address: record.address, spi: esp.spi, sequence: esp.sequence, source: inner.source, destination: inner.destination, remote: true }, { device, exchange, pdu: esp });
      const from = device.portById.get(remote.portId)?.ipv4?.address ?? null;
      this.sendLocal(device, { source: from, destination: record.peer, ttl: this.initialTtl(device), payload: esp }, { kind: "local" }, exchange, false);
      return;
    }
    const tunnel = device.firewall?.tunnels.find((item) => item.name === tunnelName);
    const state = this.tunnelState(device.id, tunnelName);
    if (!tunnel || state?.status !== "up" || state.outboundSpi === null) {
      this.emit("vpn.no-tunnel", { tunnel: tunnelName, destination: inner.destination, status: state?.status ?? "down" }, { device, exchange, pdu: inner });
      return;
    }
    state.sendSequence += 1;
    state.packetsOut += 1;
    this.dirtyDevices.add(device.id);
    const esp: EspPacket = { kind: "esp", spi: state.outboundSpi, sequence: state.sendSequence, inner };
    this.emit("vpn.encapsulated", { tunnel: tunnelName, peer: tunnel.peer, spi: esp.spi, sequence: esp.sequence, source: inner.source, destination: inner.destination }, { device, exchange, pdu: esp });
    const from = device.portById.get(tunnel.portId)?.ipv4?.address ?? null;
    this.sendLocal(device, { source: from, destination: tunnel.peer, ttl: this.initialTtl(device), payload: esp }, { kind: "local" }, exchange, false);
  }

  /** Paquet ESP reçu : SA retrouvée par son SPI, sélecteurs vérifiés, puis paquet intérieur traité comme venant de la zone VPN. */
  private onEsp(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, esp: EspPacket, exchange: string | null): void {
    const remote = device.firewall?.remoteAccess;
    const record = [...(this.remoteClients.get(device.id)?.values() ?? [])].find((item) => item.inboundSpi === esp.spi);
    if (remote && record) {
      const destination = (parseIpv4(esp.inner.destination) ?? 0) >>> 0;
      if (esp.inner.source !== record.address || !inNetworks(remote.networks, destination)) {
        this.emit("vpn.esp-dropped", { spi: esp.spi, from: packet.source, reason: "selectors", source: esp.inner.source, destination: esp.inner.destination }, { device, port, exchange, pdu: esp });
        return;
      }
      record.packetsIn += 1;
      this.dirtyDevices.add(device.id);
      this.emit("vpn.decapsulated", { tunnel: null, address: record.address, spi: esp.spi, sequence: esp.sequence, source: esp.inner.source, destination: esp.inner.destination, remote: true }, { device, port, exchange, pdu: esp.inner });
      this.firewallReceive(device, port, esp.inner, exchange, true);
      return;
    }
    const tunnel = device.firewall?.tunnels.find((item) => this.tunnelState(device.id, item.name)?.inboundSpi === esp.spi && this.tunnelState(device.id, item.name)?.status === "up");
    const state = tunnel ? this.tunnelState(device.id, tunnel.name) : undefined;
    if (!tunnel || !state) {
      this.emit("vpn.esp-dropped", { spi: esp.spi, from: packet.source, reason: "unknown-spi" }, { device, port, exchange, pdu: esp });
      return;
    }
    const inside = (list: RuntimeTunnel["local"], address: string) => {
      const value = (parseIpv4(address) ?? 0) >>> 0;
      return list.some((network) => networkAddress(value, network.prefixLength) >>> 0 === network.network);
    };
    if (!inside(tunnel.remote, esp.inner.source) || !inside(tunnel.local, esp.inner.destination)) {
      this.emit("vpn.esp-dropped", { spi: esp.spi, from: packet.source, reason: "selectors", source: esp.inner.source, destination: esp.inner.destination }, { device, port, exchange, pdu: esp });
      return;
    }
    state.packetsIn += 1;
    this.dirtyDevices.add(device.id);
    this.emit("vpn.decapsulated", { tunnel: tunnel.name, spi: esp.spi, sequence: esp.sequence, source: esp.inner.source, destination: esp.inner.destination }, { device, port, exchange, pdu: esp.inner });
    this.firewallReceive(device, port, esp.inner, exchange, true);
  }

  /** Route par défaut SD-WAN : vers la passerelle du membre actif, sur son interface. */
  private sdwanRoutes(device: RuntimeDevice): Route[] {
    const state = this.sdwan.get(device.id);
    const member = state?.members.find((item) => item.portId === state.active);
    const port = member ? device.portById.get(member.portId) : undefined;
    const gateway = member ? parseIpv4(member.gateway) : null;
    if (!member || !port || gateway === null) return [];
    const up = this.isUp(port);
    return [{ kind: "sdwan", destination: 0, prefixLength: 0, nextHop: gateway, port, active: up, reason: up ? null : "interface-down", metric: member.priority }];
  }

  /** Sondes SD-WAN : un écho ICMP par membre, émis par son interface vers la cible (ou sa passerelle), sans la table de routage. */
  private onSdwanProbe(deviceId: string): void {
    const device = this.device(deviceId);
    const config = device.firewall?.sdwan;
    const state = this.sdwan.get(deviceId);
    if (!config || !state) return;
    for (const member of state.members) {
      const port = device.portById.get(member.portId);
      const gateway = parseIpv4(member.gateway);
      if (!port?.ipv4 || gateway === null) continue;
      member.sequence += 1;
      member.pending = { sequence: member.sequence, sentAt: this.clock };
      const target = config.target ?? member.gateway;
      const targetValue = parseIpv4(target) ?? gateway;
      const state = this.state(device.id);
      const identification = state.nextIdentification;
      state.nextIdentification = (state.nextIdentification + 1) & 0xffff;
      const exchange = `sdwan-${deviceId}-${member.portId}#${String(member.sequence)}`;
      const packet: Ipv4Packet = {
        kind: "ipv4",
        source: port.ipv4.address,
        destination: target,
        ttl: this.initialTtl(device),
        identification,
        payload: { kind: "icmp", type: "echo-request", identifier: member.identifier, sequence: member.sequence, dataLength: PING_DEFAULTS.dataLength },
      };
      // Sonde forcée sur l'interface du membre : cible directe si elle est sur son réseau, sinon via sa passerelle.
      // Interface coupée : rien ne part, la sonde sera comptée perdue à l'expiration.
      if (this.isUp(port)) {
        this.emit("sdwan.probe-sent", { interface: member.portId, target, sequence: member.sequence }, { device, port, exchange, pdu: packet });
        const direct = networkAddress(targetValue, port.ipv4.prefixLength) === port.ipv4.network;
        this.resolveAndSend(device, port, direct ? targetValue : gateway, packet, { kind: "local" }, exchange);
      }
      this.schedule(this.clock + fromSeconds(config.intervalSeconds), { type: "sdwan-timeout", deviceId, portId: member.portId, sequence: member.sequence }, true);
    }
    this.schedule(this.clock + fromSeconds(config.intervalSeconds), { type: "sdwan-probe", deviceId }, true);
  }

  /** Réponse à une sonde : réussite comptée ; vrai si l'écho appartient bien à une sonde en attente. */
  private sdwanReply(device: RuntimeDevice, packet: Ipv4Packet, identifier: number, sequence: number, exchange: string | null): boolean {
    const state = this.sdwan.get(device.id);
    const config = device.firewall?.sdwan;
    const member = state?.members.find((item) => item.identifier === identifier);
    if (!state || !config || !member) return false;
    if (member.pending?.sequence !== sequence) return true;
    member.lastRtt = this.clock - member.pending.sentAt;
    member.pending = null;
    member.failures = 0;
    member.successes += 1;
    this.emit("sdwan.probe-reply", { interface: member.portId, from: packet.source, rtt: member.lastRtt, successes: member.successes }, { device, exchange, pdu: packet });
    if (member.state === "down" && member.successes >= config.recoveries) {
      member.state = "up";
      this.emit("sdwan.member-up", { interface: member.portId, successes: member.successes }, { device });
      this.updateSdwanActive(device, state);
    }
    this.dirtyDevices.add(device.id);
    return true;
  }

  private onSdwanTimeout(deviceId: string, portId: string, sequence: number): void {
    const state = this.sdwan.get(deviceId);
    const device = this.device(deviceId);
    const config = device.firewall?.sdwan;
    const member = state?.members.find((item) => item.portId === portId);
    if (!state || !config || member?.pending?.sequence !== sequence) return;
    member.pending = null;
    member.successes = 0;
    member.failures += 1;
    this.emit("sdwan.probe-lost", { interface: portId, sequence, failures: member.failures }, { device });
    if (member.state === "up" && member.failures >= config.failures) {
      member.state = "down";
      this.emit("sdwan.member-down", { interface: portId, failures: member.failures }, { device });
      this.updateSdwanActive(device, state);
    }
    this.dirtyDevices.add(deviceId);
  }

  private updateSdwanActive(device: RuntimeDevice, state: SdwanState): void {
    const next = bestSdwanMember(state);
    if (next === state.active) return;
    // Choix NetForge : les sessions traduites vers l'adresse de l'ancien membre ne peuvent plus recevoir
    // de réponse ; elles sont supprimées pour que le paquet suivant soit réévalué et sorte par le nouveau lien.
    const previous = state.active === null ? undefined : device.portById.get(state.active)?.ipv4?.address;
    const firewall = this.firewalls.get(device.id);
    let flushed = 0;
    if (previous !== undefined && firewall) {
      for (const [key, session] of [...firewall.sessions]) {
        if (session.natSource !== previous) continue;
        firewall.sessions.delete(key);
        firewall.replies.delete(tupleKey(session.protocol, session.natDestination, session.natDestinationPort, session.natSource, session.natSourcePort));
        flushed += 1;
      }
    }
    this.emit("sdwan.switch", { from: state.active, to: next, flushed }, { device });
    state.active = next;
    this.dirtyDevices.add(device.id);
  }

  /** Routes RIP apprises et utilisables (métrique inférieure à 16) ; un réseau local reste une route connectée. */
  private ripRoutes(device: RuntimeDevice): Route[] {
    const state = this.rip.get(device.id);
    if (!state) return [];
    const routes: Route[] = [];
    for (const entry of state.routes.values()) {
      if (entry.nextHop === null || entry.metric >= RIP_INFINITY) continue;
      const port = device.portById.get(entry.portId) ?? null;
      const up = port !== null && this.isUp(port);
      routes.push({
        kind: "rip",
        destination: entry.destination,
        prefixLength: entry.prefixLength,
        nextHop: entry.nextHop,
        port,
        active: up,
        reason: up ? null : "interface-down",
        metric: entry.metric,
      });
    }
    return routes;
  }

  private ownsAddress(device: RuntimeDevice, value: number): boolean {
    return device.ports.some((port) => port.ipv4?.value === value) || this.haVirtual(device, null, value) !== null;
  }

  private latency(device: RuntimeDevice): SimTime {
    const { switchLatency, routerLatency, hostLatency } = this.parameters;
    return isBridge(device.kind) ? switchLatency : isForwarding(device.kind) ? routerLatency : hostLatency;
  }

  private arpLifetime(device: RuntimeDevice): SimTime {
    return isForwarding(device.kind) ? this.parameters.routerArpLifetime : this.parameters.hostArpLifetime;
  }

  private initialTtl(device: RuntimeDevice): number {
    return isForwarding(device.kind) ? this.parameters.routerInitialTtl : this.parameters.hostInitialTtl;
  }

  private invalidDestination(device: RuntimeDevice, destination: string): string | null {
    const value = parseIpv4(destination);
    if (value === null) return "format";
    if (value >>> 24 === 127) return null;
    const reason = unassignableReason({ address: destination, prefixLength: 32 });
    if (reason) return reason;
    // Adresse de diffusion de son propre réseau : pas d'écho diffusé dans cette version.
    const broadcast = device.ports.some((port) => port.ipv4 && port.ipv4.prefixLength <= 30 && port.ipv4.broadcast === value);
    return broadcast ? "broadcast-address" : null;
  }

  // ---------------------------------------------------------------- Commandes

  private applyCommand(command: SimCommand, sessionId: string | null): void {
    if (command.type === "set-link") {
      this.setLink(command.linkId, command.up);
      return;
    }
    if (command.type === "set-module") {
      this.setModule(command.deviceId, command.portId, command.module);
      return;
    }
    if (command.type === "clear-table") {
      this.clearTable(command.deviceId, command.table);
      return;
    }
    if (command.type === "traffic") {
      this.startTraffic(this.device(command.deviceId), command);
      return;
    }
    if (command.type === "phone") {
      const device = this.device(command.deviceId);
      if (command.action === "off-hook") this.offHook(device);
      else if (command.action === "on-hook") this.onHook(device);
      else this.dial(device, command.number ?? "");
      return;
    }
    if (command.type === "dhcp") {
      this.dhcpCommand(command.deviceId, command.action);
      return;
    }
    if (command.type === "vpn-connect") {
      this.vpnConnect(this.device(command.deviceId), command.gateway, command.keyId);
      return;
    }
    if (command.type === "vpn-disconnect") {
      this.vpnDisconnect(this.device(command.deviceId));
      return;
    }
    if (command.type === "wifi-connect") {
      this.wifiConnect(this.device(command.deviceId), command);
      return;
    }
    if (command.type === "wifi-disconnect") {
      this.wifiDisconnect(this.device(command.deviceId));
      return;
    }
    if (command.type === "wifi-accept") {
      this.wifiAccept(this.device(command.deviceId));
      return;
    }
    if (command.type === "nslookup") {
      const query = sessionId ? this.dnsQueries.get(sessionId) : undefined;
      if (!query) return;
      this.emit("command.nslookup", { name: query.name, server: query.server }, { device: this.device(query.deviceId), exchange: query.id });
      this.startQuery(query);
      return;
    }
    if (command.type === "connect" || command.type === "web") {
      const connection = sessionId ? this.connections.get(sessionId) : undefined;
      if (!connection) return;
      const device = this.device(connection.deviceId);
      if (command.type === "web") this.emit("command.web", { url: command.url, host: connection.destination, port: connection.port, encrypted: connection.request?.encrypted ?? false }, { device, exchange: connection.id });
      else this.emit("command.connect", { destination: connection.destination, protocol: connection.protocol, port: connection.port }, { device, exchange: connection.id });
      if (connection.address === null) {
        // Test par nom : la résolution précède la première émission.
        this.startQuery(this.newQuery(device, connection.destination, null, connection.id));
        return;
      }
      this.startConnection(connection);
      return;
    }
    const session = sessionId ? this.sessions.get(sessionId) : undefined;
    if (!session) return;
    const device = this.device(session.deviceId);
    session.identifier = this.drawIdentifier(session);
    session.started = true;
    this.emit(session.traceroute ? "traceroute.start" : session.ipv6 ? "ipv6.ping" : "command.ping", { destination: session.destination, count: session.count, identifier: session.identifier }, {
      device,
      exchange: session.id,
    });
    if (session.address === null) {
      // Ping par nom : la résolution précède le premier écho.
      this.startQuery(this.newQuery(device, session.destination, session.id));
      return;
    }
    this.sendEcho(session);
  }

  /**
   * Vide une table apprise. Les temporisations déjà programmées restent : à
   * leur échéance, elles ne trouvent plus d'entrée (ou une entrée réapprise
   * plus tard, dont l'échéance est alors recalculée).
   */
  private clearTable(deviceId: string, table: "arp" | "mac"): void {
    const device = this.device(deviceId);
    const state = this.state(deviceId);
    const target = table === "arp" ? state.arp : state.macTable;
    const count = target.size;
    target.clear();
    this.dirtyDevices.add(deviceId);
    this.emit(table === "arp" ? "command.clear-arp" : "command.clear-mac", { count }, { device });
  }

  /** Identifiant ICMP tiré du générateur à graine, unique parmi les pings actifs de l'équipement. */
  private drawIdentifier(session: PingSession): number {
    const taken = new Set(
      [...this.sessions.values()]
        .filter((other) => other.deviceId === session.deviceId && other.started && !other.done)
        .map((other) => other.identifier),
    );
    let identifier = this.prng.nextInt(0x10000);
    while (taken.has(identifier)) identifier = this.prng.nextInt(0x10000);
    return identifier;
  }

  // ---------------------------------------------------------------- Téléphonie analogique (v40)

  /** Validation d'une action sur un poste : crochet dans l'état attendu, tonalité reçue avant de composer. */
  private enqueuePhone(device: RuntimeDevice, command: Extract<SimCommand, { type: "phone" }>): CommandOutcome {
    if (device.kind !== "analog-phone" && device.kind !== "ip-phone") return reject("command.not-a-phone", { deviceId: device.id, deviceName: device.name });
    const state = this.phones.get(device.id);
    const hook = state?.hook ?? "on";
    if (command.action === "off-hook" && hook === "off") return reject("command.phone-off-hook", { deviceName: device.name });
    if (command.action !== "off-hook" && hook === "on") return reject("command.phone-on-hook", { deviceName: device.name });
    let normalized: SimCommand = { type: "phone", deviceId: device.id, action: command.action };
    if (command.action === "dial") {
      if (state?.tone !== "dial") return reject("command.phone-no-dial-tone", { deviceName: device.name });
      const number = dialedDigits(command.number ?? "");
      if (number === null) return reject("command.invalid-number", { value: (command.number ?? "").trim() });
      normalized = { type: "phone", deviceId: device.id, action: "dial", number };
    }
    this.schedule(this.clock, { type: "command", command: normalized, sessionId: null });
    this.log.push({ time: this.clock, command: normalized });
    return { ok: true, sessionId: null };
  }

  private phone(phoneId: string): PhoneState {
    let state = this.phones.get(phoneId);
    if (!state) {
      state = { hook: "on", tone: "none", ringing: false, call: null, dialed: null };
      this.phones.set(phoneId, state);
    }
    return state;
  }

  /** Vue du poste et de son central à transmettre. */
  private touchPhone(phoneId: string): void {
    this.dirtyDevices.add(phoneId);
    const exchangeId = this.network.telephony.phones.get(phoneId)?.line?.exchangeId;
    if (exchangeId !== undefined) this.dirtyDevices.add(exchangeId);
  }

  /** Câble du document coupé pendant la simulation (tronçon d'un lien, câble isolé ou câble vocal). */
  private segmentDown(segmentId: string): boolean {
    const id = this.network.linkOfSegment.get(segmentId);
    const link = id === undefined ? undefined : this.network.links.get(id);
    return link ? link.down.has(segmentId) : this.looseDown.has(segmentId);
  }

  /** Absence de service d'un poste : motif établi au démarrage, ou câble de son chemin coupé pendant la simulation. */
  private phoneService(phoneId: string): PhoneServiceView | null {
    const phone = this.network.telephony.phones.get(phoneId);
    if (!phone) return "no-exchange";
    if (phone.reason !== null) return phone.reason;
    return phone.segments.some((id) => this.segmentDown(id)) ? "line-down" : null;
  }

  /** Ligne occupée pour le central : son poste desservi est décroché, ou un appel l'emprunte. */
  private lineBusy(key: string): boolean {
    const phoneId = this.network.telephony.phoneOfLine.get(key);
    if (phoneId !== undefined && this.phoneService(phoneId) === null && this.phones.get(phoneId)?.hook === "off") return true;
    return [...this.calls.values()].some((call) => call.callerLine === key || call.calleeLine === key);
  }

  /** Décroché : réponse à un appel qui sonne, sinon tonalité d'invitation à numéroter (ou silence, expliqué). */
  private offHook(device: RuntimeDevice): void {
    if (device.kind === "ip-phone") {
      this.sipOffHook(device);
      return;
    }
    const state = this.phone(device.id);
    state.hook = "off";
    this.touchPhone(device.id);
    const call = state.call === null ? undefined : this.calls.get(state.call);
    if (call && state.ringing) {
      // Le central relie les deux lignes : conversation.
      state.ringing = false;
      state.tone = "conversation";
      call.status = "connected";
      this.phone(call.caller).tone = "conversation";
      this.touchPhone(call.caller);
      this.emit("call.connected", { toDeviceId: call.caller, number: call.number, callerNumber: call.callerNumber }, { device, exchange: call.id });
      return;
    }
    const phone = this.network.telephony.phones.get(device.id);
    const line = phone?.line ?? null;
    const params = { exchangeName: line ? this.device(line.exchangeId).name : null, linePortId: line?.portId ?? null, number: line?.number ?? null };
    const service = this.phoneService(device.id);
    if (service !== null) {
      state.tone = "none";
      this.emit("phone.no-dial-tone", { ...params, reason: service, positionM: phone?.cut?.positionM ?? null, fromName: phone?.cut?.fromName ?? null }, { device });
      return;
    }
    state.tone = "dial";
    this.emit("phone.dial-tone", params, { device });
  }

  /**
   * Numérotation (en bloc) : le central cherche la ligne du numéro parmi les siennes. Numéro non
   * attribué, ligne occupée, ou sonnerie du poste appelé (retour d'appel pour l'appelant).
   */
  private dial(device: RuntimeDevice, number: string): void {
    if (device.kind === "ip-phone") {
      this.sipDial(device, number);
      return;
    }
    const state = this.phone(device.id);
    state.dialed = number;
    this.touchPhone(device.id);
    const [low, high] = DTMF_FREQUENCIES[number.charAt(0)] ?? [null, null];
    this.emit("phone.dialed", { number, digits: number.length, firstDigit: number.charAt(0), low, high }, { device });
    const own = this.network.telephony.phones.get(device.id)?.line ?? null;
    const target = this.network.telephony.numbers.get(number);
    if (!own || !target || target.exchangeId !== own.exchangeId) {
      // Pas d'interconnexion entre centraux (simplification) : seul le central du poste est consulté.
      state.tone = "unobtainable";
      this.emit("call.unknown-number", { number, exchangeName: own ? this.device(own.exchangeId).name : null }, { device });
      return;
    }
    this.dirtyDevices.add(target.exchangeId);
    const calleeId = this.network.telephony.phoneOfLine.get(target.key) ?? null;
    if (this.lineBusy(target.key)) {
      state.tone = "busy";
      this.emit("call.busy", { number, toDeviceId: calleeId, own: target.key === own.key }, { device });
      return;
    }
    const id = `call-${String(this.nextCallNumber)}`;
    this.nextCallNumber += 1;
    const reachable = calleeId !== null && this.phoneService(calleeId) === null;
    const call: CallState = { id, caller: device.id, callerNumber: own.number ?? "", callerLine: own.key, callee: reachable ? calleeId : null, calleeLine: target.key, number, status: "ringing" };
    this.calls.set(id, call);
    state.call = id;
    state.tone = "ringback";
    if (call.callee === null) {
      // Le central fait sonner la ligne, mais aucun poste joignable n'y répondra.
      this.emit("call.ringing-no-phone", { number, toDeviceId: calleeId, reason: calleeId === null ? "no-phone" : this.phoneService(calleeId) }, { device, exchange: id });
      return;
    }
    const callee = this.phone(call.callee);
    callee.ringing = true;
    callee.call = id;
    this.touchPhone(call.callee);
    this.emit("call.ringing", { number, toDeviceId: call.callee }, { device, exchange: id });
    this.emit("phone.ringing", { callerNumber: call.callerNumber, toDeviceId: device.id }, { device: this.device(call.callee), exchange: id });
  }

  /** Raccroché : fin de la conversation, abandon d'un appel qui sonne, ou ligne simplement libérée. */
  private onHook(device: RuntimeDevice): void {
    if (device.kind === "ip-phone") {
      this.sipOnHook(device);
      return;
    }
    const state = this.phone(device.id);
    state.hook = "on";
    state.tone = "none";
    this.touchPhone(device.id);
    const call = state.call === null ? undefined : this.calls.get(state.call);
    state.call = null;
    if (!call) {
      this.emit("phone.on-hook", {}, { device });
      return;
    }
    this.releaseCall(call, device.id, call.status === "connected" ? "call.released" : "call.abandoned");
  }

  /** Fin d'un appel du côté d'un poste : le correspondant cesse de sonner, ou entend la tonalité d'occupation (choix NetForge). */
  private releaseCall(call: CallState, by: string, code: "call.released" | "call.abandoned" | "call.line-lost"): void {
    this.calls.delete(call.id);
    const other = call.caller === by ? call.callee : call.caller;
    if (other !== null) {
      const state = this.phone(other);
      state.call = null;
      if (state.ringing) state.ringing = false;
      else if (state.hook === "off") state.tone = "busy";
      this.touchPhone(other);
    }
    this.emit(code, { toDeviceId: other, number: call.number, callerNumber: call.callerNumber, connected: call.status === "connected", side: call.caller === by ? "caller" : "callee" }, { device: this.device(by), exchange: call.id });
  }

  /** Câble coupé pendant la simulation : chaque poste qui perd sa ligne perd aussi son appel ou sa tonalité. */
  private phoneLinesChanged(): void {
    for (const [phoneId, state] of [...this.phones].sort(([a], [b]) => (a < b ? -1 : 1))) {
      if (!this.network.telephony.phones.has(phoneId) || this.phoneService(phoneId) === null) continue;
      const device = this.device(phoneId);
      const call = state.call === null ? undefined : this.calls.get(state.call);
      if (call && state.ringing) {
        // Le poste appelé ne sonne plus ; le central continue de faire sonner une ligne sans poste joignable.
        state.ringing = false;
        state.call = null;
        call.callee = null;
        this.touchPhone(phoneId);
        this.emit("call.line-lost", { toDeviceId: call.caller, number: call.number, callerNumber: call.callerNumber, connected: false, side: "callee" }, { device, exchange: call.id });
      } else if (call) {
        state.tone = "none";
        state.call = null;
        this.touchPhone(phoneId);
        this.releaseCall(call, phoneId, "call.line-lost");
      } else if (state.hook === "off" && state.tone !== "none") {
        state.tone = "none";
        this.touchPhone(phoneId);
        this.emit("phone.line-lost", {}, { device });
      }
    }
  }

  private phoneView(device: RuntimeDevice): PhoneView | null {
    if (device.kind === "ip-phone") return this.sipPhoneView(device);
    if (device.kind !== "analog-phone") return null;
    const runtime = this.network.telephony.phones.get(device.id);
    const line = runtime?.line ?? null;
    const state = this.phones.get(device.id);
    const call = state === undefined || state.call === null ? undefined : this.calls.get(state.call);
    return {
      cut: runtime?.cut ? { positionM: runtime.cut.positionM, fromName: runtime.cut.fromName } : null,
      hook: state?.hook ?? "on",
      tone: state?.tone ?? "none",
      ringing: state?.ringing ?? false,
      exchangeId: line?.exchangeId ?? null,
      linePortId: line?.portId ?? null,
      number: line?.number ?? null,
      service: this.phoneService(device.id),
      peer: call ? (call.caller === device.id ? { deviceId: call.callee, number: call.number } : { deviceId: call.caller, number: call.callerNumber }) : null,
      dialed: state?.dialed ?? null,
      quality: null,
      sip: null,
    };
  }

  private exchangeView(device: RuntimeDevice): ExchangeView | null {
    if (device.kind !== "exchange") return null;
    const calls = [...this.calls.values()];
    return {
      lines: (this.network.telephony.linesOf.get(device.id) ?? []).map((line) => {
        const phoneId = this.network.telephony.phoneOfLine.get(line.key) ?? null;
        const call = calls.find((item) => item.callerLine === line.key || item.calleeLine === line.key);
        const offHook = phoneId !== null && this.phoneService(phoneId) === null && this.phones.get(phoneId)?.hook === "off";
        const state: ExchangeLineState = call ? (call.status === "connected" ? "call" : call.callerLine === line.key ? "calling" : "ringing") : offHook ? "off-hook" : "idle";
        return { portId: line.portId, number: line.number, phoneId, state, peerNumber: call ? (call.callerLine === line.key ? call.number : call.callerNumber) : null };
      }),
    };
  }

  // ---------------------------------------------------------------- SIP simplifié (v41)

  private sipPhone(deviceId: string): SipPhone {
    let phone = this.sipPhones.get(deviceId);
    if (!phone) {
      phone = { registration: "none", failure: null, dialog: null };
      this.sipPhones.set(deviceId, phone);
    }
    return phone;
  }

  private pbxState(deviceId: string): PbxState {
    let state = this.pbxStates.get(deviceId);
    if (!state) {
      state = { bindings: new Map(), calls: new Map() };
      this.pbxStates.set(deviceId, state);
    }
    return state;
  }

  /** Identifiant SIP unique et déterministe (branche, étiquette, Call-ID). */
  private sipId(): number {
    const id = this.nextSipId;
    this.nextSipId += 1;
    return id;
  }

  private ownAddress(device: RuntimeDevice): string | null {
    return device.ports.find((port) => port.ipv4 !== null)?.ipv4?.address ?? null;
  }

  /** IPBX qui porte l'adresse donnée (pour signaler ses vues modifiées). */
  private touchPbx(address: string | null): void {
    for (const device of this.network.devices.values()) if (device.kind === "ipbx" && device.ports.some((port) => port.ipv4?.address === address)) this.dirtyDevices.add(device.id);
  }

  /** Émission d'un message SIP sur UDP 5060 ; une requête REGISTER ou INVITE ouvre une transaction (retransmissions). */
  private sendSip(device: RuntimeDevice, destination: string, message: SipMessage, exchange: string | null, attempt = 1): void {
    this.emit("sip.sent", { label: sipLabel(message), method: message.method, status: message.status, destination, callId: message.callId, bytes: sipBytes(message), attempt }, { device, exchange, pdu: message });
    const key = `${device.id}|${message.via.branch}`;
    const opens = attempt === 1 && (message.method === "REGISTER" || message.method === "INVITE");
    if (opens) {
      this.sipTransactions.set(key, { key, deviceId: device.id, destination, message, started: this.clock, attempts: 1, timer: this.schedule(this.clock + SIP_T1, { type: "sip-retry", key, attempt: 1 }) });
    }
    const datagram: UdpDatagram = { kind: "udp", sourcePort: SIP_PORT, destinationPort: SIP_PORT, payload: message };
    this.sendLocal(device, { source: null, destination, ttl: this.initialTtl(device), payload: datagram, dscp: DSCP_CS5 }, opens || attempt > 1 ? { kind: "sip", key } : { kind: "local" }, exchange);
  }

  /** Retransmission : T1, doublé à chaque fois (plafonné à T2 hors INVITE), abandon à 64 × T1 (RFC 3261 §17.1.1.2 et §17.1.2.2). */
  private onSipRetry(key: string, attempt: number): void {
    const transaction = this.sipTransactions.get(key);
    if (transaction?.attempts !== attempt) return;
    const device = this.device(transaction.deviceId);
    if (this.clock - transaction.started >= SIP_TRANSACTION_TIMEOUT) {
      this.sipTransactions.delete(key);
      this.sipTransactionTimeout(device, transaction.message, "timeout");
      return;
    }
    transaction.attempts += 1;
    this.sendSip(device, transaction.destination, transaction.message, null, transaction.attempts);
    const base = SIP_T1 * 2 ** (transaction.attempts - 1);
    const interval = transaction.message.method === "INVITE" ? base : Math.min(base, SIP_T2);
    transaction.timer = this.schedule(Math.min(this.clock + interval, transaction.started + SIP_TRANSACTION_TIMEOUT), { type: "sip-retry", key, attempt: transaction.attempts });
  }

  /** Réponse reçue : la transaction cliente de même branche s'arrête (plus de retransmission). */
  private sipTransactionDone(deviceId: string, branch: string): void {
    const transaction = this.sipTransactions.get(`${deviceId}|${branch}`);
    if (!transaction) return;
    this.cancel(transaction.timer);
    this.sipTransactions.delete(transaction.key);
  }

  private sipTransactionFailed(key: string, failure: "no-address" | "no-route"): void {
    const transaction = this.sipTransactions.get(key);
    if (!transaction) return;
    this.cancel(transaction.timer);
    this.sipTransactions.delete(key);
    this.sipTransactionTimeout(this.device(transaction.deviceId), transaction.message, failure);
  }

  /** Transaction sans réponse : enregistrement échoué, appel impossible, ou appelé injoignable (408 à l'appelant). */
  private sipTransactionTimeout(device: RuntimeDevice, message: SipMessage, reason: "timeout" | "no-address" | "no-route"): void {
    if (device.kind === "ip-phone") {
      const phone = this.sipPhone(device.id);
      if (message.method === "REGISTER" && phone.registration === "registering") {
        phone.registration = "failed";
        phone.failure = reason;
        this.dirtyDevices.add(device.id);
        this.emit("sip.register-failed", { extension: device.sip?.extension ?? null, server: device.sip?.server ?? null, reason, status: null }, { device });
        return;
      }
      if (message.method === "INVITE" && phone.dialog?.callId === message.callId) {
        const state = this.phone(device.id);
        phone.dialog = null;
        if (state.hook === "off") state.tone = "unobtainable";
        this.dirtyDevices.add(device.id);
        this.emit("sip.call-failed", { extension: sipUser(message.to.uri), status: 408, reason }, { device });
      }
      return;
    }
    if (device.kind !== "ipbx" || message.method !== "INVITE") return;
    const pbx = this.pbxState(device.id);
    const call = [...pbx.calls.values()].find((item) => item.calleeInvite.callId === message.callId);
    if (!call) return;
    pbx.calls.delete(call.id);
    this.dirtyDevices.add(device.id);
    this.emit("sip.timeout", { extension: call.callee, caller: call.caller, address: call.calleeAddress, reason }, { device });
    this.sipReply(device, call.callerInvite, 408, call.pbxTag, null);
  }

  /** Réponse à une requête reçue : en-têtes recopiés (Via, From, To, Call-ID, CSeq), étiquette To ajoutée. */
  private sipReply(device: RuntimeDevice, request: SipMessage, status: SipStatus, toTag: string | null, sdpAddress: string | null): void {
    const own = this.ownAddress(device) ?? "";
    const register = request.method === "REGISTER" && status === 200;
    const message: SipMessage = {
      kind: "sip",
      method: null,
      requestUri: null,
      status,
      via: request.via,
      from: request.from,
      to: { uri: request.to.uri, tag: toTag },
      callId: request.callId,
      cseq: request.cseq,
      contact: register ? request.contact : status === 200 && request.method === "INVITE" ? `sip:${sipUser(request.to.uri)}@${own}` : null,
      expires: register ? request.expires : null,
      sdpAddress,
    };
    this.sendSip(device, request.via.address, message, null);
  }

  /** Requête d'un dialogue en cours (ACK, BYE, CANCEL), avec une nouvelle branche sauf pour CANCEL et l'ACK d'un refus. */
  private sipRequest(
    device: RuntimeDevice,
    destination: string,
    method: "ACK" | "BYE" | "CANCEL",
    base: { readonly requestUri: string; readonly from: SipMessage["from"]; readonly to: SipMessage["to"]; readonly callId: string; readonly sequence: number; readonly branch?: string },
  ): void {
    const own = this.ownAddress(device) ?? "";
    this.sendSip(device, destination, {
      kind: "sip",
      method,
      requestUri: base.requestUri,
      status: null,
      via: { address: own, branch: base.branch ?? `z9hG4bK${String(this.sipId())}` },
      from: base.from,
      to: base.to,
      callId: base.callId,
      cseq: { sequence: base.sequence, method },
      contact: null,
      expires: null,
      sdpAddress: null,
    }, null);
  }

  /** Démarrage (ou retour du courant PoE) : REGISTER vers l'IPBX, si le téléphone est alimenté et adressé. */
  private sipStart(device: RuntimeDevice): void {
    const account = device.sip;
    if (!account) return;
    const phone = this.sipPhone(device.id);
    this.dirtyDevices.add(device.id);
    if (!this.powered(device.id)) {
      phone.registration = "failed";
      phone.failure = "no-power";
      return;
    }
    const own = this.ownAddress(device);
    if (own === null) {
      phone.registration = "failed";
      phone.failure = "no-address";
      this.emit("sip.register-failed", { extension: account.extension, server: account.server, reason: "no-address", status: null }, { device });
      return;
    }
    phone.registration = "registering";
    phone.failure = null;
    const uri = `sip:${account.extension}@${account.server}`;
    this.sendSip(device, account.server, {
      kind: "sip",
      method: "REGISTER",
      requestUri: `sip:${account.server}`,
      status: null,
      via: { address: own, branch: `z9hG4bK${String(this.sipId())}` },
      from: { uri, tag: `t${String(this.sipId())}` },
      to: { uri, tag: null },
      callId: `${String(this.sipId())}@${own}`,
      cseq: { sequence: 1, method: "REGISTER" },
      contact: `sip:${account.extension}@${own}`,
      expires: SIP_REGISTER_EXPIRES,
      sdpAddress: null,
    }, null);
  }

  /** Courant perdu : le téléphone oublie son enregistrement et son appel (l'IPBX garde le contact). */
  private sipPowerLost(device: RuntimeDevice): void {
    this.sipPhones.set(device.id, { registration: "failed", failure: "no-power", dialog: null });
    this.phones.set(device.id, { hook: "on", tone: "none", ringing: false, call: null, dialed: null });
    for (const [key, transaction] of this.sipTransactions) {
      if (transaction.deviceId !== device.id) continue;
      this.cancel(transaction.timer);
      this.sipTransactions.delete(key);
    }
    this.dirtyDevices.add(device.id);
  }

  /** Message SIP reçu sur le port 5060 ; faux si l'équipement n'a pas de service SIP. */
  private onSip(device: RuntimeDevice, message: SipMessage, exchange: string | null): boolean {
    if (device.kind === "ipbx") {
      this.onSipPbx(device, message, exchange);
      return true;
    }
    if (device.kind !== "ip-phone" || device.sip === null) return false;
    this.onSipPhone(device, message);
    return true;
  }

  private onSipPhone(device: RuntimeDevice, message: SipMessage): void {
    const phone = this.sipPhone(device.id);
    const state = this.phone(device.id);
    this.dirtyDevices.add(device.id);
    const dialog = phone.dialog?.callId === message.callId ? phone.dialog : null;
    if (message.status !== null) {
      this.sipTransactionDone(device.id, message.via.branch);
      if (message.cseq.method === "REGISTER") {
        if (phone.registration !== "registering") return;
        const account = { extension: device.sip?.extension ?? null, server: device.sip?.server ?? null };
        if (message.status === 200) {
          phone.registration = "registered";
          this.emit("sip.registered", { ...account, expires: message.expires }, { device });
        } else {
          phone.registration = "failed";
          phone.failure = "not-found";
          this.emit("sip.register-failed", { ...account, reason: "not-found", status: message.status }, { device });
        }
        return;
      }
      if (message.cseq.method !== "INVITE" || dialog?.role !== "caller" || message.status === 100) return;
      const invite = dialog.invite;
      if (message.status === 180) {
        if (dialog.cancelled) return;
        dialog.state = "ringing";
        dialog.remoteTag = message.to.tag;
        state.tone = "ringback";
        this.emit("sip.ringback", { extension: dialog.peer }, { device });
        return;
      }
      if (message.status === 200) {
        dialog.remoteTag = message.to.tag;
        this.sipRequest(device, invite.via.address === this.ownAddress(device) ? (device.sip?.server ?? "") : invite.via.address, "ACK", {
          requestUri: invite.requestUri ?? "",
          from: invite.from,
          to: { uri: invite.to.uri, tag: message.to.tag },
          callId: invite.callId,
          sequence: invite.cseq.sequence,
        });
        dialog.state = "confirmed";
        state.tone = "conversation";
        this.emit("sip.connected", { extension: dialog.peer, own: device.sip?.extension ?? null }, { device });
        if (message.sdpAddress !== null) this.startRtp(device, dialog.callId, message.sdpAddress);
        return;
      }
      // Réponse finale de refus : acquittée dans la même transaction (même branche, RFC 3261 §17.1.1.3).
      this.sipRequest(device, device.sip?.server ?? "", "ACK", { requestUri: invite.requestUri ?? "", from: invite.from, to: { uri: invite.to.uri, tag: message.to.tag }, callId: invite.callId, sequence: invite.cseq.sequence, branch: invite.via.branch });
      phone.dialog = null;
      if (message.status === 487) return;
      if (state.hook === "off") state.tone = message.status === 486 ? "busy" : "unobtainable";
      this.emit("sip.call-failed", { extension: dialog.peer, status: message.status, reason: null }, { device });
      return;
    }
    switch (message.method) {
      case "INVITE": {
        // Occupé : décroché, déjà en appel, ou pas enregistré.
        if (phone.dialog !== null || state.hook === "off" || phone.registration !== "registered") {
          this.sipReply(device, message, 486, `t${String(this.sipId())}`, null);
          this.emit("sip.busy", { extension: device.sip?.extension ?? null, side: "phone", caller: sipUser(message.from.uri) }, { device });
          return;
        }
        const localTag = `t${String(this.sipId())}`;
        phone.dialog = { callId: message.callId, role: "callee", peer: sipUser(message.from.uri), state: "ringing", invite: message, localTag, remoteTag: message.from.tag, cancelled: false };
        state.ringing = true;
        this.sipReply(device, message, 180, localTag, null);
        this.emit("sip.incoming", { extension: sipUser(message.from.uri), own: device.sip?.extension ?? null }, { device });
        return;
      }
      case "ACK":
        if (dialog?.role === "callee" && dialog.state !== "confirmed") {
          dialog.state = "confirmed";
          if (dialog.invite.sdpAddress !== null) this.startRtp(device, dialog.callId, dialog.invite.sdpAddress);
        }
        return;
      case "BYE": {
        this.sipReply(device, message, 200, message.to.tag, null);
        if (!dialog) return;
        phone.dialog = null;
        if (state.hook === "off") state.tone = "busy";
        this.emit("sip.ended", { extension: dialog.peer }, { device });
        return;
      }
      case "CANCEL": {
        this.sipReply(device, message, 200, message.to.tag, null);
        if (dialog?.role !== "callee" || dialog.state === "confirmed") return;
        this.sipReply(device, dialog.invite, 487, dialog.localTag, null);
        phone.dialog = null;
        state.ringing = false;
        this.emit("sip.cancelled", { extension: dialog.peer }, { device });
        return;
      }
      case "REGISTER":
      case null:
        return;
    }
  }

  private onSipPbx(device: RuntimeDevice, message: SipMessage, exchange: string | null): void {
    const pbx = this.pbxState(device.id);
    const extensions = device.pbxExtensions ?? new Set<string>();
    const own = this.ownAddress(device) ?? "";
    this.dirtyDevices.add(device.id);
    if (message.status !== null) {
      // Réponses de l'appelé (dialogue côté appelé) : relayées à l'appelant.
      this.sipTransactionDone(device.id, message.via.branch);
      if (message.cseq.method !== "INVITE") return;
      const call = [...pbx.calls.values()].find((item) => item.calleeInvite.callId === message.callId);
      if (!call || message.status === 100) return;
      if (message.status === 180) {
        if (call.state === "ringing") this.sipReply(device, call.callerInvite, 180, call.pbxTag, null);
        return;
      }
      if (message.status === 200) {
        call.calleeTag = message.to.tag;
        call.state = "connected";
        this.sipReply(device, call.callerInvite, 200, call.pbxTag, message.sdpAddress);
        return;
      }
      const invite = call.calleeInvite;
      this.sipRequest(device, call.calleeAddress, "ACK", { requestUri: invite.requestUri ?? "", from: invite.from, to: { uri: invite.to.uri, tag: message.to.tag }, callId: invite.callId, sequence: invite.cseq.sequence, branch: invite.via.branch });
      pbx.calls.delete(call.id);
      // Après CANCEL, l'appelant a déjà reçu 487 de l'IPBX.
      if (call.state !== "cancelled") this.sipReply(device, call.callerInvite, message.status, call.pbxTag, null);
      return;
    }
    switch (message.method) {
      case "REGISTER": {
        const extension = sipUser(message.to.uri);
        if (!extensions.has(extension)) {
          this.sipReply(device, message, 404, `t${String(this.sipId())}`, null);
          this.emit("sip.register-refused", { extension, address: message.via.address }, { device, exchange });
          return;
        }
        pbx.bindings.set(extension, message.via.address);
        this.sipReply(device, message, 200, `t${String(this.sipId())}`, null);
        this.emit("sip.binding", { extension, address: message.via.address, expires: message.expires }, { device, exchange });
        return;
      }
      case "INVITE": {
        const pbxTag = `t${String(this.sipId())}`;
        this.sipReply(device, message, 100, null, null);
        const caller = sipUser(message.from.uri);
        const callee = sipUser(message.requestUri ?? "");
        if (!extensions.has(callee)) {
          this.emit("sip.unknown-extension", { extension: callee, caller }, { device, exchange });
          this.sipReply(device, message, 404, pbxTag, null);
          return;
        }
        const contact = pbx.bindings.get(callee);
        if (contact === undefined) {
          this.emit("sip.unavailable", { extension: callee, caller }, { device, exchange });
          this.sipReply(device, message, 480, pbxTag, null);
          return;
        }
        if ([...pbx.calls.values()].some((item) => [item.caller, item.callee].includes(callee) || [item.caller, item.callee].includes(caller))) {
          this.emit("sip.busy", { extension: callee, side: "pbx", caller }, { device, exchange });
          this.sipReply(device, message, 486, pbxTag, null);
          return;
        }
        const calleeInvite: SipMessage = {
          kind: "sip",
          method: "INVITE",
          requestUri: `sip:${callee}@${contact}`,
          status: null,
          via: { address: own, branch: `z9hG4bK${String(this.sipId())}` },
          from: { uri: message.from.uri, tag: `t${String(this.sipId())}` },
          to: { uri: `sip:${callee}@${own}`, tag: null },
          callId: `${String(this.sipId())}@${own}`,
          cseq: { sequence: 1, method: "INVITE" },
          contact: `sip:${caller}@${own}`,
          expires: null,
          sdpAddress: message.sdpAddress,
        };
        const id = `sip-${String(this.sipId())}`;
        pbx.calls.set(id, { id, caller, callee, callerAddress: message.via.address, calleeAddress: contact, callerInvite: message, calleeInvite, pbxTag, calleeTag: null, state: "ringing" });
        this.emit("sip.routed", { extension: callee, caller, address: contact }, { device, exchange });
        this.sendSip(device, contact, calleeInvite, exchange);
        return;
      }
      case "ACK": {
        const call = [...pbx.calls.values()].find((item) => item.callerInvite.callId === message.callId);
        if (call?.state !== "connected") return;
        const invite = call.calleeInvite;
        this.sipRequest(device, call.calleeAddress, "ACK", { requestUri: invite.requestUri ?? "", from: invite.from, to: { uri: invite.to.uri, tag: call.calleeTag }, callId: invite.callId, sequence: invite.cseq.sequence });
        return;
      }
      case "BYE": {
        this.sipReply(device, message, 200, message.to.tag, null);
        const call = [...pbx.calls.values()].find((item) => item.callerInvite.callId === message.callId || item.calleeInvite.callId === message.callId);
        if (!call) return;
        pbx.calls.delete(call.id);
        if (call.callerInvite.callId === message.callId) {
          const invite = call.calleeInvite;
          this.sipRequest(device, call.calleeAddress, "BYE", { requestUri: invite.requestUri ?? "", from: invite.from, to: { uri: invite.to.uri, tag: call.calleeTag }, callId: invite.callId, sequence: invite.cseq.sequence + 1 });
        } else {
          const invite = call.callerInvite;
          this.sipRequest(device, call.callerAddress, "BYE", { requestUri: invite.contact ?? invite.from.uri, from: { uri: invite.to.uri, tag: call.pbxTag }, to: invite.from, callId: invite.callId, sequence: 1 });
        }
        return;
      }
      case "CANCEL": {
        this.sipReply(device, message, 200, message.to.tag, null);
        const call = [...pbx.calls.values()].find((item) => item.callerInvite.callId === message.callId);
        if (call?.state !== "ringing") return;
        call.state = "cancelled";
        this.sipReply(device, call.callerInvite, 487, call.pbxTag, null);
        const invite = call.calleeInvite;
        this.sipRequest(device, call.calleeAddress, "CANCEL", { requestUri: invite.requestUri ?? "", from: invite.from, to: invite.to, callId: invite.callId, sequence: invite.cseq.sequence, branch: invite.via.branch });
        return;
      }
      case null:
        return;
    }
  }

  // ---------------------------------------------------------------- Voix sur IP et générateur de trafic (v42)

  /** Appel établi : le téléphone émet 5 s de voix vers l'adresse annoncée par l'autre (SDP), marquée EF. */
  private startRtp(device: RuntimeDevice, callId: string, remote: string): void {
    const stream: RtpStream = { deviceId: device.id, callId, remote, ssrc: this.sipId(), sent: 0 };
    this.rtpStreams.set(device.id, stream);
    // L'appelé est prêt à recevoir dès sa réponse (200 OK) : sa mesure a déjà commencé.
    if (!this.rtpReceptions.has(device.id)) this.rtpReceptions.set(device.id, { received: 0, delaySum: 0, jitter: 0, lastTransit: null });
    this.voiceQuality.delete(device.id);
    this.emit("rtp.start", { remote, packets: RTP_PACKETS, intervalMs: 20, dscp: DSCP_EF, bytes: RTP_HEADER_BYTES + 160 }, { device });
    this.schedule(this.clock, { type: "rtp-send", deviceId: device.id, callId });
  }

  private onRtpSend(deviceId: string, callId: string): void {
    const stream = this.rtpStreams.get(deviceId);
    if (stream?.callId !== callId) return;
    const device = this.device(deviceId);
    const dialog = this.sipPhones.get(deviceId)?.dialog;
    const own = this.ownAddress(device);
    const receiver = [...this.network.devices.values()].find((item) => item.kind === "ip-phone" && item.ports.some((port) => port.ipv4?.address === stream.remote));
    // Appel terminé (ou téléphone éteint) : le flux s'arrête ; le correspondant fait son rapport.
    if (dialog?.callId !== callId || dialog.state !== "confirmed" || own === null || stream.sent >= RTP_PACKETS) {
      this.rtpStreams.delete(deviceId);
      if (receiver) this.schedule(this.clock + RTP_REPORT_DELAY, { type: "rtp-report", senderId: deviceId, receiverId: receiver.id, sent: stream.sent });
      return;
    }
    const packet: RtpPacket = { kind: "rtp", payloadType: 0, sequence: stream.sent, timestamp: stream.sent * 160, ssrc: stream.ssrc, payloadBytes: 160, sentAt: this.clock };
    stream.sent += 1;
    this.sendLocal(device, { source: null, destination: stream.remote, ttl: this.initialTtl(device), payload: { kind: "udp", sourcePort: SIP_RTP_PORT, destinationPort: SIP_RTP_PORT, payload: packet }, dscp: DSCP_EF }, { kind: "local" }, null);
    this.schedule(this.clock + RTP_INTERVAL, { type: "rtp-send", deviceId, callId });
  }

  /** Paquet de voix reçu : retard (horodatage du simulateur) et gigue d'arrivée (RFC 3550 §6.4.1 et A.8). */
  private onRtp(device: RuntimeDevice, packet: RtpPacket): void {
    const reception = this.rtpReceptions.get(device.id);
    if (!reception) return;
    const transit = this.clock - packet.sentAt;
    reception.received += 1;
    reception.delaySum += transit;
    if (reception.lastTransit !== null) reception.jitter += (Math.abs(transit - reception.lastTransit) - reception.jitter) / 16;
    reception.lastTransit = transit;
  }

  /** Rapport de qualité du flux reçu : pertes, retard moyen, gigue, score simulé (modèle E simplifié). */
  private onRtpReport(senderId: string, receiverId: string, sent: number): void {
    const reception = this.rtpReceptions.get(receiverId);
    if (!reception || sent === 0) return;
    const device = this.device(receiverId);
    const lossPercent = (100 * Math.max(0, sent - reception.received)) / sent;
    const delayMs = reception.received === 0 ? 0 : reception.delaySum / reception.received / 1e6;
    const jitterMs = reception.jitter / 1e6;
    const score = voiceScore(delayMs, lossPercent);
    const quality = { sent, received: reception.received, lossPercent, delayMs, jitterMs, r: score.r, mos: score.mos };
    this.voiceQuality.set(receiverId, quality);
    this.rtpReceptions.delete(receiverId);
    this.dirtyDevices.add(receiverId);
    this.emit("rtp.quality", { ...quality, taMs: score.taMs, idd: score.idd, ieEff: score.ieEff, toDeviceId: senderId }, { device });
  }

  /** Générateur de trafic : PC seulement, destination IPv4, débit et durée bornés. */
  private enqueueTraffic(device: RuntimeDevice, command: Extract<SimCommand, { type: "traffic" }>): CommandOutcome {
    if (device.kind !== "pc") return reject("command.not-a-pc", { deviceId: device.id, deviceName: device.name });
    const destination = command.destination.trim();
    const invalid = parseIpv4(destination) === null ? "format" : this.invalidDestination(device, destination);
    if (invalid) return reject("command.invalid-destination", { destination, reason: invalid });
    if (!Number.isFinite(command.rateMbps) || command.rateMbps < 0.1 || command.rateMbps > LOAD_MAX_MBPS) return reject("command.invalid-rate", { max: LOAD_MAX_MBPS });
    if (!Number.isFinite(command.seconds) || command.seconds < 0.1 || command.seconds > LOAD_MAX_SECONDS) return reject("command.invalid-duration", { max: LOAD_MAX_SECONDS });
    const normalized: SimCommand = { type: "traffic", deviceId: device.id, destination, rateMbps: command.rateMbps, seconds: command.seconds };
    this.schedule(this.clock, { type: "command", command: normalized, sessionId: null });
    this.log.push({ time: this.clock, command: normalized });
    return { ok: true, sessionId: null };
  }

  private startTraffic(device: RuntimeDevice, command: Extract<SimCommand, { type: "traffic" }>): void {
    const interval = Math.round((LOAD_BYTES * 8 * 1000) / command.rateMbps);
    const total = Math.max(1, Math.floor(fromSeconds(command.seconds) / interval));
    const id = `traffic-${String(this.nextTrafficNumber)}`;
    this.nextTrafficNumber += 1;
    this.trafficSessions.set(id, { id, deviceId: device.id, destination: command.destination, interval, total, sent: 0 });
    this.emit("traffic.start", { destination: command.destination, rateMbps: command.rateMbps, seconds: command.seconds, packets: total, bytes: LOAD_BYTES }, { device, exchange: id });
    this.schedule(this.clock, { type: "traffic-send", sessionId: id });
  }

  private onTrafficSend(sessionId: string): void {
    const session = this.trafficSessions.get(sessionId);
    if (!session) return;
    const device = this.device(session.deviceId);
    if (session.sent >= session.total) {
      this.trafficSessions.delete(sessionId);
      this.emit("traffic.done", { destination: session.destination, packets: session.sent }, { device, exchange: sessionId });
      return;
    }
    const payload: LoadMessage = { kind: "load", sequence: session.sent, dataLength: LOAD_BYTES };
    session.sent += 1;
    this.sendLocal(device, { source: null, destination: session.destination, ttl: this.initialTtl(device), payload: { kind: "udp", sourcePort: DISCARD_PORT, destinationPort: DISCARD_PORT, payload } }, { kind: "local" }, sessionId);
    this.schedule(this.clock + session.interval, { type: "traffic-send", sessionId });
  }

  /** Décroché d'un téléphone IP : réponse à un appel entrant (200 OK), sinon tonalité locale s'il est enregistré. */
  private sipOffHook(device: RuntimeDevice): void {
    const state = this.phone(device.id);
    const phone = this.sipPhone(device.id);
    state.hook = "off";
    this.dirtyDevices.add(device.id);
    const dialog = phone.dialog;
    if (dialog?.role === "callee" && state.ringing) {
      state.ringing = false;
      state.tone = "conversation";
      // Réponse avec l'offre SDP : la voix de l'appelant peut arriver avant l'ACK, la mesure commence ici.
      this.rtpReceptions.set(device.id, { received: 0, delaySum: 0, jitter: 0, lastTransit: null });
      this.sipReply(device, dialog.invite, 200, dialog.localTag, this.ownAddress(device));
      return;
    }
    if (phone.registration !== "registered") {
      state.tone = "none";
      this.emit("phone.no-dial-tone", { reason: "not-registered", failure: phone.failure, extension: device.sip?.extension ?? null, server: device.sip?.server ?? null, exchangeName: null, linePortId: null, number: null, positionM: null, fromName: null }, { device });
      return;
    }
    state.tone = "dial";
    this.emit("sip.dial-tone", { extension: device.sip?.extension ?? null, server: device.sip?.server ?? null }, { device });
  }

  /** Numérotation d'une extension : INVITE vers l'IPBX, avec l'offre SDP du téléphone. */
  private sipDial(device: RuntimeDevice, number: string): void {
    const state = this.phone(device.id);
    const phone = this.sipPhone(device.id);
    const account = device.sip;
    const own = this.ownAddress(device);
    state.dialed = number;
    this.dirtyDevices.add(device.id);
    if (!account || own === null) return;
    state.tone = "none";
    const localTag = `t${String(this.sipId())}`;
    const invite: SipMessage = {
      kind: "sip",
      method: "INVITE",
      requestUri: `sip:${number}@${account.server}`,
      status: null,
      via: { address: own, branch: `z9hG4bK${String(this.sipId())}` },
      from: { uri: `sip:${account.extension}@${account.server}`, tag: localTag },
      to: { uri: `sip:${number}@${account.server}`, tag: null },
      callId: `${String(this.sipId())}@${own}`,
      cseq: { sequence: 1, method: "INVITE" },
      contact: `sip:${account.extension}@${own}`,
      expires: null,
      sdpAddress: own,
    };
    phone.dialog = { callId: invite.callId, role: "caller", peer: number, state: "calling", invite, localTag, remoteTag: null, cancelled: false };
    this.emit("sip.dialed", { extension: number, server: account.server }, { device });
    this.sendSip(device, account.server, invite, null);
  }

  /** Raccroché d'un téléphone IP : BYE pendant la conversation, CANCEL pendant l'appel sortant. */
  private sipOnHook(device: RuntimeDevice): void {
    const state = this.phone(device.id);
    const phone = this.sipPhone(device.id);
    state.hook = "on";
    state.tone = "none";
    this.dirtyDevices.add(device.id);
    const dialog = phone.dialog;
    const server = device.sip?.server ?? "";
    if (!dialog || dialog.cancelled) {
      this.emit("phone.on-hook", {}, { device });
      return;
    }
    const invite = dialog.invite;
    if (dialog.state === "confirmed") {
      phone.dialog = null;
      const outgoing = dialog.role === "caller";
      this.sipRequest(device, server, "BYE", {
        requestUri: outgoing ? (invite.requestUri ?? "") : (invite.contact ?? invite.from.uri),
        from: outgoing ? invite.from : { uri: invite.to.uri, tag: dialog.localTag },
        to: outgoing ? { uri: invite.to.uri, tag: dialog.remoteTag } : invite.from,
        callId: invite.callId,
        sequence: outgoing ? invite.cseq.sequence + 1 : 1,
      });
      return;
    }
    // Appel sortant pas encore répondu : CANCEL de la même branche (RFC 3261 §9.1) ; l'IPBX répondra 487 à l'INVITE.
    dialog.cancelled = true;
    this.sipRequest(device, server, "CANCEL", { requestUri: invite.requestUri ?? "", from: invite.from, to: invite.to, callId: invite.callId, sequence: invite.cseq.sequence, branch: invite.via.branch });
  }

  private sipPhoneView(device: RuntimeDevice): PhoneView {
    const state = this.phones.get(device.id);
    const phone = this.sipPhones.get(device.id);
    const dialog = phone?.dialog && !phone.dialog.cancelled ? phone.dialog : null;
    const registration = phone?.registration ?? "none";
    return {
      hook: state?.hook ?? "on",
      tone: state?.tone ?? "none",
      ringing: state?.ringing ?? false,
      exchangeId: null,
      linePortId: null,
      number: device.sip?.extension ?? null,
      service: registration === "registered" ? null : "not-registered",
      cut: null,
      peer: dialog ? { deviceId: null, number: dialog.peer } : null,
      dialed: state?.dialed ?? null,
      quality: this.voiceQuality.get(device.id) ?? null,
      sip: device.sip ? { server: device.sip.server, extension: device.sip.extension, registration, failure: phone?.failure ?? null } : null,
    };
  }

  private pbxView(device: RuntimeDevice): { readonly extensions: readonly PbxExtensionView[] } | null {
    if (device.kind !== "ipbx") return null;
    const state = this.pbxStates.get(device.id);
    const calls = [...(state?.calls.values() ?? [])].filter((call) => call.state !== "cancelled");
    return {
      extensions: [...(device.pbxExtensions ?? [])].map((extension) => {
        const call = calls.find((item) => item.caller === extension || item.callee === extension);
        const calling = call?.caller === extension;
        return {
          extension,
          contact: state?.bindings.get(extension) ?? null,
          state: call ? (call.state === "connected" ? "call" : calling ? "calling" : "ringing") : "idle",
          peer: call ? (calling ? call.callee : call.caller) : null,
        };
      }),
    };
  }

  /** État d'un câble du document : coupé ou non, couche physique du lien qu'il forme (v36). */
  private segmentView(segmentId: string): LinkView {
    const id = this.network.linkOfSegment.get(segmentId);
    const link = id === undefined ? undefined : this.network.links.get(id);
    if (!link) return { linkId: segmentId, up: !this.looseDown.has(segmentId), phy: this.network.voiceSegments.get(segmentId) ?? INCOMPLETE_PHY };
    return { linkId: segmentId, up: !link.down.has(segmentId), phy: link.phy };
  }

  /** Coupe ou rebranche un câble du document ; le lien d'exécution n'est intact que si tous ses câbles le sont. */
  private setLink(segmentId: string, up: boolean): void {
    const id = this.network.linkOfSegment.get(segmentId);
    const link = id === undefined ? undefined : this.network.links.get(id);
    if (!link) {
      // Câble qui ne relie aucun port actif : son état est suivi, sans effet sur le réseau.
      const changed = this.looseDown.has(segmentId) === up;
      if (up) this.looseDown.delete(segmentId);
      else this.looseDown.add(segmentId);
      this.emit(up ? "command.link-up" : "command.link-down", { linkId: segmentId, changed });
      if (changed) {
        this.dirtyLinks.add(segmentId);
        this.phoneLinesChanged();
      }
      return;
    }
    const changed = link.down.has(segmentId) === up;
    const carried = carries(link);
    if (up) link.down.delete(segmentId);
    else link.down.add(segmentId);
    this.emit(up ? "command.link-up" : "command.link-down", { linkId: segmentId, changed });
    if (!changed) return;
    this.dirtyLinks.add(segmentId);
    // Ligne partagée par la voix et l'xDSL (v40) : les postes du chemin perdent aussi leur ligne.
    this.phoneLinesChanged();
    const intact = link.down.size === 0;
    if (link.up === intact) return;
    link.up = intact;
    if (link.phy.docsis !== undefined) {
      if (intact) this.startDocsisRegistration(link);
      else {
        delete link.docsisRegistrationAt;
        this.setDocsisState(link, "no-signal");
      }
    }
    // Sans lien physique, couper ou rebrancher le câble ne change rien au réseau.
    if (carries(link) !== carried) this.linkStateChanged(link, up);
    // PoE : un câble coupé prive de courant l'équipement qu'il alimentait (et libère son budget).
    this.updatePower(null);
  }

  /**
   * Réactions au changement d'état d'un lien (coupure, port désactivé,
   * équipement éteint ou rallumé) : tables MAC, arbre, protocoles.
   */
  private linkStateChanged(link: RuntimeLink, up: boolean): void {
    for (const end of link.ends) {
      this.dirtyDevices.add(end.deviceId);
      const device = this.device(end.deviceId);
      // Un switch oublie les adresses apprises sur un port qui tombe.
      if (!up && isBridge(device.kind)) {
        const state = this.state(device.id);
        let count = 0;
        for (const [key, entry] of state.macTable) {
          if (entry.portId === end.portId) {
            state.macTable.delete(key);
            count += 1;
          }
        }
        this.emit("switch.flush", { count }, { device, port: device.portById.get(end.portId) });
      }
    }
    this.recomputeStp();
    // BGP : session fermée aussitôt si l'interface vers le voisin tombe, redémarrée à son retour.
    for (const end of link.ends) this.bgpLinkChange(this.device(end.deviceId));
    // VRRP : groupe des interfaces concernées (initialisation, ou nouveau démarrage).
    for (const end of link.ends) {
      const device = this.device(end.deviceId);
      for (const port of device.ports) {
        if (port.portId === end.portId || port.parent === end.portId) this.vrrpLinkChange(device, port, up);
      }
    }
    // OSPF : interface tombée (voisins perdus aussitôt) ou rétablie (attente, Hello).
    for (const end of link.ends) {
      const device = this.device(end.deviceId);
      const state = this.ospf.get(device.id);
      if (!state) continue;
      for (const iface of state.interfaces.values()) {
        const port = device.portById.get(iface.portId);
        if (!port || (port.portId !== end.portId && port.parent !== end.portId)) continue;
        if (!up) this.ospfInterfaceDown(device, state, iface, port);
        else if (iface.state === "down") this.ospfInterfaceUp(device, iface, port);
      }
      this.updateOwnLsas(device, state);
    }
    // RIP : réseaux et routes des interfaces concernées ; une interface rétablie redemande la table de ses voisins.
    for (const end of link.ends) {
      const device = this.device(end.deviceId);
      if (!this.rip.has(device.id)) continue;
      if (this.syncRipNetworks(device, true)) this.markRipChanged(device);
      if (up) {
        for (const port of device.ports) {
          if ((port.portId === end.portId || port.parent === end.portId) && this.ripActive(device, port)) this.sendRipRequest(device, port);
        }
      }
    }
  }

  // ---------------------------------------------------------------- Spanning Tree

  private stpForwards(device: RuntimeDevice, port: RuntimePort): boolean {
    const leader = this.network.aggregation.ports.get(aggregatePortKey(port))?.leader ?? port;
    const stp = this.stpPorts.get(stpPortKey(device.id, leader.portId));
    return !stp || stp.state === "forwarding";
  }

  private switchPortUp = (port: RuntimePort): boolean => {
    const aggregate = this.network.aggregation.ports.get(aggregatePortKey(port));
    if (aggregate) return aggregate.leader === port && aggregate.members.some(this.isUp);
    return !this.network.aggregation.suspended.has(port.linkId ?? "") && this.isUp(port);
  };

  /** État initial : le réseau démarre convergé (simplification documentée). */
  private initStp(): void {
    for (const [key, port] of this.tree.ports) {
      const [deviceId = "", portId = ""] = key.split("/");
      this.stpPorts.set(key, { deviceId, portId, role: port.role, state: stableState(port.role), cost: port.cost, generation: 0 });
    }
  }

  /**
   * Après un changement de lien : nouvel arbre. Un port appelé à transmettre
   * passe par l'écoute puis l'apprentissage (Forward Delay chacun) ; un port
   * appelé à bloquer bloque aussitôt. Si la racine, un port racine ou un coût
   * change, les switches participants vident leur table MAC (changement de
   * topologie, simplification du vieillissement accéléré de 802.1D).
   */
  private recomputeStp(): void {
    const next = computeSpanningTree(this.network, this.switchPortUp);
    const delay = this.parameters.stpForwardDelay;
    let rolesChanged = false;
    for (const [key, port] of next.ports) {
      const current = this.stpPorts.get(key);
      if (!current) continue;
      const device = this.device(current.deviceId);
      const runtimePort = device.portById.get(current.portId);
      if (current.role !== port.role) rolesChanged = true;
      current.role = port.role;
      current.cost = port.cost;
      const target = stableState(port.role);
      if (target === "forwarding") {
        if (current.state === "blocking" || current.state === "disabled") {
          current.generation += 1;
          if (device.stp?.rapid && this.canRapidForward(device, runtimePort)) {
            current.state = "forwarding";
            this.emit("stp.port-state", { state: "forwarding", role: port.role, rapid: true }, { device, port: runtimePort });
          } else {
            current.state = "listening";
            this.schedule(this.clock + delay, { type: "stp-timer", deviceId: current.deviceId, portId: current.portId, generation: current.generation });
            this.emit("stp.port-state", { state: "listening", role: port.role, until: this.clock + delay }, { device, port: runtimePort });
          }
        }
      } else if (current.state !== target) {
        current.state = target;
        current.generation += 1;
        this.emit("stp.port-state", { state: target, role: port.role }, { device, port: runtimePort });
      }
      this.dirtyDevices.add(current.deviceId);
    }
    const bridgesChanged = [...next.bridges].some(([id, bridge]) => {
      const previous = this.tree.bridges.get(id);
      return !previous || previous.rootDeviceId !== bridge.rootDeviceId || previous.rootPort !== bridge.rootPort || previous.rootCost !== bridge.rootCost;
    });
    this.tree = next;
    if (!rolesChanged && !bridgesChanged) return;
    for (const [id, bridge] of next.bridges) {
      const device = this.device(id);
      const state = this.state(id);
      const flushed = state.macTable.size;
      state.macTable.clear();
      this.emit("stp.topology-change", { rootDeviceId: bridge.rootDeviceId, rootCost: bridge.rootCost, rootPort: bridge.rootPort ?? "", flushed }, { device });
    }
  }

  /** Annonces de voisinage locales sur les liens Ethernet actifs, indépendantes du VLAN et de STP. */
  private advertiseLldp(): void {
    for (const [deviceId, neighbors] of this.lldpNeighbors) {
      for (const [portId, entry] of neighbors) {
        if (entry.expiresAt > this.clock) continue;
        neighbors.delete(portId);
        const device = this.device(deviceId);
        this.emit("lldp.expired", { toDeviceId: entry.remoteDeviceId, toPortId: entry.remotePortId }, { device, port: device.portById.get(portId) });
        this.dirtyDevices.add(deviceId);
      }
    }

    for (const { ends: [a, b], line, transport } of this.network.links.values()) {
      if (line || transport || !this.lldpNeighbors.has(a.deviceId) || !this.lldpNeighbors.has(b.deviceId)) continue;
      const local = this.device(a.deviceId).portById.get(a.portId);
      const remote = this.device(b.deviceId).portById.get(b.portId);
      if (local?.role !== "physical" || remote?.role !== "physical" || !this.isUp(local) || !this.isUp(remote)) continue;
      this.receiveLldp(local, remote);
      this.receiveLldp(remote, local);
    }
    const next = this.clock + fromSeconds(30);
    if (next <= MAX_SIM_TIME) this.schedule(next, { type: "lldp-advertise" }, true);
  }

  private receiveLldp(port: RuntimePort, remote: RuntimePort): void {
    const neighbors = this.lldpNeighbors.get(port.deviceId);
    if (!neighbors) return;
    const previous = neighbors.get(port.portId);
    const expiresAt = Math.min(this.clock + fromSeconds(120), MAX_SIM_TIME);
    neighbors.set(port.portId, { portId: port.portId, remoteDeviceId: remote.deviceId, remotePortId: remote.portId, mac: remote.mac, expiresAt });
    this.dirtyDevices.add(port.deviceId);
    if (previous?.remoteDeviceId === remote.deviceId && previous.remotePortId === remote.portId && previous.mac === remote.mac) return;
    this.emit("lldp.learned", { toDeviceId: remote.deviceId, toPortId: remote.portId, expiresAt }, { device: this.device(port.deviceId), port });
  }

  private canRapidForward(device: RuntimeDevice, port: RuntimePort | undefined): boolean {
    if (!port?.linkId) return false;
    const other = this.network.links.get(port.linkId)?.ends.find((end) => end.deviceId !== device.id);
    if (!other) return false;
    const neighbor = this.device(other.deviceId);
    return !isBridge(neighbor.kind) || (neighbor.stp?.enabled === true && neighbor.stp.rapid);
  }

  private onStpTimer(deviceId: string, portId: string, generation: number): void {
    const current = this.stpPorts.get(stpPortKey(deviceId, portId));
    if (!current || current.generation !== generation) return;
    const device = this.device(deviceId);
    const port = device.portById.get(portId);
    if (current.state === "listening") {
      current.state = "learning";
      const until = this.clock + this.parameters.stpForwardDelay;
      this.schedule(until, { type: "stp-timer", deviceId, portId, generation });
      this.emit("stp.port-state", { state: "learning", role: current.role, until }, { device, port });
    } else if (current.state === "learning") {
      current.state = "forwarding";
      this.emit("stp.port-state", { state: "forwarding", role: current.role }, { device, port });
    }
    this.dirtyDevices.add(deviceId);
  }

  // ---------------------------------------------------------------- Couche liaison

  /**
   * Étiquette 802.1Q posée à l'émission : sous-interface de routeur → son
   * VLAN ; port de switch en trunk → VLAN de la trame sauf VLAN natif ;
   * sinon aucune (accès, PC, port physique de routeur).
   */
  /** Configuration effective d'un port de switch : celle reçue du Cloud Manager, sinon la configuration locale ou d'usine. */
  private switchportOf(device: RuntimeDevice, port: RuntimePort): Switchport | null {
    if (port.role === "ssid") {
      // Port SSID : accès dans le VLAN du SSID diffusé.
      const ssid = this.ssidOfPort(port);
      return ssid ? { mode: "access", vlan: ssid.vlan } : port.switchport;
    }
    return this.cloudPorts.get(device.id)?.get(port.portId) ?? port.switchport;
  }

  private tagFor(device: RuntimeDevice, port: RuntimePort, vlan: number | null): number | null {
    if (!isBridge(device.kind)) return port.vlan;
    const switchport = this.switchportOf(device, port);
    return switchport?.mode === "trunk" && vlan !== null && vlan !== switchport.nativeVlan ? vlan : null;
  }

  /**
   * Émet une trame sur un port : sérialisation à la vitesse du lien puis
   * propagation. Une sous-interface émet sur son port physique. `vlan` : VLAN
   * de la trame dans un switch (étiquette des trunks).
   */
  private transmit(device: RuntimeDevice, logical: RuntimePort, untagged: EthernetFrame, exchange: string | null, vlan: number | null = null): boolean {
    if (logical.role === "wireless") return this.transmitWireless(device, logical, untagged, exchange);
    if (logical.role === "ssid") {
      this.toWireless(device, logical, untagged, exchange);
      return true;
    }
    if (logical.role === "svi" && logical.vlan !== null) {
      if (!this.isUp(logical)) return false;
      this.switchFrame(device, logical, untagged, exchange, logical.vlan);
      return true;
    }
    if (logical.internal) {
      // Interface de gestion : la trame entre dans la commutation de l'équipement, comme reçue sur un port d'accès.
      const { vlan: _tag, ...bare } = untagged;
      this.schedule(this.clock + this.parameters.hostLatency, { type: "mgmt-out", deviceId: device.id, frame: bare, exchange });
      return true;
    }
    const physical = logical.parent === null ? logical : (device.portById.get(logical.parent) ?? logical);
    const aggregate = this.network.aggregation.ports.get(aggregatePortKey(physical));
    const port = aggregate ? selectAggregateMember(aggregate.members.filter(this.isUp), untagged.source, untagged.destination) : physical;
    if (!port || (port.linkId && this.network.aggregation.suspended.has(port.linkId))) {
      this.emit("lag.unavailable", { linkId: physical.linkId }, { device, port: physical, exchange, pdu: untagged });
      return false;
    }
    const tag = this.tagFor(device, logical, vlan);
    const { vlan: _previous, ...bare } = untagged;
    const frame: EthernetFrame = tag === null ? bare : { ...bare, vlan: tag };
    const where = { device, port, exchange, pdu: frame };
    if (aggregate) this.emit("lag.member", { aggregatePort: aggregate.leader.portId, portId: port.portId }, where);
    if (port.linkId === null) {
      this.emit("eth.no-link", {}, where);
      return false;
    }
    const link = this.network.links.get(port.linkId);
    if (link?.transport) return false;
    // Câble coupé, ou sans lien physique établi (croisement, conditions du câble) : rien n'est émis.
    if (!link || !carries(link)) {
      this.emit("eth.link-down", { linkId: port.linkId }, where);
      return false;
    }
    const peer = peerOf(link, device.id, port.portId);
    const peerPort = this.device(peer.deviceId).portById.get(peer.portId);
    if (!peerPort) return false;
    const bytes = frameBytes(frame);
    // Ligne xDSL (v39) : débit synchronisé du sens d'émission.
    const rates = link.phy.rates;
    const fromEnd0 = link.ends[0].deviceId === device.id && link.ends[0].portId === port.portId;
    const speed = rates ? (fromEnd0 ? rates.fromEnd0 : rates.fromEnd1) : (link.phy.speedMbps ?? Math.min(port.speedMbps, peerPort.speedMbps));
    const serialization = Math.ceil(((bytes + ETHERNET_WIRE_OVERHEAD_BYTES) * 8 * 1000) / speed);
    const ready = this.clock + this.latency(device);
    const key = `${device.id}/${port.portId}`;
    const voice = frame.payload.kind === "ipv4" && frame.payload.dscp === DSCP_EF;
    if (device.voicePriority) {
      // File prioritaire stricte (v42) : la voix (EF) passe avant les trames en attente, sans interrompre celle en cours.
      const scheduler = this.txSchedulers.get(key) ?? { busyUntil: 0, high: [], low: [], timer: null };
      this.txSchedulers.set(key, scheduler);
      // Chaque file a sa propre limite : une file « autres » pleine ne bloque pas la voix.
      if ((voice ? scheduler.high : scheduler.low).length >= this.parameters.egressQueueFrames) {
        this.emit("eth.queue-drop", { linkId: link.id, limit: this.parameters.egressQueueFrames, voice, priority: true }, where);
        return false;
      }
      (voice ? scheduler.high : scheduler.low).push({ frame, linkId: link.id, peer: { deviceId: peer.deviceId, portId: peer.portId }, bytes, serialization, ready, tag, exchange });
      if (scheduler.timer === null) scheduler.timer = this.schedule(Math.max(ready, scheduler.busyUntil), { type: "port-tx", deviceId: device.id, portId: port.portId });
      return true;
    }
    // File FIFO bornée (v42) pour les trames unicast : au-delà de la limite, la trame est perdue. Diffusion et
    // multicast restent sans limite (choix NetForge) : une tempête de diffusion reste arrêtée par les limites de calcul.
    // Départs croissants (FIFO) : ceux déjà passés sont retirés en tête, en temps amorti constant.
    const departures = this.txDepartures.get(key) ?? { times: [], head: 0 };
    this.txDepartures.set(key, departures);
    while (departures.head < departures.times.length && (departures.times[departures.head] ?? 0) <= this.clock) departures.head += 1;
    if (departures.head > 1024) {
      departures.times.splice(0, departures.head);
      departures.head = 0;
    }
    if (!isGroupMac(frame.destination) && departures.times.length - departures.head >= this.parameters.egressQueueFrames) {
      this.emit("eth.queue-drop", { linkId: link.id, limit: this.parameters.egressQueueFrames, voice, priority: false }, where);
      return false;
    }
    const departure = Math.max(ready, port.txFreeAt);
    port.txFreeAt = departure + serialization;
    departures.times.push(departure);
    const arrival = departure + serialization + this.parameters.propagationDelay;
    this.emit(
      "eth.transmit",
      { linkId: link.id, toDeviceId: peer.deviceId, toPortId: peer.portId, bytes, departure, arrival, vlan: tag },
      where,
    );
    this.schedule(arrival, { type: "frame", deviceId: peer.deviceId, portId: peer.portId, linkId: link.id, frame, exchange });
    return true;
  }

  /** Port à priorité voix libre : émet la prochaine trame, voix d'abord (non préemptif). */
  private onPortTx(deviceId: string, portId: string): void {
    const key = `${deviceId}/${portId}`;
    const scheduler = this.txSchedulers.get(key);
    if (!scheduler) return;
    scheduler.timer = null;
    const pending = scheduler.high[0] !== undefined && scheduler.high[0].ready <= this.clock ? scheduler.high.shift() : scheduler.low[0] !== undefined && scheduler.low[0].ready <= this.clock ? scheduler.low.shift() : undefined;
    if (!pending) {
      const next = Math.min(scheduler.high[0]?.ready ?? Number.POSITIVE_INFINITY, scheduler.low[0]?.ready ?? Number.POSITIVE_INFINITY);
      if (Number.isFinite(next)) scheduler.timer = this.schedule(next, { type: "port-tx", deviceId, portId });
      return;
    }
    const device = this.device(deviceId);
    const port = device.portById.get(portId);
    const link = this.network.links.get(pending.linkId);
    if (!port || !link) return;
    const where = { device, port, exchange: pending.exchange, pdu: pending.frame };
    if (!carries(link)) {
      this.emit("eth.link-down", { linkId: link.id }, where);
    } else {
      const departure = this.clock;
      scheduler.busyUntil = departure + pending.serialization;
      port.txFreeAt = scheduler.busyUntil;
      const arrival = scheduler.busyUntil + this.parameters.propagationDelay;
      this.emit("eth.transmit", { linkId: link.id, toDeviceId: pending.peer.deviceId, toPortId: pending.peer.portId, bytes: pending.bytes, departure, arrival, vlan: pending.tag }, where);
      this.schedule(arrival, { type: "frame", deviceId: pending.peer.deviceId, portId: pending.peer.portId, linkId: link.id, frame: pending.frame, exchange: pending.exchange });
    }
    if (scheduler.high.length + scheduler.low.length > 0) {
      const next = Math.min(scheduler.high[0]?.ready ?? Number.POSITIVE_INFINITY, scheduler.low[0]?.ready ?? Number.POSITIVE_INFINITY);
      scheduler.timer = this.schedule(Math.max(scheduler.busyUntil, next), { type: "port-tx", deviceId, portId });
    }
  }

  private onFrame(deviceId: string, portId: string, linkId: string, frame: EthernetFrame, exchange: string | null): void {
    const device = this.device(deviceId);
    const port = device.portById.get(portId);
    if (!port) return;
    if (!this.network.links.get(linkId)?.up) {
      this.emit("eth.lost-in-transit", { linkId }, { device, port, exchange, pdu: frame });
      return;
    }
    if (this.network.aggregation.suspended.has(linkId)) {
      this.emit("lag.unavailable", { linkId }, { device, port, exchange, pdu: frame });
      return;
    }
    if (isBridge(device.kind)) {
      const vlan = this.classify(device, port, frame, exchange);
      if (vlan === null) return;
      // STP : un port qui ne transmet pas écarte la trame (en apprentissage, il retient la source).
      const aggregate = this.network.aggregation.ports.get(aggregatePortKey(port));
      const bridgePort = aggregate?.leader ?? port;
      const stp = this.stpPorts.get(stpPortKey(device.id, bridgePort.portId));
      const config = this.configurations[device.id];
      const trusted = config?.dhcpTrustedPorts;
      const packet = frame.payload;
      if (trusted !== undefined && !trusted.includes(portId) && packet.kind === "ipv4" && packet.payload.kind === "udp") {
        const dhcp = packet.payload.payload;
        if (dhcp.kind === "dhcp" && (dhcp.type === "offer" || dhcp.type === "ack" || dhcp.type === "nak")) {
          this.emit("switch.dhcp-untrusted", { message: dhcp.type.toUpperCase(), vlan, linkId }, { device, port, exchange, pdu: frame });
          return;
        }
      }
      if (packet.kind === "arp" && config?.arpBindings !== undefined) {
        const source = `${String(vlan)}/${packet.senderIp}=`;
        const bindings = config.arpBindings.filter((binding) => binding.startsWith(source));
        if (bindings.length > 0 && !bindings.includes(source + packet.senderMac)) {
          this.emit("switch.arp-binding", { ip: packet.senderIp, mac: packet.senderMac, vlan, linkId }, { device, port, exchange, pdu: frame });
          return;
        }
      }
      const memberLimits = aggregate?.members.flatMap((member) => {
        const memberLimit = config?.macLimits?.[member.portId];
        return memberLimit === undefined ? [] : [memberLimit];
      }) ?? [];
      const limit = memberLimits.length > 0 ? Math.min(...memberLimits) : config?.macLimits?.[portId];
      if (limit !== undefined && (!stp || stp.state === "learning" || stp.state === "forwarding")) {
        const learned = new Set<MacAddress>();
        for (const entry of this.state(device.id).macTable.values()) {
          if (entry.portId === bridgePort.portId) learned.add(entry.mac);
        }
        if (!learned.has(frame.source) && learned.size >= limit) {
          this.emit("switch.mac-limit", { mac: frame.source, limit, linkId }, { device, port, exchange, pdu: frame });
          return;
        }
      }
      if (stp && stp.state !== "forwarding") {
        if (stp.state === "learning") this.learnMac(device, this.state(device.id), bridgePort, frame.source, vlan, { device, port, exchange, pdu: frame });
        this.emit("stp.discarded", { state: stp.state, role: stp.role }, { device, port, exchange, pdu: frame });
        return;
      }
      this.switchFrame(device, bridgePort, frame, exchange, vlan);
      return;
    }
    this.receiveOnHost(device, port, frame, exchange);
  }

  /** Réception par un hôte ou un routeur : sous-interface du VLAN, filtrage de la carte, puis ARP ou IPv4. */
  private receiveOnHost(device: RuntimeDevice, port: RuntimePort, frame: EthernetFrame, exchange: string | null): void {
    // Trame étiquetée : remise à la sous-interface du VLAN (routeur), sinon refusée.
    let logical = port;
    if (frame.vlan !== undefined) {
      const sub = device.kind === "router" ? device.ports.find((item) => item.parent === port.portId && item.vlan === frame.vlan) : undefined;
      if (!sub) {
        this.emit(device.kind === "router" ? "vlan.no-subinterface" : "nic.tagged-dropped", { vlan: frame.vlan }, { device, port, exchange, pdu: frame });
        return;
      }
      logical = sub;
    }
    // Maître VRRP : la MAC virtuelle est aussi la sienne ; un secours écarte ces trames (RFC 5798 §6.4.2, §6.4.3).
    const vrrpMaster =
      (this.vrrpOn(device, logical)?.state === "master" && this.vrrpOn(device, logical)?.mac === frame.destination) ||
      (this.haRole(device) === "active" && device.firewall?.ha?.virtual.some((item) => item.portId === logical.portId && item.mac === frame.destination) === true);
    const candidate = frame.payload.kind === "ipv6" ? this.slaacAddresses.get(device.id + "/" + logical.portId) : undefined;
    const dhcpv6Candidate = frame.payload.kind === "ipv6" ? this.dhcpv6Clients.get(device.id + "/" + logical.portId) : undefined;
    const joinsIpv6 = frame.payload.kind === "ipv6" && (
      (frame.destination === IPV6_ALL_NODES_MAC && logical.ipv6 !== undefined) ||
      logical.ipv6?.some((address) => ipv6SolicitedNode(address.address).mac === frame.destination) ||
      (candidate?.phase === "tentative" && ipv6SolicitedNode(candidate.address).mac === frame.destination) ||
      (dhcpv6Candidate?.phase === "tentative" && dhcpv6Candidate.address !== undefined && ipv6SolicitedNode(dhcpv6Candidate.address).mac === frame.destination) ||
      (frame.destination === DHCPV6_SERVERS_MAC && this.configurations[device.id]?.ipv6Interfaces?.[logical.portId]?.dhcpPool !== undefined) ||
      (frame.destination === OSPFV3_ALL_ROUTERS_MAC && ospfv3Port(this.configurations[device.id]?.ospfv3, logical, this.isUp) !== null));
    if (frame.destination !== logical.mac && frame.destination !== BROADCAST_MAC && !vrrpMaster && !joinsIpv6 && !this.joinsGroup(device, logical, frame.destination)) {
      this.emit("nic.filtered", { destination: frame.destination, own: logical.mac }, { device, port: logical, exchange, pdu: frame });
      return;
    }
    if (frame.payload.kind === "arp") this.onArp(device, logical, frame.payload, exchange);
    else if (frame.payload.kind === "ipv4") this.onIpv4(device, logical, frame.payload, exchange);
    else if (frame.payload.message.type === "ospfv3-hello") this.onOspfv3Hello(device, logical, frame.payload, frame.source);
    else this.onIpv6(device, logical, frame.payload, frame.source, exchange);
  }

  /**
   * VLAN d'une trame entrant dans un switch (IEEE 802.1Q) : port d'accès →
   * son VLAN (trame étiquetée refusée) ; trunk → étiquette, ou VLAN natif
   * sans étiquette (VLAN non autorisé refusé). null : trame refusée.
   */
  private classify(device: RuntimeDevice, port: RuntimePort, frame: EthernetFrame, exchange: string | null): number | null {
    const switchport = this.switchportOf(device, port) ?? DEFAULT_SWITCHPORT;
    const where = { device, port, exchange, pdu: frame };
    if (switchport.mode === "access") {
      if (frame.vlan === undefined) return switchport.vlan;
      this.emit("vlan.tagged-dropped", { vlan: frame.vlan, accessVlan: switchport.vlan, linkId: port.linkId }, where);
      return null;
    }
    const vlan = frame.vlan ?? switchport.nativeVlan;
    if (carriesVlan(switchport, vlan)) return vlan;
    this.emit("vlan.not-allowed", { vlan, tagged: frame.vlan !== undefined, linkId: port.linkId }, where);
    return null;
  }

  // ---------------------------------------------------------------- Commutation

  private switchFrame(device: RuntimeDevice, port: RuntimePort, frame: EthernetFrame, exchange: string | null, vlan: number): void {
    const state = this.state(device.id);
    const where = { device, port, exchange, pdu: frame };
    this.learnMac(device, state, port, frame.source, vlan, where);

    if (frame.destination === BROADCAST_MAC) {
      this.flood(device, port, frame, exchange, vlan, "switch.flood-broadcast");
      return;
    }
    // Multidiffusion : sans suivi des groupes (IGMP), la trame est répétée comme une diffusion.
    if (isGroupMac(frame.destination)) {
      this.flood(device, port, frame, exchange, vlan, "switch.flood-multicast");
      return;
    }
    const entry = state.macTable.get(macKey(vlan, frame.destination));
    if (!entry) {
      this.flood(device, port, frame, exchange, vlan, "switch.flood-unknown");
      return;
    }
    if (entry.portId === port.portId) {
      this.emit("switch.filter", { mac: frame.destination, vlan }, where);
      return;
    }
    const out = device.portById.get(entry.portId);
    if (!out) return;
    const outStp = this.stpPorts.get(stpPortKey(device.id, out.portId));
    if (outStp && outStp.state !== "forwarding") {
      this.emit("stp.discarded", { state: outStp.state, role: outStp.role, outPort: out.portId }, where);
      return;
    }
    this.emit("switch.forward", { mac: frame.destination, outPort: entry.portId, vlan }, where);
    if (out.internal) this.toInternal(device, out, frame, exchange);
    else this.transmit(device, out, frame, exchange, vlan);
  }

  private learnMac(device: RuntimeDevice, state: DeviceState, port: RuntimePort, mac: MacAddress, vlan: number, where: Where): void {
    const aging = this.parameters.macAgingTime;
    const key = macKey(vlan, mac);
    const entry = state.macTable.get(key);
    if (!entry) {
      state.macTable.set(key, { vlan, mac, portId: port.portId, updatedAt: this.clock });
      this.emit("switch.learn", { mac, expiresAt: this.clock + aging, vlan }, where);
      if (!state.macTimers.has(key)) {
        state.macTimers.add(key);
        this.schedule(this.clock + aging, { type: "mac-aging", deviceId: device.id, key }, true);
      }
    } else if (entry.portId !== port.portId) {
      this.emit("switch.move", { mac, previousPort: entry.portId, vlan }, where);
      entry.portId = port.portId;
      entry.updatedAt = this.clock;
    } else {
      entry.updatedAt = this.clock;
    }
    this.dirtyDevices.add(device.id);
  }

  private flood(
    device: RuntimeDevice,
    ingress: RuntimePort,
    frame: EthernetFrame,
    exchange: string | null,
    vlan: number,
    code: "switch.flood-broadcast" | "switch.flood-multicast" | "switch.flood-unknown",
  ): void {
    // Diffusion limitée au VLAN : ports actifs qui le transportent, sauf le port d'entrée.
    const outPorts = device.ports.filter(
      (port) => {
        if (port === ingress || !this.switchPortUp(port) || !this.stpForwards(device, port)) return false;
        const switchport = this.switchportOf(device, port);
        if (switchport === null || carriesVlan(switchport, vlan)) return true;
        if (switchport.mode === "trunk" && port.linkId !== null) {
          this.emit("vlan.egress-not-allowed", { vlan, linkId: port.linkId }, { device, port, exchange, pdu: frame });
        }
        return false;
      },
    );
    this.emit(code, { mac: frame.destination, outPorts: outPorts.map((port) => port.portId).join(", "), count: outPorts.length, vlan }, {
      device,
      port: ingress,
      exchange,
      pdu: frame,
    });
    for (const port of outPorts) {
      if (port.internal) this.toInternal(device, port, frame, exchange);
      else this.transmit(device, port, frame, exchange, vlan);
    }
  }

  private onMacAging(deviceId: string, key: string): void {
    const device = this.device(deviceId);
    const state = this.state(deviceId);
    state.macTimers.delete(key);
    const entry = state.macTable.get(key);
    if (!entry) return;
    const expiresAt = entry.updatedAt + this.parameters.macAgingTime;
    if (expiresAt <= this.clock) {
      state.macTable.delete(key);
      this.dirtyDevices.add(deviceId);
      this.emit("switch.expire", { mac: entry.mac, vlan: entry.vlan }, { device, port: device.portById.get(entry.portId) });
      return;
    }
    // Entrée rafraîchie depuis : la vérification est reportée à sa nouvelle échéance.
    state.macTimers.add(key);
    this.schedule(expiresAt, { type: "mac-aging", deviceId, key }, true);
  }

  // ---------------------------------------------------------------- ARP

  private onArp(device: RuntimeDevice, port: RuntimePort, arp: ArpPacket, exchange: string | null): void {
    const where = { device, port, exchange, pdu: arp };
    const state = this.state(device.id);
    if (!port.ipv4) {
      // Réponse à une requête émise avant la perte de l'adresse (DHCPRELEASE en attente de résolution).
      if (arp.operation === "reply" && arp.targetMac === port.mac && state.pending.has(arpKey(port.portId, arp.senderIp))) {
        this.emit("arp.reply-received", { senderIp: arp.senderIp, senderMac: arp.senderMac }, where);
        this.learnArp(device, state, port, arp.senderIp, arp.senderMac, exchange);
        this.releasePending(device, state, port, arp.senderIp, arp.senderMac);
        return;
      }
      this.emit("arp.no-address", { targetIp: arp.targetIp }, where);
      return;
    }
    // Adresse virtuelle VRRP : seul le maître répond, avec la MAC virtuelle (RFC 5798 §6.4.3, étape 610).
    const group = this.vrrpOn(device, port);
    if (group?.state === "master" && arp.operation === "request" && arp.targetIp === group.address && arp.senderIp !== group.address) {
      this.learnArp(device, state, port, arp.senderIp, arp.senderMac, exchange);
      const reply: EthernetFrame = {
        kind: "ethernet",
        source: group.mac,
        destination: arp.senderMac,
        payload: { kind: "arp", operation: "reply", senderMac: group.mac, senderIp: group.address, targetMac: arp.senderMac, targetIp: arp.senderIp },
      };
      this.emit("vrrp.arp-reply", { vrid: group.vrid, address: group.address, mac: group.mac, to: arp.senderIp }, { ...where, pdu: reply.payload });
      this.transmit(device, port, reply, exchange);
      return;
    }
    // Adresse virtuelle de la HA : seul le membre actif répond, avec la MAC virtuelle.
    const haVirtual = arp.operation === "request" ? this.haVirtual(device, port.portId, parseIpv4(arp.targetIp) ?? 0) : null;
    if (haVirtual && arp.senderIp !== haVirtual.address) {
      this.learnArp(device, state, port, arp.senderIp, arp.senderMac, exchange);
      const reply: EthernetFrame = {
        kind: "ethernet",
        source: haVirtual.mac,
        destination: arp.senderMac,
        payload: { kind: "arp", operation: "reply", senderMac: haVirtual.mac, senderIp: haVirtual.address, targetMac: arp.senderMac, targetIp: arp.senderIp },
      };
      this.emit("ha.arp-reply", { address: haVirtual.address, mac: haVirtual.mac, to: arp.senderIp }, { ...where, pdu: reply.payload });
      this.transmit(device, port, reply, exchange);
      return;
    }
    // Adresse virtuelle d'un pare-feu (NAT de destination) : il répond pour elle sur l'interface liée (ARP mandataire).
    if (arp.operation === "request" && arp.targetIp !== port.ipv4.address && device.firewall && this.haRole(device) !== "passive" && this.firewallClaims(device.firewall, port, arp.targetIp)) {
      this.learnArp(device, state, port, arp.senderIp, arp.senderMac, exchange);
      const reply: EthernetFrame = {
        kind: "ethernet",
        source: port.mac,
        destination: arp.senderMac,
        payload: { kind: "arp", operation: "reply", senderMac: port.mac, senderIp: arp.targetIp, targetMac: arp.senderMac, targetIp: arp.senderIp },
      };
      this.emit("fw.proxy-arp", { address: arp.targetIp, to: arp.senderIp }, { ...where, pdu: reply.payload });
      this.transmit(device, port, reply, exchange);
      return;
    }
    if (arp.targetIp !== port.ipv4.address) {
      this.emit("arp.not-target", { targetIp: arp.targetIp, senderIp: arp.senderIp }, where);
      // RFC 826 : une entrée existante est mise à jour même si la requête vise un autre hôte.
      if (state.arp.has(arpKey(port.portId, arp.senderIp))) this.learnArp(device, state, port, arp.senderIp, arp.senderMac, exchange);
      return;
    }
    this.emit(arp.operation === "request" ? "arp.request-received" : "arp.reply-received", {
      senderIp: arp.senderIp,
      senderMac: arp.senderMac,
    }, where);
    this.learnArp(device, state, port, arp.senderIp, arp.senderMac, exchange);
    if (arp.operation === "request") {
      const reply: EthernetFrame = {
        kind: "ethernet",
        source: port.mac,
        destination: arp.senderMac,
        payload: {
          kind: "arp",
          operation: "reply",
          senderMac: port.mac,
          senderIp: port.ipv4.address,
          targetMac: arp.senderMac,
          targetIp: arp.senderIp,
        },
      };
      this.emit("arp.reply-sent", { targetIp: arp.senderIp, targetMac: arp.senderMac }, { ...where, pdu: reply.payload });
      this.transmit(device, port, reply, exchange);
    }
    this.releasePending(device, state, port, arp.senderIp, arp.senderMac);
  }

  private learnArp(device: RuntimeDevice, state: DeviceState, port: RuntimePort, ip: string, mac: MacAddress, exchange: string | null): void {
    const key = arpKey(port.portId, ip);
    const lifetime = this.arpLifetime(device);
    const entry = state.arp.get(key);
    const where = { device, port, exchange };
    if (entry) {
      const previousMac = entry.mac;
      entry.mac = mac;
      entry.updatedAt = this.clock;
      this.emit("arp.entry-updated", { ip, mac, previousMac, expiresAt: this.clock + lifetime }, where);
    } else {
      state.arp.set(key, { ip, portId: port.portId, mac, updatedAt: this.clock });
      this.emit("arp.entry-added", { ip, mac, expiresAt: this.clock + lifetime }, where);
      if (!state.arpTimers.has(key)) {
        state.arpTimers.add(key);
        this.schedule(this.clock + lifetime, { type: "arp-expiry", deviceId: device.id, key }, true);
      }
    }
    this.dirtyDevices.add(device.id);
  }

  private onArpExpiry(deviceId: string, key: string): void {
    const device = this.device(deviceId);
    const state = this.state(deviceId);
    state.arpTimers.delete(key);
    const entry = state.arp.get(key);
    if (!entry) return;
    const expiresAt = entry.updatedAt + this.arpLifetime(device);
    if (expiresAt <= this.clock) {
      state.arp.delete(key);
      this.dirtyDevices.add(deviceId);
      this.emit("arp.entry-expired", { ip: entry.ip, mac: entry.mac }, { device, port: device.portById.get(entry.portId) });
      return;
    }
    state.arpTimers.add(key);
    this.schedule(expiresAt, { type: "arp-expiry", deviceId, key }, true);
  }

  private sendArpRequest(device: RuntimeDevice, port: RuntimePort, targetIp: string, attempt: number, exchange: string | null): void {
    if (!port.ipv4) return;
    const frame: EthernetFrame = {
      kind: "ethernet",
      source: port.mac,
      destination: BROADCAST_MAC,
      payload: { kind: "arp", operation: "request", senderMac: port.mac, senderIp: port.ipv4.address, targetMac: ZERO_MAC, targetIp },
    };
    this.emit("arp.request-sent", { targetIp, attempt, maxAttempts: this.parameters.arpMaxAttempts }, {
      device,
      port,
      exchange,
      pdu: frame.payload,
    });
    this.transmit(device, port, frame, exchange);
  }

  /** Résout l'adresse du prochain saut puis émet, ou met le paquet en attente de la réponse ARP. */
  private resolveAndSend(
    device: RuntimeDevice,
    port: RuntimePort,
    nextHop: number,
    packet: Ipv4Packet,
    origin: PacketOrigin,
    exchange: string | null,
  ): void {
    const link = port.linkId ? this.network.links.get(port.linkId) : undefined;
    if (link?.transport?.kind === "serial") {
      this.sendSerial(device, port, link, link.transport.clockBps, packet, origin, exchange);
      return;
    }
    const state = this.state(device.id);
    const ip = formatIpv4(nextHop);
    const key = arpKey(port.portId, ip);
    const where = { device, port, exchange, pdu: packet };
    const entry = state.arp.get(key);
    if (entry) {
      this.emit("arp.cache-hit", { ip, mac: entry.mac, expiresAt: entry.updatedAt + this.arpLifetime(device) }, where);
      this.sendFrame(device, port, entry.mac, packet, exchange);
      return;
    }
    this.emit("arp.cache-miss", { ip }, where);
    const pending = state.pending.get(key);
    if (pending) {
      if (pending.queue.length >= this.parameters.arpQueueLimit) {
        this.emit("arp.queue-full", { ip, limit: this.parameters.arpQueueLimit }, where);
        this.failOrigin(device, origin, "queue-full", packet, exchange);
        return;
      }
      pending.queue.push({ packet, origin, exchange });
      this.emit("arp.queued", { ip, queued: pending.queue.length }, where);
      this.dirtyDevices.add(device.id);
      return;
    }
    const resolution: PendingResolution = { ip, portId: port.portId, attempts: 1, retrySeq: -1, queue: [{ packet, origin, exchange }] };
    state.pending.set(key, resolution);
    this.dirtyDevices.add(device.id);
    this.sendArpRequest(device, port, ip, 1, exchange);
    resolution.retrySeq = this.schedule(this.clock + this.parameters.arpRetryInterval, { type: "arp-retry", deviceId: device.id, key });
  }

  private onArpRetry(deviceId: string, key: string): void {
    const device = this.device(deviceId);
    const state = this.state(deviceId);
    const pending = state.pending.get(key);
    if (!pending) return;
    const port = device.portById.get(pending.portId);
    if (!port) return;
    const first = pending.queue[0];
    if (pending.attempts < this.parameters.arpMaxAttempts) {
      pending.attempts += 1;
      this.dirtyDevices.add(deviceId);
      this.sendArpRequest(device, port, pending.ip, pending.attempts, first?.exchange ?? null);
      pending.retrySeq = this.schedule(this.clock + this.parameters.arpRetryInterval, { type: "arp-retry", deviceId, key });
      return;
    }
    state.pending.delete(key);
    this.dirtyDevices.add(deviceId);
    this.emit("arp.failed", { ip: pending.ip, attempts: pending.attempts, dropped: pending.queue.length }, {
      device,
      port,
      exchange: first?.exchange ?? null,
    });
    for (const item of pending.queue) this.failOrigin(device, item.origin, "host-unreachable", item.packet, item.exchange);
  }

  private sendSerial(device: RuntimeDevice, port: RuntimePort, link: RuntimeLink, clockBps: number, packet: Ipv4Packet, origin: PacketOrigin, exchange: string | null): void {
    const where = { device, port, exchange, pdu: packet };
    if (!carries(link) || clockBps === 0) {
      this.emit("serial.down", { linkId: link.id }, where);
      this.failOrigin(device, origin, "host-unreachable", packet, exchange);
      return;
    }
    const peer = peerOf(link, device.id, port.portId);
    const bytes = ipv4Bytes(packet) + 8;
    const departure = Math.max(this.clock + this.latency(device), port.txFreeAt);
    port.txFreeAt = departure + Math.ceil(bytes * 8 * 1_000_000_000 / clockBps);
    const arrival = port.txFreeAt + this.parameters.propagationDelay;
    this.emit("serial.transmit", { linkId: link.id, toDeviceId: peer.deviceId, toPortId: peer.portId, clockBps, bytes, arrival }, where);
    this.schedule(arrival, { type: "serial-packet", to: peer, linkId: link.id, packet, exchange });
  }

  private releasePending(device: RuntimeDevice, state: DeviceState, port: RuntimePort, ip: string, mac: MacAddress): void {
    const key = arpKey(port.portId, ip);
    const pending = state.pending.get(key);
    if (!pending) return;
    state.pending.delete(key);
    this.cancel(pending.retrySeq);
    this.dirtyDevices.add(device.id);
    this.emit("arp.resolved", { ip, mac, released: pending.queue.length }, { device, port, exchange: pending.queue[0]?.exchange ?? null });
    for (const item of pending.queue) this.sendFrame(device, port, mac, item.packet, item.exchange);
  }

  private sendFrame(device: RuntimeDevice, port: RuntimePort, mac: MacAddress, packet: Ipv4Packet, exchange: string | null): void {
    this.transmit(device, port, { kind: "ethernet", source: port.mac, destination: mac, payload: packet }, exchange);
  }

  // ---------------------------------------------------------------- IPv4

  private onIpv4(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, exchange: string | null): void {
    const where = { device, port, exchange, pdu: packet };
    const destination = parseIpv4(packet.destination) ?? 0;
    // Diffusion limitée : remise à l'équipement (DHCP), jamais relayée.
    if (packet.destination === LIMITED_BROADCAST) {
      if (packet.payload.kind === "udp") this.onUdp(device, port, packet, packet.payload, exchange);
      else this.emit("ip.broadcast-dropped", { destination: packet.destination }, where);
      return;
    }
    // Groupe 224.0.0.9 (routeurs RIP) : remis localement, jamais relayé (bloc de contrôle du réseau local, RFC 5771 §4).
    if (packet.destination === RIP_MULTICAST || packet.destination === OSPF_ALL_ROUTERS || packet.destination === OSPF_ALL_DROUTERS || packet.destination === VRRP_MULTICAST) {
      if (packet.payload.kind === "udp") this.onUdp(device, port, packet, packet.payload, exchange);
      else if (packet.payload.kind === "ospf") this.onOspf(device, port, packet, packet.payload, exchange);
      else if (packet.payload.kind === "vrrp") this.onVrrp(device, port, packet, packet.payload, exchange);
      else this.emit("ip.broadcast-dropped", { destination: packet.destination }, where);
      return;
    }
    if (device.firewall) {
      this.firewallReceive(device, port, packet, exchange);
      return;
    }
    // Adresse virtuelle d'un routeur qui n'en est pas propriétaire : Accept_Mode faux par défaut, paquet refusé (RFC 5798 §6.4.3, étape 650).
    const virtual = device.kind === "router" ? device.ports.map((item) => this.vrrpOn(device, item)).find((group) => group && !group.owner && group.value === destination) : undefined;
    if (virtual) {
      this.emit("vrrp.not-accepted", { vrid: virtual.vrid, address: virtual.address, state: virtual.state }, where);
      return;
    }
    if (this.ownsAddress(device, destination)) {
      this.emit("ip.local", { destination: packet.destination }, where);
      this.deliverLocal(device, packet, exchange, port);
      return;
    }
    if (!isForwarding(device.kind)) {
      this.emit("ip.not-for-host", { destination: packet.destination }, where);
      return;
    }
    const directedBroadcast = device.ports.some((item) => item.ipv4 && item.ipv4.prefixLength <= 30 && item.ipv4.broadcast === destination);
    if (destination === 0xffffffff || directedBroadcast) {
      this.emit("ip.broadcast-dropped", { destination: packet.destination }, where);
      return;
    }
    if (packet.ttl <= 1) {
      this.emit("ip.ttl-expired", { ttl: packet.ttl }, where);
      this.sendIcmpError(device, packet, "time-exceeded", 0, exchange);
      return;
    }
    this.forward(device, packet, exchange, where);
  }

  /** Relais d'un routeur (ou d'un pare-feu après sa décision) : route, TTL décrémenté, résolution ARP. */
  private forward(device: RuntimeDevice, packet: Ipv4Packet, exchange: string | null, where: Where, domain: string | null = null): RuntimePort | null {
    const destination = parseIpv4(packet.destination) ?? 0;
    const blackhole = device.firewall ? this.tunnelDown(device, destination) : null;
    if (blackhole) {
      this.emit("vpn.no-tunnel", { tunnel: blackhole.name, destination: packet.destination, status: blackhole.status, remote: blackhole.remote }, where);
      return null;
    }
    const routes = this.domainRoutes(device, domain);
    const route = lookup(routes, destination);
    if (!route?.port) {
      this.emit("ip.no-route", { destination: packet.destination, reason: this.noRouteReason(device, routes) }, where);
      this.sendIcmpError(device, packet, "destination-unreachable", 0, exchange);
      return null;
    }
    const forwarded: Ipv4Packet = { ...packet, ttl: packet.ttl - 1 };
    this.emit("ip.forward", { ...routeParams(route, destination), ttl: forwarded.ttl }, { ...where, pdu: forwarded });
    if (route.tunnel !== undefined) {
      this.vpnSend(device, route.tunnel, forwarded, exchange);
      return route.port;
    }
    this.resolveAndSend(device, route.port, route.nextHop ?? destination, forwarded, { kind: "forwarded" }, exchange);
    return route.port;
  }

  // ---------------------------------------------------------------- Pare-feu (v18)

  private firewallState(deviceId: string): FirewallState {
    let state = this.firewalls.get(deviceId);
    if (!state) {
      state = { sessions: new Map(), replies: new Map(), hits: new Map(), implicitHits: 0, log: [], nextSession: 1 };
      this.firewalls.set(deviceId, state);
    }
    return state;
  }

  /**
   * Adresses pour lesquelles le pare-feu répond à l'ARP sur cette interface :
   * adresses virtuelles qui lui sont liées, adresses des plages de NAT source
   * comprises dans le réseau de l'interface.
   */
  private firewallClaims(firewall: NonNullable<RuntimeDevice["firewall"]>, port: RuntimePort, address: string): boolean {
    if (firewall.virtualIps.some((vip) => vip.interface === port.portId && vip.external === address)) return true;
    const value = (parseIpv4(address) ?? 0) >>> 0;
    const ipv4 = port.ipv4;
    if (!ipv4 || networkAddress(value, ipv4.prefixLength) >>> 0 !== networkAddress(ipv4.value, ipv4.prefixLength) >>> 0) return false;
    return [...firewall.pools.values()].some(([start, end]) => value >= start && value <= end);
  }

  /** Minute de la semaine selon l'horloge simulée du pare-feu (lundi 0 h 00 = 0). */
  private firewallMinute(firewall: NonNullable<RuntimeDevice["firewall"]>): { day: WeekDay; minutes: number } {
    const minute = (firewall.clockStart + Math.floor(this.clock / fromSeconds(60))) % (7 * 1440);
    return { day: WEEK_DAYS[Math.floor(minute / 1440)] ?? "mon", minutes: minute % 1440 };
  }

  /** Relais d'un paquet accepté (session ou nouveau flux) : TTL, puis route et émission comme un routeur. */
  private firewallRelay(device: RuntimeDevice, packet: Ipv4Packet, exchange: string | null, where: Where, domain: string): void {
    if (packet.ttl <= 1) {
      this.emit("ip.ttl-expired", { ttl: packet.ttl }, where);
      this.sendIcmpError(device, packet, "time-exceeded", 0, exchange);
      return;
    }
    this.forward(device, packet, exchange, where, domain);
  }

  /** Pare-feu logique d'une interface (sous-interface : celui de son port) ; « root » sans pare-feu logique. */
  private domainOf(device: RuntimeDevice, port: RuntimePort): string {
    return device.firewall?.domains.get(port.parent ?? port.portId) ?? ROOT_DOMAIN;
  }

  /** Routes d'un pare-feu logique : celles dont l'interface de sortie lui appartient (toutes sans pare-feu logique). */
  private domainRoutes(device: RuntimeDevice, domain: string | null): Route[] {
    const routes = this.routes(device);
    if (domain === null || !device.firewall || device.firewall.domainNames.length === 0) return routes;
    return routes.filter((route) => !route.port || this.domainOf(device, route.port) === domain);
  }

  /** Flux vers un autre pare-feu logique : refusé et journalisé, quelle que soit la politique. */
  private domainIsolated(device: RuntimeDevice, state: FirewallState, flow: { protocol: "tcp" | "udp" | "icmp"; port: number | null }, packet: Ipv4Packet, fromDomain: string, toDomain: string, where: Where): void {
    this.dirtyDevices.add(device.id);
    this.logTraffic(state, { event: "isolation", detail: toDomain, policyId: 0, action: "deny", protocol: flow.protocol, source: packet.source, destination: packet.destination, port: flow.port, fromZone: null, toZone: null, domain: fromDomain });
    this.emit("fw.domain-isolated", { protocol: flow.protocol, source: packet.source, destination: packet.destination, fromDomain, toDomain }, where);
  }

  /**
   * Ordre de traitement d'un paquet reçu par le pare-feu (docs/protocols/pare-feu.md) :
   * 1. erreur ICMP liée à une session : traduite si besoin, puis relayée ;
   * 2. session existante, dans un sens ou dans l'autre : traduite, relayée ;
   * 3. NAT de destination (adresse virtuelle de l'interface de réception) ;
   * 4. sinon, paquet destiné au pare-feu : accès d'administration (ping) ;
   * 5. TTL, nouveau flux bien formé (SYN, demande d'écho) ;
   * 6. route vers la destination traduite, zones, première politique active
   *    (horaire compris) ; à défaut, refus implicite ;
   * 7. acceptation : NAT source, session, relais.
   */
  private firewallReceive(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, exchange: string | null, fromTunnel = false): void {
    const firewall = device.firewall;
    if (!firewall) return;
    const where: Where = { device, port, exchange, pdu: packet };
    // Membre passif d'une HA (ou pas encore élu) : il ne traite aucun paquet ; l'actif tient les adresses virtuelles.
    const role = this.haRole(device);
    if (role !== null && role !== "active") {
      this.emit("ha.standby-dropped", { role, source: packet.source, destination: packet.destination }, where);
      return;
    }
    const state = this.firewallState(device.id);
    const payload = packet.payload;
    const destinationValue = parseIpv4(packet.destination) ?? 0;
    const ingressDomain = this.domainOf(device, port);
    // 1. Erreur ICMP : relayée seulement si le datagramme cité appartient à une session (trafic lié).
    if (payload.kind === "icmp" && isIcmpError(payload)) {
      const quoted = payload.original;
      const header = quoted.header;
      const ports = header.kind === "icmp" ? [header.identifier, header.identifier] : [header.sourcePort, header.destinationPort];
      // Datagramme cité retourné : clé de retour (erreur sur un paquet sorti à l'aller) ou clé d'aller (erreur sur une réponse).
      const back = tupleKey(header.kind, quoted.destination, ports[1] ?? 0, quoted.source, ports[0] ?? 0);
      const forwardKey = state.replies.get(back);
      const session = forwardKey === undefined ? state.sessions.get(back) : state.sessions.get(forwardKey);
      if (!session) {
        this.emit("fw.no-session", { protocol: "icmp", source: packet.source, destination: packet.destination, reason: "unrelated-error" }, where);
        return;
      }
      const toOriginator = forwardKey !== undefined;
      const translated: Ipv4Packet = toOriginator
        ? {
            ...packet,
            destination: session.source,
            payload: { ...payload, original: { ...quoted, source: session.source, destination: session.destination, header: rewriteHeader(header, session.sourcePort, session.destinationPort) } },
          }
        : {
            ...packet,
            destination: session.natDestination,
            payload: { ...payload, original: { ...quoted, source: session.natDestination, destination: session.natSource, header: rewriteHeader(header, session.natDestinationPort, session.natSourcePort) } },
          };
      this.emit("fw.related", { sessionId: session.id, type: payload.type, code: payload.code, translated: translated.destination !== packet.destination }, where);
      this.firewallRelay(device, translated, exchange, { ...where, pdu: translated }, session.domain);
      return;
    }
    const flow = flowOf(packet);
    // 2. Session existante : traduction de la session, puis relais sans nouvelle décision.
    if (flow) {
      const key = tupleKey(flow.protocol, packet.source, flow.sourcePort, packet.destination, flow.destinationPort);
      const replyOf = state.replies.get(key);
      const existing = state.sessions.get(key) ?? (replyOf === undefined ? undefined : state.sessions.get(replyOf));
      if (existing) {
        const direction = state.sessions.has(key) ? "original" : "reply";
        // Profil de sécurité : inspection des requêtes et réponses web de la session (blocage éventuel).
        if (existing.profile && payload.kind === "tcp" && payload.payload?.kind === "http" && this.inspectWeb(device, state, key, existing, direction, payload.payload, exchange, where)) return;
        const translated =
          direction === "original"
            ? rewritePacket(packet, existing.natSource, existing.natSourcePort, existing.natDestination, existing.natDestinationPort)
            : rewritePacket(packet, existing.destination, existing.destinationPort, existing.source, existing.sourcePort);
        this.advanceSession(device, existing, direction, packet);
        this.emit("fw.session", { sessionId: existing.id, direction, state: existing.state, policyId: existing.policyId, translated: translated.source !== packet.source || translated.destination !== packet.destination }, where);
        this.firewallRelay(device, translated, exchange, { ...where, pdu: translated }, existing.domain);
        return;
      }
    }
    // 3. NAT de destination : adresse virtuelle liée à l'interface de réception (et au port, s'il est précisé).
    const vip = flow && !fromTunnel
      ? firewall.virtualIps.find(
          (item) => item.interface === port.portId && item.external === packet.destination && (item.protocol === null || (item.protocol === flow.protocol && item.externalPort === flow.destinationPort)),
        )
      : undefined;
    // 4. Paquet destiné au pare-feu lui-même : seul le ping autorisé sur l'interface de réception lui est remis.
    if (!vip && this.ownsAddress(device, destinationValue)) {
      // Adresse d'une interface d'un autre pare-feu logique : injoignable, comme tout ce qui lui appartient.
      const owner = device.ports.find((item) => item.ipv4?.value === destinationValue) ?? device.portById.get(this.haVirtualPort(device, destinationValue) ?? "");
      const ownerDomain = owner ? this.domainOf(device, owner) : ingressDomain;
      if (ownerDomain !== ingressDomain) {
        const ports = flowOf(packet);
        this.domainIsolated(device, state, { protocol: ports?.protocol ?? "icmp", port: ports && ports.protocol !== "icmp" ? ports.destinationPort : null }, packet, ingressDomain, ownerDomain, where);
        return;
      }
      if (payload.kind === "icmp" && payload.type === "echo-reply" && this.sdwanReply(device, packet, payload.identifier, payload.sequence, exchange)) return;
      if (!fromTunnel && payload.kind === "udp" && payload.destinationPort === IKE_PORT && payload.payload.kind === "ike") {
        this.onIke(device, port, packet, payload.payload, exchange);
        return;
      }
      if (!fromTunnel && payload.kind === "esp") {
        this.onEsp(device, port, packet, payload, exchange);
        return;
      }
      if (payload.kind === "icmp" && payload.type === "echo-request" && firewall.adminPing.has(port.portId)) {
        this.emit("ip.local", { destination: packet.destination }, where);
        this.deliverLocal(device, packet, exchange, port);
      } else {
        this.emit("fw.local-denied", { source: packet.source, protocol: payload.kind, interface: port.portId }, where);
      }
      return;
    }
    // 5. Relais : diffusion dirigée refusée, TTL comme un routeur, nouveau flux bien formé.
    const directedBroadcast = device.ports.some((item) => item.ipv4 && item.ipv4.prefixLength <= 30 && item.ipv4.broadcast === destinationValue);
    if (destinationValue === 0xffffffff || directedBroadcast) {
      this.emit("ip.broadcast-dropped", { destination: packet.destination }, where);
      return;
    }
    if (packet.ttl <= 1) {
      this.emit("ip.ttl-expired", { ttl: packet.ttl }, where);
      this.sendIcmpError(device, packet, "time-exceeded", 0, exchange);
      return;
    }
    if (!flow) {
      this.emit("fw.no-session", { protocol: payload.kind, source: packet.source, destination: packet.destination, reason: "not-tracked" }, where);
      return;
    }
    if ((payload.kind === "tcp" && !(payload.flags.syn && !payload.flags.ack)) || (payload.kind === "icmp" && payload.type !== "echo-request")) {
      this.emit("fw.no-session", { protocol: flow.protocol, source: packet.source, destination: packet.destination, reason: payload.kind === "tcp" ? "not-syn" : "reply" }, where);
      return;
    }
    const natDestination = vip ? vip.mapped : packet.destination;
    const natDestinationPort = vip?.mappedPort ?? flow.destinationPort;
    const dnat = vip ? rewritePacket(packet, packet.source, flow.sourcePort, natDestination, natDestinationPort) : packet;
    if (vip) this.emit("fw.dnat", { vip: vip.name, destination: packet.destination, port: flow.protocol === "icmp" ? null : flow.destinationPort, mapped: natDestination, mappedPort: flow.protocol === "icmp" ? null : natDestinationPort }, where);
    // 6. Route vers la destination traduite, zones, politique. Réseau d'un tunnel non établi : rien ne part en clair.
    const blackhole = this.tunnelDown(device, parseIpv4(natDestination) ?? 0);
    if (blackhole) {
      this.emit("vpn.no-tunnel", { tunnel: blackhole.name, destination: natDestination, status: blackhole.status, remote: blackhole.remote }, where);
      return;
    }
    const route = lookup(this.domainRoutes(device, ingressDomain), parseIpv4(natDestination) ?? 0);
    // Destination mieux routée par un autre pare-feu logique (son réseau, par exemple) : refusée par l'isolement,
    // au lieu de suivre une route moins précise (la route par défaut) du pare-feu logique d'entrée.
    const elsewhere = firewall.domainNames.length > 0 ? lookup(this.routes(device), parseIpv4(natDestination) ?? 0) : null;
    if (elsewhere?.port && this.domainOf(device, elsewhere.port) !== ingressDomain && elsewhere.prefixLength > (route?.prefixLength ?? -1)) {
      this.domainIsolated(device, state, { protocol: flow.protocol, port: flow.protocol === "icmp" ? null : natDestinationPort }, dnat, ingressDomain, this.domainOf(device, elsewhere.port), where);
      return;
    }
    if (!route?.port) {
      this.forward(device, dnat, exchange, where, ingressDomain);
      return;
    }
    const fromZone = fromTunnel ? "vpn" : (firewall.zones.get(port.portId) ?? null);
    const toZone = route.kind === "vpn" ? "vpn" : (firewall.zones.get(route.port.parent ?? route.port.portId) ?? null);
    const sourceValue = parseIpv4(packet.source) ?? 0;
    const natDestinationValue = parseIpv4(natDestination) ?? 0;
    const servicePort = flow.protocol === "icmp" ? null : natDestinationPort;
    const now = this.firewallMinute(firewall);
    const matches = (item: (typeof firewall.policies)[number]) =>
      item.enabled &&
      fromZone !== null &&
      toZone !== null &&
      item.from.has(fromZone) &&
      item.to.has(toZone) &&
      addressInSet(item.sources, sourceValue) &&
      addressInSet(item.destinations, natDestinationValue) &&
      serviceMatches(item.services, flow.protocol, servicePort);
    const inSchedule = (item: (typeof firewall.policies)[number]) => item.schedule === null || scheduleActive(item.schedule, now.day, now.minutes);
    const policy = firewall.policies.find((item) => matches(item) && inSchedule(item));
    // Politique écartée par son horaire, avant celle qui s'applique : signalée pour l'explication.
    const skipped = firewall.policies.find((item) => matches(item) && !inSchedule(item) && (!policy || firewall.policies.indexOf(item) < firewall.policies.indexOf(policy)));
    const flowParams = { protocol: flow.protocol, source: packet.source, destination: natDestination, port: servicePort, fromZone, toZone, outOfSchedule: skipped?.id ?? null };
    this.dirtyDevices.add(device.id);
    if (!policy) {
      state.implicitHits += 1;
      this.logTraffic(state, { event: "traffic", detail: null, policyId: 0, action: "deny", protocol: flow.protocol, source: packet.source, destination: natDestination, port: servicePort, fromZone, toZone, domain: ingressDomain });
      this.emit("fw.deny", { ...flowParams, policyId: 0, reason: fromZone === null || toZone === null ? "no-zone" : "implicit", interface: fromZone === null ? port.portId : (route.port.parent ?? route.port.portId) }, where);
      return;
    }
    state.hits.set(policy.id, (state.hits.get(policy.id) ?? 0) + 1);
    if (policy.log) this.logTraffic(state, { event: "traffic", detail: null, policyId: policy.id, action: policy.action, protocol: flow.protocol, source: packet.source, destination: natDestination, port: servicePort, fromZone, toZone, domain: ingressDomain });
    if (policy.action !== "accept") {
      this.emit(policy.action === "deny" ? "fw.deny" : "fw.reject", { ...flowParams, policyId: policy.id, name: policy.name, reason: "policy" }, where);
      if (policy.action === "reject") this.sendIcmpError(device, packet, "destination-unreachable", ICMP_ADMIN_PROHIBITED, exchange);
      return;
    }
    // 7. NAT source : adresse de l'interface de sortie ou d'une plage ; port conservé s'il est libre, sinon le premier libre (PAT).
    let natSource = packet.source;
    let natSourcePort = flow.sourcePort;
    if (policy.sourceNat !== null) {
      // Port (ou identifiant d'écho) déjà pris si une session attend une réponse vers cette adresse et ce port.
      const taken = (address: string) => (candidate: number) =>
        state.replies.has(flow.protocol === "icmp" ? tupleKey("icmp", natDestination, candidate, address, candidate) : tupleKey(flow.protocol, natDestination, natDestinationPort, address, candidate));
      const range = policy.sourceNat === NAT_INTERFACE ? null : firewall.pools.get(policy.sourceNat);
      const candidates = range ? Array.from({ length: Math.min(range[1] - range[0] + 1, 256) }, (_, index) => formatIpv4(range[0] + index)) : [route.port.ipv4?.address ?? packet.source];
      const chosen = candidates.flatMap((address) => {
        const free = freePort(flow.sourcePort, taken(address));
        return free === null ? [] : [{ address, port: free }];
      })[0];
      if (!chosen) {
        this.emit("fw.deny", { ...flowParams, policyId: policy.id, reason: "nat-exhausted" }, where);
        return;
      }
      natSource = chosen.address;
      natSourcePort = chosen.port;
      this.emit("fw.snat", { source: packet.source, sourcePort: flow.protocol === "icmp" ? null : flow.sourcePort, natSource, natSourcePort: flow.protocol === "icmp" ? null : natSourcePort, pool: policy.sourceNat }, where);
    }
    // Écho ICMP : l'identifiant tient lieu des deux ports, traduit des deux côtés.
    const finalDestinationPort = flow.protocol === "icmp" ? natSourcePort : natDestinationPort;
    const session: FirewallSession = {
      id: state.nextSession,
      protocol: flow.protocol,
      source: packet.source,
      sourcePort: flow.sourcePort,
      destination: packet.destination,
      destinationPort: flow.destinationPort,
      natSource,
      natSourcePort,
      natDestination,
      natDestinationPort: finalDestinationPort,
      fromZone: fromZone ?? "lan",
      toZone: toZone ?? "lan",
      policyId: policy.id,
      profile: policy.profile,
      domain: ingressDomain,
      state: flow.protocol === "tcp" ? "syn-sent" : flow.protocol === "udp" ? "unreplied" : "active",
      firstFin: null,
      packets: 1,
      expiresAt: 0,
      generation: 0,
    };
    const key = tupleKey(flow.protocol, packet.source, flow.sourcePort, packet.destination, flow.destinationPort);
    state.nextSession += 1;
    state.sessions.set(key, session);
    state.replies.set(tupleKey(flow.protocol, natDestination, finalDestinationPort, natSource, natSourcePort), key);
    this.armFirewallExpiry(device, key, session);
    this.emit("fw.accept", { ...flowParams, policyId: policy.id, name: policy.name, sessionId: session.id }, where);
    const translated = rewritePacket(packet, natSource, natSourcePort, natDestination, finalDestinationPort);
    this.forward(device, translated, exchange, { ...where, pdu: translated }, ingressDomain);
  }

  /**
   * Profil de sécurité simulé sur un message web d'une session :
   * - requête : catégorie et application d'après le nom d'hôte (lisible même
   *   en HTTPS, comme l'indication de nom de serveur) ; IPS sur le chemin,
   *   lisible seulement en clair ou avec l'inspection TLS ;
   * - réponse : antivirus sur le nom du fichier, aux mêmes conditions.
   * Blocage : RST vers le serveur ; vers le client, page de blocage 403 si le
   * contenu est lisible, sinon RST. Vrai si le message est bloqué.
   */
  private inspectWeb(device: RuntimeDevice, state: FirewallState, key: string, session: FirewallSession, direction: "original" | "reply", message: HttpMessage, exchange: string | null, where: Where): boolean {
    const profile = session.profile;
    if (!profile) return false;
    const readable = !message.encrypted || profile.tlsInspection;
    let block: { readonly reason: BlockReason; readonly detail: string } | null = null;
    if (message.type === "request" && direction === "original") {
      const site = siteOf(message.host);
      this.emit("fw.inspected", { host: message.host, category: site.category, application: site.application, path: readable ? message.path : null, encrypted: message.encrypted, decrypted: message.encrypted && profile.tlsInspection }, where);
      const signature = profile.ips && readable ? ipsMatch(message.path) : null;
      if (profile.categories.includes(site.category)) block = { reason: "category", detail: site.category };
      else if (profile.applications.includes(site.application)) block = { reason: "application", detail: site.application };
      else if (signature) block = { reason: "ips", detail: signature.id };
    } else if (message.type === "response" && direction === "reply" && profile.antivirus && readable && isAntivirusTestFile(message.file)) {
      block = { reason: "antivirus", detail: message.file ?? "" };
    }
    if (!block) return false;
    this.logTraffic(state, { event: block.reason, detail: block.detail, policyId: session.policyId, action: "deny", protocol: "tcp", source: session.source, destination: session.natDestination, port: session.natDestinationPort, fromZone: session.fromZone, toZone: session.toZone, domain: session.domain });
    this.dirtyDevices.add(device.id);
    session.state = "close";
    this.armFirewallExpiry(device, key, session);
    const flags = (rst: boolean) => ({ syn: false, ack: true, rst, fin: false });
    const forge = (source: string, sourcePort: number, destination: string, destinationPort: number, rst: boolean, payload: HttpResponse | null) => {
      const segment: TcpSegment = { kind: "tcp", sourcePort, destinationPort, sequence: 0, acknowledgment: 0, flags: flags(rst), payload };
      this.sendLocal(device, { source, destination, ttl: this.initialTtl(device), payload: segment }, { kind: "local" }, exchange);
    };
    const page: HttpResponse = { kind: "http", type: "response", status: 403, file: null, bytes: BLOCK_PAGE_BYTES, encrypted: message.encrypted, block: { device: device.name, reason: block.reason, detail: block.detail } };
    this.emit("fw.blocked", { reason: block.reason, detail: block.detail, policyId: session.policyId, action: readable ? "page" : "reset", encrypted: message.encrypted }, where);
    // Vers le serveur (côté traduit) : RST ; vers le client : page de blocage, ou RST si le contenu est illisible.
    forge(session.natSource, session.natSourcePort, session.natDestination, session.natDestinationPort, true, null);
    forge(session.destination, session.destinationPort, session.source, session.sourcePort, !readable, readable ? page : null);
    return true;
  }

  /** États d'une session au fil des paquets (TCP simplifié d'après netfilter ; UDP répondu ; écho ICMP). */
  private advanceSession(device: RuntimeDevice, session: FirewallSession, direction: "original" | "reply", packet: Ipv4Packet): void {
    session.packets += 1;
    const payload = packet.payload;
    if (payload.kind === "tcp") {
      const flags = payload.flags;
      if (flags.rst) session.state = "close";
      else if (session.state === "syn-sent" && direction === "reply" && flags.syn && flags.ack) session.state = "syn-recv";
      else if (session.state === "syn-recv" && direction === "original" && flags.ack && !flags.syn) session.state = flags.fin ? "fin-wait" : "established";
      else if (session.state === "established" && flags.fin) session.state = "fin-wait";
      else if (session.state === "fin-wait" && flags.fin && direction !== session.firstFin) session.state = "last-ack";
      else if (session.state === "last-ack" && flags.ack && !flags.fin) session.state = "time-wait";
      if (flags.fin && session.firstFin === null) session.firstFin = direction;
    } else if (payload.kind === "udp" && direction === "reply") {
      session.state = "replied";
    }
    this.armFirewallExpiry(device, tupleKey(session.protocol, session.source, session.sourcePort, session.destination, session.destinationPort), session);
    this.dirtyDevices.add(device.id);
  }

  private sessionTimeout(session: FirewallSession): SimTime {
    const timeouts = this.parameters.firewallTimeouts;
    switch (session.state) {
      case "syn-sent":
        return timeouts.tcpSynSent;
      case "syn-recv":
        return timeouts.tcpSynRecv;
      case "established":
        return timeouts.tcpEstablished;
      case "fin-wait":
        return timeouts.tcpFinWait;
      case "last-ack":
        return timeouts.tcpLastAck;
      case "time-wait":
        return timeouts.tcpTimeWait;
      case "close":
        return timeouts.tcpClose;
      case "unreplied":
        return timeouts.udpUnreplied;
      case "replied":
        return timeouts.udpReplied;
      case "active":
        return timeouts.icmp;
    }
  }

  private armFirewallExpiry(device: RuntimeDevice, key: string, session: FirewallSession): void {
    session.generation += 1;
    session.expiresAt = this.clock + this.sessionTimeout(session);
    this.schedule(session.expiresAt, { type: "fw-expiry", deviceId: device.id, key, generation: session.generation }, true);
  }

  private onFirewallExpiry(deviceId: string, key: string, generation: number): void {
    const state = this.firewalls.get(deviceId);
    const session = state?.sessions.get(key);
    if (!state || session?.generation !== generation) return;
    state.sessions.delete(key);
    state.replies.delete(tupleKey(session.protocol, session.natDestination, session.natDestinationPort, session.natSource, session.natSourcePort));
    this.dirtyDevices.add(deviceId);
    this.emit("fw.session-expired", { sessionId: session.id, protocol: session.protocol, source: session.source, destination: session.destination, state: session.state }, { device: this.device(deviceId) });
  }

  private logTraffic(state: FirewallState, entry: Omit<FirewallLogView, "time">): void {
    state.log.push({ time: this.clock, ...entry });
    if (state.log.length > FIREWALL_LOG_LIMIT) state.log.splice(0, state.log.length - FIREWALL_LOG_LIMIT);
  }

  private firewallView(device: RuntimeDevice): FirewallView | null {
    const firewall = device.firewall;
    if (!firewall) return null;
    const state = this.firewalls.get(device.id);
    return {
      policies: firewall.policies.map((policy) => ({ id: policy.id, name: policy.name, enabled: policy.enabled, action: policy.action, hits: state?.hits.get(policy.id) ?? 0 })),
      implicitHits: state?.implicitHits ?? 0,
      sessions: [...(state?.sessions.values() ?? [])]
        .sort((a, b) => a.id - b.id)
        .map((session) => ({
          id: session.id,
          protocol: session.protocol,
          source: session.source,
          sourcePort: session.sourcePort,
          destination: session.destination,
          destinationPort: session.destinationPort,
          natSource: session.natSource,
          natSourcePort: session.natSourcePort,
          natDestination: session.natDestination,
          natDestinationPort: session.natDestinationPort,
          fromZone: session.fromZone,
          toZone: session.toZone,
          policyId: session.policyId,
          state: session.state,
          packets: session.packets,
          expiresAt: session.expiresAt,
          domain: session.domain,
        })),
      log: [...(state?.log ?? [])],
      domains:
        firewall.domainNames.length === 0
          ? []
          : [ROOT_DOMAIN, ...firewall.domainNames].map((name) => ({
              name,
              interfaces: device.ports.filter((port) => port.parent === null && this.domainOf(device, port) === name).map((port) => port.portId),
              sessions: [...(state?.sessions.values() ?? [])].filter((session) => session.domain === name).length,
            })),
      wallClock: this.firewallMinute(firewall),
      ha: (() => {
        const config = firewall.ha;
        const state = this.ha.get(device.id);
        return config && state
          ? {
              group: config.group,
              role: state.role,
              priority: config.priority,
              effectivePriority: state.effective,
              peer: state.peer ? { priority: state.peer.priority, role: state.peer.role, lastSeen: state.peer.lastSeen } : null,
              virtualAddresses: config.virtual.map((item) => ({ interface: item.portId, address: item.address, mac: item.mac })),
              syncedSessions: state.role === "active" ? this.firewallState(device.id).sessions.size : state.synced,
            }
          : null;
      })(),
      remoteClients: [...(this.remoteClients.get(device.id)?.values() ?? [])]
        .sort((a, b) => ((parseIpv4(a.address) ?? 0) >>> 0) - ((parseIpv4(b.address) ?? 0) >>> 0))
        .map((item) => ({ address: item.address, peer: item.peer, inboundSpi: item.inboundSpi, outboundSpi: item.outboundSpi, packetsOut: item.packetsOut, packetsIn: item.packetsIn, dpdMisses: item.dpdMisses })),
      tunnels: firewall.tunnels.map((tunnel) => {
        const state = this.tunnelState(device.id, tunnel.name);
        return {
          name: tunnel.name,
          interface: tunnel.portId,
          peer: tunnel.peer,
          localNetworks: tunnel.local.map((item) => item.text),
          remoteNetworks: tunnel.remote.map((item) => item.text),
          initiator: state?.initiator ?? false,
          status: state?.status ?? "down",
          reason: state?.reason ?? null,
          inboundSpi: state?.inboundSpi ?? null,
          outboundSpi: state?.outboundSpi ?? null,
          packetsOut: state?.packetsOut ?? 0,
          packetsIn: state?.packetsIn ?? 0,
          dpdMisses: state?.dpdMisses ?? 0,
        };
      }),
      sdwan: (() => {
        const sdwan = this.sdwan.get(device.id);
        return sdwan
          ? {
              active: sdwan.active,
              target: firewall.sdwan?.target ?? null,
              members: sdwan.members.map((member) => ({ interface: member.portId, gateway: member.gateway, priority: member.priority, state: member.state, failures: member.failures, successes: member.successes, lastRtt: member.lastRtt })),
            }
          : null;
      })(),
    };
  }

  private noRouteReason(device: RuntimeDevice, routes: readonly Route[]): NoRouteReason {
    if (!routes.some((route) => route.kind === "connected" && route.active)) {
      return device.ports.some((port) => port.ipv4) ? "interfaces-down" : "no-address";
    }
    if (device.kind === "pc" || device.kind === "ip-phone" || device.kind === "ipbx") return device.gateway ? "gateway-unreachable" : "no-gateway";
    return "no-match";
  }

  /** Émet un paquet produit par l'équipement lui-même (écho, réponse, erreur ICMP). */
  private sendLocal(device: RuntimeDevice, draft: PacketDraft, origin: PacketOrigin, exchange: string | null, viaTunnel = true): void {
    const state = this.state(device.id);
    const destination = parseIpv4(draft.destination) ?? 0;
    const identification = state.nextIdentification;
    state.nextIdentification = (state.nextIdentification + 1) & 0xffff;

    if (destination >>> 24 === 127 || this.ownsAddress(device, destination)) {
      const packet: Ipv4Packet = { kind: "ipv4", ...draft, source: draft.source ?? draft.destination, identification };
      this.emit("ip.loopback", { destination: draft.destination }, { device, exchange, pdu: packet });
      this.schedule(this.clock + this.latency(device), { type: "loopback", deviceId: device.id, packet, exchange });
      return;
    }

    const all = this.routes(device);
    // Paquets IKE et ESP : jamais par un tunnel (évite une boucle si le pair appartient aux réseaux protégés).
    const routes = viaTunnel ? all : all.filter((item) => item.tunnel === undefined);
    const route = lookup(routes, destination);
    if (!route?.port?.ipv4) {
      const reason = this.noRouteReason(device, routes);
      this.emit(
        "ip.no-route",
        { destination: draft.destination, reason, gateway: device.gateway?.address ?? null },
        { device, exchange },
      );
      this.failOrigin(device, origin, reason === "no-address" ? "no-address" : "no-route", null, exchange);
      return;
    }
    // Client VPN : le trafic tunnelé part de l'adresse attribuée par la passerelle.
    const tunnelSource = route.tunnel === CLIENT_TUNNEL ? (this.vpnClients.get(device.id)?.address ?? null) : null;
    const packet: Ipv4Packet = { kind: "ipv4", ...draft, source: draft.source ?? tunnelSource ?? route.port.ipv4.address, identification };
    this.emit("ip.route", routeParams(route, destination), { device, port: route.port, exchange, pdu: packet });
    if (route.tunnel !== undefined) {
      this.vpnSend(device, route.tunnel, packet, exchange);
      return;
    }
    this.resolveAndSend(device, route.port, route.nextHop ?? destination, packet, origin, exchange);
  }

  /** Échec d'un paquet : informe le ping émetteur, ou la source d'un paquet relayé. */
  private failOrigin(
    device: RuntimeDevice,
    origin: PacketOrigin,
    failure: PingFailure,
    packet: Ipv4Packet | null,
    exchange: string | null,
  ): void {
    if (origin.kind === "ping") {
      this.pingFailed(origin.sessionId, origin.sequence, failure);
    } else if (origin.kind === "dns") {
      // Question impossible à émettre : échec immédiat. Une question perdue ensuite (ARP sans réponse) attend la retransmission.
      if (failure === "no-address" || failure === "no-route") this.dnsSendFailed(origin.queryId, failure);
    } else if (origin.kind === "app") {
      this.appFailed(origin.connectionId, failure);
    } else if (origin.kind === "sip") {
      // Requête SIP impossible à émettre (ni adresse, ni route) : la transaction échoue tout de suite.
      if (failure === "no-address" || failure === "no-route") this.sipTransactionFailed(origin.key, failure);
    } else if (origin.kind === "forwarded" && failure === "host-unreachable" && packet) {
      this.sendIcmpError(device, packet, "destination-unreachable", 1, exchange);
    }
  }

  // ---------------------------------------------------------------- ICMP

  private deliverLocal(device: RuntimeDevice, packet: Ipv4Packet, exchange: string | null, port: RuntimePort | null = null): void {
    const message = packet.payload;
    const where = { device, exchange, pdu: packet };
    if (message.kind === "udp") {
      this.onUdp(device, port, packet, message, exchange);
      return;
    }
    if (message.kind === "ospf") {
      if (port) this.onOspf(device, port, packet, message, exchange);
      return;
    }
    if (message.kind === "tcp") {
      if (port) this.onTcp(device, port, packet, message, exchange);
      return;
    }
    if (message.kind === "vrrp") {
      if (port) this.onVrrp(device, port, packet, message, exchange);
      return;
    }
    if (message.kind === "esp") {
      const client = this.vpnClients.get(device.id);
      if (device.kind === "pc" && client) {
        if (client.status !== "up" || client.inboundSpi !== message.spi) {
          this.emit("vpn.esp-dropped", { spi: message.spi, from: packet.source, reason: "unknown-spi" }, where);
          return;
        }
        if (message.inner.destination !== client.address || !inNetworks(client.networks, (parseIpv4(message.inner.source) ?? 0) >>> 0)) {
          this.emit("vpn.esp-dropped", { spi: message.spi, from: packet.source, reason: "selectors", source: message.inner.source, destination: message.inner.destination }, where);
          return;
        }
        client.packetsIn += 1;
        this.dirtyDevices.add(device.id);
        this.emit("vpn.decapsulated", { tunnel: null, spi: message.spi, sequence: message.sequence, source: message.inner.source, destination: message.inner.destination, remote: true }, { ...where, pdu: message.inner });
        this.deliverLocal(device, message.inner, exchange, port);
        return;
      }
      // Seuls un pare-feu et un client VPN terminent un tunnel : ailleurs, le paquet ESP est abandonné.
      this.emit("vpn.esp-dropped", { spi: message.spi, from: packet.source, reason: "not-endpoint" }, where);
      return;
    }
    if (message.type === "echo-request") {
      this.emit("icmp.echo-request", { source: packet.source, identifier: message.identifier, sequence: message.sequence }, where);
      const reply: PacketDraft = {
        source: packet.destination,
        destination: packet.source,
        ttl: this.initialTtl(device),
        payload: { ...message, type: "echo-reply" },
      };
      this.emit("icmp.echo-reply", { destination: packet.source, identifier: message.identifier, sequence: message.sequence }, where);
      this.sendLocal(device, reply, { kind: "local" }, exchange);
      return;
    }
    if (isIcmpError(message)) {
      this.onIcmpError(device, packet, message, exchange);
      return;
    }
    this.onEchoReply(device, packet, message.identifier, message.sequence, exchange);
  }

  private sendIcmpError(
    device: RuntimeDevice,
    offending: Ipv4Packet,
    type: IcmpError["type"],
    code: number,
    exchange: string | null,
  ): void {
    const message = offending.payload;
    // OSPF et VRRP : messages de groupe du réseau local, jamais relayés ; rien à signaler.
    if (message.kind === "ospf" || message.kind === "vrrp") return;
    // ESP : simplification NetForge, aucune erreur ICMP pour un paquet de tunnel perdu en route (la perte est constatée par le contrôle de vivacité).
    if (message.kind === "esp") return;
    // RFC 1122 §3.2.2 : jamais d'erreur ICMP en réponse à une erreur ICMP.
    if (message.kind === "icmp" && isIcmpError(message)) {
      this.emit("icmp.error-suppressed", { type, code }, { device, exchange, pdu: offending });
      return;
    }
    // RFC 1122 §3.2.2 : ni pour une destination de diffusion ou de groupe, ni pour une source qui n'est pas un hôte (DHCP 0.0.0.0).
    if ((message.kind === "udp" || message.kind === "tcp") && (!isUnicastHost(offending.destination) || !isUnicastHost(offending.source))) return;
    const header: QuotedHeader =
      message.kind === "icmp"
        ? { kind: "icmp", type: message.type, identifier: message.identifier, sequence: message.sequence }
        : message.kind === "udp"
          ? { kind: "udp", sourcePort: message.sourcePort, destinationPort: message.destinationPort }
          : { kind: "tcp", sourcePort: message.sourcePort, destinationPort: message.destinationPort, sequence: message.sequence };
    const error: IcmpError = {
      kind: "icmp",
      type,
      code,
      original: {
        source: offending.source,
        destination: offending.destination,
        ttl: offending.ttl,
        identification: offending.identification,
        header,
      },
    };
    this.emit("icmp.error-sent", { type, code, destination: offending.source }, { device, exchange, pdu: error });
    this.sendLocal(device, { source: null, destination: offending.source, ttl: this.parameters.routerInitialTtl, payload: error }, {
      kind: "local",
    }, exchange);
  }

  private onIcmpError(device: RuntimeDevice, packet: Ipv4Packet, message: IcmpError, exchange: string | null): void {
    this.emit("icmp.error-received", { type: message.type, code: message.code, from: packet.source }, { device, exchange, pdu: packet });
    const quoted = message.original;
    const header = quoted.header;
    if (header.kind !== "icmp") {
      this.onAppIcmpError(device, packet, message, header, quoted.destination, exchange);
      return;
    }
    if (header.type !== "echo-request") return;
    const session = this.findSession(device.id, header.identifier);
    const attempt = session?.attempts[header.sequence - 1];
    if (!session || attempt?.status !== "pending") return;
    attempt.status = "error";
    attempt.from = packet.source;
    attempt.errorType = message.type;
    attempt.errorCode = message.code;
    this.cancel(attempt.timeoutSeq);
    this.dirtyPings.add(session.id);
    if (session.traceroute) attempt.rtt = this.clock - attempt.sentAt;
    const trace = message.type === "time-exceeded" && message.code === 0 ? "traceroute.hop" : "traceroute.unreachable";
    this.emit(session.traceroute ? trace : "ping.error", { sequence: attempt.sequence, from: packet.source, type: message.type, code: message.code }, {
      device,
      exchange,
    });
    this.checkDone(session);
  }

  // ---------------------------------------------------------------- UDP et DHCP

  /** Remise d'un datagramme UDP au service qui écoute son port (port null : remise locale par bouclage). */
  private onUdp(device: RuntimeDevice, port: RuntimePort | null, packet: Ipv4Packet, datagram: UdpDatagram, exchange: string | null): void {
    const message = datagram.payload;
    if (message.kind === "rip") {
      const mode = port ? device.ripInterfaces.get(port.portId) : undefined;
      if (port && datagram.destinationPort === RIP_PORT && mode === "active") {
        this.onRip(device, port, packet, datagram, message, exchange);
        return;
      }
      if (port && datagram.destinationPort === RIP_PORT && mode === "passive") {
        this.emit("rip.ignored", { reason: "passive", from: packet.source }, { device, port, exchange, pdu: message });
        return;
      }
    } else if (message.kind === "dns") {
      if (!message.response && datagram.destinationPort === DNS_SERVER_PORT && device.dnsRecords) {
        this.onDnsServer(device, packet, datagram, message, exchange);
        return;
      }
      const query = message.response ? this.queryOnPort(device.id, datagram.destinationPort) : undefined;
      if (query) {
        this.onDnsResponse(device, packet, query, message);
        return;
      }
    } else if (message.kind === "app") {
      if (this.onAppDatagram(device, packet, datagram, message, exchange)) return;
    } else if (message.kind === "sip") {
      if (datagram.destinationPort === SIP_PORT && this.onSip(device, message, exchange)) return;
    } else if (message.kind === "rtp") {
      if (device.kind === "ip-phone") {
        this.onRtp(device, message);
        return;
      }
    } else if (message.kind === "load") {
      // Charge d'un générateur : le port 9 (discard) écarte les données sans réponse ni trace (RFC 863).
      if (datagram.destinationPort === DISCARD_PORT) return;
    } else if (message.kind === "cloud") {
      if (datagram.destinationPort === CLOUD_PORT && this.onCloudMessage(device, port, packet, datagram, message, exchange)) return;
    } else if (message.kind === "ha") {
      if (port && datagram.destinationPort === HA_PORT && this.onHaHeartbeat(device, port, message, exchange)) return;
    } else if (message.kind === "ike") {
      // Client VPN d'un PC ; ailleurs, aucun service IKE : port inaccessible comme pour tout port UDP fermé.
      if (device.kind === "pc" && datagram.destinationPort === IKE_PORT && this.vpnClients.has(device.id)) {
        this.onClientIke(device, port, packet, message, exchange);
        return;
      }
    } else if (port && datagram.destinationPort === DHCP_SERVER_PORT && device.kind === "router") {
      if (!this.relayDhcp(device, port, packet, datagram, message, exchange)) this.onDhcpServer(device, port, packet, message, exchange);
      return;
    } else {
      const client = port && datagram.destinationPort === DHCP_CLIENT_PORT ? this.dhcpClients.get(dhcpClientKey(device.id, port.portId)) : undefined;
      if (port && client) {
        this.onDhcpClient(device, port, client, message, exchange);
        return;
      }
    }
    this.emit("udp.no-service", { destinationPort: datagram.destinationPort }, { device, port: port ?? undefined, exchange, pdu: packet });
    // RFC 1122 §4.1.3.1 : port inaccessible signalé à la source (sauf diffusion ou groupe, vérifié à l'émission de l'erreur).
    this.sendIcmpError(device, packet, "destination-unreachable", ICMP_PORT_UNREACHABLE, exchange);
  }

  /** Datagramme UDP diffusé (255.255.255.255, MAC de diffusion) sur une interface, sans routage. */
  private broadcastUdp(device: RuntimeDevice, port: RuntimePort, source: string, sourcePort: number, destinationPort: number, message: DhcpMessage | HaHeartbeat, exchange: string | null): void {
    const state = this.state(device.id);
    const identification = state.nextIdentification;
    state.nextIdentification = (state.nextIdentification + 1) & 0xffff;
    const packet: Ipv4Packet = {
      kind: "ipv4",
      source,
      destination: LIMITED_BROADCAST,
      ttl: this.initialTtl(device),
      identification,
      payload: { kind: "udp", sourcePort, destinationPort, payload: message },
    };
    this.transmit(device, port, { kind: "ethernet", source: port.mac, destination: BROADCAST_MAC, payload: packet }, exchange);
  }

  private clientPort(client: DhcpClient): { device: RuntimeDevice; port: RuntimePort } | null {
    const device = this.device(client.deviceId);
    const port = device.portById.get(client.portId);
    return port ? { device, port } : null;
  }

  private newDhcpExchange(): string {
    const exchange = `dhcp-${String(this.nextDhcpExchange)}`;
    this.nextDhcpExchange += 1;
    return exchange;
  }

  /** Nouvelle transaction : DHCPDISCOVER diffusé depuis 0.0.0.0 (RFC 2131 §4.4.1). */
  private startDiscover(client: DhcpClient): void {
    this.cancel(client.retrySeq);
    client.generation += 1;
    client.phase = "selecting";
    client.xid = this.prng.nextInt(0x100000000);
    client.attempts = 0;
    client.offer = null;
    client.exchange = this.newDhcpExchange();
    this.sendDiscover(client);
  }

  private sendDiscover(client: DhcpClient): void {
    const target = this.clientPort(client);
    if (!target) return;
    const { device, port } = target;
    client.attempts += 1;
    this.dirtyDevices.add(device.id);
    const message: DhcpMessage = {
      kind: "dhcp",
      type: "discover",
      xid: client.xid,
      broadcast: true,
      clientIp: UNSPECIFIED_ADDRESS,
      yourIp: UNSPECIFIED_ADDRESS,
      clientMac: port.mac,
      options: NO_DHCP_OPTIONS,
    };
    this.emit("dhcp.discover-sent", { attempt: client.attempts, maxAttempts: this.parameters.dhcpMaxAttempts, xid: client.xid }, {
      device,
      port,
      exchange: client.exchange,
      pdu: message,
    });
    this.broadcastUdp(device, port, UNSPECIFIED_ADDRESS, DHCP_CLIENT_PORT, DHCP_SERVER_PORT, message, client.exchange);
    this.scheduleDhcpRetry(client);
  }

  /** Retransmission : 4 s, puis 8, 16… (doublement, RFC 2131 §4.1). */
  private scheduleDhcpRetry(client: DhcpClient): void {
    const delay = this.parameters.dhcpRetryTimeout * 2 ** (client.attempts - 1);
    client.retrySeq = this.schedule(this.clock + delay, { type: "dhcp-retry", deviceId: client.deviceId, portId: client.portId, generation: client.generation });
  }

  /**
   * DHCPREQUEST : après une offre (diffusé, identifiant du serveur et adresse
   * demandée), au renouvellement T1 (envoyé au serveur, ciaddr renseigné) ou
   * à T2 (diffusé, ciaddr renseigné).
   */
  private sendRequest(client: DhcpClient, mode: "selecting" | "renewing" | "rebinding"): void {
    const target = this.clientPort(client);
    if (!target) return;
    const { device, port } = target;
    client.attempts += 1;
    this.dirtyDevices.add(device.id);
    const where = { device, port, exchange: client.exchange };
    if (mode === "selecting") {
      const offer = client.offer;
      if (!offer) return;
      const message: DhcpMessage = {
        kind: "dhcp",
        type: "request",
        xid: client.xid,
        broadcast: true,
        clientIp: UNSPECIFIED_ADDRESS,
        yourIp: UNSPECIFIED_ADDRESS,
        clientMac: port.mac,
        options: { ...NO_DHCP_OPTIONS, serverId: offer.server, requestedIp: offer.address },
      };
      this.emit("dhcp.request-sent", { mode, address: offer.address, server: offer.server, attempt: client.attempts, maxAttempts: this.parameters.dhcpMaxAttempts }, {
        ...where,
        pdu: message,
      });
      this.broadcastUdp(device, port, UNSPECIFIED_ADDRESS, DHCP_CLIENT_PORT, DHCP_SERVER_PORT, message, client.exchange);
      this.scheduleDhcpRetry(client);
      return;
    }
    const lease = client.lease;
    if (!lease) return;
    const message: DhcpMessage = {
      kind: "dhcp",
      type: "request",
      xid: client.xid,
      broadcast: false,
      clientIp: lease.address,
      yourIp: UNSPECIFIED_ADDRESS,
      clientMac: port.mac,
      options: NO_DHCP_OPTIONS,
    };
    this.emit("dhcp.request-sent", { mode, address: lease.address, server: lease.server, attempt: client.attempts, maxAttempts: 1 }, { ...where, pdu: message });
    const datagram: UdpDatagram = { kind: "udp", sourcePort: DHCP_CLIENT_PORT, destinationPort: DHCP_SERVER_PORT, payload: message };
    if (mode === "renewing") {
      this.sendLocal(device, { source: lease.address, destination: lease.server, ttl: this.initialTtl(device), payload: datagram }, { kind: "local" }, client.exchange);
    } else {
      this.broadcastUdp(device, port, lease.address, DHCP_CLIENT_PORT, DHCP_SERVER_PORT, message, client.exchange);
    }
  }

  private onDhcpRetry(deviceId: string, portId: string, generation: number): void {
    const client = this.dhcpClients.get(dhcpClientKey(deviceId, portId));
    if (client?.generation !== generation) return;
    if (client.phase !== "selecting" && client.phase !== "requesting") return;
    if (client.attempts < this.parameters.dhcpMaxAttempts) {
      if (client.phase === "selecting") this.sendDiscover(client);
      else this.sendRequest(client, "selecting");
      return;
    }
    const target = this.clientPort(client);
    client.phase = "failed";
    this.dirtyDevices.add(deviceId);
    this.emit("dhcp.gave-up", { attempts: client.attempts, stage: client.offer ? "request" : "discover" }, {
      device: target?.device,
      port: target?.port,
      exchange: client.exchange,
    });
  }

  private onDhcpClient(device: RuntimeDevice, port: RuntimePort, client: DhcpClient, message: DhcpMessage, exchange: string | null): void {
    const where = { device, port, exchange, pdu: message };
    if (message.clientMac !== port.mac || message.xid !== client.xid) {
      this.emit("dhcp.ignored", { type: message.type, reason: "other-client" }, where);
      return;
    }
    const waiting = client.phase === "requesting" || client.phase === "renewing" || client.phase === "rebinding";
    if (message.type === "offer" && client.phase === "selecting") {
      const offer = offerOf(message);
      if (!offer) {
        this.emit("dhcp.ignored", { type: message.type, reason: "incomplete" }, where);
        return;
      }
      this.cancel(client.retrySeq);
      client.offer = offer;
      this.emit(
        "dhcp.offer-received",
        { address: offer.address, prefixLength: offer.prefixLength, server: offer.server, gateway: offer.gateway, lease: offer.leaseSeconds },
        where,
      );
      client.phase = "requesting";
      client.attempts = 0;
      this.sendRequest(client, "selecting");
      return;
    }
    if (message.type === "ack" && waiting) {
      const expectedServer = client.offer?.server ?? client.lease?.server;
      if (client.phase !== "rebinding" && message.options.serverId !== expectedServer) {
        this.emit("dhcp.ignored", { type: message.type, reason: "other-server" }, where);
        return;
      }
      const lease = offerOf(message, client.lease);
      if (!lease) {
        this.emit("dhcp.ignored", { type: message.type, reason: "incomplete" }, where);
        return;
      }
      this.cancel(client.retrySeq);
      this.bindDhcp(client, device, port, lease, where);
      return;
    }
    if (message.type === "nak" && waiting) {
      this.cancel(client.retrySeq);
      this.emit("dhcp.nak-received", { server: message.options.serverId }, where);
      this.dropLease(client, device, port);
      this.startDiscover(client);
      return;
    }
    this.emit("dhcp.ignored", { type: message.type, reason: "unexpected", phase: client.phase }, where);
  }

  /** Bail accordé : adresse et passerelle appliquées, temporisations T1, T2 et fin de bail (RFC 2131 §4.4.5). */
  private bindDhcp(client: DhcpClient, device: RuntimeDevice, port: RuntimePort, offer: DhcpOffer, where: Where): void {
    const renewed = client.lease?.address === offer.address;
    const duration = fromSeconds(offer.leaseSeconds);
    const lease: DhcpLease = {
      ...offer,
      obtainedAt: this.clock,
      renewAt: this.clock + Math.round(duration * 0.5),
      rebindAt: this.clock + Math.round(duration * 0.875),
      expiresAt: this.clock + duration,
    };
    client.lease = lease;
    client.offer = null;
    client.phase = "bound";
    client.attempts = 0;
    client.generation += 1;
    port.ipv4 = runtimeAddress(lease.address, lease.prefixLength);
    const gateway = lease.gateway === null ? null : parseIpv4(lease.gateway);
    device.gateway = lease.gateway !== null && gateway !== null ? { address: lease.gateway, value: gateway } : null;
    this.dirtyDevices.add(device.id);
    this.emit(
      "dhcp.bound",
      {
        address: lease.address,
        prefixLength: lease.prefixLength,
        gateway: lease.gateway,
        server: lease.server,
        lease: lease.leaseSeconds,
        renewAt: lease.renewAt,
        expiresAt: lease.expiresAt,
        renewed,
      },
      where,
    );
    this.schedule(lease.renewAt, { type: "dhcp-lease", deviceId: device.id, portId: port.portId, stage: "renew", generation: client.generation }, true);
    const managed = port.internal ? this.managed.get(device.id) : undefined;
    if (managed && !renewed) this.cloudCheckin(device, managed);
  }

  private dropLease(client: DhcpClient, device: RuntimeDevice, port: RuntimePort): void {
    if (!client.lease) return;
    client.lease = null;
    port.ipv4 = null;
    device.gateway = null;
    this.dirtyDevices.add(device.id);
  }

  private onDhcpLeaseTimer(deviceId: string, portId: string, stage: "renew" | "rebind" | "expire", generation: number): void {
    const client = this.dhcpClients.get(dhcpClientKey(deviceId, portId));
    const lease = client?.lease;
    if (client?.generation !== generation || !lease) return;
    const target = this.clientPort(client);
    if (!target) return;
    if (stage === "renew") {
      client.phase = "renewing";
      client.xid = this.prng.nextInt(0x100000000);
      client.exchange = this.newDhcpExchange();
      client.attempts = 0;
      this.sendRequest(client, "renewing");
      this.schedule(lease.rebindAt, { type: "dhcp-lease", deviceId, portId, stage: "rebind", generation }, true);
      return;
    }
    if (stage === "rebind") {
      client.phase = "rebinding";
      client.attempts = 0;
      this.sendRequest(client, "rebinding");
      this.schedule(lease.expiresAt, { type: "dhcp-lease", deviceId, portId, stage: "expire", generation }, true);
      return;
    }
    // Fin du bail sans accusé de réception : l'adresse est abandonnée, nouvelle demande (état INIT).
    this.emit("dhcp.expired", { address: lease.address, server: lease.server }, { device: target.device, port: target.port, exchange: client.exchange });
    this.dropLease(client, target.device, target.port);
    this.startDiscover(client);
  }

  /** ipconfig renew / release, à la demande de l'utilisateur. */
  private dhcpCommand(deviceId: string, action: "renew" | "release"): void {
    const client = [...this.dhcpClients.values()].find((item) => item.deviceId === deviceId);
    const target = client ? this.clientPort(client) : null;
    if (!client || !target) return;
    const { device, port } = target;
    const lease = client.lease;
    if (action === "renew") {
      this.emit("command.dhcp-renew", { address: lease?.address ?? null }, { device, port });
      if (lease && (client.phase === "bound" || client.phase === "renewing" || client.phase === "rebinding")) {
        this.cancel(client.retrySeq);
        client.phase = "renewing";
        client.xid = this.prng.nextInt(0x100000000);
        client.exchange = this.newDhcpExchange();
        client.attempts = 0;
        this.sendRequest(client, "renewing");
        return;
      }
      this.startDiscover(client);
      return;
    }
    this.emit("command.dhcp-release", { address: lease?.address ?? null }, { device, port });
    this.cancel(client.retrySeq);
    client.generation += 1;
    client.phase = "released";
    client.offer = null;
    client.attempts = 0;
    this.dirtyDevices.add(device.id);
    if (!lease) return;
    // DHCPRELEASE envoyé au serveur (ciaddr, identifiant du serveur), puis adresse abandonnée.
    client.xid = this.prng.nextInt(0x100000000);
    client.exchange = this.newDhcpExchange();
    const message: DhcpMessage = {
      kind: "dhcp",
      type: "release",
      xid: client.xid,
      broadcast: false,
      clientIp: lease.address,
      yourIp: UNSPECIFIED_ADDRESS,
      clientMac: port.mac,
      options: { ...NO_DHCP_OPTIONS, serverId: lease.server },
    };
    this.emit("dhcp.release-sent", { address: lease.address, server: lease.server }, { device, port, exchange: client.exchange, pdu: message });
    this.sendLocal(
      device,
      { source: lease.address, destination: lease.server, ttl: this.initialTtl(device), payload: { kind: "udp", sourcePort: DHCP_CLIENT_PORT, destinationPort: DHCP_SERVER_PORT, payload: message } },
      { kind: "local" },
      client.exchange,
    );
    this.dropLease(client, device, port);
  }

  // ---------------------------------------------------------------- Serveur DHCP (routeur)

  private relayDhcp(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, datagram: UdpDatagram, message: DhcpMessage, exchange: string | null): boolean {
    const type = message.type;
    const relays = this.configurations[device.id]?.dhcpRelays;
    if (!relays) return false;
    if (type === "offer" || type === "ack" || type === "nak") {
      if (datagram.sourcePort !== DHCP_SERVER_PORT || !message.relayIp || message.relayIp !== packet.destination) return false;
      const downstream = device.ports.find((item) => item.ipv4?.address === message.relayIp && relays[item.portId] === packet.source);
      if (!downstream || !this.isUp(downstream)) return false;
      this.emit("dhcp.relay-reply", { type, server: packet.source, relay: message.relayIp }, { device, port: downstream, exchange, pdu: message });
      this.broadcastUdp(device, downstream, packet.source, DHCP_SERVER_PORT, DHCP_CLIENT_PORT, message, exchange);
      return true;
    }

    const server = relays[port.portId];
    if (!server || !port.ipv4 || packet.destination !== LIMITED_BROADCAST || datagram.sourcePort !== DHCP_CLIENT_PORT || message.relayIp) return false;
    const relay = port.ipv4.address;
    const forwarded = { ...message, relayIp: relay };
    this.emit("dhcp.relay-request", { type, server, relay }, { device, port, exchange, pdu: forwarded });
    this.sendDhcp(device, relay, server, DHCP_SERVER_PORT, forwarded, exchange);
    return true;
  }

  private dhcpScope(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, message: DhcpMessage): DhcpScope | null {
    const lease = this.state(device.id).dhcpLeases.get(message.clientIp);
    const remoteId = message.relayIp ?? (lease?.portId && device.dhcpRelayPools.has(lease.portId) ? lease.portId : undefined);
    if (remoteId) {
      const pool = device.dhcpRelayPools.get(remoteId);
      return pool && packet.destination !== LIMITED_BROADCAST
        ? { id: remoteId, port, address: packet.destination, prefixLength: pool.prefixLength, pool }
        : null;
    }
    const pool = device.dhcpPools.get(port.portId);
    return pool && port.ipv4 ? { id: port.portId, port, address: port.ipv4.address, prefixLength: port.ipv4.prefixLength, pool } : null;
  }

  private sendDhcp(device: RuntimeDevice, source: string, destination: string, destinationPort: number, message: DhcpMessage, exchange: string | null): void {
    this.sendLocal(device, {
      source, destination, ttl: this.initialTtl(device),
      payload: { kind: "udp", sourcePort: DHCP_SERVER_PORT, destinationPort, payload: message },
    }, { kind: "local" }, exchange);
  }

  private onDhcpServer(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, message: DhcpMessage, exchange: string | null): void {
    const where = { device, port, exchange, pdu: message };
    const scope = this.dhcpScope(device, port, packet, message);
    if (!scope) {
      this.emit("dhcp.no-pool", { type: message.type }, where);
      return;
    }
    const state = this.state(device.id);
    if (message.type === "discover") {
      this.offerAddress(device, state, scope, message, where);
      return;
    }
    if (message.type === "request") {
      this.answerRequest(device, state, scope, message, where);
      return;
    }
    if (message.type === "release") {
      const lease = state.dhcpLeases.get(message.clientIp);
      if (lease?.mac !== message.clientMac || lease.portId !== scope.id) {
        this.emit("dhcp.ignored", { type: message.type, reason: "unknown-lease" }, where);
        return;
      }
      state.dhcpLeases.delete(lease.address);
      this.dirtyDevices.add(device.id);
      this.emit("dhcp.released", { address: lease.address, mac: lease.mac }, where);
      return;
    }
    this.emit("dhcp.ignored", { type: message.type, reason: "unexpected" }, where);
  }

  /** Bail (ou offre) d'un client dans la plage d'une interface. */
  private leaseOf(state: DeviceState, mac: MacAddress, portId: string): ServerLease | undefined {
    for (const lease of state.dhcpLeases.values()) if (lease.mac === mac && lease.portId === portId) return lease;
    return undefined;
  }

  /** Plus petite adresse libre de la plage : ni adresse du routeur, ni offerte, ni attribuée. */
  private freeAddress(device: RuntimeDevice, state: DeviceState, pool: RuntimeDhcpPool): number | null {
    for (let value = pool.start; value <= pool.end; value += 1) {
      if (!this.ownsAddress(device, value) && !state.dhcpLeases.has(formatIpv4(value))) return value;
    }
    return null;
  }

  private offerAddress(device: RuntimeDevice, state: DeviceState, scope: DhcpScope, message: DhcpMessage, where: Where): void {
    const { pool, id } = scope;
    const existing = this.leaseOf(state, message.clientMac, id);
    let address = existing?.address;
    if (address === undefined) {
      const value = this.freeAddress(device, state, pool);
      if (value === null) {
        this.emit("dhcp.pool-exhausted", { size: pool.end - pool.start + 1, start: formatIpv4(pool.start), end: formatIpv4(pool.end) }, where);
        return;
      }
      address = formatIpv4(value);
      // Une offre sans REQUEST ne doit pas immobiliser une adresse pour toujours.
      const expiresAt = this.clock + fromSeconds(60);
      state.dhcpLeases.set(address, { address, mac: message.clientMac, portId: id, state: "offered", expiresAt, generation: 0 });
      this.schedule(expiresAt, { type: "dhcp-server-expiry", deviceId: device.id, address, generation: 0 }, true);
      this.dirtyDevices.add(device.id);
    }
    this.emit("dhcp.offer-sent", { address, mac: message.clientMac, lease: pool.leaseSeconds, reused: existing !== undefined }, where);
    this.replyDhcp(device, scope, message, "offer", address, where.exchange ?? null);
  }

  private answerRequest(device: RuntimeDevice, state: DeviceState, scope: DhcpScope, message: DhcpMessage, where: Where): void {
    const { pool, id, address: own } = scope;
    const exchange = where.exchange ?? null;
    const serverId = message.options.serverId;
    if (serverId !== null) {
      // Réponse à une offre : le client désigne le serveur retenu (SELECTING).
      const lease = this.leaseOf(state, message.clientMac, id);
      if (serverId !== own) {
        if (lease?.state === "offered") state.dhcpLeases.delete(lease.address);
        this.dirtyDevices.add(device.id);
        this.emit("dhcp.not-selected", { server: serverId }, where);
        return;
      }
      if (!lease || lease.address !== message.options.requestedIp) {
        this.emit("dhcp.nak-sent", { address: message.options.requestedIp, reason: "not-offered" }, where);
        this.replyDhcp(device, scope, message, "nak", null, exchange);
        return;
      }
      this.confirmLease(device, lease, pool, where);
      this.replyDhcp(device, scope, message, "ack", lease.address, exchange);
      return;
    }
    // Renouvellement (T1, envoyé au serveur) ou nouvelle demande (T2, diffusée) : ciaddr renseigné.
    const lease = state.dhcpLeases.get(message.clientIp);
    if (lease?.mac !== message.clientMac || lease.portId !== id || lease.state !== "bound") {
      this.emit("dhcp.nak-sent", { address: message.clientIp, reason: "unknown-lease" }, where);
      this.replyDhcp(device, scope, message, "nak", null, exchange);
      return;
    }
    this.confirmLease(device, lease, pool, where);
    this.replyDhcp(device, scope, message, "ack", lease.address, exchange);
  }

  private confirmLease(device: RuntimeDevice, lease: ServerLease, pool: RuntimeDhcpPool, where: Where): void {
    const renewed = lease.state === "bound";
    lease.state = "bound";
    lease.expiresAt = this.clock + fromSeconds(pool.leaseSeconds);
    lease.generation += 1;
    this.dirtyDevices.add(device.id);
    this.emit("dhcp.ack-sent", { address: lease.address, mac: lease.mac, lease: pool.leaseSeconds, expiresAt: lease.expiresAt, renewed }, where);
    this.schedule(lease.expiresAt, { type: "dhcp-server-expiry", deviceId: device.id, address: lease.address, generation: lease.generation }, true);
  }

  /**
   * Réponse du serveur : diffusée tant que le client n'a pas d'adresse
   * (drapeau BROADCAST) et pour un refus, envoyée à ciaddr sinon (RFC 2131 §4.1).
   */
  private replyDhcp(device: RuntimeDevice, scope: DhcpScope, request: DhcpMessage, type: DhcpMessageType, address: string | null, exchange: string | null): void {
    const { port, address: own, prefixLength, pool } = scope;
    const message: DhcpMessage = {
      kind: "dhcp",
      type,
      xid: request.xid,
      broadcast: request.broadcast,
      clientIp: request.clientIp,
      yourIp: address ?? UNSPECIFIED_ADDRESS,
      ...(request.relayIp ? { relayIp: request.relayIp } : {}),
      clientMac: request.clientMac,
      options:
        type === "nak"
          ? { ...NO_DHCP_OPTIONS, serverId: own }
          : { serverId: own, requestedIp: null, subnetMask: prefixToMask(prefixLength), router: pool.gateway, leaseSeconds: pool.leaseSeconds },
    };
    if (request.relayIp) {
      this.sendDhcp(device, own, request.relayIp, DHCP_SERVER_PORT, message, exchange);
      return;
    }
    if (type !== "nak" && request.clientIp !== UNSPECIFIED_ADDRESS) {
      this.sendDhcp(device, own, request.clientIp, DHCP_CLIENT_PORT, message, exchange);
      return;
    }
    this.broadcastUdp(device, port, own, DHCP_SERVER_PORT, DHCP_CLIENT_PORT, message, exchange);
  }

  private onServerLeaseExpiry(deviceId: string, address: string, generation: number): void {
    const device = this.device(deviceId);
    const state = this.state(deviceId);
    const lease = state.dhcpLeases.get(address);
    // Un ancien bail libéré peut partager l'adresse et la génération d'un nouveau bail.
    if (lease?.generation !== generation || lease.expiresAt !== this.clock) return;
    state.dhcpLeases.delete(address);
    this.dirtyDevices.add(deviceId);
    this.emit("dhcp.lease-expired", { address, mac: lease.mac }, { device, port: device.portById.get(lease.portId) });
  }

  // ---------------------------------------------------------------- DNS : résolveur du poste

  private newQuery(device: RuntimeDevice, name: string, pingSessionId: string | null, connectionId: string | null = null): DnsQuery {
    const id = `dns-${String(this.nextDnsQuery)}`;
    this.nextDnsQuery += 1;
    const query: DnsQuery = {
      id,
      deviceId: device.id,
      name,
      server: device.dnsServer,
      pingSessionId,
      connectionId,
      messageId: 0,
      sourcePort: 0,
      attempts: 0,
      retrySeq: -1,
      status: "pending",
      address: null,
      ttl: null,
    };
    this.dnsQueries.set(id, query);
    this.markQuery(query);
    return query;
  }

  private markQuery(query: DnsQuery): void {
    if (query.pingSessionId === null && query.connectionId === null) this.dirtyLookups.add(query.id);
  }

  private queryOnPort(deviceId: string, port: number): DnsQuery | undefined {
    for (const query of this.dnsQueries.values()) {
      if (query.deviceId === deviceId && query.status === "pending" && query.attempts > 0 && query.sourcePort === port) return query;
    }
    return undefined;
  }

  private startQuery(query: DnsQuery): void {
    const device = this.device(query.deviceId);
    if (query.server === null) {
      this.emit("dns.no-server", { name: query.name }, { device, exchange: query.id });
      this.finishQuery(query, "no-server");
      return;
    }
    query.messageId = this.prng.nextInt(0x10000);
    query.sourcePort = this.ephemeralPort(device.id);
    this.sendQuery(query);
  }

  /** Question A vers le serveur du poste (récursion demandée), puis attente : 5 s, doublée à chaque retransmission. */
  private sendQuery(query: DnsQuery): void {
    const server = query.server;
    if (server === null) return;
    const device = this.device(query.deviceId);
    query.attempts += 1;
    this.markQuery(query);
    const message: DnsMessage = {
      kind: "dns",
      id: query.messageId,
      response: false,
      authoritative: false,
      recursionDesired: true,
      recursionAvailable: false,
      rcode: "no-error",
      question: { name: query.name, type: "A" },
      answers: [],
    };
    this.emit(
      "dns.query-sent",
      { name: query.name, server, id: query.messageId, sourcePort: query.sourcePort, attempt: query.attempts, maxAttempts: this.parameters.dnsMaxAttempts },
      { device, exchange: query.id, pdu: message },
    );
    const datagram: UdpDatagram = { kind: "udp", sourcePort: query.sourcePort, destinationPort: DNS_SERVER_PORT, payload: message };
    this.sendLocal(device, { source: null, destination: server, ttl: this.initialTtl(device), payload: datagram }, { kind: "dns", queryId: query.id }, query.id);
    if (query.status !== "pending") return;
    const delay = this.parameters.dnsRetryTimeout * 2 ** (query.attempts - 1);
    query.retrySeq = this.schedule(this.clock + delay, { type: "dns-retry", queryId: query.id, attempt: query.attempts });
  }

  private onDnsRetry(queryId: string, attempt: number): void {
    const query = this.dnsQueries.get(queryId);
    if (query?.status !== "pending" || query.attempts !== attempt) return;
    if (query.attempts < this.parameters.dnsMaxAttempts) {
      this.sendQuery(query);
      return;
    }
    this.emit("dns.gave-up", { name: query.name, server: query.server, attempts: query.attempts }, { device: this.device(query.deviceId), exchange: query.id });
    this.finishQuery(query, "timeout");
  }

  private dnsSendFailed(queryId: string, reason: "no-address" | "no-route"): void {
    const query = this.dnsQueries.get(queryId);
    if (query?.status !== "pending") return;
    this.emit("dns.send-failed", { name: query.name, server: query.server, reason }, { device: this.device(query.deviceId), exchange: query.id });
    this.finishQuery(query, reason);
  }

  /** Réponse reçue sur le port d'une question en cours : identifiant, serveur et question doivent correspondre. */
  private onDnsResponse(device: RuntimeDevice, packet: Ipv4Packet, query: DnsQuery, message: DnsMessage): void {
    const where = { device, exchange: query.id, pdu: message };
    const answer = message.answers.find((item) => item.name === query.name);
    const mismatch =
      message.id !== query.messageId
        ? "unknown-id"
        : packet.source !== query.server
          ? "other-server"
          : message.question.name !== query.name
            ? "other-question"
            : message.rcode === "no-error" && !answer
              ? "no-answer"
              : null;
    if (mismatch !== null) {
      this.emit("dns.ignored", { reason: mismatch, id: message.id, name: message.question.name, from: packet.source }, where);
      return;
    }
    if (message.rcode === "name-error" || !answer) {
      this.emit("dns.name-error", { name: query.name, server: packet.source }, where);
      this.finishQuery(query, "name-error");
      return;
    }
    query.address = answer.address;
    query.ttl = answer.ttl;
    this.emit("dns.resolved", { name: query.name, address: answer.address, server: packet.source, ttl: answer.ttl }, where);
    this.finishQuery(query, "resolved");
  }

  /** Fin d'une résolution : un ping par nom envoie alors son premier écho, ou se termine sans écho. */
  private finishQuery(query: DnsQuery, status: Exclude<DnsLookupStatus, "pending">): void {
    query.status = status;
    this.cancel(query.retrySeq);
    this.markQuery(query);
    const connection = query.connectionId === null ? undefined : this.connections.get(query.connectionId);
    if (connection) {
      connection.resolution = status;
      this.dirtyConnections.add(connection.id);
      if (status === "resolved" && query.address !== null) {
        connection.address = query.address;
        this.startConnection(connection);
        return;
      }
      connection.status = "unresolved";
      this.emit("app.unresolved", { name: query.name, reason: status }, { device: this.device(connection.deviceId), exchange: connection.id });
      return;
    }
    const session = query.pingSessionId === null ? undefined : this.sessions.get(query.pingSessionId);
    if (!session) return;
    session.resolution = status;
    this.dirtyPings.add(session.id);
    if (status === "resolved" && query.address !== null) {
      session.address = query.address;
      this.sendEcho(session);
      return;
    }
    session.done = true;
    this.emit("ping.unresolved", { name: query.name, reason: status }, { device: this.device(session.deviceId), exchange: session.id });
  }

  // ---------------------------------------------------------------- DNS : service du routeur

  /**
   * Le routeur répond avec autorité à partir de ses seuls enregistrements :
   * adresse si le nom est connu, NXDOMAIN sinon ; aucune récursion. La
   * réponse part de l'adresse interrogée vers le port source du client.
   */
  private onDnsServer(device: RuntimeDevice, packet: Ipv4Packet, datagram: UdpDatagram, query: DnsMessage, exchange: string | null): void {
    const records = device.dnsRecords;
    if (!records) return;
    const state = this.state(device.id);
    const name = query.question.name;
    const address = records.get(name) ?? null;
    const ttl = this.parameters.dnsAnswerTtl;
    const reply: DnsMessage = {
      ...query,
      response: true,
      authoritative: true,
      recursionAvailable: false,
      rcode: address === null ? "name-error" : "no-error",
      answers: address === null ? [] : [{ name, type: "A", ttl, address }],
    };
    if (address === null) {
      state.dnsNameErrors += 1;
      this.emit("dns.name-error-sent", { name, client: packet.source }, { device, exchange, pdu: reply });
    } else {
      state.dnsAnswered += 1;
      this.emit("dns.answer-sent", { name, address, client: packet.source, ttl }, { device, exchange, pdu: reply });
    }
    this.dirtyDevices.add(device.id);
    const datagramOut: UdpDatagram = { kind: "udp", sourcePort: DNS_SERVER_PORT, destinationPort: datagram.sourcePort, payload: reply };
    this.sendLocal(device, { source: packet.destination, destination: packet.source, ttl: this.initialTtl(device), payload: datagramOut }, { kind: "local" }, exchange);
  }

  // ---------------------------------------------------------------- RIP version 2

  /** L'interface accepte les trames de son groupe : 01:00:5e:00:00:09 sur une interface RIP active. */
  private joinsGroup(device: RuntimeDevice, port: RuntimePort, mac: MacAddress): boolean {
    if (device.kind !== "router") return false;
    // VRRP : groupe 224.0.0.18 écouté par les interfaces ayant un groupe VRRP en service.
    const vrrp = this.vrrpOn(device, port);
    if (vrrp && vrrp.state !== "initialize" && mac === multicastMac(parseIpv4(VRRP_MULTICAST) ?? 0)) return true;
    if (mac === multicastMac(parseIpv4(RIP_MULTICAST) ?? 0) && device.ripInterfaces.get(port.portId) === "active") return true;
    // OSPF : AllSPFRouters sur une interface active ; AllDRouters seulement pour le DR et le BDR (RFC 2328 A.1).
    const iface = this.ospf.get(device.id)?.interfaces.get(port.portId);
    if (iface?.mode !== "active" || iface.state === "down") return false;
    if (mac === multicastMac(parseIpv4(OSPF_ALL_ROUTERS) ?? 0)) return true;
    return mac === multicastMac(parseIpv4(OSPF_ALL_DROUTERS) ?? 0) && (iface.state === "dr" || iface.state === "backup");
  }

  /** Interface qui émet et traite RIP : mode actif, adressée et reliée. */
  private ripActive(device: RuntimeDevice, port: RuntimePort): boolean {
    return device.ripInterfaces.get(port.portId) === "active" && port.ipv4 !== null && this.isUp(port);
  }

  private newRipExchange(): string {
    const exchange = `rip-${String(this.nextRipExchange)}`;
    this.nextRipExchange += 1;
    return exchange;
  }

  /**
   * Réseaux des interfaces RIP adressées (métrique 1, RFC 2453 §3.5) et routes
   * apprises : une interface tombée rend ses réseaux et ses routes
   * inaccessibles, une interface rétablie retrouve son réseau. Vrai si la table change.
   */
  private syncRipNetworks(device: RuntimeDevice, observable: boolean): boolean {
    const state = this.rip.get(device.id);
    if (!state) return false;
    let changed = false;
    for (const port of device.ports) {
      if (!device.ripInterfaces.has(port.portId) || !port.ipv4) continue;
      const key = ripKey(port.ipv4.network, port.ipv4.prefixLength);
      const entry = state.routes.get(key);
      if (this.isUp(port)) {
        if (entry?.nextHop === null && entry.portId === port.portId && entry.metric === 1) continue;
        state.routes.set(key, {
          destination: port.ipv4.network,
          prefixLength: port.ipv4.prefixLength,
          nextHop: null,
          portId: port.portId,
          metric: 1,
          changed: observable,
          expiresAt: null,
          garbageAt: null,
          generation: (entry?.generation ?? 0) + 1,
        });
        if (observable) this.emit("rip.network-up", { route: key }, { device, port });
        changed = true;
      } else if (entry?.nextHop === null && entry.portId === port.portId && entry.metric < RIP_INFINITY) {
        this.startRipDeletion(device, key, entry, "interface-down");
        changed = true;
      }
    }
    for (const [key, entry] of state.routes) {
      const port = device.portById.get(entry.portId);
      if (entry.nextHop === null || entry.metric >= RIP_INFINITY || (port && this.isUp(port))) continue;
      this.startRipDeletion(device, key, entry, "interface-down");
      changed = true;
    }
    if (changed) this.dirtyDevices.add(device.id);
    return changed;
  }

  /** Processus de suppression (RFC 2453 §3.8) : métrique 16, annonce déclenchée, suppression après 120 s. */
  private startRipDeletion(device: RuntimeDevice, key: string, entry: RipRoute, reason: "interface-down" | "metric-infinity" | "timeout"): void {
    entry.metric = RIP_INFINITY;
    entry.changed = true;
    entry.expiresAt = null;
    entry.garbageAt = this.clock + this.parameters.ripGarbageCollection;
    entry.generation += 1;
    this.schedule(entry.garbageAt, { type: "rip-timer", deviceId: device.id, key, stage: "garbage", generation: entry.generation }, true);
    this.dirtyDevices.add(device.id);
    this.emit(
      "rip.route-unreachable",
      { route: key, nextHop: entry.nextHop === null ? null : formatIpv4(entry.nextHop), reason, garbageAt: entry.garbageAt },
      { device, port: device.portById.get(entry.portId) },
    );
  }

  private refreshRipTimeout(device: RuntimeDevice, key: string, entry: RipRoute): void {
    entry.expiresAt = this.clock + this.parameters.ripTimeout;
    entry.garbageAt = null;
    entry.generation += 1;
    this.schedule(entry.expiresAt, { type: "rip-timer", deviceId: device.id, key, stage: "timeout", generation: entry.generation }, true);
  }

  /** Mise à jour déclenchée dès que possible, au plus tôt à la fin de l'attente qui suit la précédente. */
  private markRipChanged(device: RuntimeDevice): void {
    const state = this.rip.get(device.id);
    if (!state || state.triggerPending) return;
    state.triggerPending = true;
    this.schedule(Math.max(this.clock, state.holdUntil), { type: "rip-triggered", deviceId: device.id });
  }

  /** Demande de table complète : une entrée de famille 0 et de métrique 16 (RFC 2453 §3.9.1). */
  private sendRipRequest(device: RuntimeDevice, port: RuntimePort): void {
    const message: RipMessage = {
      kind: "rip",
      command: "request",
      version: 2,
      entries: [{ family: "unspecified", routeTag: 0, address: UNSPECIFIED_ADDRESS, mask: UNSPECIFIED_ADDRESS, nextHop: UNSPECIFIED_ADDRESS, metric: RIP_INFINITY }],
    };
    const exchange = this.newRipExchange();
    this.emit("rip.request-sent", { destination: RIP_MULTICAST }, { device, port, exchange, pdu: message });
    this.multicastRip(device, port, message, exchange);
  }

  /** Datagramme RIP vers 224.0.0.9 sur une interface : TTL 1, MAC de groupe, sans résolution ARP. */
  private multicastRip(device: RuntimeDevice, port: RuntimePort, message: RipMessage, exchange: string): void {
    const own = port.ipv4;
    if (!own) return;
    const state = this.state(device.id);
    const identification = state.nextIdentification;
    state.nextIdentification = (state.nextIdentification + 1) & 0xffff;
    const packet: Ipv4Packet = {
      kind: "ipv4",
      source: own.address,
      destination: RIP_MULTICAST,
      ttl: 1,
      identification,
      payload: { kind: "udp", sourcePort: RIP_PORT, destinationPort: RIP_PORT, payload: message },
    };
    this.transmit(device, port, { kind: "ethernet", source: port.mac, destination: multicastMac(parseIpv4(RIP_MULTICAST) ?? 0), payload: packet }, exchange);
  }

  /**
   * Processus de sortie (RFC 2453 §3.10) : sur chaque interface active, toutes
   * les routes (annonce périodique ou réponse à une demande) ou les seules routes
   * changées (mise à jour déclenchée), sauf celles qui passent par cette
   * interface (horizon partagé simple), par messages de 25 entrées au plus.
   */
  private sendRipResponse(device: RuntimeDevice, reason: "periodic" | "triggered" | "reply", to: { readonly port: RuntimePort; readonly address: string; readonly udpPort: number } | null = null): void {
    const state = this.rip.get(device.id);
    if (!state) return;
    const routes = [...state.routes.entries()];
    for (const port of device.ports) {
      if (!this.ripActive(device, port) || (to && to.port !== port)) continue;
      const own = port.ipv4;
      if (!own) continue;
      const entries: RipEntry[] = routes
        .filter(([, entry]) => (reason !== "triggered" || entry.changed) && entry.portId !== port.portId)
        .map(([, entry]) => ({ family: "inet", routeTag: 0, address: formatIpv4(entry.destination), mask: prefixToMask(entry.prefixLength), nextHop: UNSPECIFIED_ADDRESS, metric: entry.metric }));
      for (let start = 0; start < entries.length; start += RIP_MAX_ENTRIES) {
        const message: RipMessage = { kind: "rip", command: "response", version: 2, entries: entries.slice(start, start + RIP_MAX_ENTRIES) };
        const exchange = this.newRipExchange();
        this.emit("rip.response-sent", { reason, count: message.entries.length, destination: to?.address ?? RIP_MULTICAST }, { device, port, exchange, pdu: message });
        if (to) {
          const datagram: UdpDatagram = { kind: "udp", sourcePort: RIP_PORT, destinationPort: to.udpPort, payload: message };
          this.sendLocal(device, { source: own.address, destination: to.address, ttl: this.initialTtl(device), payload: datagram }, { kind: "local" }, exchange);
        } else {
          this.multicastRip(device, port, message, exchange);
        }
      }
    }
    if (reason !== "reply") for (const entry of state.routes.values()) entry.changed = false;
  }

  private onRipStart(deviceId: string): void {
    const device = this.device(deviceId);
    for (const port of device.ports) if (this.ripActive(device, port)) this.sendRipRequest(device, port);
  }

  private onRipPeriodic(deviceId: string): void {
    const device = this.device(deviceId);
    const state = this.rip.get(deviceId);
    if (!state) return;
    this.sendRipResponse(device, "periodic");
    state.nextPeriodicAt = this.clock + this.parameters.ripUpdateInterval;
    this.dirtyDevices.add(deviceId);
    this.schedule(state.nextPeriodicAt, { type: "rip-periodic", deviceId }, true);
  }

  private onRipTriggered(deviceId: string): void {
    const state = this.rip.get(deviceId);
    if (!state) return;
    state.triggerPending = false;
    this.sendRipResponse(this.device(deviceId), "triggered");
    const { ripTriggeredHoldMin: min, ripTriggeredHoldMax: max } = this.parameters;
    state.holdUntil = this.clock + min + Math.round(((max - min) * this.prng.nextInt(1001)) / 1000);
  }

  private onRipTimer(deviceId: string, key: string, stage: "timeout" | "garbage", generation: number): void {
    const device = this.device(deviceId);
    const entry = this.rip.get(deviceId)?.routes.get(key);
    if (entry?.generation !== generation) return;
    if (stage === "timeout") {
      this.startRipDeletion(device, key, entry, "timeout");
      this.markRipChanged(device);
      return;
    }
    this.rip.get(deviceId)?.routes.delete(key);
    this.dirtyDevices.add(deviceId);
    this.emit("rip.route-removed", { route: key }, { device, port: device.portById.get(entry.portId) });
  }

  /** Message RIP reçu sur une interface active : contrôles d'origine (RFC 2453 §3.9), puis demande ou réponse. */
  private onRip(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, datagram: UdpDatagram, message: RipMessage, exchange: string | null): void {
    const where = { device, port, exchange, pdu: message };
    const own = port.ipv4;
    const source = parseIpv4(packet.source);
    if (!own || source === null) return;
    const ignore = (reason: string) => {
      this.emit("rip.ignored", { reason, from: packet.source }, where);
    };
    if (this.ownsAddress(device, source)) {
      ignore("own-address");
      return;
    }
    if (networkAddress(source, own.prefixLength) !== own.network) {
      ignore("not-neighbor");
      return;
    }
    if (message.command === "request") {
      // Toute demande est traitée comme une demande de table complète (seule forme émise par NetForge).
      this.emit("rip.request-received", { from: packet.source }, where);
      this.sendRipResponse(device, "reply", { port, address: packet.source, udpPort: datagram.sourcePort });
      return;
    }
    if (datagram.sourcePort !== RIP_PORT) {
      ignore("wrong-port");
      return;
    }
    this.emit("rip.response-received", { from: packet.source, count: message.entries.length }, where);
    let changed = false;
    for (const entry of message.entries) if (this.learnRipEntry(device, port, source, entry, where)) changed = true;
    if (changed) this.markRipChanged(device);
  }

  /** Traitement d'une entrée (RFC 2453 §3.9.2) ; vrai si la table change. */
  private learnRipEntry(device: RuntimeDevice, port: RuntimePort, source: number, entry: RipEntry, where: Where): boolean {
    const state = this.rip.get(device.id);
    const destination = parseIpv4(entry.address);
    const prefixLength = parsePrefixOrMask(entry.mask);
    if (!state || entry.family !== "inet" || destination === null || prefixLength === null || entry.metric < 1 || entry.metric > RIP_INFINITY) return false;
    // Réseau d'une interface active du routeur : la route connectée suffit.
    if (device.ports.some((item) => item.ipv4?.network === destination && item.ipv4.prefixLength === prefixLength && this.isUp(item))) return false;
    const key = ripKey(destination, prefixLength);
    const metric = Math.min(entry.metric + 1, RIP_INFINITY);
    const nextHop = formatIpv4(source);
    const existing = state.routes.get(key);
    if (!existing) {
      if (metric >= RIP_INFINITY) return false;
      const route: RipRoute = { destination, prefixLength, nextHop: source, portId: port.portId, metric, changed: true, expiresAt: null, garbageAt: null, generation: 0 };
      state.routes.set(key, route);
      this.refreshRipTimeout(device, key, route);
      this.dirtyDevices.add(device.id);
      this.emit("rip.route-learned", { route: key, nextHop, metric, outPort: port.portId }, where);
      return true;
    }
    if (existing.nextHop === source && existing.portId === port.portId) {
      if (metric < RIP_INFINITY) this.refreshRipTimeout(device, key, existing);
      if (metric === existing.metric) return false;
      if (metric >= RIP_INFINITY) {
        this.startRipDeletion(device, key, existing, "metric-infinity");
        return true;
      }
      const previousMetric = existing.metric;
      existing.metric = metric;
      existing.changed = true;
      this.dirtyDevices.add(device.id);
      this.emit("rip.route-updated", { route: key, nextHop, metric, previousMetric, previousNextHop: nextHop, outPort: port.portId }, where);
      return true;
    }
    if (metric >= existing.metric) return false;
    const previousMetric = existing.metric;
    const previousNextHop = existing.nextHop === null ? null : formatIpv4(existing.nextHop);
    existing.nextHop = source;
    existing.portId = port.portId;
    existing.metric = metric;
    existing.changed = true;
    this.refreshRipTimeout(device, key, existing);
    this.dirtyDevices.add(device.id);
    if (previousMetric >= RIP_INFINITY) this.emit("rip.route-learned", { route: key, nextHop, metric, outPort: port.portId }, where);
    else this.emit("rip.route-updated", { route: key, nextHop, metric, previousMetric, previousNextHop, outPort: port.portId }, where);
    return true;
  }

  private ripView(device: RuntimeDevice): RipView | null {
    const state = this.rip.get(device.id);
    if (!state) return null;
    return {
      interfaces: [...device.ripInterfaces].map(([portId, mode]) => {
        const port = device.portById.get(portId);
        return { portId, mode, up: port !== undefined && port.ipv4 !== null && this.isUp(port) };
      }),
      routes: [...state.routes.values()]
        .map((entry) => ({
          destination: formatIpv4(entry.destination),
          prefixLength: entry.prefixLength,
          nextHop: entry.nextHop === null ? null : formatIpv4(entry.nextHop),
          portId: entry.portId,
          metric: entry.metric,
          state: entry.metric >= RIP_INFINITY ? ("deleting" as const) : entry.nextHop === null ? ("local" as const) : ("valid" as const),
          expiresAt: entry.expiresAt,
          garbageAt: entry.garbageAt,
        }))
        .sort((a, b) => (parseIpv4(a.destination) ?? 0) - (parseIpv4(b.destination) ?? 0) || a.prefixLength - b.prefixLength),
      nextUpdateAt: state.nextPeriodicAt,
    };
  }

  // ---------------------------------------------------------------- BGP-4 sur TCP réduit

  private newBgpExchange(): string {
    const exchange = `bgp-${String(this.nextBgpExchange)}`;
    this.nextBgpExchange += 1;
    return exchange;
  }

  /** Interface en service dont le réseau contient l'adresse du voisin (eBGP à un saut). */
  private bgpPort(device: RuntimeDevice, address: string): RuntimePort | null {
    const value = parseIpv4(address);
    if (value === null) return null;
    return device.ports.find((port) => port.ipv4 && this.isUp(port) && networkAddress(value, port.ipv4.prefixLength) === port.ipv4.network && port.ipv4.value !== value) ?? null;
  }

  private setBgpState(device: RuntimeDevice, peer: BgpPeer, to: BgpPeerStateView, event: string): void {
    const from = peer.state;
    peer.state = to;
    this.dirtyDevices.add(device.id);
    if (from !== to) this.emit("bgp.state", { peer: peer.address, from, to, event }, { device });
  }

  /**
   * Démarrage d'une session (RFC 4271 §8.2.2) : le routeur dont l'adresse
   * locale est la plus grande ouvre la connexion TCP (Connect) ; l'autre
   * l'attend (Active). Choix NetForge qui évite les collisions de connexion.
   */
  private startBgpPeer(device: RuntimeDevice, peer: BgpPeer): void {
    peer.generation += 1;
    peer.tcp = "closed";
    const port = this.bgpPort(device, peer.address);
    if (!port?.ipv4) {
      peer.localAddress = null;
      this.setBgpState(device, peer, "idle", "no-interface");
      return;
    }
    peer.localAddress = port.ipv4.address;
    peer.initiator = port.ipv4.value > (parseIpv4(peer.address) ?? 0);
    if (!peer.initiator) {
      this.setBgpState(device, peer, "active", "start");
      return;
    }
    peer.localPort = EPHEMERAL_PORT_MIN + this.prng.nextInt(EPHEMERAL_PORT_MAX - EPHEMERAL_PORT_MIN + 1);
    peer.remotePort = BGP_PORT;
    peer.sendNext = this.prng.nextInt(0x100000000);
    peer.receiveNext = 0;
    peer.tcp = "syn-sent";
    this.setBgpState(device, peer, "connect", "start");
    const exchange = this.newBgpExchange();
    this.emit("tcp.syn-sent", { peer: peer.address, port: BGP_PORT, sequence: peer.sendNext }, { device, port, exchange });
    this.sendTcp(device, peer, { syn: true, ack: false, rst: false, fin: false }, null, exchange);
    // Sans réponse (voisin muet ou connexion refusée), nouvelle tentative après ConnectRetryTime.
    this.schedule(this.clock + this.parameters.bgpConnectRetry, { type: "bgp-retry", deviceId: device.id, address: peer.address, generation: peer.generation }, true);
  }

  /** Segment TCP vers le voisin : numéros de séquence et d'acquittement courants, TTL 1 (voisin direct). */
  private sendTcp(device: RuntimeDevice, peer: BgpPeer, flags: TcpSegment["flags"], payload: BgpMessage | null, exchange: string): void {
    if (!peer.localAddress) return;
    const segment: TcpSegment = {
      kind: "tcp",
      sourcePort: peer.localPort,
      destinationPort: peer.remotePort,
      sequence: peer.sendNext,
      acknowledgment: flags.ack ? peer.receiveNext : 0,
      flags,
      payload,
    };
    // SYN et données consomment des numéros de séquence ; un simple ACK non.
    peer.sendNext = (peer.sendNext + (flags.syn ? 1 : 0) + (payload ? bgpBytes(payload) : 0)) >>> 0;
    this.sendLocal(device, { source: peer.localAddress, destination: peer.address, ttl: 1, payload: segment }, { kind: "local" }, exchange);
  }

  private sendBgp(device: RuntimeDevice, peer: BgpPeer, message: BgpMessage): void {
    const exchange = this.newBgpExchange();
    const where = { device, exchange, pdu: message };
    if (message.type === "open") this.emit("bgp.open-sent", { peer: peer.address, as: message.myAs, holdTime: message.holdTime, bgpId: message.bgpId }, where);
    else if (message.type === "keepalive") this.emit("bgp.keepalive-sent", { peer: peer.address }, where);
    else if (message.type === "notification") this.emit("bgp.notification-sent", { peer: peer.address, error: message.error }, where);
    else {
      this.emit(
        "bgp.update-sent",
        { peer: peer.address, announced: message.nlri.length, withdrawn: message.withdrawn.length, asPath: message.attributes ? message.attributes.asPath.join(" ") : null },
        where,
      );
    }
    this.sendTcp(device, peer, { syn: false, ack: true, rst: false, fin: false }, message, exchange);
  }

  /** Connexion TCP établie : chaque côté envoie son OPEN (RFC 4271 §8.2.2, Connect/Active → OpenSent). */
  private bgpConnected(device: RuntimeDevice, state: BgpState, peer: BgpPeer): void {
    peer.tcp = "established";
    this.emit("tcp.established", { peer: peer.address, localPort: peer.localPort, remotePort: peer.remotePort }, { device });
    this.setBgpState(device, peer, "opensent", "tcp-established");
    this.sendBgp(device, peer, { kind: "bgp", type: "open", version: 4, myAs: state.as, holdTime: this.parameters.bgpHoldTime / 1e9, bgpId: state.routerId });
  }

  private onTcp(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, segment: TcpSegment, exchange: string | null): void {
    const where = { device, port, exchange, pdu: segment };
    if (device.kind === "pc") {
      this.onAppTcp(device, packet, segment, exchange);
      return;
    }
    const state = this.bgp.get(device.id);
    const peer = state?.peers.get(packet.source);
    const listening = segment.destinationPort === BGP_PORT || (peer !== undefined && segment.destinationPort === peer.localPort);
    if (!state || !peer || !listening) {
      // Aucune connexion ni écoute pour ce segment : réinitialisation (RFC 9293 §3.5.2), sauf pour un RST.
      if (segment.flags.rst) return;
      this.emit("tcp.reset", { peer: packet.source, direction: "sent", reason: state ? "unknown-peer" : "no-listener" }, where);
      this.sendReset(device, packet, segment, exchange);
      return;
    }
    if (segment.flags.rst) {
      this.emit("tcp.reset", { peer: peer.address, direction: "received", reason: "refused" }, where);
      this.closeBgpSession(device, peer, "tcp-reset", false);
      return;
    }
    if (segment.flags.syn && !segment.flags.ack) {
      // Côté qui attend (Active) : SYN,ACK en réponse.
      if (peer.initiator || peer.state !== "active") return;
      peer.localPort = BGP_PORT;
      peer.remotePort = segment.sourcePort;
      peer.receiveNext = (segment.sequence + 1) >>> 0;
      peer.sendNext = this.prng.nextInt(0x100000000);
      peer.tcp = "syn-received";
      this.emit("tcp.syn-received", { peer: peer.address, port: BGP_PORT }, where);
      this.sendTcp(device, peer, { syn: true, ack: true, rst: false, fin: false }, null, exchange ?? this.newBgpExchange());
      return;
    }
    if (segment.flags.syn && segment.flags.ack) {
      if (peer.tcp !== "syn-sent" || segment.acknowledgment !== peer.sendNext) return;
      peer.receiveNext = (segment.sequence + 1) >>> 0;
      this.sendTcp(device, peer, { syn: false, ack: true, rst: false, fin: false }, null, exchange ?? this.newBgpExchange());
      this.bgpConnected(device, state, peer);
      return;
    }
    if (peer.tcp === "syn-received" && !segment.payload) {
      if (segment.acknowledgment === peer.sendNext) this.bgpConnected(device, state, peer);
      return;
    }
    if (peer.tcp !== "established" || segment.payload?.kind !== "bgp") return;
    peer.receiveNext = (peer.receiveNext + bgpBytes(segment.payload)) >>> 0;
    this.onBgpMessage(device, state, peer, segment.payload, exchange);
  }

  /**
   * Réponse RST à un segment sans connexion ni écoute (RFC 9293 §3.5.2) :
   * séquence = acquittement reçu (ou 0), acquittement = séquence reçue + SYN.
   */
  private sendReset(device: RuntimeDevice, packet: Ipv4Packet, segment: TcpSegment, exchange: string | null): void {
    const reset: TcpSegment = {
      kind: "tcp",
      sourcePort: segment.destinationPort,
      destinationPort: segment.sourcePort,
      sequence: segment.flags.ack ? segment.acknowledgment : 0,
      acknowledgment: (segment.sequence + (segment.flags.syn || segment.flags.fin ? 1 : 0)) >>> 0,
      flags: { syn: false, ack: true, rst: true, fin: false },
      payload: null,
    };
    this.sendLocal(device, { source: packet.destination, destination: packet.source, ttl: this.initialTtl(device), payload: reset }, { kind: "local" }, exchange);
  }

  // ---------------------------------------------------------------- Applications de test (v17)

  /** Port éphémère tiré par le générateur à graine, distinct des questions DNS et des tests en cours du poste. */
  private ephemeralPort(deviceId: string): number {
    const taken = new Set([
      ...[...this.dnsQueries.values()].filter((other) => other.deviceId === deviceId && other.status === "pending").map((other) => other.sourcePort),
      ...[...this.connections.values()].filter((other) => other.deviceId === deviceId && (other.status === "pending" || other.tcp !== "none")).map((other) => other.localPort),
    ]);
    const span = EPHEMERAL_PORT_MAX - EPHEMERAL_PORT_MIN + 1;
    let port = EPHEMERAL_PORT_MIN + this.prng.nextInt(span);
    while (taken.has(port)) port = EPHEMERAL_PORT_MIN + this.prng.nextInt(span);
    return port;
  }

  private startConnection(connection: AppConnection): void {
    connection.localPort = this.ephemeralPort(connection.deviceId);
    if (connection.protocol === "tcp") connection.iss = this.prng.nextInt(0x100000000);
    this.sendAppAttempt(connection);
  }

  /** SYN ou demande UDP, puis attente : 1 s, doublée à chaque retransmission. */
  private sendAppAttempt(connection: AppConnection): void {
    const device = this.device(connection.deviceId);
    const address = connection.address ?? connection.destination;
    connection.attempts += 1;
    connection.sentAt = this.clock;
    this.dirtyConnections.add(connection.id);
    this.dirtyDevices.add(device.id);
    const exchange = `${connection.id}#${String(connection.attempts)}`;
    const ntp = connection.protocol === "udp" && connection.port === 123;
    const snmp = connection.protocol === "udp" && connection.port === 161
      ? { requestId: connection.attempts, oid: SNMP_UPTIME_OID }
      : undefined;
    const payload: Ipv4Payload =
      connection.protocol === "tcp"
        ? {
            kind: "tcp",
            sourcePort: connection.localPort,
            destinationPort: connection.port,
            sequence: connection.iss,
            acknowledgment: 0,
            flags: { syn: true, ack: false, rst: false, fin: false },
            payload: null,
          }
        : {
            kind: "udp", sourcePort: connection.localPort, destinationPort: connection.port,
            payload: {
              kind: "app", type: "request", dataLength: ntp ? 48 : APP_DATA_LENGTH,
              ...(ntp ? { ntp: { origin: this.clock } } : {}), ...(snmp ? { snmp } : {}),
            },
          };
    if (connection.protocol === "tcp") {
      connection.tcp = "syn-sent";
      connection.sendNext = (connection.iss + 1) >>> 0;
    }
    this.emit(
      "app.sent",
      { protocol: connection.protocol, address, port: connection.port, localPort: connection.localPort, attempt: connection.attempts, sequence: connection.protocol === "tcp" ? connection.iss : null },
      { device, exchange },
    );
    this.sendLocal(device, { source: null, destination: address, ttl: this.initialTtl(device), payload }, { kind: "app", connectionId: connection.id }, exchange);
    if (connection.status === "pending") {
      const wait = this.parameters.appRetryTimeout * 2 ** (connection.attempts - 1);
      connection.retrySeq = this.schedule(this.clock + wait, { type: "app-retry", connectionId: connection.id, attempt: connection.attempts });
    }
  }

  private onAppRetry(connectionId: string, attempt: number): void {
    const connection = this.connections.get(connectionId);
    if (connection?.status !== "pending" || connection.attempts !== attempt) return;
    if (connection.attempts < this.parameters.appMaxAttempts) {
      this.sendAppAttempt(connection);
      return;
    }
    this.finishConnection(connection, "timeout");
    this.emit(
      "app.timeout",
      { protocol: connection.protocol, address: connection.address ?? connection.destination, port: connection.port, attempts: connection.attempts },
      { device: this.device(connection.deviceId), exchange: connection.id },
    );
  }

  private finishConnection(connection: AppConnection, status: Exclude<ConnectionStatus, "pending">): void {
    connection.status = status;
    this.cancel(connection.retrySeq);
    if (status !== "connected") connection.tcp = "none";
    this.dirtyConnections.add(connection.id);
    this.dirtyDevices.add(connection.deviceId);
  }

  /** Émission impossible (adresse, route, résolution ARP, file d'attente) : le test échoue sans attendre. */
  private appFailed(connectionId: string, failure: PingFailure): void {
    const connection = this.connections.get(connectionId);
    if (connection?.status !== "pending") return;
    connection.failure = failure;
    this.finishConnection(connection, "failed");
    this.emit("app.failed", { protocol: connection.protocol, address: connection.address ?? connection.destination, port: connection.port, reason: failure }, {
      device: this.device(connection.deviceId),
      exchange: connection.id,
    });
  }

  /** Test en cours (ou fermeture TCP en cours) d'un poste, reconnu par ses ports et l'adresse visée. */
  private clientConnection(deviceId: string, protocol: "tcp" | "udp", localPort: number, remoteAddress: string, remotePort: number): AppConnection | undefined {
    for (const connection of this.connections.values()) {
      if (connection.deviceId !== deviceId || connection.protocol !== protocol || connection.localPort !== localPort) continue;
      if (connection.address !== remoteAddress || connection.port !== remotePort) continue;
      if (connection.status === "pending" || connection.tcp !== "none") return connection;
    }
    return undefined;
  }

  /** Segment TCP reçu par un PC : test en cours, connexion acceptée, nouvelle demande sur un port en écoute, sinon RST. */
  private onAppTcp(device: RuntimeDevice, packet: Ipv4Packet, segment: TcpSegment, exchange: string | null): void {
    const client = this.clientConnection(device.id, "tcp", segment.destinationPort, packet.source, segment.sourcePort);
    if (client) {
      this.onClientTcp(device, client, packet, segment, exchange);
      return;
    }
    const key = serverConnectionKey(device.id, packet.destination, segment.destinationPort, packet.source, segment.sourcePort);
    const accepted = this.serverConnections.get(key);
    if (accepted) {
      this.onServerTcp(device, accepted, key, packet, segment, exchange);
      return;
    }
    if (segment.flags.rst) return;
    const listening = device.listening.has(`tcp/${String(segment.destinationPort)}`);
    if (listening && segment.flags.syn && !segment.flags.ack) {
      const connection: ServerConnection = {
        deviceId: device.id,
        localAddress: packet.destination,
        localPort: segment.destinationPort,
        remoteAddress: packet.source,
        remotePort: segment.sourcePort,
        state: "syn-received",
        iss: this.prng.nextInt(0x100000000),
        receiveNext: (segment.sequence + 1) >>> 0,
        sendNext: 0,
        expirySeq: -1,
      };
      connection.sendNext = (connection.iss + 1) >>> 0;
      this.serverConnections.set(key, connection);
      this.armAppExpiry("server", key, connection);
      this.dirtyDevices.add(device.id);
      this.emit("app.syn-received", { source: packet.source, port: segment.destinationPort, sequence: connection.iss }, { device, exchange, pdu: segment });
      this.sendServerSegment(device, connection, connection.iss, { syn: true, ack: true, rst: false, fin: false }, null, exchange);
      return;
    }
    // Aucune connexion, ou segment autre qu'un SYN sur un port en écoute : RST (RFC 9293 §3.5.2).
    this.emit("tcp.reset", { peer: packet.source, direction: "sent", reason: listening ? "no-connection" : "no-listener" }, { device, exchange, pdu: segment });
    this.sendReset(device, packet, segment, exchange);
  }

  private sendServerSegment(device: RuntimeDevice, connection: ServerConnection, sequence: number, flags: TcpSegment["flags"], payload: HttpResponse | null, exchange: string | null): void {
    const segment: TcpSegment = {
      kind: "tcp",
      sourcePort: connection.localPort,
      destinationPort: connection.remotePort,
      sequence,
      acknowledgment: connection.receiveNext,
      flags,
      payload,
    };
    this.sendLocal(device, { source: connection.localAddress, destination: connection.remoteAddress, ttl: this.initialTtl(device), payload: segment }, { kind: "local" }, exchange);
  }

  /** Côté serveur : SYN répété, ACK de la poignée de main, requête web (réponse), FIN du client, dernier ACK. */
  private onServerTcp(device: RuntimeDevice, connection: ServerConnection, key: string, packet: Ipv4Packet, segment: TcpSegment, exchange: string | null): void {
    if (segment.flags.rst) {
      this.cancel(connection.expirySeq);
      this.serverConnections.delete(key);
      this.dirtyDevices.add(device.id);
      return;
    }
    if (connection.state === "syn-received" && segment.flags.syn && !segment.flags.ack) {
      // SYN retransmis (SYN,ACK perdu) : même réponse.
      this.sendServerSegment(device, connection, connection.iss, { syn: true, ack: true, rst: false, fin: false }, null, exchange);
      return;
    }
    if (connection.state === "syn-received" && segment.flags.ack && segment.acknowledgment === connection.sendNext) {
      connection.state = "established";
      this.cancel(connection.expirySeq);
      this.dirtyDevices.add(device.id);
      this.emit("app.accepted", { source: packet.source, port: connection.localPort }, { device, exchange, pdu: segment });
    }
    const payload = segment.payload;
    if (connection.state === "established" && payload?.kind === "http" && payload.type === "request") {
      // Contenu simulé : tout chemin existe ; le fichier est le dernier segment du chemin (tailles du fichier de test : eicar.org).
      connection.receiveNext = (segment.sequence + httpBytes(payload)) >>> 0;
      const file = requestedFile(payload.path);
      const response: HttpResponse = { kind: "http", type: "response", status: 200, file, bytes: simulatedFileBytes(file), encrypted: payload.encrypted, block: null };
      this.emit("web.request-received", { source: packet.source, host: payload.host, path: payload.path, file, encrypted: payload.encrypted }, { device, exchange, pdu: payload });
      this.sendServerSegment(device, connection, connection.sendNext, { syn: false, ack: true, rst: false, fin: false }, response, exchange);
      connection.sendNext = (connection.sendNext + httpBytes(response)) >>> 0;
      return;
    }
    if (connection.state === "established" && segment.flags.fin) {
      connection.receiveNext = (segment.sequence + 1) >>> 0;
      connection.state = "last-ack";
      this.armAppExpiry("server", key, connection);
      this.dirtyDevices.add(device.id);
      this.emit("app.closing", { source: packet.source, port: connection.localPort }, { device, exchange, pdu: segment });
      this.sendServerSegment(device, connection, connection.sendNext, { syn: false, ack: true, rst: false, fin: true }, null, exchange);
      connection.sendNext = (connection.sendNext + 1) >>> 0;
      return;
    }
    if (connection.state === "last-ack" && segment.flags.ack && segment.acknowledgment === connection.sendNext) {
      this.cancel(connection.expirySeq);
      this.serverConnections.delete(key);
      this.dirtyDevices.add(device.id);
    }
  }

  private sendClientSegment(device: RuntimeDevice, connection: AppConnection, sequence: number, flags: TcpSegment["flags"], payload: HttpRequest | null, exchange: string | null): void {
    const segment: TcpSegment = {
      kind: "tcp",
      sourcePort: connection.localPort,
      destinationPort: connection.port,
      sequence,
      acknowledgment: connection.receiveNext,
      flags,
      payload,
    };
    this.sendLocal(device, { source: null, destination: connection.address ?? connection.destination, ttl: this.initialTtl(device), payload: segment }, { kind: "app", connectionId: connection.id }, exchange);
  }

  /**
   * Côté client : SYN,ACK (connexion établie ; requête web envoyée, sinon
   * fermeture active immédiate), réponse web, RST (refus à l'ouverture,
   * réinitialisation ensuite), FIN,ACK du serveur (fermeture achevée).
   */
  private onClientTcp(device: RuntimeDevice, connection: AppConnection, packet: Ipv4Packet, segment: TcpSegment, exchange: string | null): void {
    const where = { device, exchange, pdu: segment };
    const address = connection.address ?? connection.destination;
    if (segment.flags.rst) {
      if (connection.tcp === "syn-sent" && segment.flags.ack && segment.acknowledgment === ((connection.iss + 1) >>> 0)) {
        connection.from = packet.source;
        this.finishConnection(connection, "refused");
        this.emit("app.refused", { protocol: "tcp", address, port: connection.port, by: "rst" }, where);
      } else if (connection.tcp === "established") {
        connection.from = packet.source;
        this.finishConnection(connection, "reset");
        this.emit("app.reset", { address, port: connection.port }, where);
      } else if (connection.tcp === "fin-wait") {
        connection.tcp = "none";
        this.dirtyDevices.add(device.id);
      }
      return;
    }
    if (connection.tcp === "syn-sent" && segment.flags.syn && segment.flags.ack) {
      if (segment.acknowledgment !== connection.sendNext) return;
      connection.receiveNext = (segment.sequence + 1) >>> 0;
      connection.rtt = this.clock - connection.sentAt;
      connection.from = packet.source;
      this.cancel(connection.retrySeq);
      this.sendClientSegment(device, connection, connection.sendNext, { syn: false, ack: true, rst: false, fin: false }, null, exchange);
      if (connection.request) {
        // Requête web : connexion établie, requête envoyée, réponse attendue (délai : celui d'un test complet).
        const request: HttpRequest = { kind: "http", type: "request", method: "GET", host: connection.request.host, path: connection.request.path, encrypted: connection.request.encrypted };
        connection.tcp = "established";
        this.dirtyDevices.add(device.id);
        this.emit("web.request-sent", { host: request.host, path: request.encrypted ? null : request.path, encrypted: request.encrypted, address, port: connection.port }, where);
        this.sendClientSegment(device, connection, connection.sendNext, { syn: false, ack: true, rst: false, fin: false }, request, exchange);
        connection.sendNext = (connection.sendNext + httpBytes(request)) >>> 0;
        connection.retrySeq = this.schedule(this.clock + this.parameters.appRetryTimeout * (2 ** this.parameters.appMaxAttempts - 1), { type: "app-wait", connectionId: connection.id });
        return;
      }
      this.finishConnection(connection, "connected");
      this.emit("app.connected", { protocol: "tcp", address, port: connection.port, localPort: connection.localPort, rtt: connection.rtt }, where);
      this.closeClient(device, connection, exchange);
      return;
    }
    if (connection.tcp === "established" && segment.payload?.kind === "http" && segment.payload.type === "response") {
      const response = segment.payload;
      connection.receiveNext = (segment.sequence + httpBytes(response)) >>> 0;
      connection.response = { status: response.status, file: response.file, bytes: response.bytes, encrypted: response.encrypted, block: response.block };
      this.finishConnection(connection, response.block ? "blocked" : "connected");
      this.emit("web.response-received", { status: response.status, file: response.file, bytes: response.bytes, blockedBy: response.block?.device ?? null, reason: response.block?.reason ?? null, detail: response.block?.detail ?? null }, where);
      this.closeClient(device, connection, exchange);
      return;
    }
    if (connection.tcp === "fin-wait" && segment.flags.fin && segment.flags.ack && segment.acknowledgment === connection.sendNext) {
      connection.receiveNext = (segment.sequence + 1) >>> 0;
      this.sendClientSegment(device, connection, connection.sendNext, { syn: false, ack: true, rst: false, fin: false }, null, exchange);
      this.cancel(connection.expirySeq);
      connection.tcp = "none";
      connection.closed = true;
      this.dirtyConnections.add(connection.id);
      this.dirtyDevices.add(device.id);
      this.emit("app.closed", { address, port: connection.port }, where);
    }
  }

  /** Fermeture active : FIN,ACK, puis attente du FIN,ACK du serveur (abandon après 7 s). */
  private closeClient(device: RuntimeDevice, connection: AppConnection, exchange: string | null): void {
    connection.tcp = "fin-wait";
    this.armAppExpiry("client", connection.id, connection);
    this.sendClientSegment(device, connection, connection.sendNext, { syn: false, ack: true, rst: false, fin: true }, null, exchange);
    connection.sendNext = (connection.sendNext + 1) >>> 0;
  }

  /** Requête web sans réponse dans le délai : test abandonné, connexion laissée à l'expiration. */
  private onAppWait(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (connection?.status !== "pending" || connection.tcp !== "established") return;
    this.finishConnection(connection, "timeout");
    this.emit("app.timeout", { protocol: "tcp", address: connection.address ?? connection.destination, port: connection.port, attempts: connection.attempts }, { device: this.device(connection.deviceId), exchange: connection.id });
  }

  /**
   * Connexion à moitié ouverte (SYN,ACK sans ACK) ou fermeture sans réponse :
   * abandonnée après la durée d'un test complet (7 s), sans trace.
   */
  private armAppExpiry(side: "client" | "server", key: string, connection: { expirySeq: number }): void {
    this.cancel(connection.expirySeq);
    const lifetime = this.parameters.appRetryTimeout * (2 ** this.parameters.appMaxAttempts - 1);
    connection.expirySeq = this.schedule(this.clock + lifetime, { type: "app-expiry", side, key }, true);
  }

  private onAppExpiry(side: "client" | "server", key: string): void {
    if (side === "server") {
      const connection = this.serverConnections.get(key);
      if (!connection || connection.state === "established") return;
      this.serverConnections.delete(key);
      this.dirtyDevices.add(connection.deviceId);
      return;
    }
    const connection = this.connections.get(key);
    if (connection?.tcp !== "fin-wait") return;
    connection.tcp = "none";
    this.dirtyDevices.add(connection.deviceId);
  }

  /** Datagramme de test : réponse attendue par un client, ou demande à un port UDP en écoute. Faux : aucun service. */
  private onAppDatagram(device: RuntimeDevice, packet: Ipv4Packet, datagram: UdpDatagram, message: Extract<UdpDatagram["payload"], { kind: "app" }>, exchange: string | null): boolean {
    if (message.type === "response") {
      const connection = this.clientConnection(device.id, "udp", datagram.destinationPort, packet.source, datagram.sourcePort);
      if (connection?.status !== "pending") return false;
      if (connection.port === 123) {
        const { origin, receive, transmit } = message.ntp ?? {};
        if (origin !== connection.sentAt || receive === undefined || transmit === undefined) return true;
        const offsetNs = Math.round(((receive - origin) + (transmit - this.clock)) / 2);
        const delayNs = this.clock - origin - (transmit - receive);
        this.emit("ntp.sample", { address: packet.source, offsetNs, delayNs }, { device, exchange, pdu: datagram });
      }
      if (connection.port === 161) {
        const { requestId, oid, uptimeTicks } = message.snmp ?? {};
        if (requestId !== connection.attempts || oid !== SNMP_UPTIME_OID || uptimeTicks === undefined) return true;
        this.emit("snmp.read", { address: packet.source, oid, uptimeTicks }, { device, exchange, pdu: datagram });
      }
      connection.rtt = this.clock - connection.sentAt;
      connection.from = packet.source;
      this.finishConnection(connection, "connected");
      this.emit("app.connected", { protocol: "udp", address: packet.source, port: connection.port, localPort: connection.localPort, rtt: connection.rtt }, { device, exchange, pdu: datagram });
      return true;
    }
    if (device.kind !== "pc" || !device.listening.has(`udp/${String(datagram.destinationPort)}`)) return false;
    this.emit("app.request-received", { source: packet.source, port: datagram.destinationPort }, { device, exchange, pdu: datagram });
    const ntp = datagram.destinationPort === 123 && message.ntp
      ? { origin: message.ntp.origin, receive: this.clock, transmit: this.clock }
      : undefined;
    const snmp = datagram.destinationPort === 161 && message.snmp?.oid === SNMP_UPTIME_OID
      ? { ...message.snmp, uptimeTicks: Math.floor(this.clock / 10_000_000) >>> 0 }
      : undefined;
    const reply: UdpDatagram = {
      kind: "udp", sourcePort: datagram.destinationPort, destinationPort: datagram.sourcePort,
      payload: { kind: "app", type: "response", dataLength: message.dataLength, ...(ntp ? { ntp } : {}), ...(snmp ? { snmp } : {}) },
    };
    this.sendLocal(device, { source: packet.destination, destination: packet.source, ttl: this.initialTtl(device), payload: reply }, { kind: "local" }, exchange);
    return true;
  }

  /**
   * Erreur ICMP citant un test en cours. UDP : port inaccessible = refus, autre
   * erreur = destination inaccessible. TCP : toute erreur pendant l'ouverture
   * l'abandonne (simplification : RFC 1122 §4.2.3.9 ne l'impose que pour les
   * erreurs « dures »).
   */
  private onAppIcmpError(device: RuntimeDevice, packet: Ipv4Packet, message: IcmpError, header: Exclude<QuotedHeader, { kind: "icmp" }>, destination: string, exchange: string | null): void {
    const connection = this.clientConnection(device.id, header.kind, header.sourcePort, destination, header.destinationPort);
    if (connection?.status !== "pending") return;
    connection.from = packet.source;
    connection.errorType = message.type;
    connection.errorCode = message.code;
    const where = { device, exchange, pdu: packet };
    if (header.kind === "udp" && message.type === "destination-unreachable" && message.code === ICMP_PORT_UNREACHABLE) {
      this.finishConnection(connection, "refused");
      this.emit("app.refused", { protocol: "udp", address: destination, port: connection.port, by: "icmp" }, where);
      return;
    }
    this.finishConnection(connection, "unreachable");
    this.emit("app.unreachable", { protocol: connection.protocol, address: destination, port: connection.port, from: packet.source, type: message.type, code: message.code }, where);
  }

  /** Sockets d'un PC pour netstat : ports en écoute, tests en cours, connexions acceptées. */
  private socketsOf(device: RuntimeDevice): SocketView[] {
    if (device.kind !== "pc") return [];
    const listening: SocketView[] = [...device.listening].map((key) => {
      const [protocol = "tcp", port = "0"] = key.split("/");
      return { protocol: protocol === "udp" ? "udp" : "tcp", localPort: Number(port), remoteAddress: null, remotePort: null, state: protocol === "udp" ? null : "listen" };
    });
    listening.sort((a, b) => (a.protocol === b.protocol ? a.localPort - b.localPort : a.protocol === "tcp" ? -1 : 1));
    const open: SocketView[] = [];
    for (const connection of this.connections.values()) {
      if (connection.deviceId !== device.id || connection.protocol !== "tcp" || connection.tcp === "none") continue;
      open.push({ protocol: "tcp", localPort: connection.localPort, remoteAddress: connection.address, remotePort: connection.port, state: connection.tcp === "syn-sent" ? "syn-sent" : connection.tcp === "established" ? "established" : "fin-wait" });
    }
    for (const connection of this.serverConnections.values()) {
      if (connection.deviceId !== device.id) continue;
      open.push({ protocol: "tcp", localPort: connection.localPort, remoteAddress: connection.remoteAddress, remotePort: connection.remotePort, state: connection.state });
    }
    open.sort((a, b) => a.localPort - b.localPort || (a.remotePort ?? 0) - (b.remotePort ?? 0));
    return [...listening, ...open];
  }

  private armHold(device: RuntimeDevice, peer: BgpPeer): void {
    peer.holdExpiresAt = this.clock + peer.holdTime;
    this.schedule(peer.holdExpiresAt, { type: "bgp-hold", deviceId: device.id, address: peer.address, generation: peer.generation }, true);
  }

  private onBgpMessage(device: RuntimeDevice, state: BgpState, peer: BgpPeer, message: BgpMessage, exchange: string | null): void {
    const where = { device, exchange, pdu: message };
    if (message.type === "notification") {
      this.emit("bgp.notification-received", { peer: peer.address, error: message.error }, where);
      this.closeBgpSession(device, peer, "notification", false);
      return;
    }
    if (message.type === "open") {
      this.emit("bgp.open-received", { peer: peer.address, as: message.myAs, holdTime: message.holdTime, bgpId: message.bgpId }, where);
      if (peer.state !== "opensent") return;
      if (message.myAs !== peer.remoteAs) {
        this.sendBgp(device, peer, { kind: "bgp", type: "notification", error: "bad-peer-as" });
        this.closeBgpSession(device, peer, "bad-peer-as", false);
        return;
      }
      // Hold Time négocié : la plus petite des deux valeurs (RFC 4271 §4.2).
      peer.holdTime = Math.min(this.parameters.bgpHoldTime, message.holdTime * 1e9);
      peer.peerId = message.bgpId;
      this.sendBgp(device, peer, { kind: "bgp", type: "keepalive" });
      this.setBgpState(device, peer, "openconfirm", "open-received");
      this.armHold(device, peer);
      return;
    }
    if (message.type === "keepalive") {
      this.emit("bgp.keepalive-received", { peer: peer.address }, where);
      this.armHold(device, peer);
      if (peer.state !== "openconfirm") return;
      this.setBgpState(device, peer, "established", "keepalive-received");
      peer.nextKeepaliveAt = this.clock + this.parameters.bgpKeepalive;
      this.schedule(peer.nextKeepaliveAt, { type: "bgp-keepalive", deviceId: device.id, address: peer.address, generation: peer.generation }, true);
      // Session établie : envoi de toute la table (Adj-RIB-Out vide jusque-là).
      this.advertise(device, state, peer);
      return;
    }
    if (peer.state !== "established") return;
    this.armHold(device, peer);
    let accepted = 0;
    for (const prefix of message.withdrawn) peer.ribIn.delete(prefixKey(prefix));
    if (message.attributes) {
      const attributes = message.attributes;
      for (const prefix of message.nlri) {
        // Boucle d'AS : un chemin qui contient déjà notre AS est exclu (RFC 4271 §9.1.2).
        if (attributes.asPath.includes(state.as)) {
          this.emit("bgp.loop-rejected", { peer: peer.address, network: prefixKey(prefix), asPath: attributes.asPath.join(" "), as: state.as }, where);
          peer.ribIn.delete(prefixKey(prefix));
          continue;
        }
        accepted += 1;
        peer.ribIn.set(prefixKey(prefix), { prefix, asPath: attributes.asPath, nextHop: attributes.nextHop });
      }
    }
    this.emit("bgp.update-received", { peer: peer.address, announced: message.nlri.length, accepted, withdrawn: message.withdrawn.length }, where);
    this.scheduleBgpDecision(device);
  }

  /** Fin de session : table du voisin oubliée, nouvelle décision ; nouvelle tentative après ConnectRetryTime, sauf interface tombée. */
  private closeBgpSession(device: RuntimeDevice, peer: BgpPeer, event: string, linkDown: boolean): void {
    peer.generation += 1;
    peer.tcp = "closed";
    peer.ribIn.clear();
    peer.ribOut.clear();
    peer.holdExpiresAt = null;
    peer.nextKeepaliveAt = null;
    peer.peerId = null;
    this.setBgpState(device, peer, "idle", event);
    this.scheduleBgpDecision(device);
    if (!linkDown) this.schedule(this.clock + this.parameters.bgpConnectRetry, { type: "bgp-retry", deviceId: device.id, address: peer.address, generation: peer.generation }, true);
  }

  private onBgpStart(deviceId: string): void {
    const device = this.device(deviceId);
    const state = this.bgp.get(deviceId);
    if (!state) return;
    for (const peer of state.peers.values()) this.startBgpPeer(device, peer);
    this.scheduleBgpDecision(device);
  }

  private onBgpTimer(deviceId: string, address: string, kind: "retry" | "hold" | "keepalive", generation: number): void {
    const device = this.device(deviceId);
    const state = this.bgp.get(deviceId);
    const peer = state?.peers.get(address);
    if (!state || peer?.generation !== generation) return;
    if (kind === "retry") {
      if (peer.state !== "established") this.startBgpPeer(device, peer);
      return;
    }
    if (kind === "keepalive") {
      if (peer.state !== "established") return;
      this.sendBgp(device, peer, { kind: "bgp", type: "keepalive" });
      peer.nextKeepaliveAt = this.clock + this.parameters.bgpKeepalive;
      this.dirtyDevices.add(deviceId);
      this.schedule(peer.nextKeepaliveAt, { type: "bgp-keepalive", deviceId, address, generation }, true);
      return;
    }
    // Hold Timer : aucun message depuis Hold Time ; NOTIFICATION puis fin de session (RFC 4271 §8.2.2).
    if (peer.holdExpiresAt === null || peer.holdExpiresAt > this.clock) return;
    this.sendBgp(device, peer, { kind: "bgp", type: "notification", error: "hold-timer-expired" });
    this.closeBgpSession(device, peer, "hold-timer-expired", false);
  }

  /** Interface vers un voisin tombée ou rétablie : session fermée aussitôt, ou redémarrée (choix NetForge). */
  private bgpLinkChange(device: RuntimeDevice): void {
    const state = this.bgp.get(device.id);
    if (!state) return;
    for (const peer of state.peers.values()) {
      const port = this.bgpPort(device, peer.address);
      if (!port && peer.state !== "idle") this.closeBgpSession(device, peer, "interface-down", true);
      else if (port && peer.state === "idle") this.startBgpPeer(device, peer);
    }
    this.scheduleBgpDecision(device);
  }

  private scheduleBgpDecision(device: RuntimeDevice): void {
    const state = this.bgp.get(device.id);
    if (!state || state.decisionPending) return;
    state.decisionPending = true;
    this.schedule(this.clock, { type: "bgp-decision", deviceId: device.id });
  }

  /** Chemins candidats d'un réseau : réseau local annoncé (présent dans la table hors BGP) et chemins reçus, NEXT_HOP joignable. */
  private bgpCandidates(device: RuntimeDevice, state: BgpState): Map<string, BgpCandidate[]> {
    const candidates = new Map<string, BgpCandidate[]>();
    const add = (key: string, candidate: BgpCandidate) => {
      candidates.set(key, [...(candidates.get(key) ?? []), candidate]);
    };
    const igp = routingTable(device, this.isUp, [...this.ospfRoutes(device), ...this.ripRoutes(device)]);
    for (const network of device.bgp?.networks ?? []) {
      const value = parseIpv4(network.address);
      if (value === null || !igp.some((route) => route.active && route.destination === value && route.prefixLength === network.prefixLength)) continue;
      add(prefixKey(network), { prefix: network, asPath: [], nextHop: null, from: null, peerId: state.routerId });
    }
    for (const peer of state.peers.values()) {
      if (peer.state !== "established") continue;
      for (const [key, path] of peer.ribIn) {
        if (!this.bgpPort(device, path.nextHop)) continue;
        add(key, { prefix: path.prefix, asPath: path.asPath, nextHop: path.nextHop, from: peer.address, peerId: peer.peerId ?? peer.address });
      }
    }
    for (const list of candidates.values()) list.sort(compareBgpCandidates);
    return candidates;
  }

  /**
   * Décision (RFC 4271 §9.1, sous-ensemble) : réseau local d'abord, puis
   * AS_PATH le plus court, puis plus petit identifiant BGP, puis plus petite
   * adresse du voisin ; le chemin retenu est installé et annoncé.
   */
  private onBgpDecision(deviceId: string): void {
    const device = this.device(deviceId);
    const state = this.bgp.get(deviceId);
    if (!state) return;
    state.decisionPending = false;
    const candidates = this.bgpCandidates(device, state);
    const next = new Map<string, BgpCandidate>();
    for (const [key, list] of candidates) {
      const best = list[0];
      if (best) next.set(key, best);
    }
    for (const [key, best] of next) {
      const before = state.locRib.get(key);
      if (before && before.from === best.from && before.asPath.join() === best.asPath.join() && before.nextHop === best.nextHop) continue;
      this.emit("bgp.best-path", { network: key, asPath: best.asPath.join(" "), nextHop: best.nextHop, from: best.from, local: best.from === null, alternatives: (candidates.get(key)?.length ?? 1) - 1 }, { device });
    }
    for (const key of state.locRib.keys()) if (!next.has(key)) this.emit("bgp.route-removed", { network: key }, { device });
    state.locRib = next;
    state.candidates = candidates;
    this.dirtyDevices.add(deviceId);
    for (const peer of state.peers.values()) if (peer.state === "established") this.advertise(device, state, peer);
  }

  /**
   * Annonces vers un voisin externe (RFC 4271 §5.1.2, §5.1.3) : notre AS en
   * tête de l'AS_PATH, NEXT_HOP = notre adresse sur le lien ; seuls les
   * changements par rapport au dernier envoi partent (Adj-RIB-Out), un
   * UPDATE par ensemble d'attributs, les retraits ensemble.
   */
  private advertise(device: RuntimeDevice, state: BgpState, peer: BgpPeer): void {
    if (!peer.localAddress) return;
    const desired = new Map<string, { readonly prefix: BgpPrefix; readonly attributes: BgpPathAttributes }>();
    for (const [key, best] of state.locRib) {
      desired.set(key, { prefix: best.prefix, attributes: { origin: "igp", asPath: [state.as, ...best.asPath], nextHop: peer.localAddress } });
    }
    const withdrawn = [...peer.ribOut.keys()].filter((key) => !desired.has(key)).map((key) => parsePrefixKey(key));
    const groups = new Map<string, { attributes: BgpPathAttributes; nlri: BgpPrefix[] }>();
    for (const [key, item] of desired) {
      const signature = JSON.stringify(item.attributes);
      if (peer.ribOut.get(key) === signature) continue;
      const group = groups.get(signature) ?? { attributes: item.attributes, nlri: [] };
      group.nlri.push(item.prefix);
      groups.set(signature, group);
      peer.ribOut.set(key, signature);
    }
    for (const prefix of withdrawn) peer.ribOut.delete(prefixKey(prefix));
    if (withdrawn.length > 0) this.sendBgp(device, peer, { kind: "bgp", type: "update", withdrawn, attributes: null, nlri: [] });
    for (const group of groups.values()) this.sendBgp(device, peer, { kind: "bgp", type: "update", withdrawn: [], attributes: group.attributes, nlri: group.nlri });
  }

  /** Routes BGP retenues (reçues d'un voisin), dans la table de routage. */
  private bgpRoutes(device: RuntimeDevice): Route[] {
    const state = this.bgp.get(device.id);
    if (!state) return [];
    return [...state.locRib.values()].flatMap((best) => {
      if (best.from === null || best.nextHop === null) return [];
      const destination = parseIpv4(best.prefix.address);
      const nextHop = parseIpv4(best.nextHop);
      if (destination === null || nextHop === null) return [];
      const port = this.bgpPort(device, best.nextHop);
      return [{ kind: "bgp" as const, destination, prefixLength: best.prefix.prefixLength, nextHop, port, active: port !== null, reason: port ? null : ("next-hop-unreachable" as const), metric: best.asPath.length }];
    });
  }

  private bgpView(device: RuntimeDevice): DeviceView["bgp"] {
    const state = this.bgp.get(device.id);
    if (!state) return null;
    return {
      as: state.as,
      routerId: state.routerId,
      peers: [...state.peers.values()].map((peer) => ({
        address: peer.address,
        remoteAs: peer.remoteAs,
        state: peer.state,
        initiator: peer.initiator,
        localAddress: peer.localAddress,
        peerId: peer.peerId,
        received: peer.ribIn.size,
        holdExpiresAt: peer.holdExpiresAt,
        nextKeepaliveAt: peer.nextKeepaliveAt,
      })),
      table: [...state.candidates.entries()]
        .sort(([a], [b]) => comparePrefixKeys(a, b))
        .flatMap(([key, list]) => list.map((candidate, index) => ({ network: key, asPath: candidate.asPath, nextHop: candidate.nextHop, from: candidate.from, best: index === 0 }))),
    };
  }

  // ---------------------------------------------------------------- VRRP version 3

  private newVrrpExchange(): string {
    const exchange = `vrrp-${String(this.nextVrrpExchange)}`;
    this.nextVrrpExchange += 1;
    return exchange;
  }

  /** Groupe VRRP d'une interface, s'il existe. */
  private vrrpOn(device: RuntimeDevice, port: RuntimePort): VrrpRuntime | undefined {
    return this.vrrp.get(vrrpKey(device.id, port.portId));
  }

  /** Master_Down_Interval = 3 × intervalle + Skew_Time, Skew_Time = (256 − priorité) × intervalle / 256 (RFC 5798 §6.1). */
  private masterDownInterval(group: VrrpRuntime): SimTime {
    return 3 * group.masterAdverInterval + Math.round(((256 - group.priority) * group.masterAdverInterval) / 256);
  }

  private setVrrpState(device: RuntimeDevice, port: RuntimePort, group: VrrpRuntime, to: VrrpStateView, cause: string): void {
    const from = group.state;
    group.state = to;
    this.dirtyDevices.add(device.id);
    if (from !== to) this.emit("vrrp.state", { vrid: group.vrid, from, to, cause, priority: group.priority, address: group.address }, { device, port });
  }

  /**
   * Startup (RFC 5798 §6.4.1) : le propriétaire de l'adresse (priorité 255)
   * devient maître aussitôt ; les autres passent en secours et attendent
   * Master_Down_Interval avant de se proclamer maître. Cette première attente
   * compte comme un échange en cours (convergence calculée).
   */
  private vrrpStartup(device: RuntimeDevice, port: RuntimePort, group: VrrpRuntime): void {
    if (!port.ipv4 || !this.isUp(port)) return;
    group.generation += 1;
    group.masterAdverInterval = this.parameters.vrrpAdvertisementInterval;
    if (group.owner) {
      this.becomeMaster(device, port, group, "owner");
      return;
    }
    group.master = null;
    group.downAt = this.clock + this.masterDownInterval(group);
    group.nextAdvertAt = null;
    this.setVrrpState(device, port, group, "backup", "startup");
    this.schedule(group.downAt, { type: "vrrp-down", deviceId: device.id, portId: port.portId, generation: group.generation });
  }

  /** Passage en maître : annonce, ARP gratuit avec la MAC virtuelle, annonces périodiques (RFC 5798 §6.4.2, étapes 370 à 410). */
  private becomeMaster(device: RuntimeDevice, port: RuntimePort, group: VrrpRuntime, cause: string): void {
    group.generation += 1;
    group.master = port.ipv4?.address ?? null;
    group.downAt = null;
    this.setVrrpState(device, port, group, "master", cause);
    this.sendVrrpAdvertisement(device, port, group);
    this.sendGratuitousArp(device, port, group);
    group.nextAdvertAt = this.clock + group.masterAdverInterval;
    this.schedule(group.nextAdvertAt, { type: "vrrp-advert", deviceId: device.id, portId: port.portId, generation: group.generation }, true);
  }

  private sendVrrpAdvertisement(device: RuntimeDevice, port: RuntimePort, group: VrrpRuntime): void {
    if (!port.ipv4) return;
    const advert: VrrpAdvertisement = {
      kind: "vrrp",
      version: 3,
      type: "advertisement",
      vrid: group.vrid,
      priority: group.priority,
      maxAdverInterval: Math.round(group.masterAdverInterval / 10_000_000),
      addresses: [group.address],
    };
    const state = this.state(device.id);
    const identification = state.nextIdentification;
    state.nextIdentification = (state.nextIdentification + 1) & 0xffff;
    // Source : adresse principale de l'interface, MAC virtuelle (RFC 5798 §5.1.1.1, §7.2).
    const packet: Ipv4Packet = { kind: "ipv4", source: port.ipv4.address, destination: VRRP_MULTICAST, ttl: VRRP_TTL, identification, payload: advert };
    const exchange = this.newVrrpExchange();
    this.emit("vrrp.advert-sent", { vrid: group.vrid, priority: group.priority, destination: VRRP_MULTICAST }, { device, port, exchange, pdu: advert });
    this.transmit(device, port, { kind: "ethernet", source: group.mac, destination: multicastMac(parseIpv4(VRRP_MULTICAST) ?? 0), payload: packet }, exchange);
  }

  /** ARP gratuit : requête diffusée pour l'adresse virtuelle, émetteur = MAC virtuelle (les switches apprennent son nouveau port). */
  private sendGratuitousArp(device: RuntimeDevice, port: RuntimePort, group: VrrpRuntime): void {
    const frame: EthernetFrame = {
      kind: "ethernet",
      source: group.mac,
      destination: BROADCAST_MAC,
      payload: { kind: "arp", operation: "request", senderMac: group.mac, senderIp: group.address, targetMac: ZERO_MAC, targetIp: group.address },
    };
    const exchange = this.newVrrpExchange();
    this.emit("vrrp.gratuitous-arp", { vrid: group.vrid, address: group.address, mac: group.mac }, { device, port, exchange, pdu: frame.payload });
    this.transmit(device, port, frame, exchange);
  }

  private onVrrpStart(deviceId: string): void {
    const device = this.device(deviceId);
    for (const port of device.ports) {
      const group = this.vrrpOn(device, port);
      if (group) this.vrrpStartup(device, port, group);
    }
  }

  private onVrrpAdvertTimer(deviceId: string, portId: string, generation: number): void {
    const device = this.device(deviceId);
    const port = device.portById.get(portId);
    const group = port ? this.vrrpOn(device, port) : undefined;
    if (!port || group?.generation !== generation || group.state !== "master") return;
    this.sendVrrpAdvertisement(device, port, group);
    group.nextAdvertAt = this.clock + group.masterAdverInterval;
    this.dirtyDevices.add(deviceId);
    this.schedule(group.nextAdvertAt, { type: "vrrp-advert", deviceId, portId, generation }, true);
  }

  /** Master_Down_Timer : aucune annonce acceptée depuis Master_Down_Interval, le secours devient maître. */
  private onVrrpDown(deviceId: string, portId: string, generation: number): void {
    const device = this.device(deviceId);
    const port = device.portById.get(portId);
    const group = port ? this.vrrpOn(device, port) : undefined;
    if (!port || group?.generation !== generation || group.state !== "backup") return;
    this.becomeMaster(device, port, group, "master-down");
  }

  /** Annonce reçue (RFC 5798 §6.4.2 et §6.4.3) : TTL 255, même VRID ; secours qui l'accepte ou maître qui cède. */
  private onVrrp(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, advert: VrrpAdvertisement, exchange: string | null): void {
    const where = { device, port, exchange, pdu: advert };
    const group = this.vrrpOn(device, port);
    if (!group || group.vrid !== advert.vrid) {
      this.emit("vrrp.ignored", { reason: group ? "other-vrid" : "no-group", vrid: advert.vrid, from: packet.source }, where);
      return;
    }
    if (packet.ttl !== VRRP_TTL) {
      this.emit("vrrp.ignored", { reason: "ttl", vrid: advert.vrid, from: packet.source, ttl: packet.ttl }, where);
      return;
    }
    if (group.state === "initialize" || !port.ipv4) return;
    this.emit("vrrp.advert-received", { vrid: advert.vrid, priority: advert.priority, from: packet.source }, where);
    const interval = advert.maxAdverInterval * 10_000_000;
    if (group.state === "backup") {
      if (!group.preempt || advert.priority >= group.priority) {
        group.master = packet.source;
        group.masterAdverInterval = interval;
        group.generation += 1;
        group.downAt = this.clock + this.masterDownInterval(group);
        this.dirtyDevices.add(device.id);
        this.schedule(group.downAt, { type: "vrrp-down", deviceId: device.id, portId: port.portId, generation: group.generation }, true);
        return;
      }
      // Préemption : l'annonce d'un maître moins prioritaire est écartée ; le secours prendra la main à l'échéance.
      this.emit("vrrp.advert-discarded", { vrid: advert.vrid, priority: advert.priority, local: group.priority, from: packet.source }, where);
      return;
    }
    const senderWins = advert.priority > group.priority || (advert.priority === group.priority && (parseIpv4(packet.source) ?? 0) > port.ipv4.value);
    if (!senderWins) {
      this.emit("vrrp.advert-discarded", { vrid: advert.vrid, priority: advert.priority, local: group.priority, from: packet.source }, where);
      return;
    }
    group.generation += 1;
    group.master = packet.source;
    group.masterAdverInterval = interval;
    group.nextAdvertAt = null;
    group.downAt = this.clock + this.masterDownInterval(group);
    this.setVrrpState(device, port, group, "backup", "higher-priority");
    this.schedule(group.downAt, { type: "vrrp-down", deviceId: device.id, portId: port.portId, generation: group.generation }, true);
  }

  /** Interface tombée : le groupe revient à l'initialisation ; rétablie : nouveau démarrage. */
  private vrrpLinkChange(device: RuntimeDevice, port: RuntimePort, up: boolean): void {
    const group = this.vrrpOn(device, port);
    if (!group) return;
    if (!up && group.state !== "initialize") {
      group.generation += 1;
      group.downAt = null;
      group.nextAdvertAt = null;
      group.master = null;
      this.setVrrpState(device, port, group, "initialize", "interface-down");
    } else if (up && group.state === "initialize") {
      this.vrrpStartup(device, port, group);
    }
  }

  private vrrpView(device: RuntimeDevice): DeviceView["vrrp"] {
    const groups = device.ports.flatMap((port) => {
      const group = this.vrrpOn(device, port);
      return group
        ? [{ portId: port.portId, vrid: group.vrid, address: group.address, virtualMac: group.mac, priority: group.priority, owner: group.owner, preempt: group.preempt, state: group.state, master: group.master, downAt: group.downAt, nextAdvertAt: group.nextAdvertAt }]
        : [];
    });
    return groups.length > 0 ? groups : null;
  }

  // ---------------------------------------------------------------- OSPF version 2 (zone unique)

  private newOspfExchange(): string {
    const exchange = `ospf-${String(this.nextOspfExchange)}`;
    this.nextOspfExchange += 1;
    return exchange;
  }

  private ospfPacket<T extends OspfPacket>(state: OspfState, area: string, body: Omit<T, "kind" | "version" | "routerId" | "area">): T {
    return { kind: "ospf", version: 2, routerId: state.routerId, area, ...body } as T;
  }

  /** Zone de l'interface OSPF d'un port. */
  private areaOf(state: OspfState, port: RuntimePort): string {
    return state.interfaces.get(port.portId)?.area ?? OSPF_BACKBONE;
  }

  /** Base d'états des liens d'une zone. */
  private lsdbOf(state: OspfState, area: string): Map<string, StoredLsa> {
    let lsdb = state.lsdbs.get(area);
    if (!lsdb) {
      lsdb = new Map();
      state.lsdbs.set(area, lsdb);
    }
    return lsdb;
  }

  /** Paquet OSPF vers un groupe (224.0.0.5 ou 224.0.0.6) : TTL 1, MAC de groupe, sans résolution ARP. */
  private multicastOspf(device: RuntimeDevice, port: RuntimePort, group: string, packet: OspfPacket, exchange: string): void {
    if (!port.ipv4) return;
    const state = this.state(device.id);
    const identification = state.nextIdentification;
    state.nextIdentification = (state.nextIdentification + 1) & 0xffff;
    const ip: Ipv4Packet = { kind: "ipv4", source: port.ipv4.address, destination: group, ttl: 1, identification, payload: packet };
    this.transmit(device, port, { kind: "ethernet", source: port.mac, destination: multicastMac(parseIpv4(group) ?? 0), payload: ip }, exchange);
  }

  /** Paquet OSPF vers l'adresse d'un voisin (échange de base) : TTL 1, résolution ARP habituelle. */
  private unicastOspf(device: RuntimeDevice, port: RuntimePort, destination: string, packet: OspfPacket, exchange: string): void {
    if (!port.ipv4) return;
    this.sendLocal(device, { source: port.ipv4.address, destination, ttl: 1, payload: packet }, { kind: "local" }, exchange);
  }

  /** Interface utilisable : adressée et reliée. */
  private ospfUsable(device: RuntimeDevice, iface: OspfInterfaceState): RuntimePort | null {
    const port = device.portById.get(iface.portId);
    return port?.ipv4 && this.isUp(port) ? port : null;
  }

  /** Identifiant de routeur correspondant à une adresse d'interface du réseau (DR ou BDR annoncé). */
  private ospfRouterOf(state: OspfState, iface: OspfInterfaceState, port: RuntimePort, address: string): string | null {
    if (address === NO_ROUTER) return null;
    if (address === port.ipv4?.address) return state.routerId;
    for (const neighbor of iface.neighbors.values()) if (neighbor.address === address) return neighbor.routerId;
    return address;
  }

  private setOspfInterfaceState(device: RuntimeDevice, state: OspfState, iface: OspfInterfaceState, port: RuntimePort, to: OspfInterfaceStateView, cause: string): void {
    const from = iface.state;
    iface.state = to;
    this.dirtyDevices.add(device.id);
    if (from === to) return;
    this.emit(
      "ospf.interface-state",
      { from, to, cause, dr: this.ospfRouterOf(state, iface, port, iface.dr), bdr: this.ospfRouterOf(state, iface, port, iface.bdr) },
      { device, port },
    );
  }

  private setNeighborState(device: RuntimeDevice, port: RuntimePort, neighbor: OspfNeighbor, to: OspfNeighborStateView | "down", event: string): void {
    const from = neighbor.state;
    if (from === to) return;
    if (to !== "down") neighbor.state = to;
    this.dirtyDevices.add(device.id);
    this.emit("ospf.neighbor-state", { neighbor: neighbor.routerId, address: neighbor.address, from, to, event }, { device, port });
  }

  /**
   * Interface rétablie (RFC 2328 §9.3, InterfaceUp) : attente de 40 s avant
   * l'élection, ou DR Other directement si la priorité est 0 ; Hello aussitôt.
   */
  private ospfInterfaceUp(device: RuntimeDevice, iface: OspfInterfaceState, port: RuntimePort): void {
    const state = this.ospf.get(device.id);
    if (!state || !port.ipv4 || !this.isUp(port)) return;
    if (iface.mode === "passive") {
      this.setOspfInterfaceState(device, state, iface, port, "passive", "interface-up");
      return;
    }
    iface.dr = NO_ROUTER;
    iface.bdr = NO_ROUTER;
    iface.waitGeneration += 1;
    if (iface.priority === 0) {
      this.setOspfInterfaceState(device, state, iface, port, "dr-other", "interface-up");
    } else {
      this.setOspfInterfaceState(device, state, iface, port, "waiting", "interface-up");
      this.schedule(this.clock + this.parameters.ospfDeadInterval, { type: "ospf-wait", deviceId: device.id, portId: iface.portId, generation: iface.waitGeneration });
    }
    this.triggerHello(device, iface);
  }

  /** Interface tombée (InterfaceDown) : tous ses voisins sont perdus, DR et BDR oubliés. */
  private ospfInterfaceDown(device: RuntimeDevice, state: OspfState, iface: OspfInterfaceState, port: RuntimePort): void {
    if (iface.state === "down") return;
    for (const neighbor of [...iface.neighbors.values()]) this.killNeighbor(device, iface, port, neighbor, "interface-down");
    iface.waitGeneration += 1;
    iface.dr = NO_ROUTER;
    iface.bdr = NO_ROUTER;
    this.setOspfInterfaceState(device, state, iface, port, "down", "interface-down");
  }

  private onOspfStart(deviceId: string): void {
    const device = this.device(deviceId);
    const state = this.ospf.get(deviceId);
    if (!state) return;
    for (const iface of state.interfaces.values()) {
      const port = this.ospfUsable(device, iface);
      if (port) this.ospfInterfaceUp(device, iface, port);
    }
    this.updateOwnLsas(device, state);
  }

  /**
   * Hello déclenché : quand ce qu'annonce le routeur change (nouveau voisin,
   * voisin perdu, DR ou BDR élu), il émet un Hello sans attendre l'intervalle
   * de 10 s (choix NetForge : la découverte et l'élection ne dépendent pas des
   * annonces périodiques, ce qui permet de calculer la convergence).
   */
  private triggerHello(device: RuntimeDevice, iface: OspfInterfaceState): void {
    if (iface.mode !== "active" || iface.helloPending) return;
    iface.helloPending = true;
    this.schedule(this.clock, { type: "ospf-hello", deviceId: device.id, portId: iface.portId });
  }

  private onOspfHelloTimer(deviceId: string, portId: string): void {
    const device = this.device(deviceId);
    const iface = this.ospf.get(deviceId)?.interfaces.get(portId);
    if (!iface) return;
    iface.helloPending = false;
    this.sendHello(device, iface, "triggered");
  }

  private onOspfPeriodic(deviceId: string): void {
    const device = this.device(deviceId);
    const state = this.ospf.get(deviceId);
    if (!state) return;
    for (const iface of state.interfaces.values()) this.sendHello(device, iface, "periodic");
    state.nextHelloAt = this.clock + this.parameters.ospfHelloInterval;
    this.dirtyDevices.add(deviceId);
    this.schedule(state.nextHelloAt, { type: "ospf-periodic", deviceId }, true);
  }

  private sendHello(device: RuntimeDevice, iface: OspfInterfaceState, reason: "periodic" | "triggered"): void {
    const state = this.ospf.get(device.id);
    const port = this.ospfUsable(device, iface);
    if (!state || !port?.ipv4 || iface.mode !== "active" || iface.state === "down") return;
    const hello = this.ospfPacket<OspfHello>(state, iface.area, {
      type: "hello",
      networkMask: prefixToMask(port.ipv4.prefixLength),
      helloInterval: this.parameters.ospfHelloInterval / 1e9,
      deadInterval: this.parameters.ospfDeadInterval / 1e9,
      priority: iface.priority,
      designatedRouter: iface.dr,
      backupRouter: iface.bdr,
      neighbors: [...iface.neighbors.keys()].sort(compareRouterIds),
    });
    const exchange = this.newOspfExchange();
    this.emit(
      "ospf.hello-sent",
      { reason, neighbors: hello.neighbors.length, dr: this.ospfRouterOf(state, iface, port, iface.dr), bdr: this.ospfRouterOf(state, iface, port, iface.bdr), destination: OSPF_ALL_ROUTERS },
      { device, port, exchange, pdu: hello },
    );
    this.multicastOspf(device, port, OSPF_ALL_ROUTERS, hello, exchange);
  }

  /** Réception d'un paquet OSPF : interface active, émetteur du même réseau, zone 0 (RFC 2328 §8.2). */
  private onOspf(device: RuntimeDevice, port: RuntimePort, packet: Ipv4Packet, message: OspfPacket, exchange: string | null): void {
    const where = { device, port, exchange, pdu: message };
    const state = this.ospf.get(device.id);
    const iface = state?.interfaces.get(port.portId);
    if (!state || !iface || !port.ipv4) {
      this.emit("ospf.ignored", { reason: "not-enabled", from: packet.source }, where);
      return;
    }
    if (iface.mode === "passive") {
      this.emit("ospf.ignored", { reason: "passive", from: packet.source }, where);
      return;
    }
    if (iface.state === "down" || message.routerId === state.routerId) return;
    const source = parseIpv4(packet.source);
    if (source === null || networkAddress(source, port.ipv4.prefixLength) !== port.ipv4.network) {
      this.emit("ospf.ignored", { reason: "other-network", from: packet.source }, where);
      return;
    }
    if (message.area !== iface.area) {
      this.emit("ospf.ignored", { reason: "area", from: packet.source, area: message.area }, where);
      return;
    }
    if (message.type === "hello") {
      this.onOspfHello(device, state, iface, port, packet.source, message, where);
      return;
    }
    const neighbor = iface.neighbors.get(message.routerId);
    if (!neighbor) {
      this.emit("ospf.ignored", { reason: "unknown-neighbor", from: packet.source }, where);
      return;
    }
    if (message.type === "dd") this.onOspfDd(device, state, port, neighbor, message, where);
    else if (message.type === "lsr") this.onOspfLsr(device, state, port, neighbor, message, where);
    else this.onOspfLsu(device, state, iface, port, neighbor, message, where);
  }

  /** Hello reçu (RFC 2328 §10.5) : paramètres du réseau, voisin, communication bidirectionnelle, BackupSeen. */
  private onOspfHello(device: RuntimeDevice, state: OspfState, iface: OspfInterfaceState, port: RuntimePort, source: string, hello: OspfHello, where: Where): void {
    if (!port.ipv4) return;
    const expected: ReadonlyArray<readonly [string, string | number, string | number]> = [
      ["mask", prefixToMask(port.ipv4.prefixLength), hello.networkMask],
      ["hello-interval", this.parameters.ospfHelloInterval / 1e9, hello.helloInterval],
      ["dead-interval", this.parameters.ospfDeadInterval / 1e9, hello.deadInterval],
    ];
    const mismatch = expected.find(([, own, received]) => own !== received);
    if (mismatch) {
      this.emit("ospf.hello-mismatch", { field: mismatch[0], expected: mismatch[1], received: mismatch[2], from: source }, where);
      return;
    }
    const listed = hello.neighbors.includes(state.routerId);
    this.emit(
      "ospf.hello-received",
      { routerId: hello.routerId, priority: hello.priority, dr: hello.designatedRouter === NO_ROUTER ? null : hello.designatedRouter, bdr: hello.backupRouter === NO_ROUTER ? null : hello.backupRouter, listed },
      where,
    );
    let neighbor = iface.neighbors.get(hello.routerId);
    let changed = false;
    if (!neighbor) {
      neighbor = {
        routerId: hello.routerId,
        address: source,
        priority: hello.priority,
        dr: hello.designatedRouter,
        bdr: hello.backupRouter,
        state: "init",
        deadAt: 0,
        deadGeneration: 0,
        master: false,
        ddSequence: 0,
        lastDd: null,
        awaiting: false,
        rxmtCount: 0,
        rxmtSeq: -1,
        adjacency: 0,
        requests: new Map(),
      };
      iface.neighbors.set(hello.routerId, neighbor);
      this.emit("ospf.neighbor-state", { neighbor: hello.routerId, address: source, from: "down", to: "init", event: "hello-received" }, { device, port });
      this.triggerHello(device, iface);
    } else {
      // Changement de priorité ou de DR/BDR déclaré : NeighborChange (RFC 2328 §10.5).
      const declared = (dr: string, bdr: string, address: string) => `${String(dr === address)}|${String(bdr === address)}`;
      if (neighbor.priority !== hello.priority || declared(neighbor.dr, neighbor.bdr, neighbor.address) !== declared(hello.designatedRouter, hello.backupRouter, source)) changed = true;
      neighbor.address = source;
      neighbor.priority = hello.priority;
      neighbor.dr = hello.designatedRouter;
      neighbor.bdr = hello.backupRouter;
    }
    neighbor.deadGeneration += 1;
    neighbor.deadAt = this.clock + this.parameters.ospfDeadInterval;
    this.schedule(neighbor.deadAt, { type: "ospf-dead", deviceId: device.id, portId: iface.portId, routerId: neighbor.routerId, generation: neighbor.deadGeneration }, true);
    this.dirtyDevices.add(device.id);
    if (listed && neighbor.state === "init") {
      this.setNeighborState(device, port, neighbor, "2-way", "2-way-received");
      changed = true;
    } else if (!listed && neighbor.state !== "init") {
      // 1-WayReceived : le voisin ne nous entend plus ; l'adjacence est abandonnée.
      const wasFull = neighbor.state === "full";
      this.resetAdjacency(neighbor);
      this.setNeighborState(device, port, neighbor, "init", "1-way-received");
      if (wasFull) this.updateOwnLsas(device, state);
      changed = true;
    }
    const backupSeen =
      iface.state === "waiting" &&
      neighbor.state !== "init" &&
      (hello.backupRouter === source || (hello.designatedRouter === source && hello.backupRouter === NO_ROUTER));
    if (backupSeen) this.runElection(device, state, iface, port, "backup-seen");
    else if (changed && iface.state !== "waiting" && iface.state !== "down") this.runElection(device, state, iface, port, "neighbor-change");
  }

  /** Élection (RFC 2328 §9.4), nouvel état de l'interface, adjacences réévaluées et LSA mis à jour. */
  private runElection(device: RuntimeDevice, state: OspfState, iface: OspfInterfaceState, port: RuntimePort, cause: string): void {
    if (!port.ipv4) return;
    const own = port.ipv4.address;
    const self = { routerId: state.routerId, address: own, priority: iface.priority, dr: iface.dr, bdr: iface.bdr };
    const candidates = [...iface.neighbors.values()]
      .filter((neighbor) => neighbor.state !== "init")
      .map((neighbor) => ({ routerId: neighbor.routerId, address: neighbor.address, priority: neighbor.priority, dr: neighbor.dr, bdr: neighbor.bdr }));
    const { dr, bdr } = electDesignatedRouter(self, candidates);
    const changed = dr !== iface.dr || bdr !== iface.bdr;
    iface.dr = dr;
    iface.bdr = bdr;
    const next: OspfInterfaceStateView = dr === own ? "dr" : bdr === own ? "backup" : "dr-other";
    if (changed && next === iface.state) {
      this.emit("ospf.interface-state", { from: iface.state, to: next, cause, dr: this.ospfRouterOf(state, iface, port, dr), bdr: this.ospfRouterOf(state, iface, port, bdr) }, { device, port });
    }
    this.setOspfInterfaceState(device, state, iface, port, next, cause);
    if (changed) this.triggerHello(device, iface);
    for (const neighbor of iface.neighbors.values()) this.evaluateAdjacency(device, state, iface, port, neighbor);
    this.updateOwnLsas(device, state);
  }

  /** Adjacence voulue sur un réseau à diffusion : avec le DR et le BDR, ou avec tous si l'on est DR ou BDR (RFC 2328 §10.4). */
  private evaluateAdjacency(device: RuntimeDevice, state: OspfState, iface: OspfInterfaceState, port: RuntimePort, neighbor: OspfNeighbor): void {
    if (neighbor.state === "init" || !port.ipv4) return;
    const own = port.ipv4.address;
    const wanted =
      iface.state !== "waiting" && iface.state !== "down" && (iface.dr === own || iface.bdr === own || neighbor.address === iface.dr || neighbor.address === iface.bdr);
    if (wanted && neighbor.state === "2-way") {
      this.startExchange(device, state, port, neighbor);
    } else if (!wanted && neighbor.state !== "2-way") {
      const wasFull = neighbor.state === "full";
      this.resetAdjacency(neighbor);
      this.setNeighborState(device, port, neighbor, "2-way", "adjacency-not-needed");
      if (wasFull) this.updateOwnLsas(device, state);
    }
  }

  private resetAdjacency(neighbor: OspfNeighbor): void {
    this.cancel(neighbor.rxmtSeq);
    neighbor.adjacency += 1;
    neighbor.requests.clear();
    neighbor.lastDd = null;
    neighbor.awaiting = false;
    neighbor.rxmtCount = 0;
  }

  /** ExStart (RFC 2328 §10.8) : chaque routeur se déclare maître avec une description vide (bits I, M et MS). */
  private startExchange(device: RuntimeDevice, state: OspfState, port: RuntimePort, neighbor: OspfNeighbor): void {
    this.resetAdjacency(neighbor);
    this.setNeighborState(device, port, neighbor, "exstart", "adjacency-ok");
    neighbor.master = true;
    neighbor.ddSequence = this.prng.nextInt(0x7fffffff) + 1;
    const dd = this.ospfPacket<OspfDatabaseDescription>(state, this.areaOf(state, port), { type: "dd", interfaceMtu: OSPF_INTERFACE_MTU, init: true, more: true, master: true, sequence: neighbor.ddSequence, headers: [] });
    this.sendDd(device, port, neighbor, dd, true);
  }

  private sendDd(device: RuntimeDevice, port: RuntimePort, neighbor: OspfNeighbor, dd: OspfDatabaseDescription, awaitReply: boolean): void {
    neighbor.lastDd = dd;
    const exchange = this.newOspfExchange();
    this.emit(
      "ospf.dd-sent",
      { neighbor: neighbor.routerId, sequence: dd.sequence >>> 0, init: dd.init, more: dd.more, master: dd.master, count: dd.headers.length },
      { device, port, exchange, pdu: dd },
    );
    this.unicastOspf(device, port, neighbor.address, dd, exchange);
    if (!awaitReply) return;
    neighbor.awaiting = true;
    neighbor.rxmtCount = 0;
    this.scheduleRxmt(device, port, neighbor);
  }

  private scheduleRxmt(device: RuntimeDevice, port: RuntimePort, neighbor: OspfNeighbor): void {
    neighbor.rxmtSeq = this.schedule(
      this.clock + this.parameters.ospfRxmtInterval,
      { type: "ospf-rxmt", deviceId: device.id, portId: port.portId, routerId: neighbor.routerId, generation: neighbor.adjacency },
      neighbor.rxmtCount >= OSPF_ACTIVE_RETRANSMISSIONS,
    );
  }

  /** Retransmission (RxmtInterval) d'une description restée sans réponse. */
  private onOspfRxmt(deviceId: string, portId: string, routerId: string, generation: number): void {
    const device = this.device(deviceId);
    const port = device.portById.get(portId);
    const neighbor = this.ospf.get(deviceId)?.interfaces.get(portId)?.neighbors.get(routerId);
    if (!port || neighbor?.adjacency !== generation || !neighbor.awaiting || !neighbor.lastDd) return;
    neighbor.rxmtCount += 1;
    const exchange = this.newOspfExchange();
    const dd = neighbor.lastDd;
    this.emit(
      "ospf.dd-sent",
      { neighbor: neighbor.routerId, sequence: dd.sequence >>> 0, init: dd.init, more: dd.more, master: dd.master, count: dd.headers.length, retransmission: neighbor.rxmtCount },
      { device, port, exchange, pdu: dd },
    );
    this.unicastOspf(device, port, neighbor.address, dd, exchange);
    this.scheduleRxmt(device, port, neighbor);
  }

  /** En-têtes de la base (hors MaxAge), âge courant. */
  private ospfSummary(state: OspfState, area: string): OspfLsaHeader[] {
    return [...this.lsdbOf(state, area).values()]
      .map((stored) => this.currentLsa(stored))
      .filter((lsa) => lsa.age < OSPF_MAX_AGE)
      .map((lsa) => lsaHeader(lsa))
      .sort(compareLsaKeys);
  }

  private collectRequests(state: OspfState, area: string, neighbor: OspfNeighbor, headers: readonly OspfLsaHeader[]): void {
    const lsdb = this.lsdbOf(state, area);
    for (const header of headers) {
      const stored = lsdb.get(lsaKey(header));
      if (!stored || compareLsa(header, this.currentLsa(stored)) > 0) neighbor.requests.set(lsaKey(header), header);
    }
  }

  /**
   * Description reçue (RFC 2328 §10.6, sous-ensemble) : négociation maître/esclave
   * (plus grand identifiant maître), puis une description complète de chaque
   * côté (toute la base tient dans un paquet : MTU non modélisée).
   */
  private onOspfDd(device: RuntimeDevice, state: OspfState, port: RuntimePort, neighbor: OspfNeighbor, dd: OspfDatabaseDescription, where: Where): void {
    if (neighbor.state === "init" || neighbor.state === "2-way") {
      this.emit("ospf.ignored", { reason: "neighbor-state", from: neighbor.address, state: neighbor.state }, where);
      return;
    }
    const neighborIsMaster = compareRouterIds(neighbor.routerId, state.routerId) > 0;
    const area = this.areaOf(state, port);
    const received = { neighbor: neighbor.routerId, sequence: dd.sequence >>> 0, init: dd.init, more: dd.more, master: dd.master, count: dd.headers.length };
    if (neighbor.state === "exstart") {
      if (dd.init && dd.more && dd.master && dd.headers.length === 0 && neighborIsMaster) {
        this.emit("ospf.dd-received", { ...received, role: "slave" }, where);
        neighbor.master = false;
        neighbor.awaiting = false;
        this.cancel(neighbor.rxmtSeq);
        neighbor.ddSequence = dd.sequence;
        this.setNeighborState(device, port, neighbor, "exchange", "negotiation-done");
        this.sendDd(device, port, neighbor, this.ospfPacket<OspfDatabaseDescription>(state, area, { type: "dd", interfaceMtu: OSPF_INTERFACE_MTU, init: false, more: false, master: false, sequence: dd.sequence, headers: this.ospfSummary(state, area) }), false);
        return;
      }
      if (!dd.init && !dd.master && dd.sequence === neighbor.ddSequence && !neighborIsMaster) {
        this.emit("ospf.dd-received", { ...received, role: "master" }, where);
        neighbor.master = true;
        neighbor.awaiting = false;
        this.cancel(neighbor.rxmtSeq);
        this.setNeighborState(device, port, neighbor, "exchange", "negotiation-done");
        this.collectRequests(state, area, neighbor, dd.headers);
        neighbor.ddSequence = (neighbor.ddSequence + 1) | 0;
        this.sendDd(device, port, neighbor, this.ospfPacket<OspfDatabaseDescription>(state, area, { type: "dd", interfaceMtu: OSPF_INTERFACE_MTU, init: false, more: false, master: true, sequence: neighbor.ddSequence, headers: this.ospfSummary(state, area) }), true);
        return;
      }
      // Description d'un voisin d'identifiant plus petit qui se croit maître : la nôtre l'emportera.
      this.emit("ospf.ignored", { reason: "negotiation", from: neighbor.address }, where);
      return;
    }
    if (neighbor.state === "exchange" && !neighbor.master && dd.master && dd.sequence === ((neighbor.ddSequence + 1) | 0)) {
      this.emit("ospf.dd-received", { ...received, role: "slave" }, where);
      neighbor.ddSequence = dd.sequence;
      this.collectRequests(state, area, neighbor, dd.headers);
      this.sendDd(device, port, neighbor, this.ospfPacket<OspfDatabaseDescription>(state, area, { type: "dd", interfaceMtu: OSPF_INTERFACE_MTU, init: false, more: false, master: false, sequence: dd.sequence, headers: [] }), false);
      if (!dd.more) this.exchangeDone(device, state, port, neighbor);
      return;
    }
    if (neighbor.state === "exchange" && neighbor.master && !dd.master && dd.sequence === neighbor.ddSequence) {
      this.emit("ospf.dd-received", { ...received, role: "master" }, where);
      neighbor.awaiting = false;
      this.cancel(neighbor.rxmtSeq);
      this.collectRequests(state, area, neighbor, dd.headers);
      if (!dd.more) this.exchangeDone(device, state, port, neighbor);
      return;
    }
    // Doublon du maître : l'esclave renvoie sa dernière réponse (RFC 2328 §10.8).
    if (!neighbor.master && dd.master && dd.sequence === neighbor.ddSequence && neighbor.lastDd) {
      this.emit("ospf.dd-received", { ...received, role: "slave", duplicate: true }, where);
      this.sendDd(device, port, neighbor, neighbor.lastDd, false);
      return;
    }
    this.emit("ospf.ignored", { reason: "sequence", from: neighbor.address }, where);
  }

  /** ExchangeDone : base à jour (Full) ou demande des LSA manquants (Loading). */
  private exchangeDone(device: RuntimeDevice, state: OspfState, port: RuntimePort, neighbor: OspfNeighbor): void {
    if (neighbor.requests.size === 0) {
      this.setNeighborState(device, port, neighbor, "full", "exchange-done");
      this.updateOwnLsas(device, state);
      return;
    }
    this.setNeighborState(device, port, neighbor, "loading", "exchange-done");
    const lsr = this.ospfPacket<OspfLinkStateRequest>(state, this.areaOf(state, port), {
      type: "lsr",
      requests: [...neighbor.requests.values()].map((header) => ({ lsaType: header.lsaType, lsId: header.lsId, advertisingRouter: header.advertisingRouter })),
    });
    const exchange = this.newOspfExchange();
    this.emit("ospf.lsr-sent", { neighbor: neighbor.routerId, count: lsr.requests.length }, { device, port, exchange, pdu: lsr });
    this.unicastOspf(device, port, neighbor.address, lsr, exchange);
  }

  private onOspfLsr(device: RuntimeDevice, state: OspfState, port: RuntimePort, neighbor: OspfNeighbor, lsr: OspfLinkStateRequest, where: Where): void {
    if (!OSPF_SYNCING.has(neighbor.state)) {
      this.emit("ospf.ignored", { reason: "neighbor-state", from: neighbor.address, state: neighbor.state }, where);
      return;
    }
    this.emit("ospf.lsr-received", { neighbor: neighbor.routerId, count: lsr.requests.length }, where);
    const area = this.areaOf(state, port);
    const lsdb = this.lsdbOf(state, area);
    const lsas = lsr.requests.flatMap((request) => {
      const stored = lsdb.get(lsaKey(request));
      return stored ? [this.currentLsa(stored)] : [];
    });
    if (lsas.length === 0) return;
    const lsu = this.ospfPacket<OspfLinkStateUpdate>(state, area, { type: "lsu", lsas });
    const exchange = this.newOspfExchange();
    this.emit("ospf.lsu-sent", { count: lsas.length, destination: neighbor.address, reason: "request" }, { device, port, exchange, pdu: lsu });
    this.unicastOspf(device, port, neighbor.address, lsu, exchange);
  }

  /** Mise à jour reçue (RFC 2328 §13) : instance plus récente installée et inondée ; doublon ou plus ancienne ignorée. */
  private onOspfLsu(device: RuntimeDevice, state: OspfState, iface: OspfInterfaceState, port: RuntimePort, neighbor: OspfNeighbor, lsu: OspfLinkStateUpdate, where: Where): void {
    if (!OSPF_SYNCING.has(neighbor.state)) {
      this.emit("ospf.ignored", { reason: "neighbor-state", from: neighbor.address, state: neighbor.state }, where);
      return;
    }
    let installed = 0;
    let duplicates = 0;
    let older = 0;
    const accepted: OspfLsa[] = [];
    const lsdb = this.lsdbOf(state, iface.area);
    for (const lsa of lsu.lsas) {
      const key = lsaKey(lsa);
      const stored = lsdb.get(key);
      const current = stored ? this.currentLsa(stored) : null;
      const comparison = current ? compareLsa(lsa, current) : lsa.age >= OSPF_MAX_AGE ? 0 : 1;
      // Une instance de nos propres LSA ne peut venir que de notre inondation : elle n'est jamais plus récente.
      if (comparison > 0 && lsa.advertisingRouter !== state.routerId) {
        installed += 1;
        accepted.push(lsa);
      } else if (comparison === 0) duplicates += 1;
      else older += 1;
      if (comparison >= 0) neighbor.requests.delete(key);
    }
    this.emit("ospf.lsu-received", { neighbor: neighbor.routerId, count: lsu.lsas.length, installed, duplicates, older }, where);
    for (const lsa of accepted) this.installLsa(device, state, lsa, { iface, neighbor });
    if (neighbor.state === "loading" && neighbor.requests.size === 0) {
      this.setNeighborState(device, port, neighbor, "full", "loading-done");
      this.updateOwnLsas(device, state);
    }
  }

  /** Âge courant d'un LSA de la base (s), plafonné à MaxAge. */
  private currentLsa(stored: StoredLsa): OspfLsa {
    const age = Math.min(OSPF_MAX_AGE, stored.lsa.age + Math.floor((this.clock - stored.installedAt) / 1e9));
    return age === stored.lsa.age ? stored.lsa : { ...stored.lsa, age };
  }

  /** Nouvelle instance reçue : inondée dans sa zone, installée (ou retirée si MaxAge), calcul SPF programmé. */
  private installLsa(device: RuntimeDevice, state: OspfState, lsa: OspfLsa, from: { readonly iface: OspfInterfaceState; readonly neighbor: OspfNeighbor }): void {
    const area = from.iface.area;
    const lsdb = this.lsdbOf(state, area);
    const key = lsaKey(lsa);
    const generation = (lsdb.get(key)?.generation ?? 0) + 1;
    const params = { lsaType: lsa.lsaType, lsId: lsa.lsId, advertisingRouter: lsa.advertisingRouter, sequence: lsa.sequence >>> 0, neighbor: from.neighbor.routerId, area };
    this.floodLsa(device, state, area, lsa, from);
    if (lsa.age >= OSPF_MAX_AGE) {
      lsdb.delete(key);
      this.emit("ospf.lsa-flushed", params, { device });
    } else {
      lsdb.set(key, { lsa, installedAt: this.clock, generation });
      this.emit("ospf.lsa-installed", { ...params, age: lsa.age }, { device });
      this.schedule(this.clock + fromSeconds(OSPF_MAX_AGE - lsa.age), { type: "ospf-lsa-timer", deviceId: device.id, area, key, stage: "max-age", generation }, true);
    }
    this.scheduleSpf(device, state);
  }

  /**
   * Inondation (RFC 2328 §13.3), limitée aux interfaces de la zone du LSA :
   * vers les voisins en état Exchange au moins (sauf celui qui l'a envoyé),
   * jamais en retour vers le DR ou le BDR qui l'a transmis, ni par le BDR sur
   * l'interface de réception ; vers AllSPFRouters depuis le DR ou le BDR,
   * AllDRouters sinon. Sans accusé de réception ni retransmission (le
   * simulateur ne perd pas de paquet).
   */
  private floodLsa(device: RuntimeDevice, state: OspfState, area: string, lsa: OspfLsa, from: { readonly iface: OspfInterfaceState; readonly neighbor: OspfNeighbor } | null): void {
    const key = lsaKey(lsa);
    for (const iface of state.interfaces.values()) {
      const port = this.ospfUsable(device, iface);
      if (!port || iface.mode !== "active" || iface.area !== area) continue;
      let eligible = 0;
      for (const neighbor of iface.neighbors.values()) {
        if (!OSPF_SYNCING.has(neighbor.state)) continue;
        const requested = neighbor.requests.get(key);
        if (requested && neighbor.state !== "full") {
          const comparison = compareLsa(lsa, requested);
          if (comparison < 0) continue;
          neighbor.requests.delete(key);
          if (comparison === 0) continue;
        }
        if (from && neighbor === from.neighbor) continue;
        eligible += 1;
      }
      if (eligible === 0) continue;
      if (from && iface === from.iface && (from.neighbor.address === iface.dr || from.neighbor.address === iface.bdr || iface.state === "backup")) continue;
      const destination = iface.state === "dr" || iface.state === "backup" ? OSPF_ALL_ROUTERS : OSPF_ALL_DROUTERS;
      const lsu = this.ospfPacket<OspfLinkStateUpdate>(state, area, { type: "lsu", lsas: [lsa] });
      const exchange = this.newOspfExchange();
      this.emit("ospf.lsu-sent", { count: 1, destination, reason: "flood" }, { device, port, exchange, pdu: lsu });
      this.multicastOspf(device, port, destination, lsu, exchange);
    }
  }

  /** Zones auxquelles le routeur est relié : au moins une interface OSPF en service. */
  private attachedAreas(device: RuntimeDevice, state: OspfState): Set<string> {
    const areas = new Set<string>();
    for (const iface of state.interfaces.values()) if (this.ospfUsable(device, iface)) areas.add(iface.area);
    return areas;
  }

  /**
   * LSA du routeur (RFC 2328 §12.4.1.2 et §12.4.2), un par zone : un lien de
   * transit vers chaque réseau de la zone où il est pleinement adjacent au DR
   * (ou DR avec un voisin plein), un lien terminal sinon (attente, interface
   * passive) ; bit B s'il est relié à plusieurs zones. LSA réseau de chaque
   * réseau dont il est DR avec au moins un voisin plein, retiré dès que ce
   * n'est plus le cas.
   */
  private updateOwnLsas(device: RuntimeDevice, state: OspfState): void {
    const abr = this.attachedAreas(device, state).size > 1;
    for (const area of state.lsdbs.keys()) {
      const links: OspfRouterLink[] = [];
      for (const iface of [...state.interfaces.values()].filter((item) => item.area === area).sort((a, b) => a.portId.localeCompare(b.portId))) {
        const port = this.ospfUsable(device, iface);
        if (!port?.ipv4) continue;
        const stub: OspfRouterLink = { type: "stub", linkId: formatIpv4(port.ipv4.network), linkData: prefixToMask(port.ipv4.prefixLength), metric: iface.cost };
        const full = [...iface.neighbors.values()].filter((neighbor) => neighbor.state === "full");
        const transit = iface.mode === "active" && ((iface.state === "dr" && full.length > 0) || full.some((neighbor) => neighbor.address === iface.dr));
        links.push(transit ? { type: "transit", linkId: iface.dr, linkData: port.ipv4.address, metric: iface.cost } : stub);
      }
      this.originate(device, state, area, { lsaType: "router", age: 0, lsId: state.routerId, advertisingRouter: state.routerId, sequence: 0, abr, links });
    }
    for (const iface of state.interfaces.values()) {
      const port = device.portById.get(iface.portId);
      if (!port?.ipv4) continue;
      const key = lsaKey({ lsaType: "network", lsId: port.ipv4.address, advertisingRouter: state.routerId });
      const full = [...iface.neighbors.values()].filter((neighbor) => neighbor.state === "full").map((neighbor) => neighbor.routerId);
      if (iface.mode === "active" && iface.state === "dr" && full.length > 0 && this.isUp(port)) {
        this.originate(device, state, iface.area, {
          lsaType: "network",
          age: 0,
          lsId: port.ipv4.address,
          advertisingRouter: state.routerId,
          sequence: 0,
          mask: prefixToMask(port.ipv4.prefixLength),
          attachedRouters: [state.routerId, ...full].sort(compareRouterIds),
        });
      } else if (this.lsdbOf(state, iface.area).has(key)) {
        this.flushOwnLsa(device, state, iface.area, key);
      }
    }
  }

  /** Nouvelle instance d'un LSA du routeur dans une zone, seulement si son contenu change (ou rafraîchissement à LSRefreshTime). */
  private originate(device: RuntimeDevice, state: OspfState, area: string, draft: OspfLsa, refresh = false): void {
    const lsdb = this.lsdbOf(state, area);
    const key = lsaKey(draft);
    const stored = lsdb.get(key);
    if (stored && !refresh && sameLsaContent(stored.lsa, draft)) return;
    const lsa: OspfLsa = { ...draft, age: 0, sequence: stored ? (stored.lsa.sequence + 1) | 0 : OSPF_INITIAL_SEQUENCE };
    const generation = (stored?.generation ?? 0) + 1;
    lsdb.set(key, { lsa, installedAt: this.clock, generation });
    const count = lsa.lsaType === "router" ? lsa.links.length : lsa.lsaType === "network" ? lsa.attachedRouters.length : 0;
    const summary = lsa.lsaType === "summary" ? { mask: lsa.mask, metric: lsa.metric } : {};
    this.emit("ospf.lsa-originated", { lsaType: lsa.lsaType, lsId: lsa.lsId, sequence: lsa.sequence >>> 0, count, refresh, area, ...summary }, { device });
    this.schedule(this.clock + fromSeconds(OSPF_LS_REFRESH_TIME), { type: "ospf-lsa-timer", deviceId: device.id, area, key, stage: "refresh", generation }, true);
    this.floodLsa(device, state, area, lsa, null);
    this.scheduleSpf(device, state);
  }

  /** Retrait d'un LSA du routeur (vieillissement prématuré, RFC 2328 §14.1) : inondé dans sa zone avec l'âge MaxAge. */
  private flushOwnLsa(device: RuntimeDevice, state: OspfState, area: string, key: string): void {
    const lsdb = this.lsdbOf(state, area);
    const stored = lsdb.get(key);
    if (!stored) return;
    const lsa: OspfLsa = { ...stored.lsa, age: OSPF_MAX_AGE };
    lsdb.delete(key);
    this.emit("ospf.lsa-flushed", { lsaType: lsa.lsaType, lsId: lsa.lsId, advertisingRouter: lsa.advertisingRouter, sequence: lsa.sequence >>> 0, neighbor: null, area }, { device });
    this.floodLsa(device, state, area, lsa, null);
    this.scheduleSpf(device, state);
  }

  private onOspfLsaTimer(deviceId: string, area: string, key: string, stage: "refresh" | "max-age", generation: number): void {
    const device = this.device(deviceId);
    const state = this.ospf.get(deviceId);
    const lsdb = state?.lsdbs.get(area);
    const stored = lsdb?.get(key);
    if (!state || !lsdb || stored?.generation !== generation) return;
    if (stage === "refresh") {
      this.originate(device, state, area, stored.lsa, true);
      return;
    }
    // Instance d'un autre routeur jamais rafraîchie : retirée à MaxAge et exclue du calcul.
    lsdb.delete(key);
    this.emit("ospf.lsa-expired", { lsaType: stored.lsa.lsaType, lsId: stored.lsa.lsId, advertisingRouter: stored.lsa.advertisingRouter, area }, { device });
    this.scheduleSpf(device, state);
  }

  private killNeighbor(device: RuntimeDevice, iface: OspfInterfaceState, port: RuntimePort, neighbor: OspfNeighbor, event: "inactivity" | "interface-down"): void {
    this.resetAdjacency(neighbor);
    neighbor.deadGeneration += 1;
    this.setNeighborState(device, port, neighbor, "down", event);
    iface.neighbors.delete(neighbor.routerId);
    if (event === "inactivity") this.triggerHello(device, iface);
  }

  /** Aucun Hello depuis 40 s (InactivityTimer) : voisin perdu, nouvelle élection. */
  private onOspfDead(deviceId: string, portId: string, routerId: string, generation: number): void {
    const device = this.device(deviceId);
    const state = this.ospf.get(deviceId);
    const iface = state?.interfaces.get(portId);
    const port = device.portById.get(portId);
    const neighbor = iface?.neighbors.get(routerId);
    if (!state || !iface || !port || neighbor?.deadGeneration !== generation) return;
    this.killNeighbor(device, iface, port, neighbor, "inactivity");
    if (iface.state !== "waiting" && iface.state !== "down") this.runElection(device, state, iface, port, "neighbor-change");
    else this.updateOwnLsas(device, state);
  }

  /** WaitTimer : fin de l'attente, élection. */
  private onOspfWait(deviceId: string, portId: string, generation: number): void {
    const device = this.device(deviceId);
    const state = this.ospf.get(deviceId);
    const iface = state?.interfaces.get(portId);
    const port = device.portById.get(portId);
    if (!state || !iface || !port || iface.waitGeneration !== generation || iface.state !== "waiting") return;
    this.runElection(device, state, iface, port, "wait-timer");
  }

  /** Calcul SPF regroupé : une fois par instant, après les changements de la base. */
  private scheduleSpf(device: RuntimeDevice, state: OspfState): void {
    this.dirtyDevices.add(device.id);
    if (state.spfPending) return;
    state.spfPending = true;
    this.schedule(this.clock, { type: "ospf-spf", deviceId: device.id });
  }

  /**
   * Calcul des routes (RFC 2328 §16) : plus courts chemins de chaque zone
   * (routes intra-zone), puis routes inter-zones d'après les résumés (§16.2 :
   * ceux de la dorsale pour un routeur de bordure, de sa zone sinon ; la route
   * intra-zone l'emporte toujours), enfin résumés d'un routeur de bordure.
   */
  private onOspfSpf(deviceId: string): void {
    const device = this.device(deviceId);
    const state = this.ospf.get(deviceId);
    if (!state) return;
    state.spfPending = false;
    const key = (route: { readonly destination: number; readonly prefixLength: number }) => `${formatIpv4(route.destination)}/${String(route.prefixLength)}`;
    const attached = this.attachedAreas(device, state);
    state.abr = attached.size > 1;
    const own = new Map<string, { readonly destination: number; readonly prefixLength: number; readonly cost: number; readonly area: string }>();
    for (const iface of state.interfaces.values()) {
      const port = this.ospfUsable(device, iface);
      if (port?.ipv4) own.set(key({ destination: port.ipv4.network, prefixLength: port.ipv4.prefixLength }), { destination: port.ipv4.network, prefixLength: port.ipv4.prefixLength, cost: iface.cost, area: iface.area });
    }
    const paths = new Map<string, ReturnType<typeof shortestPaths>>();
    const intra = new Map<string, OspfRoute>();
    let lsaCount = 0;
    for (const [area, lsdb] of state.lsdbs) {
      const lsas = [...lsdb.values()].map((stored) => this.currentLsa(stored));
      lsaCount += lsas.length;
      const result = shortestPaths(state.routerId, lsas);
      paths.set(area, result);
      for (const route of result.routes) {
        const current = intra.get(key(route));
        if (!current || route.cost < current.cost) intra.set(key(route), { ...route, inter: false, area, advertisingRouter: null });
      }
    }
    const inter = new Map<string, OspfRoute>();
    const summaryAreas = state.abr ? [OSPF_BACKBONE].filter((area) => attached.has(area)) : [...attached];
    for (const area of summaryAreas) {
      const routers = paths.get(area)?.routers;
      for (const stored of this.lsdbOf(state, area).values()) {
        const lsa = this.currentLsa(stored);
        if (lsa.lsaType !== "summary" || lsa.age >= OSPF_MAX_AGE || lsa.advertisingRouter === state.routerId) continue;
        const border = routers?.get(lsa.advertisingRouter);
        const prefixLength = parsePrefixOrMask(lsa.mask);
        const address = parseIpv4(lsa.lsId);
        if (!border || border.nextHop === null || prefixLength === null || address === null) continue;
        const route: OspfRoute = { destination: networkAddress(address, prefixLength), prefixLength, cost: border.cost + lsa.metric, nextHop: border.nextHop, via: border.via, inter: true, area, advertisingRouter: lsa.advertisingRouter };
        if (intra.has(key(route)) || own.has(key(route))) continue;
        const current = inter.get(key(route));
        if (!current || route.cost < current.cost) inter.set(key(route), route);
      }
    }
    const routes = [...intra.values(), ...inter.values()].sort((a, b) => a.destination - b.destination || a.prefixLength - b.prefixLength);
    const previous = new Map(state.routes.map((route) => [key(route), route]));
    const portOf = (route: SpfRoute) => device.ports.find((port) => port.ipv4?.address === route.via)?.portId ?? null;
    let changes = 0;
    for (const route of routes) {
      const before = previous.get(key(route));
      previous.delete(key(route));
      const params = {
        route: key(route),
        cost: route.cost,
        nextHop: route.nextHop === null ? null : formatIpv4(route.nextHop),
        outPort: portOf(route),
        inter: route.inter,
        advertisingRouter: route.advertisingRouter,
      };
      if (!before) {
        changes += 1;
        this.emit("ospf.route-added", params, { device });
      } else if (before.cost !== route.cost || before.nextHop !== route.nextHop || before.via !== route.via || before.inter !== route.inter) {
        changes += 1;
        this.emit("ospf.route-changed", { ...params, previousCost: before.cost, previousNextHop: before.nextHop === null ? null : formatIpv4(before.nextHop) }, { device });
      }
    }
    for (const [route, before] of previous) {
      changes += 1;
      this.emit("ospf.route-removed", { route, cost: before.cost, inter: before.inter }, { device });
    }
    state.routes = routes;
    this.dirtyDevices.add(deviceId);
    this.emit("ospf.spf", { lsas: lsaCount, routes: routes.length, changes, areas: state.lsdbs.size }, { device });
    this.updateSummaries(device, state, attached, own, intra, inter);
    // Réseaux annoncés par BGP : présents ou non dans la table selon les routes OSPF.
    this.scheduleBgpDecision(device);
  }

  /**
   * Résumés d'un routeur de bordure (RFC 2328 §12.4.3) : dans chaque zone
   * reliée, un LSA de résumé par réseau des autres zones (routes intra-zone,
   * réseaux du routeur compris), plus, hors de la dorsale, les routes
   * inter-zones apprises de la dorsale ; jamais une route dans sa propre zone ;
   * coût = coût de la route. Un résumé devenu inutile est retiré.
   */
  private updateSummaries(
    device: RuntimeDevice,
    state: OspfState,
    attached: ReadonlySet<string>,
    own: ReadonlyMap<string, { readonly destination: number; readonly prefixLength: number; readonly cost: number; readonly area: string }>,
    intra: ReadonlyMap<string, OspfRoute>,
    inter: ReadonlyMap<string, OspfRoute>,
  ): void {
    for (const [area, lsdb] of state.lsdbs) {
      const desired = new Map<string, { readonly lsId: string; readonly mask: string; readonly metric: number }>();
      if (state.abr && attached.has(area)) {
        const add = (destination: number, prefixLength: number, cost: number) => {
          const id = formatIpv4(destination);
          const current = desired.get(id);
          if (!current || cost < current.metric) desired.set(id, { lsId: id, mask: prefixToMask(prefixLength), metric: cost });
        };
        const inThisArea = new Set([...own.entries(), ...intra.entries()].filter(([, item]) => item.area === area).map(([id]) => id));
        for (const [id, item] of own) if (item.area !== area && !inThisArea.has(id)) add(item.destination, item.prefixLength, item.cost);
        for (const [id, route] of intra) if (route.area !== area && !inThisArea.has(id)) add(route.destination, route.prefixLength, route.cost);
        if (area !== OSPF_BACKBONE) for (const [id, route] of inter) if (!inThisArea.has(id)) add(route.destination, route.prefixLength, route.cost);
      }
      for (const stored of [...lsdb.values()]) {
        if (stored.lsa.lsaType === "summary" && stored.lsa.advertisingRouter === state.routerId && !desired.has(stored.lsa.lsId)) this.flushOwnLsa(device, state, area, lsaKey(stored.lsa));
      }
      for (const item of desired.values()) {
        this.originate(device, state, area, { lsaType: "summary", age: 0, lsId: item.lsId, advertisingRouter: state.routerId, sequence: 0, mask: item.mask, metric: item.metric });
      }
    }
  }

  /** Routes OSPF calculées, dans la table de routage (préférence entre statique et RIP). */
  private ospfRoutes(device: RuntimeDevice): Route[] {
    const state = this.ospf.get(device.id);
    if (!state) return [];
    return state.routes.map((route) => {
      const port = device.ports.find((item) => item.ipv4?.address === route.via) ?? null;
      const up = port !== null && this.isUp(port);
      return {
        kind: route.inter ? "ospf-inter" : "ospf",
        destination: route.destination,
        prefixLength: route.prefixLength,
        nextHop: route.nextHop,
        port,
        active: up,
        reason: up ? null : "interface-down",
        metric: route.cost,
      };
    });
  }

  private ospfView(device: RuntimeDevice): OspfView | null {
    const state = this.ospf.get(device.id);
    if (!state) return null;
    return {
      routerId: state.routerId,
      abr: state.abr,
      areas: [...state.lsdbs.keys()],
      nextHelloAt: state.nextHelloAt,
      interfaces: [...state.interfaces.values()].map((iface) => {
        const port = device.portById.get(iface.portId);
        const routerOf = (address: string) => (port ? this.ospfRouterOf(state, iface, port, address) : null);
        return {
          portId: iface.portId,
          mode: iface.mode,
          cost: iface.cost,
          priority: iface.priority,
          area: iface.area,
          state: iface.state,
          dr: routerOf(iface.dr),
          bdr: routerOf(iface.bdr),
          neighbors: [...iface.neighbors.values()]
            .sort((a, b) => compareRouterIds(a.routerId, b.routerId))
            .map((neighbor) => ({
              routerId: neighbor.routerId,
              address: neighbor.address,
              priority: neighbor.priority,
              state: neighbor.state,
              role: neighbor.address === iface.dr ? ("dr" as const) : neighbor.address === iface.bdr ? ("bdr" as const) : ("other" as const),
              deadAt: neighbor.deadAt,
              requests: neighbor.requests.size,
            })),
        };
      }),
      lsdb: [...state.lsdbs.entries()].flatMap(([area, lsdb]) =>
        [...lsdb.values()]
          .map((stored) => this.currentLsa(stored))
          .sort(compareLsaKeys)
          .map((lsa) => ({
            area,
            lsaType: lsa.lsaType,
            lsId: lsa.lsId,
            advertisingRouter: lsa.advertisingRouter,
            sequence: lsa.sequence >>> 0,
            age: lsa.age,
            abr: lsa.lsaType === "router" ? lsa.abr : false,
            links: lsa.lsaType === "router" ? lsa.links : [],
            mask: lsa.lsaType === "router" ? null : lsa.mask,
            metric: lsa.lsaType === "summary" ? lsa.metric : null,
            attachedRouters: lsa.lsaType === "network" ? lsa.attachedRouters : [],
          })),
      ),
    };
  }

  // ---------------------------------------------------------------- IPv6 sur Ethernet

  private refreshIpv6Views(): void {
    for (const id of this.network.devices.keys()) this.dirtyDevices.add(id);
  }

  private dhcpv6Identifier(port: RuntimePort): string {
    return "00:03:00:01:" + port.mac;
  }

  private dhcpv6Timer(key: string, stage: "start" | "retry" | "dad" | "renew" | "expire", token: number): void {
    const client = this.dhcpv6Clients.get(key);
    if (!client) return;
    const device = this.device(client.port.deviceId);
    if (stage === "expire" || stage === "renew") {
      if (client.expiresAt !== token || !client.address) return;
      if (stage === "renew" && client.phase === "bound") {
        client.phase = "renew";
        client.transaction = this.prng.nextInt(0x1000000);
        this.sendDhcpv6Client(device, client);
      }
      if (stage === "renew") return;
      const address = client.address;
      client.port.ipv6 = (client.port.ipv6 ?? []).filter((item) => item.address !== address);
      this.dirtyDevices.add(device.id);
      this.emit("dhcpv6.expired", { address }, { device, port: client.port });
      delete client.address;
      delete client.serverId;
      this.startDhcpv6(device, client);
      return;
    }
    if (stage === "start") {
      this.startDhcpv6(device, client);
    } else if (stage === "dad" && client.phase === "tentative" && client.transaction === token) {
      if (this.isUp(client.port)) this.bindDhcpv6(device, client);
      else client.phase = "failed";
    } else if (stage === "retry" && client.transaction === token && (client.phase === "solicit" || client.phase === "request")) {
      if (client.attempts < 4) this.sendDhcpv6Client(device, client);
      else {
        client.phase = "failed";
        this.emit("dhcpv6.timeout", {}, { device, port: client.port });
      }
    }
  }

  private startDhcpv6(device: RuntimeDevice, client: Dhcpv6Client): void {
    client.phase = "solicit";
    client.attempts = 0;
    client.expiresAt = 0;
    client.transaction = this.prng.nextInt(0x1000000);
    this.sendDhcpv6Client(device, client);
  }

  private sendDhcpv6Client(device: RuntimeDevice, client: Dhcpv6Client): void {
    const { phase, port } = client;
    if (phase !== "solicit" && phase !== "request" && phase !== "renew") return;
    const local = port.ipv6?.find((item) => isIpv6LinkLocal(item.address))?.address;
    if (!local) return;
    const packet: Ipv6Packet = {
      kind: "ipv6", source: local, destination: DHCPV6_SERVERS, hopLimit: 1,
      message: { type: "dhcpv6", operation: phase, transaction: client.transaction, clientId: client.clientId,
        ...(client.serverId ? { serverId: client.serverId } : {}), ...(client.address ? { address: client.address } : {}) },
    };
    client.attempts += 1;
    this.emit("dhcpv6.sent", { operation: phase }, { device, port, pdu: packet });
    this.transmitIpv6(device, port, DHCPV6_SERVERS_MAC, packet, null);
    const next = this.clock + fromSeconds(2 ** (client.attempts - 1));
    if (phase !== "renew" && next <= MAX_SIM_TIME) this.schedule(next, { type: "ipv6-dhcp", key: client.key, stage: "retry", token: client.transaction });
  }

  private receiveDhcpv6(device: RuntimeDevice, port: RuntimePort, packet: Ipv6Packet, sourceMac: MacAddress): void {
    const message = packet.message;
    if (message.type !== "dhcpv6" || !isIpv6LinkLocal(packet.source)) return;
    if (message.operation === "solicit" || message.operation === "request" || message.operation === "renew") {
      if (packet.destination === DHCPV6_SERVERS && packet.hopLimit === 1) this.serveDhcpv6(device, port, packet, message, sourceMac);
      return;
    }
    const client = this.dhcpv6Clients.get(device.id + "/" + port.portId);
    if (!client || !port.ipv6?.some((item) => item.address === packet.destination && isIpv6LinkLocal(item.address)) ||
      message.clientId !== client.clientId || message.transaction !== client.transaction || !message.serverId || !message.address || !message.lifetime) return;
    if (message.operation === "advertise" && client.phase === "solicit") {
      client.serverId = message.serverId;
      client.address = message.address;
      client.phase = "request";
      client.transaction = this.prng.nextInt(0x1000000);
      client.attempts = 0;
      this.sendDhcpv6Client(device, client);
      return;
    }
    if (message.operation !== "reply" || (client.phase !== "request" && client.phase !== "renew") ||
      message.serverId !== client.serverId || message.address !== client.address) return;
    client.lifetime = message.lifetime;
    client.expiresAt = Math.min(this.clock + fromSeconds(client.lifetime), MAX_SIM_TIME);
    if (client.phase === "renew") {
      this.bindDhcpv6(device, client);
      return;
    }
    const group = ipv6SolicitedNode(message.address);
    const solicitation: Ipv6Packet = {
      kind: "ipv6", source: "::", destination: group.address, hopLimit: 255, message: { type: "dad-solicit", address: message.address },
    };
    if (!this.transmitIpv6(device, port, group.mac, solicitation, null)) return;
    client.phase = "tentative";
    this.emit("ipv6.dad-probe", { address: message.address }, { device, port, pdu: solicitation });
    this.schedule(Math.min(this.clock + fromSeconds(1), MAX_SIM_TIME), { type: "ipv6-dhcp", key: client.key, stage: "dad", token: client.transaction });
  }

  private serveDhcpv6(device: RuntimeDevice, port: RuntimePort, packet: Ipv6Packet, message: Dhcpv6Message, sourceMac: MacAddress): void {
    const pool = this.configurations[device.id]?.ipv6Interfaces?.[port.portId]?.dhcpPool;
    const own = port.ipv6?.find((item) => isIpv6LinkLocal(item.address))?.address;
    if (!pool || !own) return;
    const serverId = this.dhcpv6Identifier(port);
    const initial = message.operation === "solicit";
    if (!initial && message.serverId !== serverId) return;
    const key = device.id + "/" + port.portId;
    const leases = this.dhcpv6Leases.get(key) ?? new Map<string, Dhcpv6Lease>();
    this.dhcpv6Leases.set(key, leases);
    for (const [id, lease] of leases) if (lease.expiresAt <= this.clock) leases.delete(id);
    let lease = leases.get(message.clientId);
    if (initial && !lease) {
      const available = this.dhcpv6Address(pool, leases);
      if (!available) {
        this.emit("dhcpv6.no-address", {}, { device, port });
        return;
      }
      lease = { clientId: message.clientId, address: available, expiresAt: Math.min(this.clock + fromSeconds(60), MAX_SIM_TIME), bound: false };
      leases.set(message.clientId, lease);
    }
    if (!lease || (!initial && message.address !== lease.address) || (message.operation === "renew" && !lease.bound)) return;
    if (!initial) {
      lease.expiresAt = Math.min(this.clock + fromSeconds(pool.leaseSeconds), MAX_SIM_TIME);
      lease.bound = true;
    }
    const operation = initial ? "advertise" : "reply";
    const response: Ipv6Packet = {
      kind: "ipv6", source: own, destination: packet.source, hopLimit: 1,
      message: { type: "dhcpv6", operation, transaction: message.transaction, clientId: lease.clientId,
        serverId, address: lease.address, lifetime: pool.leaseSeconds },
    };
    this.emit("dhcpv6.server", { operation, address: lease.address, lifetime: pool.leaseSeconds }, { device, port, pdu: response });
    this.transmitIpv6(device, port, sourceMac, response, null);
  }

  private dhcpv6Address(pool: { start: string; end: string }, leases: ReadonlyMap<string, Dhcpv6Lease>): string | null {
    const first = parseIpv6(pool.start);
    const last = parseIpv6(pool.end);
    if (first === null || last === null) return null;
    const reserved = new Set([...leases.values()].map(({ address }) => address));
    for (let value = first; value <= last; value += 1n) {
      const address = formatIpv6(value);
      if (!reserved.has(address)) return address;
    }
    return null;
  }

  private bindDhcpv6(device: RuntimeDevice, client: Dhcpv6Client): void {
    const { address, port } = client;
    if (!address) return;
    if (client.phase === "tentative") port.ipv6 = [...(port.ipv6 ?? []), { address, prefixLength: 128 }];
    client.phase = "bound";
    this.dirtyDevices.add(device.id);
    const renewAt = client.expiresAt - fromSeconds(client.lifetime / 2);
    if (renewAt >= this.clock && renewAt < client.expiresAt) this.schedule(renewAt, { type: "ipv6-dhcp", key: client.key, stage: "renew", token: client.expiresAt }, true);
    this.schedule(client.expiresAt, { type: "ipv6-dhcp", key: client.key, stage: "expire", token: client.expiresAt }, true);
    this.emit("dhcpv6.bound", { address, lifetime: client.lifetime }, { device, port });
  }

  private advertiseIpv6Routers(): void {
    for (const device of this.network.devices.values()) {
      for (const [id, config] of Object.entries(this.configurations[device.id]?.ipv6Interfaces ?? {})) {
        if (!config.advertise || !config.global) continue;
        const port = device.portById.get(id);
        const source = port?.ipv6?.find((item) => isIpv6LinkLocal(item.address))?.address;
        if (!port || !source || !this.isUp(port)) continue;
        const prefix = formatIpv6(ipv6Network(parseIpv6(config.global.address) ?? 0n, 64));
        const packet: Ipv6Packet = {
          kind: "ipv6", source, destination: IPV6_ALL_NODES, hopLimit: 255,
          message: { type: "router-advertisement", prefix, lifetime: SLAAC_LIFETIME_SECONDS },
        };
        this.emit("ipv6.ra", { prefix, router: source, lifetime: SLAAC_LIFETIME_SECONDS }, { device, port, pdu: packet });
        this.transmitIpv6(device, port, IPV6_ALL_NODES_MAC, packet, null);
      }
    }
    const next = this.clock + fromSeconds(30);
    if (next <= MAX_SIM_TIME) this.schedule(next, { type: "ipv6-router-advertise" }, true);
  }

  private receiveIpv6Ra(device: RuntimeDevice, port: RuntimePort, packet: Ipv6Packet): void {
    const { message } = packet;
    if (message.type !== "router-advertisement" || packet.hopLimit !== 255 || packet.destination !== IPV6_ALL_NODES ||
      !isIpv6LinkLocal(packet.source) || !this.configurations[device.id]?.ipv6Interfaces?.[port.portId]?.slaac) return;
    const prefix = parseIpv6(message.prefix);
    if (prefix === null || ipv6Network(prefix, 64) !== prefix || !isIpv6Unicast(message.prefix) || isIpv6LinkLocal(message.prefix)) return;
    const key = device.id + "/" + port.portId;
    const current = this.slaacAddresses.get(key);
    const address = formatIpv6(prefix | ipv6InterfaceIdentifier(port.mac));
    if (current && (current.router !== packet.source || current.address !== address)) return;
    const expiresAt = Math.min(this.clock + fromSeconds(message.lifetime), MAX_SIM_TIME);
    if (current) {
      this.cancel(current.expiry);
      current.expiry = this.schedule(expiresAt, { type: "ipv6-slaac-expire", key, expiresAt }, true);
      current.expiresAt = expiresAt;
      return;
    }
    const group = ipv6SolicitedNode(address);
    const solicitation: Ipv6Packet = {
      kind: "ipv6", source: "::", destination: group.address, hopLimit: 255, message: { type: "dad-solicit", address },
    };
    if (!this.transmitIpv6(device, port, group.mac, solicitation, null)) return;
    this.slaacAddresses.set(key, {
      port, address, router: packet.source, phase: "tentative", expiresAt,
      expiry: this.schedule(expiresAt, { type: "ipv6-slaac-expire", key, expiresAt }, true),
    });
    this.emit("ipv6.dad-probe", { address }, { device, port, pdu: solicitation });
    this.schedule(Math.min(this.clock + fromSeconds(1), MAX_SIM_TIME), { type: "ipv6-dad-complete", key, address });
  }

  private finishIpv6Dad(key: string, address: string): void {
    const entry = this.slaacAddresses.get(key);
    if (entry?.phase !== "tentative" || entry.address !== address) return;
    if (!this.isUp(entry.port)) {
      this.cancel(entry.expiry);
      this.slaacAddresses.delete(key);
      return;
    }
    entry.phase = "ready";
    entry.port.ipv6 = [...(entry.port.ipv6 ?? []), { address, prefixLength: 64 }];
    const device = this.device(entry.port.deviceId);
    this.dirtyDevices.add(device.id);
    this.emit("ipv6.slaac-ready", { address, router: entry.router }, { device, port: entry.port });
  }

  private expireSlaac(key: string, expiresAt: SimTime): void {
    const entry = this.slaacAddresses.get(key);
    if (!entry || entry.expiresAt !== expiresAt) return;
    this.slaacAddresses.delete(key);
    entry.port.ipv6 = (entry.port.ipv6 ?? []).filter((item) => item.address !== entry.address);
    const device = this.device(entry.port.deviceId);
    this.dirtyDevices.add(device.id);
    this.emit("ipv6.slaac-expired", { address: entry.address }, { device, port: entry.port });
  }

  private ipv6DadConflict(device: RuntimeDevice, port: RuntimePort, address: string, packet: Ipv6Packet): boolean {
    const key = device.id + "/" + port.portId;
    const slaac = this.slaacAddresses.get(key);
    const dhcpv6 = this.dhcpv6Clients.get(key);
    const slaacConflict = slaac?.phase === "tentative" && slaac.address === address;
    const dhcpConflict = dhcpv6?.phase === "tentative" && dhcpv6.address === address;
    if (!slaacConflict && !dhcpConflict) return false;
    if (slaacConflict) slaac.phase = "duplicate";
    if (dhcpConflict) dhcpv6.phase = "failed";
    this.dirtyDevices.add(device.id);
    this.emit("ipv6.dad-duplicate", { address }, { device, port, pdu: packet });
    return true;
  }

  private receiveIpv6Dad(device: RuntimeDevice, port: RuntimePort, packet: Ipv6Packet, sourceMac: MacAddress): void {
    const { message } = packet;
    if (message.type !== "dad-solicit" || packet.source !== "::" || packet.hopLimit !== 255 ||
      packet.destination !== ipv6SolicitedNode(message.address).address || sourceMac === port.mac) return;
    if (this.ipv6DadConflict(device, port, message.address, packet) || !port.ipv6?.some((item) => item.address === message.address)) return;
    const reply: Ipv6Packet = {
      kind: "ipv6", source: message.address, destination: IPV6_ALL_NODES, hopLimit: 255,
      message: { type: "advertisement", target: message.address, mac: port.mac },
    };
    this.emit("ipv6.advertise", { target: message.address, mac: port.mac }, { device, port, pdu: reply });
    this.transmitIpv6(device, port, IPV6_ALL_NODES_MAC, reply, null);
  }

  private sendOspfv3Hellos(): void {
    for (const [key, neighbor] of this.ospfv3Neighbors) {
      if (neighbor.expiresAt > this.clock) continue;
      this.ospfv3Neighbors.delete(key);
      this.refreshIpv6Views();
    }
    for (const device of this.network.devices.values()) {
      for (const port of device.ports) {
        const config = ospfv3Port(this.configurations[device.id]?.ospfv3, port, this.isUp);
        if (!config) continue;
        const packet: Ipv6Packet = {
          kind: "ipv6", source: config.address, destination: "ff02::5", hopLimit: 1,
          message: { type: "ospfv3-hello", routerId: config.routerId, area: config.area },
        };
        this.transmitIpv6(device, port, OSPFV3_ALL_ROUTERS_MAC, packet, null);
      }
    }
    this.schedule(this.clock + fromSeconds(10), { type: "ospfv3-hello" }, true);
  }

  private onOspfv3Hello(device: RuntimeDevice, port: RuntimePort, packet: Ipv6Packet, mac: MacAddress): void {
    const { message } = packet;
    if (message.type !== "ospfv3-hello" || packet.destination !== "ff02::5" || packet.hopLimit !== 1 || !isIpv6LinkLocal(packet.source)) return;
    const local = ospfv3Port(this.configurations[device.id]?.ospfv3, port, this.isUp);
    if (!local || local.area !== message.area || local.routerId === message.routerId) return;
    const key = device.id + "/" + port.portId + "/" + message.routerId + "/" + packet.source;
    const previous = this.ospfv3Neighbors.get(key);
    if (!previous && this.ospfv3Neighbors.size >= 4096) return;
    this.ospfv3Neighbors.set(key, {
      deviceId: device.id, portId: port.portId, routerId: message.routerId, area: local.area,
      address: packet.source, mac, expiresAt: this.clock + fromSeconds(40),
    });
    if (!previous) this.refreshIpv6Views();
  }

  private activeOspfv3Neighbors(): Ospfv3Neighbor[] {
    return [...this.ospfv3Neighbors.values()].filter((neighbor) => neighbor.expiresAt > this.clock);
  }

  private ospfv3View(device: RuntimeDevice, database: ReturnType<typeof ospfv3Topology>["database"]): NonNullable<DeviceView["ipv6"]>["ospfv3"] {
    const config = this.configurations[device.id]?.ospfv3;
    if (!config) return undefined;
    return {
      processId: config.processId,
      routerId: config.routerId,
      database,
      interfaces: Object.entries(config.areas).map(([portId, area]) => {
        const port = device.portById.get(portId);
        return { portId, area, up: port !== undefined && ospfv3Port(config, port, this.isUp) !== null };
      }),
      neighbors: this.activeOspfv3Neighbors().filter((neighbor) => {
        const port = device.portById.get(neighbor.portId);
        return neighbor.deviceId === device.id && port !== undefined && this.isUp(port);
      }),
    };
  }

  private ipv6Table(device: RuntimeDevice) {
    const connectedAndStatic = ipv6RoutingTable(device.ports, this.configurations[device.id], this.isUp);
    const ospf = this.configurations[device.id]?.ospfv3 ? ospfv3Topology(
      device, connectedAndStatic, this.activeOspfv3Neighbors(), this.network.devices, this.configurations, this.isUp,
    ) : null;
    const learnedDefaults: Ipv6RuntimeRoute[] = device.ports.flatMap((port) => {
      const state = this.slaacAddresses.get(device.id + "/" + port.portId);
      return state?.phase === "ready" && this.isUp(port)
        ? [{ kind: "slaac", destination: "::", prefixLength: 0, portId: port.portId, nextHop: state.router }]
        : [];
    });
    return {
      routes: [...connectedAndStatic, ...(ospf?.routes ?? []), ...learnedDefaults].sort((a, b) => b.prefixLength - a.prefixLength),
      database: ospf?.database ?? [],
    };
  }

  private ipv6Route(device: RuntimeDevice, destination: string) {
    const address = parseIpv6(destination);
    if (address === null) return undefined;
    const route = this.ipv6Table(device).routes
      .find((row) => ipv6Network(address, row.prefixLength) === parseIpv6(row.destination) &&
        (!isIpv6LinkLocal(destination) || row.nextHop === null));
    const port = route ? device.portById.get(route.portId) : undefined;
    const nextHop = route?.nextHop ?? destination;
    const source = port?.ipv6?.find((item) => isIpv6LinkLocal(item.address) === isIpv6LinkLocal(destination));
    return port ? { port, source: source?.address ?? null, nextHop } : undefined;
  }

  private ipv6NeighborKey(port: RuntimePort, address: string): string {
    return port.deviceId + "/" + port.portId + "/" + address;
  }

  private learnIpv6Neighbor(port: RuntimePort, address: string, mac: MacAddress): void {
    const key = this.ipv6NeighborKey(port, address);
    if (this.ipv6Neighbors.size >= 4096 && !this.ipv6Neighbors.has(key)) {
      const oldest = this.ipv6Neighbors.keys().next().value;
      if (oldest !== undefined) this.ipv6Neighbors.delete(oldest);
    }
    this.ipv6Neighbors.set(key, { mac, expiresAt: this.clock + this.arpLifetime(this.device(port.deviceId)) });
    this.dirtyDevices.add(port.deviceId);
  }

  private transmitIpv6(device: RuntimeDevice, port: RuntimePort, destination: MacAddress, packet: Ipv6Packet, exchange: string | null) {
    return this.transmit(device, port, { kind: "ethernet", source: port.mac, destination, payload: packet }, exchange);
  }

  private sendIpv6(device: RuntimeDevice, packet: Ipv6Packet, exchange: string, route = this.ipv6Route(device, packet.destination)): boolean {
    if (!route) return false;
    const { port, nextHop } = route;
    const key = this.ipv6NeighborKey(port, nextHop);
    const neighbor = this.ipv6Neighbors.get(key);
    if (neighbor && neighbor.expiresAt > this.clock) return this.transmitIpv6(device, port, neighbor.mac, packet, exchange);
    const source = port.ipv6?.find((item) => isIpv6LinkLocal(item.address) === isIpv6LinkLocal(nextHop));
    if (!source) return false;
    const group = ipv6SolicitedNode(nextHop);
    const solicitation: Ipv6Packet = {
      kind: "ipv6", source: source.address, destination: group.address, hopLimit: 255,
      message: { type: "solicitation", target: nextHop, mac: port.mac },
    };
    this.emit("ipv6.solicit", { target: nextHop, group: group.address }, { device, port, exchange, pdu: solicitation });
    if (!this.transmitIpv6(device, port, group.mac, solicitation, exchange)) return false;
    this.ipv6Pending.set(key + "/" + exchange, { port, nextHop, packet, exchange });
    return true;
  }

  private onIpv6(device: RuntimeDevice, port: RuntimePort, packet: Ipv6Packet, sourceMac: MacAddress, exchange: string | null): void {
    const message = packet.message;
    if (message.type === "dhcpv6") {
      this.receiveDhcpv6(device, port, packet, sourceMac);
      return;
    }
    if (message.type === "router-advertisement") {
      this.receiveIpv6Ra(device, port, packet);
      return;
    }
    if (message.type === "dad-solicit") {
      this.receiveIpv6Dad(device, port, packet, sourceMac);
      return;
    }
    if (message.type === "advertisement" && packet.destination === IPV6_ALL_NODES) {
      if (packet.hopLimit === 255 && sourceMac !== port.mac) this.ipv6DadConflict(device, port, message.target, packet);
      return;
    }
    if (exchange === null || !port.ipv6 || message.type === "ospfv3-hello") return;
    const where = { device, port, exchange, pdu: packet };
    const onIngress = port.ipv6.some((address) => address.address === packet.destination);
    if ("target" in message) {
      if (packet.hopLimit !== 255) return;
      if (message.type === "solicitation" && port.ipv6.some((address) => address.address === message.target)) {
        this.learnIpv6Neighbor(port, packet.source, message.mac);
        const advertisement: Ipv6Packet = {
          kind: "ipv6", source: message.target, destination: packet.source, hopLimit: 255,
          message: { type: "advertisement", target: message.target, mac: port.mac },
        };
        this.emit("ipv6.advertise", { target: message.target, mac: port.mac }, { ...where, pdu: advertisement });
        this.transmitIpv6(device, port, message.mac, advertisement, exchange);
      } else if (message.type === "advertisement" && onIngress) {
        this.learnIpv6Neighbor(port, message.target, message.mac);
        this.emit("ipv6.neighbor", { target: message.target, mac: message.mac }, where);
        for (const [key, pending] of this.ipv6Pending) {
          if (pending.port !== port || pending.nextHop !== message.target) continue;
          this.ipv6Pending.delete(key);
          this.transmitIpv6(device, port, message.mac, pending.packet, pending.exchange);
        }
      }
      return;
    }
    const local = onIngress || (!isIpv6LinkLocal(packet.destination) && device.ports.some((port) =>
      this.isUp(port) && port.ipv6?.some((address) => address.address === packet.destination),
    ));
    if (local) {
      if (message.type === "echo-reply") {
        this.onEchoReply(device, packet, message.identifier, message.sequence, exchange);
      } else {
        const reply: Ipv6Packet = { kind: "ipv6", source: packet.destination, destination: packet.source, hopLimit: 64,
          message: { ...message, type: "echo-reply" } };
        this.emit("ipv6.echo", { destination: reply.destination, sequence: message.sequence }, { ...where, pdu: reply });
        this.sendIpv6(device, reply, exchange);
      }
      return;
    }
    if (!this.configurations[device.id]?.ipv6Forwarding || packet.hopLimit <= 1 ||
      isIpv6LinkLocal(packet.source) || isIpv6LinkLocal(packet.destination)) return;
    const route = this.ipv6Route(device, packet.destination);
    if (!route) {
      this.emit("ipv6.no-route", { destination: packet.destination }, where);
      return;
    }
    this.emit("ipv6.forward", { destination: packet.destination, outPort: route.port.portId }, where);
    this.sendIpv6(device, { ...packet, hopLimit: packet.hopLimit - 1 }, exchange, route);
  }

  // ---------------------------------------------------------------- Application ping

  private findSession(deviceId: string, identifier: number): PingSession | undefined {
    for (const session of this.sessions.values()) {
      if (session.deviceId === deviceId && session.started && !session.done && session.identifier === identifier) return session;
    }
    return undefined;
  }

  private sendEcho(session: PingSession): void {
    const device = this.device(session.deviceId);
    const sequence = session.attempts.length + 1;
    const exchange = `${session.id}#${String(sequence)}`;
    const attempt: PingAttempt = {
      sequence,
      status: "pending",
      sentAt: this.clock,
      timeoutSeq: -1,
      rtt: null,
      ttl: null,
      from: null,
      errorType: null,
      errorCode: null,
      failure: null,
    };
    session.attempts.push(attempt);
    this.dirtyPings.add(session.id);
    this.emit(session.traceroute ? "traceroute.probe" : session.ipv6 ? "ipv6.echo-request" : "ping.send", { sequence, identifier: session.identifier, destination: session.destination }, { device, exchange });
    if (!session.traceroute && sequence < session.count) this.schedule(this.clock + PING_DEFAULTS.interval, { type: "ping-send", sessionId: session.id });
    if (session.ipv6) {
      const destination = session.destination;
      const route = this.ipv6Route(device, destination);
      const packet: Ipv6Packet = { kind: "ipv6", source: route?.source ?? destination, destination, hopLimit: 64,
        message: { type: "echo-request", identifier: session.identifier, sequence, dataLength: PING_DEFAULTS.dataLength } };
      if (device.ports.some((port) => port.ipv6?.some((address) => address.address === destination))) {
        this.onEchoReply(device, packet, session.identifier, sequence, exchange);
        return;
      }
      if (!route?.source || !this.sendIpv6(device, packet, exchange, route)) {
        if (!route?.source) this.emit("ipv6.no-route", { destination }, { device, exchange });
        this.pingFailed(session.id, sequence, route?.source ? "host-unreachable" : "no-route");
        return;
      }
      attempt.timeoutSeq = this.schedule(this.clock + PING_DEFAULTS.timeout, { type: "ping-timeout", sessionId: session.id, sequence });
      return;
    }
    const draft: PacketDraft = {
      source: null,
      destination: session.address ?? session.destination,
      ttl: session.traceroute ? sequence : this.initialTtl(device),
      payload: { kind: "icmp", type: "echo-request", identifier: session.identifier, sequence, dataLength: PING_DEFAULTS.dataLength },
    };
    this.sendLocal(device, draft, { kind: "ping", sessionId: session.id, sequence }, exchange);
    if (attempt.status === "pending") {
      attempt.timeoutSeq = this.schedule(this.clock + PING_DEFAULTS.timeout, { type: "ping-timeout", sessionId: session.id, sequence });
    }
  }

  private onEchoReply(device: RuntimeDevice, packet: Ipv4Packet | Ipv6Packet, identifier: number, sequence: number, exchange: string | null): void {
    const session = this.findSession(device.id, identifier);
    const attempt = session?.attempts[sequence - 1];
    if (!session || !attempt) {
      this.emit("icmp.unmatched-reply", { identifier, sequence, from: packet.source }, { device, exchange, pdu: packet });
      return;
    }
    if (attempt.status !== "pending") {
      this.emit("ping.late-reply", { sequence, from: packet.source }, { device, exchange, pdu: packet });
      return;
    }
    attempt.status = "reply";
    attempt.rtt = this.clock - attempt.sentAt;
    attempt.ttl = packet.kind === "ipv4" ? packet.ttl : packet.hopLimit;
    attempt.from = packet.source;
    this.cancel(attempt.timeoutSeq);
    this.dirtyPings.add(session.id);
    this.emit(session.traceroute ? "traceroute.reached" : "ping.reply", { sequence, from: packet.source, ttl: attempt.ttl, rtt: attempt.rtt }, { device, exchange, pdu: packet });
    this.checkDone(session);
  }

  private pingFailed(sessionId: string, sequence: number, failure: PingFailure): void {
    const session = this.sessions.get(sessionId);
    const attempt = session?.attempts[sequence - 1];
    if (!session || attempt?.status !== "pending") return;
    attempt.status = "failed";
    attempt.failure = failure;
    this.cancel(attempt.timeoutSeq);
    this.dirtyPings.add(session.id);
    this.emit(session.traceroute ? "traceroute.local-failure" : "ping.failed", { sequence, reason: failure }, { device: this.device(session.deviceId), exchange: `${session.id}#${String(sequence)}` });
    this.checkDone(session);
  }

  private onPingTimeout(sessionId: string, sequence: number): void {
    const session = this.sessions.get(sessionId);
    const attempt = session?.attempts[sequence - 1];
    if (!session || attempt?.status !== "pending") return;
    attempt.status = "timeout";
    if (session.ipv6) {
      const exchange = session.id + "#" + String(sequence);
      for (const [key, pending] of this.ipv6Pending) if (pending.exchange === exchange) this.ipv6Pending.delete(key);
    }
    this.dirtyPings.add(session.id);
    this.emit(session.traceroute ? "traceroute.timeout" : "ping.timeout", { sequence, waited: PING_DEFAULTS.timeout }, {
      device: this.device(session.deviceId),
      exchange: `${session.id}#${String(sequence)}`,
    });
    this.checkDone(session);
  }

  private checkDone(session: PingSession): void {
    if (session.done || (!session.traceroute && session.attempts.length < session.count)) return;
    if (session.attempts.some((attempt) => attempt.status === "pending")) return;
    if (session.traceroute) {
      const last = session.attempts.at(-1);
      const canContinue = last?.status === "timeout" || (last?.status === "error" && last.errorType === "time-exceeded" && last.errorCode === 0);
      if (canContinue && session.attempts.length < session.count) {
        this.schedule(this.clock, { type: "ping-send", sessionId: session.id });
        return;
      }
      session.done = true;
      this.dirtyPings.add(session.id);
      this.emit("traceroute.done", { destination: session.destination, count: session.attempts.length }, {
        device: this.device(session.deviceId), exchange: session.id,
      });
      return;
    }
    session.done = true;
    this.dirtyPings.add(session.id);
    const rtts = session.attempts.flatMap((attempt) => (attempt.rtt === null ? [] : [attempt.rtt]));
    const received = rtts.length;
    this.emit(
      "ping.done",
      {
        destination: session.destination,
        sent: session.count,
        received,
        lost: session.count - received,
        minRtt: received ? Math.min(...rtts) : null,
        maxRtt: received ? Math.max(...rtts) : null,
        avgRtt: received ? Math.round(rtts.reduce((sum, value) => sum + value, 0) / received) : null,
      },
      { device: this.device(session.deviceId), exchange: session.id },
    );
  }

  // ---------------------------------------------------------------- Vues

  private stpView(device: RuntimeDevice): DeviceView["stp"] {
    if (device.kind !== "switch" || !device.stp) return null;
    const own = bridgeIdOf({ ...device, stp: { ...device.stp, enabled: true } });
    const bridge = this.tree.bridges.get(device.id);
    return {
      enabled: device.stp.enabled,
      ...(device.stp.rapid ? { rapid: true as const } : {}),
      bridgeId: own ? formatBridgeId(own) : "",
      rootBridgeId: bridge ? formatBridgeId(bridge.root) : null,
      rootDeviceId: bridge?.rootDeviceId ?? null,
      rootCost: bridge?.rootCost ?? 0,
      rootPort: bridge?.rootPort ?? null,
      ports: device.ports.flatMap((port) => {
        const stp = this.stpPorts.get(stpPortKey(device.id, port.portId));
        return stp ? [{ portId: port.portId, role: stp.role, state: stp.state, cost: stp.cost }] : [];
      }),
    };
  }

  private dhcpClientView(device: RuntimeDevice): DeviceView["dhcpClient"] {
    const client = [...this.dhcpClients.values()].find((item) => item.deviceId === device.id);
    if (!client) return null;
    const lease = client.lease;
    return {
      portId: client.portId,
      phase: client.phase,
      attempts: client.attempts,
      lease: lease && {
        address: lease.address,
        prefixLength: lease.prefixLength,
        gateway: lease.gateway,
        server: lease.server,
        leaseSeconds: lease.leaseSeconds,
        obtainedAt: lease.obtainedAt,
        renewAt: lease.renewAt,
        rebindAt: lease.rebindAt,
        expiresAt: lease.expiresAt,
      },
    };
  }

  private dhcpServerView(device: RuntimeDevice, state: DeviceState): DeviceView["dhcpServer"] {
    if (device.dhcpPools.size === 0 && device.dhcpRelayPools.size === 0) return null;
    const leases = [...state.dhcpLeases.values()];
    return {
      pools: [...device.dhcpPools, ...device.dhcpRelayPools].map(([portId, pool]) => ({
        portId,
        start: formatIpv4(pool.start),
        end: formatIpv4(pool.end),
        gateway: pool.gateway,
        leaseSeconds: pool.leaseSeconds,
        size: pool.end - pool.start + 1,
        used: leases.filter((lease) => lease.portId === portId).length,
      })),
      leases: leases
        .map((lease) => ({ address: lease.address, mac: lease.mac, portId: lease.portId, state: lease.state, expiresAt: lease.expiresAt }))
        .sort((a, b) => (parseIpv4(a.address) ?? 0) - (parseIpv4(b.address) ?? 0)),
    };
  }

  private linkAggregationView(device: RuntimeDevice): DeviceView["linkAggregation"] {
    const config = this.configurations[device.id]?.linkAggregation;
    if (!config) return undefined;
    const groups = new Map<number, { portId: string; status: "active" | "down" | "suspended"; speed: number }[]>();
    for (const [portId, group] of Object.entries(config)) {
      const port = device.portById.get(portId);
      const link = port?.linkId ? this.network.links.get(port.linkId) : undefined;
      const status = link && this.network.aggregation.suspended.has(link.id) ? "suspended" : port && this.isUp(port) ? "active" : "down";
      const members = groups.get(group) ?? [];
      members.push({ portId, status, speed: status === "active" ? (link?.phy.speedMbps ?? port?.speedMbps ?? 0) : 0 });
      groups.set(group, members);
    }
    return [...groups].sort(([a], [b]) => a - b).map(([group, members]) => ({
      group,
      capacityMbps: members.reduce((total, port) => total + port.speed, 0),
      members: members.map(({ portId, status }) => ({ portId, status })),
    }));
  }

  private deviceView(device: RuntimeDevice): DeviceView {
    const state = this.state(device.id);
    const aging = this.parameters.macAgingTime;
    const lifetime = this.arpLifetime(device);
    const ipv6 = device.kind === "pc" || canRouteIpv6(device.model as DeviceModelId) ? this.ipv6Table(device) : null;
    const ospfv3 = ipv6 ? this.ospfv3View(device, ipv6.database) : undefined;
    const linkAggregation = this.linkAggregationView(device);
    return {
      ...(linkAggregation ? { linkAggregation } : {}),
      ...(ipv6 ? { ipv6: {
        interfaces: device.ports.filter((port) => port.role === "svi" || !port.internal).map((port) => ({
          portId: port.portId, up: this.isUp(port), addresses: port.ipv6 ?? [],
        })),
        neighbors: device.ports.flatMap((port) => {
          const prefix = this.ipv6NeighborKey(port, "");
          return [...this.ipv6Neighbors].flatMap(([key, entry]) => key.startsWith(prefix) && entry.expiresAt > this.clock
            ? [{ portId: port.portId, address: key.slice(prefix.length), mac: entry.mac }]
            : []);
        }),
        routes: ipv6.routes,
        ...(ospfv3 ? { ospfv3 } : {}),
      } } : {}),
      phone: this.phoneView(device),
      exchange: this.exchangeView(device),
      pbx: this.pbxView(device),
      modules: Object.fromEntries([...this.network.modules].filter(([key]) => key.startsWith(`${device.id}/`)).map(([key, module]) => [key.slice(device.id.length + 1), module])),
      ...(device.bay === undefined ? {} : { bay: device.bay }),
      sockets: this.socketsOf(device),
      firewall: this.firewallView(device),
      poe: this.poeView(device),
      wifi: this.wifiView(device),
      accessPoint: this.accessPointView(device),
      managed: (() => {
        const state = this.managed.get(device.id);
        return state && device.serial !== null
          ? {
              serial: device.serial,
              status: state.status,
              controller: this.controllerAddress(),
              site: state.site,
              appliedVersion: state.appliedVersion,
              lastContact: state.lastContact,
              missed: state.missed,
              firmware: state.firmware,
              update: state.update ? { version: state.update.version, phase: state.update.phase, until: state.update.until } : null,
            }
          : null;
      })(),
      controller:
        device.kind === "cloud" && this.network.cloud?.controller === device.id
          ? {
              organization: this.network.cloud.organization,
              devices: [...this.controllerDevices.entries()]
                .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
                .map(([serial, entry]) => {
                  const claim = this.network.cloud?.inventory.get(serial);
                  return {
                    serial,
                    status: entry.online ? ("online" as const) : ("offline" as const),
                    claimed: claim !== undefined,
                    site: claim?.site ?? null,
                    model: entry.model,
                    lastSeen: entry.lastSeen,
                    publicAddress: entry.publicAddress,
                    managementAddress: entry.managementAddress,
                    reportedVersion: entry.reportedVersion,
                    expectedVersion: claim?.version ?? null,
                    firmware: entry.firmware,
                    portsUp: entry.portsUp,
                    targetFirmware: entry.model === null ? null : (this.network.cloud?.firmware.get(entry.model) ?? null),
                  };
                }),
              alerts: [...this.controllerDevices.entries()]
                .flatMap(([serial, entry]) => (entry.online || entry.offlineSince === null ? [] : [{ serial, kind: "offline" as const, since: entry.offlineSince }]))
                .sort((a, b) => a.since - b.since || (a.serial < b.serial ? -1 : 1)),
              events: this.controllerLog.map((item) => ({ ...item })),
              clients: [...this.controllerDevices.entries()]
                .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
                .flatMap(([serial, entry]) => entry.clients.map((client) => ({ serial, ...client }))),
            }
          : null,
      vpnClient: (() => {
        const client = this.vpnClients.get(device.id);
        return client
          ? {
              gateway: client.gateway,
              status: client.status,
              reason: client.reason,
              address: client.status === "up" ? client.address : null,
              networks: client.status === "up" ? client.networks.map((item) => item.text) : [],
              inboundSpi: client.inboundSpi,
              outboundSpi: client.status === "up" ? client.outboundSpi : null,
              packetsOut: client.packetsOut,
              packetsIn: client.packetsIn,
              dpdMisses: client.dpdMisses,
            }
          : null;
      })(),
      deviceId: device.id,
      name: device.name,
      kind: device.kind,
      interfaces: device.ports.map((port) => ({
        portId: port.portId,
        mac: port.mac,
        ipv4: port.ipv4 ? `${port.ipv4.address}/${String(port.ipv4.prefixLength)}` : null,
        linkId: port.linkId,
        up: this.isUp(port),
        vlan: port.vlan,
        dhcp: port.dhcp,
        disabled: this.portOff(device.id, port.parent ?? port.portId),
      })),
      macTable: [...state.macTable.values()]
        .map((entry) => ({ vlan: entry.vlan, mac: entry.mac, portId: entry.portId, updatedAt: entry.updatedAt, expiresAt: entry.updatedAt + aging }))
        .sort((a, b) => a.vlan - b.vlan || (a.mac < b.mac ? -1 : a.mac > b.mac ? 1 : 0)),
      arpCache: [...state.arp.values()]
        .map((entry) => ({ ip: entry.ip, mac: entry.mac, portId: entry.portId, expiresAt: entry.updatedAt + lifetime }))
        .sort((a, b) => a.portId.localeCompare(b.portId) || (parseIpv4(a.ip) ?? 0) - (parseIpv4(b.ip) ?? 0)),
      pendingArp: [...state.pending.values()].map((pending) => ({
        ip: pending.ip,
        portId: pending.portId,
        attempts: pending.attempts,
        queued: pending.queue.length,
      })),
      stp: this.stpView(device),
      ...(this.configurations[device.id]?.lldp ? { lldp: [...(this.lldpNeighbors.get(device.id)?.values() ?? [])] } : {}),
      dhcpClient: this.dhcpClientView(device),
      dhcpServer: this.dhcpServerView(device, state),
      dnsServer: device.dnsRecords
        ? {
            records: [...device.dnsRecords.entries()]
              .map(([name, address]) => ({ name, address }))
              .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
            answered: state.dnsAnswered,
            nameErrors: state.dnsNameErrors,
          }
        : null,
      rip: this.ripView(device),
      ospf: this.ospfView(device),
      vrrp: this.vrrpView(device),
      bgp: this.bgpView(device),
      routes:
        isBridge(device.kind)
          ? []
          : this.routes(device).map((route) => ({
              kind: route.kind,
              destination: formatIpv4(route.destination),
              prefixLength: route.prefixLength,
              nextHop: route.nextHop === null ? null : formatIpv4(route.nextHop),
              portId: route.port?.portId ?? null,
              active: route.active,
              reason: route.reason,
              metric: route.metric,
            })),
    };
  }
}

/** Offre ou accusé de réception complet (adresse, masque, serveur, bail) ; le bail en cours complète un ACK partiel. */
function offerOf(message: DhcpMessage, current: DhcpOffer | null = null): DhcpOffer | null {
  const { subnetMask, serverId, leaseSeconds, router } = message.options;
  const prefixLength = subnetMask === null ? (current?.prefixLength ?? null) : parsePrefixOrMask(subnetMask);
  const server = serverId ?? current?.server ?? null;
  const seconds = leaseSeconds ?? current?.leaseSeconds ?? null;
  if (message.yourIp === UNSPECIFIED_ADDRESS || prefixLength === null || server === null || seconds === null) return null;
  return { address: message.yourIp, prefixLength, gateway: router ?? (subnetMask === null ? (current?.gateway ?? null) : null), server, leaseSeconds: seconds };
}

function reject(code: CommandErrorCode, params: TraceParams): CommandOutcome {
  return { ok: false, code, params };
}

/** Trafic d'un client, du plus gros volume au plus petit (à égalité, par nom). */
function trafficOf(entry: { readonly traffic: ReadonlyMap<TrafficClass, number> }): TrafficView[] {
  return [...entry.traffic.entries()].map(([category, bytes]) => ({ category, bytes })).sort((a, b) => b.bytes - a.bytes || (a.category < b.category ? -1 : a.category > b.category ? 1 : 0));
}

/** Portail captif en attente : seuls passent ARP, DHCP et DNS (la page du portail est simplifiée en « wifi accept »). */
function portalAllows(frame: EthernetFrame): boolean {
  if (frame.payload.kind === "arp") return true;
  if (frame.payload.kind !== "ipv4") return false;
  const payload = frame.payload.payload;
  return payload.kind === "udp" && (payload.destinationPort === DHCP_SERVER_PORT || payload.destinationPort === DNS_SERVER_PORT);
}

function routeParams(route: Route, destination: number): TraceParams {
  return {
    destination: formatIpv4(destination),
    route: routeCidr(route),
    routeKind: route.kind,
    nextHop: route.nextHop === null ? null : formatIpv4(route.nextHop),
    outPort: route.port?.portId ?? null,
  };
}

function pingView(session: PingSession): PingView {
  return {
    ...(session.traceroute ? { mode: "traceroute" as const } : {}),
    id: session.id,
    deviceId: session.deviceId,
    destination: session.destination,
    address: session.address,
    resolution: session.resolution,
    count: session.count,
    identifier: session.identifier,
    done: session.done,
    attempts: session.attempts.map(
      (attempt): PingAttemptView => ({
        sequence: attempt.sequence,
        status: attempt.status,
        sentAt: attempt.sentAt,
        rtt: attempt.rtt,
        ttl: attempt.ttl,
        from: attempt.from,
        errorType: attempt.errorType,
        errorCode: attempt.errorCode,
        failure: attempt.failure,
      }),
    ),
  };
}

/** Session recopiée dans un battement de HA (sans temporisation ni profil, recalculés par le membre qui la reçoit). */
function sessionRecord(session: FirewallSession): HaSessionRecord {
  return {
    id: session.id,
    protocol: session.protocol,
    source: session.source,
    sourcePort: session.sourcePort,
    destination: session.destination,
    destinationPort: session.destinationPort,
    natSource: session.natSource,
    natSourcePort: session.natSourcePort,
    natDestination: session.natDestination,
    natDestinationPort: session.natDestinationPort,
    fromZone: session.fromZone,
    toZone: session.toZone,
    policyId: session.policyId,
    state: session.state,
    firstFin: session.firstFin,
    packets: session.packets,
    domain: session.domain,
  };
}

/** Membre SD-WAN préféré parmi ceux en service : plus petite priorité, puis ordre de configuration. */
function bestSdwanMember(state: SdwanState): string | null {
  const up = state.members.filter((member) => member.state === "up");
  return up.reduce<SdwanMemberState | null>((best, member) => (best === null || member.priority < best.priority ? member : best), null)?.portId ?? null;
}

function connectionView(connection: AppConnection): ConnectionView {
  return {
    id: connection.id,
    deviceId: connection.deviceId,
    protocol: connection.protocol,
    destination: connection.destination,
    address: connection.address,
    port: connection.port,
    localPort: connection.localPort,
    resolution: connection.resolution,
    status: connection.status,
    done: connection.status !== "pending",
    attempts: connection.attempts,
    rtt: connection.rtt,
    from: connection.from,
    errorType: connection.errorType,
    errorCode: connection.errorCode,
    failure: connection.failure,
    closed: connection.closed,
    request: connection.request,
    response: connection.response,
  };
}

/** Taille annoncée d'un fichier simulé : celle publiée pour le fichier de test de l'EICAR, sinon une valeur déterministe. */
function simulatedFileBytes(file: string): number {
  const eicar: Readonly<Record<string, number>> = { "eicar.com": 68, "eicar.com.txt": 68, "eicar.com.zip": 184, "eicar.com-2.zip": 308 };
  return eicar[file.toLowerCase()] ?? 1024 + 64 * file.length;
}

/** Adresse d'hôte unicast : ni 0.0.0.0, ni diffusion limitée, ni groupe (224.0.0.0/4). */
function isUnicastHost(address: string): boolean {
  const value = parseIpv4(address);
  return value !== null && value !== 0 && value !== 0xffffffff && value >>> 28 !== 0xe;
}

function lookupView(query: DnsQuery): DnsLookupView {
  return {
    id: query.id,
    deviceId: query.deviceId,
    name: query.name,
    server: query.server,
    status: query.status,
    address: query.address,
    ttl: query.ttl,
    attempts: query.attempts,
  };
}
