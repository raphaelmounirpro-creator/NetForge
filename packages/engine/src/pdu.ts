import type { FirewallZone, SsidSecurity, Switchport, WebCategory } from "@netforge/project";
import type { MacAddress } from "./mac.js";
import { sipBytes, type SipMessage } from "./sip.js";
import type { FirewallSessionState, TrafficView } from "./views.js";

/**
 * Unités de données réellement modélisées, en unions discriminées qui
 * suivent l'encapsulation : Ethernet transporte ARP ou IPv4 ; IPv4
 * transporte ICMP ou UDP ; UDP transporte DHCP, DNS ou RIP. Seuls ces champs existent ;
 * aucun octet n'est inventé.
 * Les adresses IPv4 sont en notation décimale pointée.
 */

export interface ArpPacket {
  readonly kind: "arp";
  readonly operation: "request" | "reply";
  readonly senderMac: MacAddress;
  readonly senderIp: string;
  /** 00:00:00:00:00:00 dans une requête (adresse cherchée). */
  readonly targetMac: MacAddress;
  readonly targetIp: string;
}

export interface IcmpEcho {
  readonly kind: "icmp";
  readonly type: "echo-request" | "echo-reply";
  readonly identifier: number;
  readonly sequence: number;
  /** Octets de données transportés (contenu non modélisé). */
  readonly dataLength: number;
}

/**
 * 8 premiers octets du datagramme fautif : type, identifiant et séquence d'un
 * écho ICMP ; ports source et destination d'un datagramme UDP ; ports et
 * numéro de séquence d'un segment TCP (RFC 792, RFC 1122 §3.2.2).
 */
export type QuotedHeader =
  | ({ readonly kind: "icmp" } & Pick<IcmpEcho, "type" | "identifier" | "sequence">)
  | { readonly kind: "udp"; readonly sourcePort: number; readonly destinationPort: number }
  | { readonly kind: "tcp"; readonly sourcePort: number; readonly destinationPort: number; readonly sequence: number };

/** En-tête IP et 8 premiers octets du datagramme fautif, recopiés dans l'erreur ICMP. */
export interface QuotedDatagram {
  readonly source: string;
  readonly destination: string;
  readonly ttl: number;
  readonly identification: number;
  readonly header: QuotedHeader;
}

export interface IcmpError {
  readonly kind: "icmp";
  readonly type: "destination-unreachable" | "time-exceeded";
  /** Destination inaccessible : 0 réseau, 1 hôte, 3 port (RFC 792). Temps dépassé : 0 TTL en transit. */
  readonly code: number;
  readonly original: QuotedDatagram;
}

export type IcmpMessage = IcmpEcho | IcmpError;

/** Type de message DHCP (option 53, RFC 2132 §9.6) : 1 DISCOVER, 2 OFFER, 3 REQUEST, 5 ACK, 6 NAK, 7 RELEASE. */
export type DhcpMessageType = "discover" | "offer" | "request" | "ack" | "nak" | "release";

/**
 * Message DHCP (RFC 2131) : champs fixes utiles (xid, drapeau BROADCAST,
 * ciaddr, yiaddr, chaddr) et options modélisées (RFC 2132). L'opération
 * BOOTP (1 requête du client, 2 réponse du serveur) se déduit du type.
 */
export interface DhcpMessage {
  readonly kind: "dhcp";
  readonly type: DhcpMessageType;
  /** Identifiant de transaction choisi par le client, recopié par le serveur. */
  readonly xid: number;
  /** Drapeau BROADCAST : le client demande des réponses diffusées. */
  readonly broadcast: boolean;
  /** ciaddr : adresse actuelle du client (0.0.0.0 avant le premier bail). */
  readonly clientIp: string;
  /** yiaddr : adresse attribuée au client (0.0.0.0 hors OFFER et ACK). */
  readonly yourIp: string;
  /** giaddr : interface du relais dans le réseau des clients. */
  readonly relayIp?: string;
  /** chaddr : adresse matérielle du client. */
  readonly clientMac: MacAddress;
  readonly options: DhcpOptions;
}

export interface DhcpOptions {
  /** Option 54 : identifiant du serveur (son adresse sur le réseau du client). */
  readonly serverId: string | null;
  /** Option 50 : adresse demandée (REQUEST après une offre). */
  readonly requestedIp: string | null;
  /** Option 1 : masque de sous-réseau. */
  readonly subnetMask: string | null;
  /** Option 3 : passerelle (Router). */
  readonly router: string | null;
  /** Option 51 : durée du bail, en secondes. */
  readonly leaseSeconds: number | null;
}

/** Code de réponse DNS (RCODE, RFC 1035 §4.1.1) : 0 sans erreur, 3 nom inexistant. */
export type DnsRcode = "no-error" | "name-error";

/** Question d'un message DNS (RFC 1035 §4.1.2) : seul le type A de la classe IN est modélisé. */
export interface DnsQuestion {
  readonly name: string;
  readonly type: "A";
}

