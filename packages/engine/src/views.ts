import type { PhoneServiceReason } from "./telephony.js";
import type { CampusBay, ModuleId } from "@netforge/project";
import type { DeviceKind, FirewallAction, FirewallZone, SsidSecurity, WebCategory, WeekDay } from "@netforge/project";
import type { PhyLink } from "./phy.js";
import type { MacAddress } from "./mac.js";
import type { BlockReason, HttpResponse, IcmpError } from "./pdu.js";
import type { InactiveReason, RouteKind } from "./routing.js";
import type { Diagnostic } from "./trace.js";
import type { SimTime } from "./time.js";

/**
 * Projections observables de l'état d'exécution. L'interface les affiche
 * telles quelles : elle n'en déduit jamais un résultat réseau.
 */
export interface InterfaceView {
  readonly portId: string;
  readonly mac: MacAddress;
  /** Notation CIDR (« 192.168.1.10/24 ») ou null. */
  readonly ipv4: string | null;
  readonly linkId: string | null;
  readonly up: boolean;
  /** Sous-interface 802.1Q : VLAN encapsulé (null pour un port physique). */
  readonly vlan: number | null;
  /** Adressage automatique : l'adresse affichée vient d'un bail DHCP. */
  readonly dhcp: boolean;
  /** Port désactivé à distance par le Cloud Manager (v28). */
  readonly disabled: boolean;
}

export interface MacEntryView {
  /** VLAN de l'entrée : un switch tient une table par VLAN. */
  readonly vlan: number;
  readonly mac: MacAddress;
  readonly portId: string;
  readonly updatedAt: SimTime;
  readonly expiresAt: SimTime;
}

export interface ArpEntryView {
  readonly ip: string;
  readonly mac: MacAddress;
  readonly portId: string;
  readonly expiresAt: SimTime;
}

export interface PendingArpView {
  readonly ip: string;
  readonly portId: string;
  readonly attempts: number;
  readonly queued: number;
}

export interface RouteView {
  readonly kind: RouteKind;
  /** Métrique RIP ou coût OSPF (null : route connectée ou configurée). */
  readonly metric: number | null;
  readonly destination: string;
  readonly prefixLength: number;
  readonly nextHop: string | null;
  readonly portId: string | null;
  readonly active: boolean;
  readonly reason: InactiveReason | null;
}

export interface StpPortView {
  readonly portId: string;
  readonly role: "root" | "designated" | "alternate" | "disabled";
  readonly state: "blocking" | "listening" | "learning" | "forwarding" | "disabled";
  readonly cost: number;
}

/** Spanning Tree d'un switch : son pont, la racine élue, son port racine et l'état de chaque port. */
export interface StpView {
  readonly enabled: boolean;
  readonly rapid?: true;
  /** « priorité.MAC » (identifiant de pont 802.1D). */
  readonly bridgeId: string;
  readonly rootBridgeId: string | null;
  readonly rootDeviceId: string | null;
  readonly rootCost: number;
  readonly rootPort: string | null;
  readonly ports: readonly StpPortView[];
}

export interface LldpNeighborView {
  readonly portId: string;
  readonly remoteDeviceId: string;
  readonly remotePortId: string;
  readonly mac: MacAddress;
  readonly expiresAt: SimTime;
}

/**
 * États du client DHCP (RFC 2131 §4.4) : « selecting » attend une offre,
 * « requesting » l'accusé de réception ; « bound » : bail en cours ;
 * « renewing » (T1) et « rebinding » (T2) : prolongation demandée ;
 * « released » : bail libéré par l'utilisateur ; « failed » : abandon faute de réponse.
 */
export type DhcpClientPhase = "init" | "selecting" | "requesting" | "bound" | "renewing" | "rebinding" | "released" | "failed";

export interface DhcpClientView {
  readonly portId: string;
  readonly phase: DhcpClientPhase;
  /** Émissions du message en cours (DISCOVER ou REQUEST). */
  readonly attempts: number;
  /** Bail obtenu (null sans bail). */
  readonly lease: {
    readonly address: string;
    readonly prefixLength: number;
    readonly gateway: string | null;
    readonly server: string;
    readonly leaseSeconds: number;
    readonly obtainedAt: SimTime;
    /** T1 (renouvellement), T2 (nouvelle demande diffusée) et fin du bail. */
    readonly renewAt: SimTime;
    readonly rebindAt: SimTime;
    readonly expiresAt: SimTime;
  } | null;
}

export interface DhcpPoolView {
  readonly portId: string;
  readonly start: string;
  readonly end: string;
  readonly gateway: string;
  readonly leaseSeconds: number;
  readonly size: number;
  /** Adresses offertes ou attribuées. */
  readonly used: number;
}