/** Enregistrement A d'une réponse (RFC 1035 §4.1.3), classe IN. */
export interface DnsAnswer {
  readonly name: string;
  readonly type: "A";
  /** Durée de conservation annoncée, en secondes. */
  readonly ttl: number;
  readonly address: string;
}

/**
 * Message DNS (RFC 1035 §4.1) : en-tête (identifiant, QR, AA, RD, RA,
 * RCODE), une question et les réponses. Les sections d'autorité et
 * additionnelles, toujours vides ici, ne sont pas modélisées.
 */
export interface DnsMessage {
  readonly kind: "dns";
  /** Identifiant choisi par le client, recopié dans la réponse. */
  readonly id: number;
  /** QR : faux pour une question, vrai pour une réponse. */
  readonly response: boolean;
  /** AA : réponse faisant autorité. */
  readonly authoritative: boolean;
  /** RD : récursion demandée par le client. */
  readonly recursionDesired: boolean;
  /** RA : récursion proposée par le serveur. */
  readonly recursionAvailable: boolean;
  readonly rcode: DnsRcode;
  readonly question: DnsQuestion;
  readonly answers: readonly DnsAnswer[];
}

/**
 * Entrée de route RIP version 2 (RFC 2453 §4) : famille d'adresses (« inet »
 * = 2, « unspecified » = 0 pour la demande de table complète), étiquette,
 * réseau, masque, prochain saut (0.0.0.0 : l'émetteur) et métrique (1 à 16).
 */
export interface RipEntry {
  readonly family: "inet" | "unspecified";
  readonly routeTag: number;
  readonly address: string;
  readonly mask: string;
  readonly nextHop: string;
  readonly metric: number;
}

/** Message RIP version 2 (RFC 2453 §3.6 et §4) : commande 1 (demande) ou 2 (réponse), 1 à 25 entrées. */
export interface RipMessage {
  readonly kind: "rip";
  readonly command: "request" | "response";
  readonly version: 2;
  readonly entries: readonly RipEntry[];
}

/**
 * Données d'une application de test (v17) : demande d'un client UDP et
 * réponse du serveur qui écoute le port. UDP 123 transporte les horodatages NTP simulés.
 */
export interface AppMessage {
  readonly kind: "app";
  readonly type: "request" | "response";
  readonly dataLength: number;
  readonly ntp?: { readonly origin: number; readonly receive?: number; readonly transmit?: number };
  readonly snmp?: { readonly requestId: number; readonly oid: string; readonly uptimeTicks?: number };
}

/**
 * Paquet RTP (v42, RFC 3550) : en-tête fixe de 12 octets (version 2, type de charge 0 = PCMU, numéro de séquence,
 * horodatage en échantillons, SSRC) et 20 ms de G.711 μ-law, soit 160 octets (RFC 3551). L'instant d'émission
 * (sentAt) est la mesure du simulateur, pas un champ du protocole.
 */
export interface RtpPacket {
  readonly kind: "rtp";
  readonly payloadType: 0;
  readonly sequence: number;
  readonly timestamp: number;
  readonly ssrc: number;
  readonly payloadBytes: number;
  readonly sentAt: number;
}

/** Charge d'un générateur de trafic (v42) : données sans réponse, vers le port 9 (discard). */
export interface LoadMessage {
  readonly kind: "load";
  readonly sequence: number;
  readonly dataLength: number;
}

/** En-tête RTP fixe (RFC 3550 §5.1). */
export const RTP_HEADER_BYTES = 12;

export interface UdpDatagram {
  readonly kind: "udp";
  readonly sourcePort: number;
  readonly destinationPort: number;
  readonly payload: DhcpMessage | DnsMessage | RipMessage | AppMessage | IkeMessage | HaHeartbeat | CloudMessage | SipMessage | RtpPacket | LoadMessage;
}

/**
 * Canal de gestion simulé du Cloud Manager (NetForge) : rendez-vous de
 * l'équipement géré (numéro de série, modèle, version appliquée, adresse de
 * gestion) et réponse du contrôleur (configuration, configuration à jour, ou
 * équipement non revendiqué). Un vrai service passerait par un tunnel chiffré.
 */
export interface CloudMessage {
  readonly kind: "cloud";
  /**
   * Rendez-vous et réponses du contrôleur ; « auth-* » : vérification
   * 802.1X pédagogique d'un client sans fil, demandée par le point d'accès
   * (le contrôleur y joue le rôle d'un serveur RADIUS).
   */
  readonly type: "checkin" | "config" | "current" | "unclaimed" | "upgrade" | "auth-request" | "auth-accept" | "auth-reject";
  readonly serial: string;
  readonly model: string | null;
  /** Rendez-vous : version appliquée par l'équipement ; réponse : version du contrôleur. */
  readonly version: string | null;
  readonly managementAddress: string | null;
  readonly site: string | null;
  /** Configuration de ports envoyée (type « config ») ; null sinon. */
  readonly ports: ReadonlyArray<{ readonly port: string; readonly switchport: Switchport }> | null;
  /** Micrologiciel (v30) : version de l'équipement (rendez-vous), ou version à installer (type « upgrade »). */
  readonly firmware?: string;
  /** Rendez-vous : ports actifs de l'équipement (diagnostic à distance). */
  readonly portsUp?: readonly string[];
  /** État des ports envoyé (type « config », v28) : ports désactivés, ports au PoE coupé. */
  readonly disabledPorts?: readonly string[];
  readonly poeOff?: readonly string[];
  /** Point d'accès : SSID envoyés (type « config »), empreintes des phrases seulement. */
  readonly ssids?: ReadonlyArray<{
    readonly name: string;
    readonly security: SsidSecurity;
    readonly keyDigest: string | null;
    readonly vlan: number;
    readonly captivePortal: boolean;
    readonly policy: { readonly name: string; readonly blockedCategories: readonly WebCategory[]; readonly rateLimitMbps: number | null } | null;
  }>;
  /** Point d'accès : clients associés, rapportés à chaque rendez-vous. */
  readonly clients?: readonly CloudClientReport[];
  /** Vérification 802.1X : client, identité et empreinte des identifiants (jamais le mot de passe). */
  readonly auth?: { readonly client: MacAddress; readonly identity: string; readonly digest: string | null };
}

export interface CloudClientReport {
  readonly mac: MacAddress;
  readonly address: string | null;
  readonly ssid: string;
  readonly identity: string | null;
  readonly portal: "none" | "pending" | "accepted";
  /** Trafic par catégorie depuis l'association (v29). */
  readonly traffic: readonly TrafficView[];
}

/**
 * Battement de haute disponibilité (NetForge, sans reprendre un protocole de
 * constructeur) : datagramme UDP diffusé sur le lien dédié, port fictif de la
 * plage dynamique. Il porte la priorité effective, le rôle, un numéro de
 * départage (MAC de l'interface de battement) et, pour le membre actif, ses
 * sessions.
 */
export const HA_PORT = 49_999;

export interface HaSessionRecord {
  readonly id: number;
  readonly protocol: "tcp" | "udp" | "icmp";
  readonly source: string;
  readonly sourcePort: number;
  readonly destination: string;
  readonly destinationPort: number;
  readonly natSource: string;
  readonly natSourcePort: number;
  readonly natDestination: string;
  readonly natDestinationPort: number;
  readonly fromZone: FirewallZone;
  readonly toZone: FirewallZone;
  readonly policyId: number;
  readonly state: FirewallSessionState;
  readonly firstFin: "original" | "reply" | null;
  readonly packets: number;
  readonly domain: string;
}

export interface HaHeartbeat {
  readonly kind: "ha";
  readonly group: number;
  readonly priority: number;
  readonly role: "init" | "active" | "passive";
  readonly serial: MacAddress;
  /** Sessions recopiées par le membre actif (null : membre non actif). */
  readonly sessions: readonly HaSessionRecord[] | null;
}

/** IKEv2 (RFC 7296 §2) : UDP 500 ; ESP (RFC 4303 §2) : protocole IP 50. */
export const IKE_PORT = 500;
export const ESP_PROTOCOL = 50;
/** En-tête IKE (RFC 7296 §3.1) : 28 octets ; sélecteur de trafic IPv4 (§3.13.1) : 16 octets. */
const IKE_HEADER_BYTES = 28;
const IKE_SELECTOR_BYTES = 16;
/** ESP : SPI et séquence (8 octets), longueur de bourrage et en-tête suivant (2), valeur d'intégrité de 16 octets (choix NetForge : elle dépend de l'algorithme). */
const ESP_OVERHEAD_BYTES = 8 + 2 + 16;

/**
 * Négociation IKE simplifiée (NetForge) : une demande « init » (résumé de
 * IKE_SA_INIT et IKE_AUTH, RFC 7296 §1.2) et sa réponse « accept » ou
 * « reject » ; contrôle de vivacité par une demande vide et son
 * acquittement (§2.4). Aucune cryptographie : l'identifiant de clé est
 * comparé tel quel.
 */
export type IkeMessageType = "init" | "accept" | "reject" | "dpd" | "dpd-ack" | "delete";
/**
 * Refus : authentification (AUTHENTICATION_FAILED, 24), sélecteurs (TS_UNACCEPTABLE, 38),
 * aucun tunnel (NO_PROPOSAL_CHOSEN, 14), aucune adresse à attribuer (INTERNAL_ADDRESS_FAILURE, 36).
 */
export type IkeRejectReason = "auth" | "selectors" | "no-tunnel" | "no-address";

export interface IkeMessage {
  readonly kind: "ike";
  readonly type: IkeMessageType;
  /** Numéro de message (Message ID) : la réponse reprend celui de la demande. */
  readonly messageId: number;
  /** Identifiant de clé présenté (demande « init » seulement). */
  readonly keyId: string | null;
  /** Sélecteurs de trafic : réseaux de l'émetteur, puis réseaux qu'il veut joindre. */
  readonly localNetworks: readonly string[];
  readonly remoteNetworks: readonly string[];
  /** SPI entrant choisi par l'émetteur (init, accept). */
  readonly spi: number | null;
  readonly reason: IkeRejectReason | null;
  /** Accès distant : demande d'adresse (CFG_REQUEST, RFC 7296 §3.15) et adresse attribuée (CFG_REPLY, INTERNAL_IP4_ADDRESS). */
  readonly configRequest: boolean;
  readonly assignedAddress: string | null;
}