export interface DhcpLeaseView {
  readonly address: string;
  readonly mac: MacAddress;
  readonly portId: string;
  /** « offered » : réservée par une offre en attente de la demande du client. */
  readonly state: "offered" | "bound";
  readonly expiresAt: SimTime | null;
}

export interface DhcpServerView {
  readonly pools: readonly DhcpPoolView[];
  /** Baux triés par adresse. */
  readonly leases: readonly DhcpLeaseView[];
}

/** Service DNS d'un routeur : enregistrements publiés et réponses données depuis le chargement. */
export interface DnsServerView {
  /** Enregistrements A triés par nom. */
  readonly records: ReadonlyArray<{ readonly name: string; readonly address: string }>;
  readonly answered: number;
  readonly nameErrors: number;
}

/**
 * Issue d'une résolution DNS : « pending » en attente de réponse ;
 * « resolved » adresse obtenue ; « name-error » nom inexistant (NXDOMAIN) ;
 * « timeout » aucune réponse après les retransmissions ; « no-server »
 * aucun serveur DNS configuré ; « no-address » et « no-route » question
 * impossible à émettre.
 */
export type DnsLookupStatus = "pending" | "resolved" | "name-error" | "timeout" | "no-server" | "no-address" | "no-route";

/** Résolution demandée par nslookup. */
export interface DnsLookupView {
  readonly id: string;
  readonly deviceId: string;
  readonly name: string;
  /** Serveur interrogé (null sans serveur configuré). */
  readonly server: string | null;
  readonly status: DnsLookupStatus;
  readonly address: string | null;
  readonly ttl: number | null;
  /** Questions émises. */
  readonly attempts: number;
}

/**
 * Issue d'un test de connexion (v17) : « pending » en cours ; « connected »
 * poignée de main TCP achevée ou réponse UDP reçue ; « refused » RST ou port
 * UDP inaccessible ; « unreachable » autre erreur ICMP ; « timeout » aucune
 * réponse après les retransmissions ; « failed » émission impossible
 * (adresse, route, ARP) ; « unresolved » nom non résolu. Requête web (v20) :
 * « connected » réponse reçue, « blocked » page de blocage d'un pare-feu,
 * « reset » connexion réinitialisée après son ouverture.
 */
export type ConnectionStatus = "pending" | "connected" | "refused" | "unreachable" | "timeout" | "failed" | "unresolved" | "blocked" | "reset";

export interface ConnectionView {
  readonly id: string;
  readonly deviceId: string;
  readonly protocol: "tcp" | "udp";
  /** Destination demandée : adresse IPv4 ou nom d'hôte (forme canonique). */
  readonly destination: string;
  /** Adresse visée : la destination, ou l'adresse obtenue par DNS (null avant la résolution). */
  readonly address: string | null;
  readonly port: number;
  /** Port éphémère du client (0 avant la première émission). */
  readonly localPort: number;
  /** Résolution du nom (null quand la destination est une adresse). */
  readonly resolution: DnsLookupStatus | null;
  readonly status: ConnectionStatus;
  readonly done: boolean;
  /** SYN ou demandes UDP émis. */
  readonly attempts: number;
  /** Temps entre la dernière émission et la réponse (connexion établie ou réponse reçue). */
  readonly rtt: SimTime | null;
  /** Adresse qui a refusé ou signalé l'erreur ICMP. */
  readonly from: string | null;
  readonly errorType: IcmpError["type"] | null;
  readonly errorCode: number | null;
  readonly failure: PingFailure | null;
  /** TCP : fermeture (FIN, FIN,ACK, ACK) achevée après la connexion. */
  readonly closed: boolean;
  /** Requête web (v20) : hôte, chemin, HTTPS ; null pour un simple test de connexion. */
  readonly request: { readonly host: string; readonly path: string; readonly encrypted: boolean } | null;
  /** Réponse reçue (statut, fichier, taille, blocage) ; null tant qu'aucune réponse n'est arrivée. */
  readonly response: Omit<HttpResponse, "kind" | "type"> | null;
}

/** État d'une socket d'un PC (netstat) : écoute, ouverture, connexion établie ou fermeture. */
export type SocketState = "listen" | "syn-sent" | "syn-received" | "established" | "fin-wait" | "last-ack";

export interface SocketView {
  readonly protocol: "tcp" | "udp";
  readonly localPort: number;
  readonly remoteAddress: string | null;
  readonly remotePort: number | null;
  /** null pour un port UDP en écoute (UDP n'a pas de connexion). */
  readonly state: SocketState | null;
}