/** Paquet ESP (RFC 4303) : SPI, numéro de séquence (1 pour le premier paquet), paquet protégé. Aucun chiffrement réel. */
export interface EspPacket {
  readonly kind: "esp";
  readonly spi: number;
  readonly sequence: number;
  readonly inner: Ipv4Packet;
}

function ikeBytes(message: IkeMessage): number {
  const selectors = (message.localNetworks.length + message.remoteNetworks.length) * IKE_SELECTOR_BYTES;
  // Charges d'authentification, de SPI, de notification et de configuration : tailles indicatives (8 octets chacune, plus l'identifiant).
  const config = (message.configRequest ? 8 : 0) + (message.assignedAddress === null ? 0 : 8);
  return IKE_HEADER_BYTES + selectors + (message.keyId === null ? 0 : 8 + message.keyId.length) + (message.spi === null ? 0 : 8) + (message.reason === null ? 0 : 8) + config + (message.type === "delete" ? 8 : 0);
}

/** Port UDP de RIP (RFC 2453 §3.6) et groupe des routeurs RIP version 2 (§4.5). */
export const RIP_PORT = 520;
export const RIP_MULTICAST = "224.0.0.9";
/** Entrées par message RIP (RFC 2453 §3.6). */
export const RIP_MAX_ENTRIES = 25;
/** Métrique « infinie » : réseau inaccessible (RFC 2453 §3.6). */
export const RIP_INFINITY = 16;

/** Port UDP du serveur DNS (RFC 1035 §4.2.1). */
export const DNS_SERVER_PORT = 53;
/** Plage des ports dynamiques (éphémères) de l'IANA, d'où le client tire son port source. */
export const EPHEMERAL_PORT_MIN = 49152;
export const EPHEMERAL_PORT_MAX = 65535;

/** Ports UDP de DHCP (RFC 2131 §4.1) : 67 serveur, 68 client. */
export const DHCP_SERVER_PORT = 67;
export const DHCP_CLIENT_PORT = 68;
/** Diffusion limitée (255.255.255.255) : reçue par tout le segment, jamais relayée par un routeur. */
export const LIMITED_BROADCAST = "255.255.255.255";
export const UNSPECIFIED_ADDRESS = "0.0.0.0";

/** Type de LSA modélisé (RFC 2328 §12.1.3) : 1 routeur, 2 réseau, 3 résumé (réseau d'une autre zone). */
export type OspfLsaType = "router" | "network" | "summary";

/** En-tête de LSA (RFC 2328 §12.1, A.4.1 : 20 octets) ; options, somme de contrôle et longueur non modélisées. */
export interface OspfLsaHeader {
  readonly lsaType: OspfLsaType;
  /** Âge en secondes (0 à l'origine, MaxAge = 3600 : instance à retirer). */
  readonly age: number;
  /** Identifiant d'état de lien : identifiant du routeur (type 1) ou adresse d'interface du DR (type 2). */
  readonly lsId: string;
  readonly advertisingRouter: string;
  /** Numéro de séquence signé sur 32 bits (0x80000001 = InitialSequenceNumber). */
  readonly sequence: number;
}

/**
 * Lien d'un LSA routeur (RFC 2328 §12.4.1, A.4.2) : « transit » (type 2,
 * identifiant = adresse du DR, donnée = adresse de l'interface du routeur) ou
 * « stub » (type 3, identifiant = réseau, donnée = masque).
 */
export interface OspfRouterLink {
  readonly type: "transit" | "stub";
  readonly linkId: string;
  readonly linkData: string;
  readonly metric: number;
}

export interface OspfRouterLsa extends OspfLsaHeader {
  readonly lsaType: "router";
  /** Bit B : routeur de bordure, relié à plusieurs zones (RFC 2328 A.4.2). */
  readonly abr: boolean;
  readonly links: readonly OspfRouterLink[];
}

/** LSA réseau (RFC 2328 §12.4.2, A.4.3) : émis par le DR, masque et routeurs pleinement adjacents (DR compris). */
export interface OspfNetworkLsa extends OspfLsaHeader {
  readonly lsaType: "network";
  readonly mask: string;
  readonly attachedRouters: readonly string[];
}

/** LSA de résumé de réseau (type 3, RFC 2328 §12.4.3, A.4.4) : émis par un routeur de bordure, réseau d'une autre zone, masque et coût. */
export interface OspfSummaryLsa extends OspfLsaHeader {
  readonly lsaType: "summary";
  readonly mask: string;
  readonly metric: number;
}

export type OspfLsa = OspfRouterLsa | OspfNetworkLsa | OspfSummaryLsa;