/**
 * Session du pare-feu (suivi de connexions) : états TCP simplifiés d'après
 * netfilter, « unreplied »/« replied » pour UDP, « active » pour l'écho ICMP.
 */
export type FirewallSessionState = "syn-sent" | "syn-recv" | "established" | "fin-wait" | "last-ack" | "time-wait" | "close" | "unreplied" | "replied" | "active";

export interface FirewallSessionView {
  readonly id: number;
  readonly protocol: "tcp" | "udp" | "icmp";
  readonly source: string;
  /** Port source (TCP, UDP) ou identifiant de l'écho (ICMP). */
  readonly sourcePort: number;
  readonly destination: string;
  readonly destinationPort: number;
  /** Flux après traduction (NAT source, NAT de destination) ; identique sans NAT. */
  readonly natSource: string;
  readonly natSourcePort: number;
  readonly natDestination: string;
  readonly natDestinationPort: number;
  readonly fromZone: FirewallZone;
  readonly toZone: FirewallZone;
  readonly policyId: number;
  readonly state: FirewallSessionState;
  readonly packets: number;
  readonly expiresAt: SimTime;
  /** Pare-feu logique de la session (« root » sans pare-feu logique). */
  readonly domain: string;
}

export interface FirewallLogView {
  readonly time: SimTime;
  /** Trafic (décision de politique) ou blocage par un profil de sécurité, avec son détail (catégorie, application, signature, fichier). */
  readonly event: "traffic" | "isolation" | BlockReason;
  readonly detail: string | null;
  /** 0 : refus implicite (aucune politique ne correspond). */
  readonly policyId: number;
  readonly action: FirewallAction;
  readonly protocol: "tcp" | "udp" | "icmp";
  readonly source: string;
  readonly destination: string;
  /** Port de destination (TCP, UDP) ; null pour ICMP. */
  readonly port: number | null;
  readonly fromZone: FirewallZone | null;
  readonly toZone: FirewallZone | null;
  /** Pare-feu logique d'entrée. */
  readonly domain: string;
}

export interface FirewallView {
  /** Politiques dans l'ordre d'évaluation, avec le nombre de flux qu'elles ont décidés. */
  readonly policies: ReadonlyArray<{ readonly id: number; readonly name: string; readonly enabled: boolean; readonly action: FirewallAction; readonly hits: number }>;
  readonly implicitHits: number;
  readonly sessions: readonly FirewallSessionView[];
  /** Journal du trafic (100 dernières entrées) : politiques journalisées et refus implicite. */
  readonly log: readonly FirewallLogView[];
  /** Horloge simulée du pare-feu à l'instant du relevé (horaires des politiques). */
  readonly wallClock: { readonly day: WeekDay; readonly minutes: number };
  /** Tunnels IPsec : état de la négociation, SPI, compteurs de paquets, contrôle de vivacité. */
  readonly tunnels: ReadonlyArray<{
    readonly name: string;
    readonly interface: string;
    readonly peer: string;
    readonly localNetworks: readonly string[];
    readonly remoteNetworks: readonly string[];
    readonly initiator: boolean;
    readonly status: "down" | "connecting" | "up" | "failed";
    readonly reason: "auth" | "selectors" | "no-tunnel" | "no-address" | "dpd" | null;
    readonly inboundSpi: number | null;
    readonly outboundSpi: number | null;
    readonly packetsOut: number;
    readonly packetsIn: number;
    readonly dpdMisses: number;
  }>;
  /** Pare-feux logiques (vide sans configuration) : interfaces et sessions de chacun, racine comprise. */
  readonly domains: ReadonlyArray<{ readonly name: string; readonly interfaces: readonly string[]; readonly sessions: number }>;
  /** Haute disponibilité : rôle, priorités, pair vu par ses battements, adresses virtuelles. */
  readonly ha: {
    readonly group: number;
    readonly role: "init" | "active" | "passive";
    readonly priority: number;
    readonly effectivePriority: number;
    readonly peer: { readonly priority: number; readonly role: "init" | "active" | "passive"; readonly lastSeen: SimTime } | null;
    readonly virtualAddresses: ReadonlyArray<{ readonly interface: string; readonly address: string; readonly mac: string }>;
    readonly syncedSessions: number;
  } | null;
  /** Postes connectés par l'accès distant : adresse attribuée, adresse publique du poste, SPI, compteurs. */
  readonly remoteClients: ReadonlyArray<{
    readonly address: string;
    readonly peer: string;
    readonly inboundSpi: number;
    readonly outboundSpi: number | null;
    readonly packetsOut: number;
    readonly packetsIn: number;
    readonly dpdMisses: number;
  }>;
  /** SD-WAN : membre actif (null : aucun en service) et état de chaque membre selon ses sondes. */
  readonly sdwan: {
    readonly active: string | null;
    readonly target: string | null;
    readonly members: ReadonlyArray<{ readonly interface: string; readonly gateway: string; readonly priority: number; readonly state: "up" | "down"; readonly failures: number; readonly successes: number; readonly lastRtt: SimTime | null }>;
  } | null;
}