/** En-tête commun des paquets OSPF version 2 (RFC 2328 A.3.1) : identifiant du routeur émetteur et zone. */
interface OspfHeader {
  readonly kind: "ospf";
  readonly version: 2;
  readonly routerId: string;
  /** Zone : toujours la dorsale 0.0.0.0 (zone unique). */
  readonly area: string;
}

/** Hello (type 1, RFC 2328 A.3.2) : paramètres du réseau, priorité, DR et BDR annoncés, voisins entendus. */
export interface OspfHello extends OspfHeader {
  readonly type: "hello";
  readonly networkMask: string;
  readonly helloInterval: number;
  readonly deadInterval: number;
  readonly priority: number;
  /** Adresses d'interface du DR et du BDR (0.0.0.0 : aucun). */
  readonly designatedRouter: string;
  readonly backupRouter: string;
  /** Identifiants des routeurs dont un Hello a été reçu récemment sur ce réseau. */
  readonly neighbors: readonly string[];
}

/** Description de base (type 2, RFC 2328 A.3.3) : bits I, M et MS, numéro de séquence, en-têtes de LSA. */
export interface OspfDatabaseDescription extends OspfHeader {
  readonly type: "dd";
  readonly interfaceMtu: number;
  readonly init: boolean;
  readonly more: boolean;
  readonly master: boolean;
  readonly sequence: number;
  readonly headers: readonly OspfLsaHeader[];
}

/** LSA demandé (RFC 2328 A.3.4) : type, identifiant et routeur annonceur. */
export interface OspfLsaRequest {
  readonly lsaType: OspfLsaType;
  readonly lsId: string;
  readonly advertisingRouter: string;
}

/** Demande d'états des liens (type 3). */
export interface OspfLinkStateRequest extends OspfHeader {
  readonly type: "lsr";
  readonly requests: readonly OspfLsaRequest[];
}

/** Mise à jour d'états des liens (type 4, RFC 2328 A.3.5) : LSA complets. */
export interface OspfLinkStateUpdate extends OspfHeader {
  readonly type: "lsu";
  readonly lsas: readonly OspfLsa[];
}

export type OspfPacket = OspfHello | OspfDatabaseDescription | OspfLinkStateRequest | OspfLinkStateUpdate;

/** OSPF sur IPv4 (RFC 2328 §4.3, A.1) : protocole 89, groupes AllSPFRouters et AllDRouters, TTL 1. */
export const OSPF_PROTOCOL = 89;
export const OSPF_ALL_ROUTERS = "224.0.0.5";
export const OSPF_ALL_DROUTERS = "224.0.0.6";
export const OSPF_BACKBONE = "0.0.0.0";
/** Constantes de RFC 2328 annexe B : InitialSequenceNumber (0x80000001 signé), MaxAge, LSRefreshTime, MaxAgeDiff (s). */
export const OSPF_INITIAL_SEQUENCE = 0x80000001 | 0;
export const OSPF_MAX_AGE = 3600;
export const OSPF_LS_REFRESH_TIME = 1800;
export const OSPF_MAX_AGE_DIFF = 900;
/** MTU annoncée dans la description de base : Ethernet, 1500 octets. */
export const OSPF_INTERFACE_MTU = 1500;

const OSPF_HEADER_BYTES = 24;
const LSA_HEADER_BYTES = 20;

/** Taille d'un LSA : en-tête (20), puis 4 octets fixes et 12 par lien (routeur), masque et 4 octets par routeur (réseau), masque et métrique (résumé). */
export function ospfLsaBytes(lsa: OspfLsa): number {
  // Résumé : masque (4) puis octet TOS 0 et métrique sur 24 bits (4).
  if (lsa.lsaType === "summary") return LSA_HEADER_BYTES + 8;
  return LSA_HEADER_BYTES + (lsa.lsaType === "router" ? 4 + 12 * lsa.links.length : 4 + 4 * lsa.attachedRouters.length);
}

/** Taille d'un paquet OSPF : en-tête de 24 octets et corps (RFC 2328 A.3). */
export function ospfBytes(packet: OspfPacket): number {
  switch (packet.type) {
    case "hello":
      return OSPF_HEADER_BYTES + 20 + 4 * packet.neighbors.length;
    case "dd":
      return OSPF_HEADER_BYTES + 8 + LSA_HEADER_BYTES * packet.headers.length;
    case "lsr":
      return OSPF_HEADER_BYTES + 12 * packet.requests.length;
    case "lsu":
      return OSPF_HEADER_BYTES + 4 + packet.lsas.reduce((sum, lsa) => sum + ospfLsaBytes(lsa), 0);
  }
}

/**
 * Annonce VRRP version 3 (RFC 5798 §5.1, type 1) : VRID, priorité, intervalle
 * maximal entre annonces (centisecondes) et adresses virtuelles. La somme de
 * contrôle n'est pas modélisée.
 */
export interface VrrpAdvertisement {
  readonly kind: "vrrp";
  readonly version: 3;
  readonly type: "advertisement";
  readonly vrid: number;
  readonly priority: number;
  readonly maxAdverInterval: number;
  readonly addresses: readonly string[];
}