/** Entrée de la table RIP : réseau local (annoncé), route apprise valide, ou en cours de suppression. */
export interface RipRouteView {
  readonly destination: string;
  readonly prefixLength: number;
  readonly nextHop: string | null;
  readonly portId: string;
  readonly metric: number;
  readonly state: "local" | "valid" | "deleting";
  /** Expiration sans nouvelle annonce (route apprise valide). */
  readonly expiresAt: SimTime | null;
  /** Suppression définitive (route inaccessible, métrique 16). */
  readonly garbageAt: SimTime | null;
}

/** RIP d'un routeur : interfaces participantes, table RIP et prochaine annonce périodique. */
export interface RipView {
  readonly interfaces: ReadonlyArray<{ readonly portId: string; readonly mode: "active" | "passive"; readonly up: boolean }>;
  readonly routes: readonly RipRouteView[];
  readonly nextUpdateAt: SimTime;
}

/** États d'une interface OSPF (RFC 2328 §9.1) ; « passive » : réseau décrit, sans paquet OSPF. */
export type OspfInterfaceStateView = "down" | "passive" | "waiting" | "dr-other" | "backup" | "dr";
/** États d'un voisin OSPF (RFC 2328 §10.1), état Down exclu (voisin retiré). */
export type OspfNeighborStateView = "init" | "2-way" | "exstart" | "exchange" | "loading" | "full";

export interface OspfNeighborView {
  readonly routerId: string;
  readonly address: string;
  readonly priority: number;
  readonly state: OspfNeighborStateView;
  /** Rôle déclaré sur ce réseau d'après l'élection du routeur. */
  readonly role: "dr" | "bdr" | "other";
  /** Voisin perdu sans nouveau Hello avant cet instant. */
  readonly deadAt: SimTime;
  /** LSA encore demandés (état Loading). */
  readonly requests: number;
}

export interface OspfInterfaceView {
  readonly portId: string;
  readonly mode: "active" | "passive";
  readonly cost: number;
  readonly priority: number;
  /** Zone de l'interface (« 0.0.0.0 » : dorsale). */
  readonly area: string;
  readonly state: OspfInterfaceStateView;
  /** DR et BDR élus : identifiant de routeur (null : aucun). */
  readonly dr: string | null;
  readonly bdr: string | null;
  readonly neighbors: readonly OspfNeighborView[];
}

export interface OspfLsaView {
  /** Zone de la base qui contient ce LSA. */
  readonly area: string;
  readonly lsaType: "router" | "network" | "summary";
  readonly lsId: string;
  readonly advertisingRouter: string;
  /** Numéro de séquence non signé (0x80000001 pour la première instance). */
  readonly sequence: number;
  readonly age: number;
  /** LSA routeur : liens décrits ; vide pour un LSA réseau. */
  readonly links: ReadonlyArray<{ readonly type: "transit" | "stub"; readonly linkId: string; readonly linkData: string; readonly metric: number }>;
  /** LSA routeur : bit B (routeur de bordure). */
  readonly abr: boolean;
  /** LSA réseau ou résumé : masque ; null pour un LSA routeur. */
  readonly mask: string | null;
  /** LSA de résumé : coût annoncé ; null sinon. */
  readonly metric: number | null;
  readonly attachedRouters: readonly string[];
}

/** OSPF d'un routeur : identifiant, interfaces et voisins, bases d'états des liens par zone (triées par type, identifiant, annonceur). */
export interface OspfView {
  readonly routerId: string;
  /** Routeur de bordure : relié à plusieurs zones. */
  readonly abr: boolean;
  /** Zones configurées sur ses interfaces, dans l'ordre. */
  readonly areas: readonly string[];
  readonly interfaces: readonly OspfInterfaceView[];
  readonly lsdb: readonly OspfLsaView[];
  readonly nextHelloAt: SimTime;
}

/** États d'un routeur VRRP (RFC 5798 §6.4) : initialisation (interface hors service), secours, maître. */
export type VrrpStateView = "initialize" | "backup" | "master";

export interface VrrpGroupView {
  readonly portId: string;
  readonly vrid: number;
  readonly address: string;
  readonly virtualMac: MacAddress;
  /** Priorité effective : 255 pour le propriétaire de l'adresse virtuelle. */
  readonly priority: number;
  readonly owner: boolean;
  readonly preempt: boolean;
  readonly state: VrrpStateView;
  /** Adresse principale du maître connu (lui-même s'il est maître) ; null avant la première annonce. */
  readonly master: string | null;
  /** Secours : bascule si aucune annonce n'arrive avant cet instant. */
  readonly downAt: SimTime | null;
  /** Maître : prochaine annonce. */
  readonly nextAdvertAt: SimTime | null;
}

/** États d'une session BGP (RFC 4271 §8.2.2). */
export type BgpPeerStateView = "idle" | "connect" | "active" | "opensent" | "openconfirm" | "established";

export interface BgpPeerView {
  readonly address: string;
  readonly remoteAs: number;
  readonly state: BgpPeerStateView;
  /** Ce routeur ouvre la connexion TCP (adresse locale la plus grande) ; l'autre l'attend. */
  readonly initiator: boolean;
  readonly localAddress: string | null;
  /** Identifiant BGP annoncé par le voisin dans son OPEN. */
  readonly peerId: string | null;
  /** Réseaux reçus et conservés (boucles d'AS exclues). */
  readonly received: number;
  readonly holdExpiresAt: SimTime | null;
  readonly nextKeepaliveAt: SimTime | null;
}

/** Chemin connu vers un réseau : local (from null) ou reçu d'un voisin ; best : retenu. */
export interface BgpRouteView {
  readonly network: string;
  readonly asPath: readonly number[];
  readonly nextHop: string | null;
  readonly from: string | null;
  readonly best: boolean;
}

export interface BgpView {
  readonly as: number;
  readonly routerId: string;
  readonly peers: readonly BgpPeerView[];
  /** Tous les chemins connus, triés par réseau, le meilleur d'abord. */
  readonly table: readonly BgpRouteView[];
}

/** Catégorie de trafic d'un client sans fil : catégorie web du site, ou service (v29). */
export type TrafficClass = WebCategory | "dns" | "dhcp" | "icmp" | "other";

export interface TrafficView {
  readonly category: TrafficClass;
  readonly bytes: number;
}

/** Portail captif : sans portail, conditions à accepter, conditions acceptées. */
export type WifiPortalState = "none" | "pending" | "accepted";

/** Cause d'un échec ou d'une fin d'association. */
export type WifiReason = "not-found" | "passphrase" | "credentials" | "timeout" | "controller" | "client" | "ap-lost";

/** Cause d'un équipement alimenté par PoE resté sans courant. */
export type PoeReason = "no-link" | "link-down" | "no-pse" | "pse-off" | "port-disabled" | "poe-off" | "port-power" | "pairs" | "four-pairs" | "budget";

export interface PoeUplinkView {
  readonly portId: string;
  readonly source: { readonly deviceId: string; readonly portId: string };
  readonly demandW: number;
}

/** Événement du journal du contrôleur. */
export type ControllerEventKind = "online" | "offline" | "unclaimed" | "config" | "update-ordered" | "updated";

export type PoeView =
  | {
      /** Source PoE : budget, puissance réservée, ports qui alimentent un équipement ou dont le PoE est coupé. */
      readonly role: "pse";
      readonly budgetW: number;
      readonly usedW: number;
      readonly uplinks?: readonly PoeUplinkView[];
      readonly ports: ReadonlyArray<{
        readonly portId: string;
        readonly poe: boolean;
        readonly deviceId: string | null;
        readonly powerW: number;
        readonly status: "powered" | "denied" | "off";
      }>;
    }
  | {
      /** Équipement alimenté : état, puissance de sa classe, source et cause d'un refus. */
      readonly role: "pd";
      readonly powered: boolean;
      readonly demandW: number;
      readonly source: { readonly deviceId: string; readonly portId: string } | null;
      readonly reason: PoeReason | null;
    };

export interface WifiClientView {
  readonly status: "idle" | "associating" | "associated" | "failed" | "disconnected";
  readonly ssid: string | null;
  readonly apId: string | null;
  readonly apName: string | null;
  /** BSSID : MAC du SSID sur le point d'accès (associé uniquement). */
  readonly bssid: MacAddress | null;
  readonly security: SsidSecurity | null;
  readonly vlan: number | null;
  readonly identity: string | null;
  readonly portal: WifiPortalState;
  readonly reason: WifiReason | null;
  /** Politique de groupe du SSID (associé uniquement) et sa limite de débit. */
  readonly policy: string | null;
  readonly rateLimitMbps: number | null;
}