/** VRRP sur IPv4 (RFC 5798 §5.1.1) : protocole 112, groupe 224.0.0.18, TTL 255 obligatoire. */
export const VRRP_PROTOCOL = 112;
export const VRRP_MULTICAST = "224.0.0.18";
export const VRRP_TTL = 255;

/** Annonce VRRP : 8 octets fixes et 4 par adresse IPv4. */
export function vrrpBytes(packet: VrrpAdvertisement): number {
  return 8 + 4 * packet.addresses.length;
}

/** Réseau annoncé ou retiré par BGP (préfixe IPv4). */
export interface BgpPrefix {
  readonly address: string;
  readonly prefixLength: number;
}

/** Attributs de chemin modélisés (RFC 4271 §4.3, §5) : ORIGIN (IGP), AS_PATH (séquence d'AS) et NEXT_HOP. */
export interface BgpPathAttributes {
  readonly origin: "igp";
  readonly asPath: readonly number[];
  readonly nextHop: string;
}

/**
 * Messages BGP-4 (RFC 4271 §4) : OPEN (version 4, AS, Hold Time,
 * identifiant), UPDATE (réseaux retirés, attributs, réseaux annoncés),
 * KEEPALIVE (en-tête seul), NOTIFICATION (code d'erreur).
 */
export type BgpMessage =
  | { readonly kind: "bgp"; readonly type: "open"; readonly version: 4; readonly myAs: number; readonly holdTime: number; readonly bgpId: string }
  | { readonly kind: "bgp"; readonly type: "keepalive" }
  | {
      readonly kind: "bgp";
      readonly type: "update";
      readonly withdrawn: readonly BgpPrefix[];
      readonly attributes: BgpPathAttributes | null;
      readonly nlri: readonly BgpPrefix[];
    }
  | { readonly kind: "bgp"; readonly type: "notification"; readonly error: "hold-timer-expired" | "bad-peer-as" | "cease" };

/**
 * Segment TCP réduit (RFC 9293 §3.1) : ports, numéros de séquence et
 * d'acquittement, bits SYN, ACK, RST et FIN ; transporte un message BGP ou rien (application de test). Fenêtre,
 * options et somme de contrôle ne sont pas modélisées.
 */
export interface TcpSegment {
  readonly kind: "tcp";
  readonly sourcePort: number;
  readonly destinationPort: number;
  readonly sequence: number;
  readonly acknowledgment: number;
  readonly flags: { readonly syn: boolean; readonly ack: boolean; readonly rst: boolean; readonly fin: boolean };
  readonly payload: BgpMessage | HttpMessage | null;
}

/** Cause d'un blocage par un profil de sécurité du pare-feu (v20). */
export type BlockReason = "category" | "application" | "ips" | "antivirus";

/**
 * Requête web simulée (v20) : méthode, hôte et chemin ; « encrypted » pour
 * HTTPS. Aucun octet de TLS n'est modélisé : un équipement qui n'inspecte pas
 * TLS ne lit que le nom d'hôte (indication de nom de serveur).
 */
export interface HttpRequest {
  readonly kind: "http";
  readonly type: "request";
  readonly method: "GET";
  readonly host: string;
  readonly path: string;
  readonly encrypted: boolean;
}

/** Réponse simulée : statut, fichier et taille annoncés ; page de blocage d'un pare-feu (403) avec sa cause. */
export interface HttpResponse {
  readonly kind: "http";
  readonly type: "response";
  readonly status: 200 | 403;
  readonly file: string | null;
  readonly bytes: number;
  readonly encrypted: boolean;
  readonly block: { readonly device: string; readonly reason: BlockReason; readonly detail: string } | null;
}

export type HttpMessage = HttpRequest | HttpResponse;

/** Taille d'un message HTTP minimal (ligne de requête et en-tête Host, ou ligne de statut et Content-Length, puis contenu annoncé). */
export function httpBytes(message: HttpMessage): number {
  if (message.type === "request") return `GET ${message.path} HTTP/1.1\r\nHost: ${message.host}\r\n\r\n`.length;
  return `HTTP/1.1 ${String(message.status)} \r\nContent-Length: ${String(message.bytes)}\r\n\r\n`.length + message.bytes;
}

/** BGP écoute sur le port TCP 179 (RFC 4271 §3). */
export const BGP_PORT = 179;
export const TCP_PROTOCOL = 6;
const TCP_HEADER_BYTES = 20;
const BGP_HEADER_BYTES = 19;

const prefixBytes = (prefix: BgpPrefix) => 1 + Math.ceil(prefix.prefixLength / 8);

/**
 * Taille d'un message BGP : en-tête de 19 octets (marqueur, longueur, type),
 * puis OPEN (10 octets sans paramètre optionnel), UPDATE (longueurs,
 * préfixes codés sur 1 + ⌈longueur/8⌉ octets, attributs ORIGIN 4, AS_PATH
 * 3 + 2 + 2 par AS, NEXT_HOP 7) ou NOTIFICATION (code et sous-code).
 */