export interface AccessPointView {
  /** SSID appliqués (reçus du contrôleur), dans l'ordre de leurs ports internes. */
  readonly ssids: ReadonlyArray<{
    readonly name: string;
    readonly security: SsidSecurity;
    readonly vlan: number;
    readonly captivePortal: boolean;
    readonly portId: string;
    readonly bssid: MacAddress;
    readonly clients: number;
  }>;
  /** Clients associés, triés par MAC. */
  readonly clients: ReadonlyArray<{
    readonly deviceId: string;
    readonly deviceName: string;
    readonly mac: MacAddress;
    readonly address: string | null;
    readonly ssid: string;
    readonly identity: string | null;
    readonly portal: WifiPortalState;
    readonly since: SimTime;
    readonly policy: string | null;
    readonly rateLimitMbps: number | null;
    /** Octets échangés par catégorie, du plus gros volume au plus petit. */
    readonly traffic: readonly TrafficView[];
  }>;
}

/**
 * Tonalité entendue par un poste analogique décroché (v40) : aucune, invitation à numéroter,
 * retour d'appel, occupation, numéro non attribué (tonalité d'information spéciale puis message),
 * conversation.
 */
export type PhoneTone = "none" | "dial" | "ringback" | "busy" | "unobtainable" | "conversation";

/**
 * Absence de service d'un poste : motif établi au démarrage, câble du chemin coupé pendant la simulation,
 * ou téléphone IP non enregistré auprès de son IPBX (v41).
 */
export type PhoneServiceView = PhoneServiceReason | "line-down" | "not-registered";

/** Enregistrement d'un téléphone IP (v41) : en cours, enregistré, échoué (et pourquoi), ou sans compte SIP. */
export type SipRegistrationView = "none" | "registering" | "registered" | "failed";
export type SipFailureView = "not-found" | "timeout" | "no-address" | "no-route" | "no-power";

/** Ligne de l'IPBX (v41) : extension, contact enregistré, état de son appel. */
export interface PbxExtensionView {
  readonly extension: string;
  /** Adresse enregistrée (REGISTER accepté), ou null. */
  readonly contact: string | null;
  readonly state: "idle" | "calling" | "ringing" | "call";
  readonly peer: string | null;
}

/** Poste analogique (v40) : crochet, tonalité, sonnerie, ligne du central et correspondant. */
export interface PhoneView {
  readonly hook: "on" | "off";
  readonly tone: PhoneTone;
  readonly ringing: boolean;
  /** Ligne du central jointe et son numéro (null : aucune). */
  readonly exchangeId: string | null;
  readonly linePortId: string | null;
  readonly number: string | null;
  readonly service: PhoneServiceView | null;
  /** Ligne coupée par le formateur : distance de la coupure et équipement depuis lequel elle est mesurée. */
  readonly cut: { readonly positionM: number | null; readonly fromName: string } | null;
  /** Correspondant d'un appel en cours (sonnerie ou conversation) : poste (null s'il n'est pas joignable) et numéro. */
  readonly peer: { readonly deviceId: string | null; readonly number: string } | null;
  /** Dernier numéro composé. */
  readonly dialed: string | null;
  /**
   * Qualité du dernier flux de voix reçu (v42) : paquets émis par le correspondant et reçus, pertes, retard réseau
   * moyen et gigue mesurés par le simulateur, score simulé (modèle E simplifié) ; null avant tout flux.
   */
  readonly quality: {
    readonly sent: number;
    readonly received: number;
    readonly lossPercent: number;
    readonly delayMs: number;
    readonly jitterMs: number;
    readonly r: number;
    readonly mos: number;
  } | null;
  /** Téléphone IP (v41) : compte, état de l'enregistrement et cause d'un échec ; null pour un poste analogique. */
  readonly sip: {
    readonly server: string;
    readonly extension: string;
    readonly registration: SipRegistrationView;
    readonly failure: SipFailureView | null;
  } | null;
}

/** État d'une ligne du central : libre, décrochée, qui appelle, qui sonne, en conversation. */
export type ExchangeLineState = "idle" | "off-hook" | "calling" | "ringing" | "call";

/** Central téléphonique (v40) : ses lignes (numérotées ou raccordées), avec leur état. */
export interface ExchangeView {
  readonly lines: ReadonlyArray<{
    readonly portId: string;
    readonly number: string | null;
    readonly phoneId: string | null;
    readonly state: ExchangeLineState;
    /** Numéro du correspondant pendant un appel. */
    readonly peerNumber: string | null;
  }>;
}

export interface DeviceView {
  readonly linkAggregation?: readonly {
    group: number;
    capacityMbps: number;
    members: readonly { portId: string; status: "active" | "down" | "suspended" }[];
  }[];
  readonly ipv6?: {
    readonly interfaces: readonly { portId: string; up: boolean; addresses: readonly { address: string; prefixLength: number }[] }[];
    readonly neighbors: readonly { portId: string; address: string; mac: string }[];
    readonly routes: readonly import("./ipv6-lan.js").Ipv6RuntimeRoute[];
    readonly ospfv3?: {
      readonly processId: number;
      readonly routerId: string | null;
      readonly database: readonly import("./ospfv3.js").Ospfv3DatabaseRow[];
      readonly interfaces: readonly { portId: string; area: number; up: boolean }[];
      readonly neighbors: readonly { routerId: string; portId: string; address: string; area: number }[];
    };
  };
  /** Poste analogique (v40) ; null ailleurs. */
  readonly phone: PhoneView | null;
  /** Central téléphonique (v40) ; null ailleurs. */
  readonly exchange: ExchangeView | null;
  /** IPBX (v41) : extensions, contacts et appels ; null ailleurs. */
  readonly pbx: { readonly extensions: readonly PbxExtensionView[] } | null;
  /** Modules insérés par emplacement (v38), après remplacements à chaud éventuels. */
  readonly modules: Readonly<Record<string, ModuleId>>;
  readonly bay?: CampusBay;
  readonly deviceId: string;
  readonly name: string;
  readonly kind: DeviceKind;
  readonly interfaces: readonly InterfaceView[];
  /** Table MAC (switch uniquement), triée par VLAN puis adresse. */
  readonly macTable: readonly MacEntryView[];
  /** Cache ARP (PC et routeur), trié par port puis adresse. */
  readonly arpCache: readonly ArpEntryView[];
  readonly pendingArp: readonly PendingArpView[];
  /** Table de routage (PC et routeur), routes inactives comprises. */
  readonly routes: readonly RouteView[];
  /** Spanning Tree (switch uniquement). */
  readonly stp: StpView | null;
  readonly lldp?: readonly LldpNeighborView[];
  /** Client DHCP (PC en adressage automatique). */
  readonly dhcpClient: DhcpClientView | null;
  /** Serveur DHCP (routeur ayant au moins une plage). */
  readonly dhcpServer: DhcpServerView | null;
  /** Service DNS (routeur dont le service est activé). */
  readonly dnsServer: DnsServerView | null;
  /** RIP (routeur ayant au moins une interface RIP). */
  readonly rip: RipView | null;
  /** OSPF (routeur ayant au moins une interface OSPF adressée). */
  readonly ospf: OspfView | null;
  /** VRRP (routeur ayant au moins un groupe). */
  readonly vrrp: readonly VrrpGroupView[] | null;
  /** BGP (routeur où BGP est activé). */
  readonly bgp: BgpView | null;
  /** Applications de test (PC) : ports en écoute puis connexions, triés ; vide ailleurs. */
  readonly sockets: readonly SocketView[];
  /** Pare-feu (NG-100). */
  readonly firewall: FirewallView | null;
  /** Équipement géré : état de sa gestion par le Cloud Manager (null ailleurs). */
  readonly managed: {
    readonly serial: string;
    readonly status: "off" | "rebooting" | "no-address" | "contacting" | "unclaimed" | "adopted" | "lost";
    /** Micrologiciel installé, et mise à jour en cours (téléchargement ou redémarrage, fin prévue). */
    readonly firmware: string;
    readonly update: { readonly version: string; readonly phase: "download" | "reboot"; readonly until: SimTime } | null;
    readonly controller: string | null;
    readonly site: string | null;
    readonly appliedVersion: string | null;
    readonly lastContact: SimTime | null;
    readonly missed: number;
  } | null;
  /** Contrôleur du Cloud Manager : équipements vus par lui (null ailleurs). */
  readonly controller: {
    readonly organization: string;
    readonly devices: ReadonlyArray<{
      readonly serial: string;
      readonly status: "online" | "offline";
      readonly claimed: boolean;
      readonly site: string | null;
      readonly model: string | null;
      readonly lastSeen: SimTime;
      readonly publicAddress: string;
      readonly managementAddress: string | null;
      readonly reportedVersion: string | null;
      readonly expectedVersion: string | null;
      /** Micrologiciel annoncé au dernier rendez-vous, et version cible de son modèle. */
      readonly firmware: string | null;
      readonly targetFirmware: string | null;
      /** Ports actifs au dernier rendez-vous (null : jamais rapporté). */
      readonly portsUp: readonly string[] | null;
    }>;
    /** Alertes actives : équipements hors ligne, depuis quand. */
    readonly alerts: ReadonlyArray<{ readonly serial: string; readonly kind: "offline"; readonly since: SimTime }>;
    /** Journal des événements du contrôleur, dans l'ordre chronologique (200 au plus). */
    readonly events: ReadonlyArray<{ readonly time: SimTime; readonly serial: string; readonly kind: ControllerEventKind; readonly detail: string | null }>;
    /** Clients sans fil rapportés par les points d'accès à leur dernier rendez-vous, triés par point d'accès puis MAC. */
    readonly clients: ReadonlyArray<{
      readonly serial: string;
      readonly mac: MacAddress;
      readonly address: string | null;
      readonly ssid: string;
      readonly identity: string | null;
      readonly portal: WifiPortalState;
      readonly traffic: readonly TrafficView[];
    }>;
  } | null;
  /** PoE (v28) : source (switch géré) ou équipement alimenté (point d'accès) ; null ailleurs. */
  readonly poe: PoeView | null;
  /** Poste sans fil : son association (null : poste sans interface sans fil). */
  readonly wifi: WifiClientView | null;
  /** Point d'accès : SSID diffusés et clients associés (null ailleurs). */
  readonly accessPoint: AccessPointView | null;
  /** Client VPN d'accès distant d'un PC (null : jamais connecté). */
  readonly vpnClient: {
    readonly gateway: string;
    readonly status: "connecting" | "up" | "failed" | "down";
    readonly reason: "auth" | "selectors" | "no-tunnel" | "no-address" | "dpd" | "local" | null;
    readonly address: string | null;
    readonly networks: readonly string[];
    readonly inboundSpi: number | null;
    readonly outboundSpi: number | null;
    readonly packetsOut: number;
    readonly packetsIn: number;
    readonly dpdMisses: number;
  } | null;
}