export function bgpBytes(message: BgpMessage): number {
  switch (message.type) {
    case "open":
      return BGP_HEADER_BYTES + 10;
    case "keepalive":
      return BGP_HEADER_BYTES;
    case "notification":
      return BGP_HEADER_BYTES + 2;
    case "update": {
      const attributes = message.attributes ? 4 + (message.attributes.asPath.length > 0 ? 5 + 2 * message.attributes.asPath.length : 3) + 7 : 0;
      return BGP_HEADER_BYTES + 2 + message.withdrawn.reduce((sum, item) => sum + prefixBytes(item), 0) + 2 + attributes + message.nlri.reduce((sum, item) => sum + prefixBytes(item), 0);
    }
  }
}

export function tcpBytes(segment: TcpSegment): number {
  const payload = segment.payload;
  return TCP_HEADER_BYTES + (payload === null ? 0 : payload.kind === "http" ? httpBytes(payload) : bgpBytes(payload));
}

export type Ipv4Payload = IcmpMessage | UdpDatagram | OspfPacket | VrrpAdvertisement | TcpSegment | EspPacket;

export interface Ipv4Packet {
  /** Champ DS (RFC 2474) : classe de service ; absent = 0, meilleur effort (v42). */
  readonly dscp?: number;
  readonly kind: "ipv4";
  readonly source: string;
  readonly destination: string;
  readonly ttl: number;
  readonly identification: number;
  readonly payload: Ipv4Payload;
}

export type Icmpv6Message =
  | { readonly type: "solicitation" | "advertisement"; readonly target: string; readonly mac: MacAddress }
  | { readonly type: "router-advertisement"; readonly prefix: string; readonly lifetime: number }
  | { readonly type: "dad-solicit"; readonly address: string }
  | { readonly type: "echo-request" | "echo-reply"; readonly identifier: number; readonly sequence: number; readonly dataLength: number };

export interface Ospfv3Hello {
  readonly type: "ospfv3-hello";
  readonly routerId: string;
  readonly area: number;
}

export interface Ipv6Packet {
  readonly kind: "ipv6";
  readonly source: string;
  readonly destination: string;
  readonly hopLimit: number;
  readonly message: Icmpv6Message | Ospfv3Hello | Dhcpv6Message;
}

export interface Dhcpv6Message {
  readonly type: "dhcpv6";
  readonly operation: "solicit" | "advertise" | "request" | "reply" | "renew";
  readonly transaction: number;
  readonly clientId: string;
  readonly serverId?: string;
  readonly address?: string;
  readonly lifetime?: number;
}

export interface EthernetFrame {
  readonly kind: "ethernet";
  readonly source: MacAddress;
  readonly destination: MacAddress;
  /**
   * Étiquette IEEE 802.1Q telle que présente sur le câble : numéro de VLAN
   * (VID) d'une trame étiquetée, absente sinon. Seul le VID est modélisé
   * (priorité et DEI ne le sont pas).
   */
  readonly vlan?: number | undefined;
  readonly payload: ArpPacket | Ipv4Packet | Ipv6Packet;
}

export type Pdu = EthernetFrame | ArpPacket | Ipv4Packet | Ipv6Packet | IcmpMessage | UdpDatagram | DhcpMessage | DnsMessage | RipMessage | OspfPacket | VrrpAdvertisement | TcpSegment | BgpMessage | AppMessage | HttpMessage | IkeMessage | EspPacket | HaHeartbeat | CloudMessage | SipMessage | RtpPacket | LoadMessage;

export const ZERO_MAC: MacAddress = "00:00:00:00:00:00";

/** EtherType du contenu (IEEE 802.3) : 0x0806 ARP, 0x0800 IPv4. */
export function etherType(frame: EthernetFrame): number {
  return frame.payload.kind === "arp" ? 0x0806 : frame.payload.kind === "ipv6" ? 0x86dd : 0x0800;
}

const ETHERNET_HEADER_BYTES = 14;
/** Étiquette 802.1Q : TPID 0x8100 (2 octets) et TCI (2 octets). */
export const DOT1Q_TAG_BYTES = 4;
const ETHERNET_FCS_BYTES = 4;
const ETHERNET_MIN_FRAME_BYTES = 64;
/** Préambule (7), délimiteur (1) et intervalle minimal entre trames (12). */
export const ETHERNET_WIRE_OVERHEAD_BYTES = 20;
const ARP_BYTES = 28;
const IPV4_HEADER_BYTES = 20;
const ICMP_HEADER_BYTES = 8;
const UDP_HEADER_BYTES = 8;
/** Champs fixes de DHCP, de « op » à « file » (236 octets, RFC 2131 tableau 1), puis le « magic cookie » (4). */
const DHCP_FIXED_BYTES = 236 + 4;
/** Option de type de message (3 octets) et option de fin (1). */
const DHCP_TYPE_AND_END_BYTES = 3 + 1;
/** Options de 4 octets de données : code, longueur et valeur (6 octets chacune). */
const DHCP_ADDRESS_OPTION_BYTES = 6;