export type PingFailure = "no-address" | "no-route" | "host-unreachable" | "queue-full";
export type PingStatus = "pending" | "reply" | "timeout" | "error" | "failed";

export interface PingAttemptView {
  readonly sequence: number;
  readonly status: PingStatus;
  readonly sentAt: SimTime;
  /** Aller-retour mesuré en temps simulé (réponse reçue uniquement). */
  readonly rtt: SimTime | null;
  readonly ttl: number | null;
  /** Adresse qui a répondu ou signalé l'erreur. */
  readonly from: string | null;
  readonly errorType: IcmpError["type"] | null;
  readonly errorCode: number | null;
  readonly failure: PingFailure | null;
}

export interface PingView {
  readonly mode?: "traceroute";
  readonly id: string;
  readonly deviceId: string;
  /** Destination demandée : adresse IPv4 ou nom d'hôte (forme canonique). */
  readonly destination: string;
  /** Adresse visée : la destination, ou l'adresse obtenue par DNS (null avant la résolution). */
  readonly address: string | null;
  /** Résolution du nom (null quand la destination est une adresse). */
  readonly resolution: DnsLookupStatus | null;
  readonly count: number;
  readonly identifier: number;
  readonly done: boolean;
  readonly attempts: readonly PingAttemptView[];
}

export function tracerouteOutcome(view: PingView): "reached" | "unreachable" | "limit" | null {
  if (view.mode !== "traceroute" || !view.done) return null;
  const last = view.attempts.at(-1);
  if (last?.status === "reply") return "reached";
  if (last?.status === "failed" || (last?.status === "error" && (last.errorType !== "time-exceeded" || last.errorCode !== 0))) return "unreachable";
  return "limit";
}

export interface LinkView {
  readonly linkId: string;
  /** Câble intact (faux après une coupure). */
  readonly up: boolean;
  /** Couche physique établie au démarrage (v34) : état, débit, croisement (voyants des ports). */
  readonly phy: PhyLink;
}

export type SimulationStatus = "ready" | "interrupted";

export interface SimulationSnapshot {
  readonly time: SimTime;
  readonly status: SimulationStatus;
  readonly diagnostic: Diagnostic | null;
  readonly processedEvents: number;
  readonly pendingEvents: number;
  /** Vrai tant que des échanges restent à calculer (hors simples temporisations d'expiration). */
  readonly activity: boolean;
  readonly devices: readonly DeviceView[];
  readonly pings: readonly PingView[];
  readonly lookups: readonly DnsLookupView[];
  readonly connections: readonly ConnectionView[];
  readonly links: readonly LinkView[];
}

/** Changements depuis le dernier relevé : seuls les éléments modifiés sont transmis. */
export interface SimulationChanges {
  readonly devices: readonly DeviceView[];
  readonly pings: readonly PingView[];
  readonly lookups: readonly DnsLookupView[];
  readonly connections: readonly ConnectionView[];
  readonly links: readonly LinkView[];
}