/** Taille du message DHCP : champs fixes et options présentes, sans octets de bourrage. */
export function dhcpBytes(message: DhcpMessage): number {
  const options = Object.values(message.options).filter((value) => value !== null).length;
  return DHCP_FIXED_BYTES + DHCP_TYPE_AND_END_BYTES + options * DHCP_ADDRESS_OPTION_BYTES;
}

const DNS_HEADER_BYTES = 12;
/** Type et classe d'une question (2 + 2 octets). */
const DNS_QUESTION_FIXED_BYTES = 4;
/** Réponse A : pointeur de compression vers le nom de la question (2), type, classe, TTL, longueur (10) et adresse (4). */
const DNS_A_ANSWER_BYTES = 2 + 10 + 4;

/** Nom encodé : un octet de longueur par label, les caractères, puis le label racine vide. */
export function dnsNameBytes(name: string): number {
  return name.length + 2;
}

/** Taille du message DNS : en-tête, question et réponses A (nom compressé, RFC 1035 §4.1.4). */
export function dnsBytes(message: DnsMessage): number {
  return DNS_HEADER_BYTES + dnsNameBytes(message.question.name) + DNS_QUESTION_FIXED_BYTES + message.answers.length * DNS_A_ANSWER_BYTES;
}

/** Message RIP : en-tête de 4 octets (commande, version, zéro) et 20 octets par entrée. */
export function ripBytes(message: RipMessage): number {
  return 4 + 20 * message.entries.length;
}

export function udpBytes(datagram: UdpDatagram): number {
  const payload = datagram.payload;
  return UDP_HEADER_BYTES + (payload.kind === "rtp" ? RTP_HEADER_BYTES + payload.payloadBytes : payload.kind === "load" ? payload.dataLength : payload.kind === "sip" ? sipBytes(payload) : payload.kind === "dns" ? dnsBytes(payload) : payload.kind === "rip" ? ripBytes(payload) : payload.kind === "app" ? payload.dataLength : payload.kind === "ike" ? ikeBytes(payload) : payload.kind === "ha" ? 16 + 40 * (payload.sessions?.length ?? 0) : payload.kind === "cloud" ? 48 + 8 * (payload.ports?.length ?? 0) + 4 * ((payload.disabledPorts?.length ?? 0) + (payload.poeOff?.length ?? 0) + (payload.portsUp?.length ?? 0)) + 48 * (payload.ssids?.length ?? 0) + 32 * (payload.clients?.length ?? 0) + (payload.auth ? 48 : 0) : dhcpBytes(payload));
}

export function icmpBytes(message: IcmpMessage): number {
  // Une erreur ICMP recopie l'en-tête IP (20 octets) et 8 octets du datagramme fautif.
  return message.type === "echo-request" || message.type === "echo-reply"
    ? ICMP_HEADER_BYTES + message.dataLength
    : ICMP_HEADER_BYTES + IPV4_HEADER_BYTES + 8;
}

export function ipv4Bytes(packet: Ipv4Packet): number {
  const payload = packet.payload;
  if (payload.kind === "vrrp") return IPV4_HEADER_BYTES + vrrpBytes(payload);
  if (payload.kind === "tcp") return IPV4_HEADER_BYTES + tcpBytes(payload);
  if (payload.kind === "esp") return IPV4_HEADER_BYTES + ESP_OVERHEAD_BYTES + ipv4Bytes(payload.inner);
  return IPV4_HEADER_BYTES + (payload.kind === "udp" ? udpBytes(payload) : payload.kind === "ospf" ? ospfBytes(payload) : icmpBytes(payload));
}

/** Numéro de protocole IPv4 (IANA) : 1 ICMP, 6 TCP, 17 UDP, 50 ESP, 89 OSPF, 112 VRRP. */
export function ipProtocol(packet: Ipv4Packet): number {
  const kind = packet.payload.kind;
  return kind === "udp" ? 17 : kind === "tcp" ? TCP_PROTOCOL : kind === "ospf" ? OSPF_PROTOCOL : kind === "vrrp" ? VRRP_PROTOCOL : kind === "esp" ? ESP_PROTOCOL : 1;
}

/** Taille de la trame, en-tête et FCS compris, complétée au minimum Ethernet de 64 octets. */
export function frameBytes(frame: EthernetFrame): number {
  const packet = frame.payload;
  const payload = packet.kind === "arp" ? ARP_BYTES : packet.kind === "ipv6"
    ? 40 + ("dataLength" in packet.message ? 8 + packet.message.dataLength :
      packet.message.type === "router-advertisement" ? 48 : packet.message.type === "dad-solicit" ? 24 :
      packet.message.type === "dhcpv6" ? 64 : 32)
    : ipv4Bytes(packet);
  const tag = frame.vlan === undefined ? 0 : DOT1Q_TAG_BYTES;
  return Math.max(ETHERNET_MIN_FRAME_BYTES, ETHERNET_HEADER_BYTES + tag + payload + ETHERNET_FCS_BYTES);
}

export function isIcmpError(message: IcmpMessage): message is IcmpError {
  return message.type === "destination-unreachable" || message.type === "time-exceeded";
}
