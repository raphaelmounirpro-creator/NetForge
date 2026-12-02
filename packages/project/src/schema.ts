import { z } from "zod";
import { APP_PORT_MAX, APP_PORT_MIN, APP_PROTOCOLS, compareListening, MAX_LISTENING_PORTS } from "./apps.js";
import { FIREWALL_ACTIONS, FIREWALL_LIMITS, FIREWALL_NAME_PATTERN, FIREWALL_ZONES, INTERFACE_ZONES, MINUTES_PER_DAY, VPN_KEY_PATTERN, WEEK_DAYS } from "./firewall.js";
import { APPLICATIONS, WEB_CATEGORIES } from "./security.js";
import { CAMPUS_BAYS, CATALOG_VERSION, DEVICE_MODEL_IDS, POE_SUPPLIES } from "./catalog.js";
import { DHCP_LEASE_MAX, DHCP_LEASE_MIN } from "./dhcp.js";
import { DNS_MAX_RECORDS, normalizeDnsName } from "./dns.js";
import { BGP_AS_MAX, BGP_AS_MIN, BGP_MAX_NEIGHBORS, BGP_MAX_NETWORKS } from "./bgp.js";
import { OSPF_COST_MAX, OSPF_COST_MIN, OSPF_MODES, OSPF_PRIORITY_MAX, parseOspfArea } from "./ospf.js";
import { SITE_MAP_MAX, SITE_VPN_NETWORKS, CLOUD_LIMITS, CLOUD_ROLES, CLOUD_POLICY_PATTERN, CLOUD_SERIAL_PATTERN, CLOUD_SITE_PATTERN, IDENTITY_PATTERN, PASSPHRASE_PATTERN, POLICY_RATE_MAX, POLICY_RATE_MIN, SSID_PATTERN, SSID_SECURITIES, USER_PASSWORD_PATTERN } from "./cloud.js";
import { normalizeServices, ONU_ID_MAX, PON_MAX_AUTHORIZATIONS, PON_RATE_MAX_KBPS, PON_SERIAL_PATTERN, PON_SERVICES } from "./pon.js";
import { RIP_MODES } from "./rip.js";
import { isIpv4Address } from "./ipv4.js";
import { isIpv6LinkLocal, isIpv6Unicast, parseIpv6 } from "./ipv6.js";
import { STP_PRIORITY_MAX, STP_PRIORITY_STEP } from "./stp.js";
import { VLAN_MAX, VLAN_MIN } from "./vlan.js";
import { VRID_MAX, VRID_MIN, VRRP_PRIORITY_MAX, VRRP_PRIORITY_MIN } from "./vrrp.js";
import { PHYSICAL_LIMITS, PLACE_KINDS, PLACE_NAME_PATTERN } from "./physical.js";
import { MODULE_IDS } from "./modules.js";
import { LINE_MAX_SECTION_M } from "./dsl.js";
import { compareExtensions, PHONE_NUMBER_PATTERN, SIP_EXTENSION_PATTERN, SIP_MAX_EXTENSIONS } from "./telephony.js";

/**
 * Format d'échange .nfg.json, version 16 (v2 : routes statiques ; v3 : annotations ;
 * v4 : fibres optiques et pannes ; v5 : VLAN — ports de switch et sous-interfaces —,
 * STP par switch ; v6 : DHCP — plages des routeurs, adressage automatique des postes ;
 * v7 : DNS ; v8 : RIP ; v9 : OSPF en zone unique ; v10 : VRRP ; v11 : zones OSPF ; v12 : BGP ; v13 : catalogue 3 — XGS-PON —, numéros de série
 * des ONT et ONT autorisés par port d'OLT ; v14 : profils de service des OLT et
 * services souscrits par ONT ; v15 : position d'une coupure ou d'une courbure le
 * long de sa fibre ; v16 : implantation des équipements — rue, immeuble, logement).
 *
 * Contient uniquement les données persistantes du projet : métadonnées,
 * topologie, configurations et disposition. Jamais d'état d'exécution
 * (caches ARP/MAC, paquets en transit), de session ni de secret.
 */
export const NFG_FORMAT = "netforge-project";
export const CURRENT_SCHEMA_VERSION = 64;

/** Limites appliquées à tout document externe (import, stockage local). */
export const LIMITS = {
  maxImportBytes: 5 * 1024 * 1024,
  maxJsonDepth: 16,
  maxJsonNodes: 200_000,
  maxDevices: 500,
  maxLinks: 1000,
  maxProjectNameLength: 80,
  maxDescriptionLength: 2000,
  maxCoordinate: 1_000_000,
  maxStaticRoutes: 64,
  maxAnnotations: 200,
  maxAnnotationLength: 280,
  /** Rue, immeuble ou logement d'une implantation (v16). */
  maxLocationLength: 80,
  maxFaults: 100,
  /** Longueur d'une fibre, en mètres. */
  minFiberLength: 0.1,
  maxFiberLength: 100_000,
  /** Étiquette d'un câble ou d'un port (v36) : texte court, sans caractère de contrôle. */
  maxLabelLength: 24,
  /** Longueur d'un câble cuivre, en mètres (v34) : au-delà de 100 m, le lien sort des conditions des débits Ethernet. */
  minCopperLength: 0.5,
  maxCopperLength: 300,
  /** Perte supplémentaire d'une panne, en dB. */
  minFaultLoss: 0.1,
  maxFaultLoss: 30,
} as const;

// Les noms réservés des objets JavaScript sont exclus : ces identifiants
// servent de clés d'objet (configurations, disposition).
export const idSchema = z
  .string()
  .regex(/^(?!(?:__proto__|constructor|prototype)$)[A-Za-z0-9_-]{1,64}$/, "identifiant invalide");

/** Nom d'équipement : utilisable plus tard dans la CLI et les explications. */
export const DEVICE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;
const deviceNameSchema = z.string().regex(DEVICE_NAME_PATTERN, "nom d'équipement invalide");

const portIdSchema = z.string().regex(/^[a-z]{1,8}\d{0,3}$/, "identifiant de port invalide");
/** Interface : port physique, ou sous-interface « port.vlan » d'un routeur (v6). */
const interfaceIdSchema = z.string().regex(/^[a-z]{1,8}\d{0,3}(?:\.\d{1,4})?$/, "identifiant d'interface invalide");
const ipv4AddressSchema = z.string().refine(isIpv4Address, "adresse IPv4 invalide");
export const arpBindingsSchema = z.array(z.string().refine((rule) => {
  const match = /^([1-9][0-9]{0,3})\/([0-9.]+)=([0-9a-f]{2}(?::[0-9a-f]{2}){5})$/.exec(rule);
  return match !== null && Number(match[1]) <= 4094 && isIpv4Address(match[2] ?? "");
}, "association ARP invalide")).max(64);
const ponSerialSchema = z.string().regex(PON_SERIAL_PATTERN, "numéro de série PON invalide");
const cloudSerialSchema = z.string().regex(CLOUD_SERIAL_PATTERN, "numéro de série d'équipement géré invalide");
/** Débits d'un service en kbit/s (v14). */
const ponRateSchema = z.strictObject({ guaranteedKbps: z.int().min(0).max(PON_RATE_MAX_KBPS), maxKbps: z.int().min(1).max(PON_RATE_MAX_KBPS) });
const ponServicesSchema = z
  .array(z.enum(PON_SERVICES))
  .max(PON_SERVICES.length)
  .refine((services) => normalizeServices(services).join() === services.join(), "services triés sans doublon");

export const ipv4InterfaceSchema = z.strictObject({
  address: ipv4AddressSchema,
  prefixLength: z.int().min(0).max(32),
});

const interfaceConfigSchema = z.strictObject({
  ipv4: ipv4InterfaceSchema.nullable(),
  /** Adressage automatique par DHCP (PC, v6) : adresse, masque et passerelle obtenus pendant la simulation. */
  dhcp: z.boolean(),
});

/** Plage d'un serveur DHCP de routeur (v6), rattachée à l'interface qui reçoit les demandes. */
const dhcpPoolSchema = z.strictObject({
  start: ipv4AddressSchema,
  end: ipv4AddressSchema,
  gateway: ipv4AddressSchema,
  leaseSeconds: z.int().min(DHCP_LEASE_MIN).max(DHCP_LEASE_MAX),
});

const ipv6PortIdSchema = z.union([portIdSchema, z.string().regex(/^vlan[1-9][0-9]{0,3}$/)]);
const vlanIdSchema = z.int().min(VLAN_MIN).max(VLAN_MAX);

/** Port de switch (v5) : accès dans un VLAN, ou trunk 802.1Q (VLAN natif sans étiquette, VLAN autorisés). */
export const switchportSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("access"), vlan: vlanIdSchema }),
  z.strictObject({
    mode: z.literal("trunk"),
    nativeVlan: vlanIdSchema,
    allowedVlans: z.union([
      z.literal("all"),
      z
        .array(vlanIdSchema)
        .min(1)
        .max(VLAN_MAX)
        .refine((vlans) => vlans.every((vlan, index) => index === 0 || vlan > (vlans[index - 1] ?? 0)), "liste triée sans doublon"),
    ]),
  }),
]);

/** Route statique d'un routeur : réseau de destination et prochain saut. */
export const staticRouteSchema = z.strictObject({
  /** Adresse du réseau de destination (bits d'hôte à zéro). */
  destination: ipv4AddressSchema,
  prefixLength: z.int().min(0).max(32),
  nextHop: ipv4AddressSchema,
});

const firewallName = z.string().regex(FIREWALL_NAME_PATTERN, "nom d'objet invalide");
const firewallGroupSchema = z.strictObject({ name: firewallName, members: z.array(firewallName).min(1).max(FIREWALL_LIMITS.groupMembers) });
const zoneListSchema = z.array(z.enum(FIREWALL_ZONES)).min(1).max(FIREWALL_ZONES.length);
const objectListSchema = z.array(firewallName).min(1).max(FIREWALL_LIMITS.policyItems);
const tunnelNetworkSchema = z.strictObject({ address: ipv4AddressSchema, prefixLength: z.int().min(0).max(32) });

/** Pare-feu NG-100 (v18) : zones, accès d'administration, objets et politiques ordonnées. */
const firewallSchema = z.strictObject({
  zones: z.partialRecord(portIdSchema, z.enum(INTERFACE_ZONES)),
  adminPing: z.array(portIdSchema).max(16),
  addresses: z.array(z.strictObject({ name: firewallName, address: ipv4AddressSchema, prefixLength: z.int().min(0).max(32) })).max(FIREWALL_LIMITS.addresses),
  addressGroups: z.array(firewallGroupSchema).max(FIREWALL_LIMITS.addressGroups),
  services: z
    .array(z.strictObject({ name: firewallName, protocol: z.enum(["tcp", "udp"]), from: z.int().min(APP_PORT_MIN).max(APP_PORT_MAX), to: z.int().min(APP_PORT_MIN).max(APP_PORT_MAX) }))
    .max(FIREWALL_LIMITS.services),
  serviceGroups: z.array(firewallGroupSchema).max(FIREWALL_LIMITS.serviceGroups),
  policies: z
    .array(
      z.strictObject({
        id: z.int().min(1).max(FIREWALL_LIMITS.policyIdMax),
        name: z.string().max(FIREWALL_LIMITS.policyNameLength),
        enabled: z.boolean(),
        from: zoneListSchema,
        to: zoneListSchema,
        sources: objectListSchema,
        destinations: objectListSchema,
        services: objectListSchema,
        action: z.enum(FIREWALL_ACTIONS),
        log: z.boolean(),
        /** NAT source (v19) : « interface » (adresse de l'interface de sortie) ou nom d'une plage ; null sans traduction. */
        sourceNat: firewallName.nullable(),
        /** Horaire (v19) : la politique ne s'applique que pendant cette plage ; null : toujours. */
        schedule: firewallName.nullable(),
        /** Profil de sécurité (v20) appliqué aux flux acceptés ; null : aucune inspection. */
        profile: firewallName.nullable(),
      }),
    )
    .max(FIREWALL_LIMITS.policies),
  /** Plages d'adresses du NAT source (v19). */
  pools: z.array(z.strictObject({ name: firewallName, start: ipv4AddressSchema, end: ipv4AddressSchema })).max(FIREWALL_LIMITS.pools),
  /**
   * Adresses virtuelles (NAT de destination, v19) : un flux reçu sur l'interface
   * vers l'adresse externe (et le port, s'il est précisé) est redirigé vers l'adresse interne.
   */
  virtualIps: z
    .array(
      z.strictObject({
        name: firewallName,
        interface: portIdSchema,
        external: ipv4AddressSchema,
        mapped: ipv4AddressSchema,
        protocol: z.enum(["tcp", "udp"]).nullable(),
        externalPort: z.int().min(APP_PORT_MIN).max(APP_PORT_MAX).nullable(),
        mappedPort: z.int().min(APP_PORT_MIN).max(APP_PORT_MAX).nullable(),
      }),
    )
    .max(FIREWALL_LIMITS.virtualIps),
  /** Horaires (v19) : jours et plage « début inclus, fin exclue » en minutes depuis minuit. */
  schedules: z
    .array(z.strictObject({ name: firewallName, days: z.array(z.enum(WEEK_DAYS)).min(1).max(7), start: z.int().min(0).max(MINUTES_PER_DAY - 1), end: z.int().min(1).max(MINUTES_PER_DAY) }))
    .max(FIREWALL_LIMITS.schedules),
  /** Horloge simulée (v19) : jour et heure du pare-feu au démarrage de la simulation. */
  clock: z.strictObject({ day: z.enum(WEEK_DAYS), minutes: z.int().min(0).max(MINUTES_PER_DAY - 1) }),
  /**
   * Profils de sécurité simulés (v20) : catégories web et applications bloquées,
   * IPS à signatures fictives, antivirus (fichier de test), inspection TLS pédagogique.
   */
  profiles: z
    .array(
      z.strictObject({
        name: firewallName,
        categories: z.array(z.enum(WEB_CATEGORIES)).max(WEB_CATEGORIES.length),
        applications: z.array(z.enum(APPLICATIONS)).max(APPLICATIONS.length),
        ips: z.boolean(),
        antivirus: z.boolean(),
        tlsInspection: z.boolean(),
      }),
    )
    .max(FIREWALL_LIMITS.profiles),
  /**
   * SD-WAN (v21) : membres (interface, passerelle, priorité : la plus petite
   * préférée) ; sondes ICMP vers la cible (null : la passerelle de chaque
   * membre) ; seuils d'échecs et de réussites consécutifs. null : pas de SD-WAN.
   */
  sdwan: z
    .strictObject({
      members: z
        .array(z.strictObject({ interface: portIdSchema, gateway: ipv4AddressSchema, priority: z.int().min(1).max(100) }))
        .min(1)
        .max(FIREWALL_LIMITS.sdwanMembers),
      target: ipv4AddressSchema.nullable(),
      intervalSeconds: z.int().min(1).max(60),
      failures: z.int().min(1).max(10),
      recoveries: z.int().min(1).max(10),
    })
    .nullable(),
  /**
   * Tunnels IPsec site à site (v22, pédagogiques) : interface de sortie,
   * adresse du pair, réseaux protégés des deux côtés, identifiant de clé
   * simulé (comparé à la négociation, jamais une clé ni un secret).
   */
  tunnels: z
    .array(
      z.strictObject({
        name: firewallName,
        interface: portIdSchema,
        peer: ipv4AddressSchema,
        localNetworks: z.array(tunnelNetworkSchema).min(1).max(FIREWALL_LIMITS.tunnelNetworks),
        remoteNetworks: z.array(tunnelNetworkSchema).min(1).max(FIREWALL_LIMITS.tunnelNetworks),
        keyId: z.string().regex(VPN_KEY_PATTERN),
      }),
    )
    .max(FIREWALL_LIMITS.tunnels),
  /**
   * Accès distant IPsec (v23, pédagogique) : interface d'écoute, plage
   * d'adresses attribuées aux postes, réseaux accessibles, identifiant de
   * clé simulé. null : pas d'accès distant.
   */
  remoteAccess: z
    .strictObject({
      interface: portIdSchema,
      poolStart: ipv4AddressSchema,
      poolEnd: ipv4AddressSchema,
      networks: z.array(tunnelNetworkSchema).min(1).max(FIREWALL_LIMITS.tunnelNetworks),
      keyId: z.string().regex(VPN_KEY_PATTERN),
    })
    .nullable(),
  /**
   * Haute disponibilité actif/passif (v24, pédagogique) : groupe, priorité
   * (la plus haute est active), interface des battements, interfaces
   * surveillées (une interface tombée ramène la priorité à 0), adresses
   * virtuelles tenues par le membre actif. null : pas de HA.
   */
  ha: z
    .strictObject({
      group: z.int().min(1).max(255),
      priority: z.int().min(1).max(255),
      heartbeat: portIdSchema,
      monitored: z.array(portIdSchema).max(FIREWALL_LIMITS.haMonitored),
      virtualAddresses: z.array(z.strictObject({ interface: portIdSchema, address: ipv4AddressSchema })).max(FIREWALL_LIMITS.haVirtualAddresses),
    })
    .nullable(),
  /**
   * Pare-feux logiques (v25) : interfaces de chacun ; une interface non
   * attribuée appartient au pare-feu logique racine. Le trafic ne passe
   * jamais d'un pare-feu logique à un autre.
   */
  domains: z.array(z.strictObject({ name: firewallName, interfaces: z.array(portIdSchema).min(1).max(16) })).max(FIREWALL_LIMITS.domains),
});

const deviceConfigSchema = z.strictObject({
  /** Configuration par interface (port ou sous-interface) ; une interface absente n'est pas configurée. */
  interfaces: z.record(interfaceIdSchema, interfaceConfigSchema),
  /** IPv6 statique et activation link-local (v53). */
  ipv6Interfaces: z.record(ipv6PortIdSchema, z.strictObject({
    global: z.strictObject({ address: z.string().max(45).refine((text) => isIpv6Unicast(text) && !isIpv6LinkLocal(text)), prefixLength: z.int().min(1).max(128) }).nullable(),
    linkLocal: z.string().max(45).refine(isIpv6LinkLocal).nullable(),
    slaac: z.literal(true).optional(),
    advertise: z.literal(true).optional(),
    dhcpClient: z.literal(true).optional(),
    dhcpPool: z.strictObject({
      start: z.string().max(45).refine((value) => isIpv6Unicast(value) && !isIpv6LinkLocal(value)),
      end: z.string().max(45).refine((value) => isIpv6Unicast(value) && !isIpv6LinkLocal(value)),
      leaseSeconds: z.int().min(DHCP_LEASE_MIN).max(DHCP_LEASE_MAX),
    }).optional(),
  })).optional(),
  ipv6Forwarding: z.literal(true).optional(),
  ospfv3: z.strictObject({
    processId: z.int().min(1).max(65535),
    routerId: ipv4AddressSchema.nullable(),
    ipv6Unicast: z.boolean(),
    areas: z.record(ipv6PortIdSchema, z.int().min(0).max(0xffffffff)),
  }).optional(),
  ipv6Routes: z.array(z.strictObject({
    destination: z.string().max(45).refine((text) => parseIpv6(text) !== null),
    prefixLength: z.int().min(0).max(128),
    nextHop: z.string().max(45).refine(isIpv6Unicast),
    outPort: ipv6PortIdSchema.optional(),
  })).max(LIMITS.maxStaticRoutes).optional(),
  /** Passerelle par défaut (PC uniquement). */
  defaultGateway: ipv4AddressSchema.nullable(),
  /** Routes statiques (routeurs uniquement), dans l'ordre de saisie. */
  staticRoutes: z.array(staticRouteSchema).max(LIMITS.maxStaticRoutes),
  /** Ports de switch (switches uniquement) ; un port absent est en accès dans le VLAN 1. */
  switchports: z.record(portIdSchema, switchportSchema),
  linkAggregation: z.record(portIdSchema, z.int().min(1).max(64)).optional(),
  macLimits: z.record(portIdSchema, z.int().min(1).max(64)).optional(),
  dhcpTrustedPorts: z.array(portIdSchema).max(64).optional(),
  lldp: z.literal(true).optional(),
  arpBindings: arpBindingsSchema.optional(),
  /** Spanning Tree (switches uniquement), en mode classique ou rapide. */
  stp: z
    .strictObject({
      enabled: z.boolean(),
      rapid: z.literal(true).optional(),
      priority: z
        .int()
        .min(0)
        .max(STP_PRIORITY_MAX)
        .refine((priority) => priority % STP_PRIORITY_STEP === 0, "multiple de 4096"),
    })
    .nullable(),
  /** Serveur DHCP (routeurs uniquement) : une plage par interface ; vide sans serveur. */
  dhcpPools: z.record(interfaceIdSchema, dhcpPoolSchema),
  dhcpRelays: z.record(interfaceIdSchema, ipv4AddressSchema).optional(),
  dhcpRelayPools: z.record(ipv4AddressSchema, dhcpPoolSchema.extend({ prefixLength: z.int().min(1).max(30) })).optional(),
  /** Résolveur (PC uniquement) : serveur DNS saisi manuellement, y compris en adressage automatique. */
  dnsServer: ipv4AddressSchema.nullable(),
  /** Service DNS (routeurs uniquement) : null désactivé ; sinon enregistrements A par nom canonique. */
  dnsRecords: z
    .record(
      z.string().refine((name) => normalizeDnsName(name) === name, "nom DNS canonique"),
      ipv4AddressSchema,
    )
    .refine((records) => Object.keys(records).length <= DNS_MAX_RECORDS, "trop d'enregistrements")
    .nullable(),
  /** RIP version 2 (routeurs uniquement) : mode de chaque interface participante ; vide sans RIP. */
  ripInterfaces: z.record(interfaceIdSchema, z.enum(RIP_MODES)),
  /** OSPF version 2, zone 0 (routeurs uniquement) : mode, coût et priorité de chaque interface participante ; vide sans OSPF. */
  ospfInterfaces: z.record(
    interfaceIdSchema,
    z.strictObject({
      mode: z.enum(OSPF_MODES),
      cost: z.int().min(OSPF_COST_MIN).max(OSPF_COST_MAX),
      priority: z.int().min(0).max(OSPF_PRIORITY_MAX),
      /** Zone (v11), en notation pointée canonique ; « 0.0.0.0 » : dorsale. */
      area: z.string().refine((area) => parseOspfArea(area) === area, "zone OSPF en notation pointée"),
    }),
  ),
  /** VRRP version 3 (routeurs uniquement) : un groupe par interface (VRID, adresse virtuelle, priorité, préemption) ; vide sans VRRP. */
  vrrpGroups: z.record(
    interfaceIdSchema,
    z.strictObject({
      vrid: z.int().min(VRID_MIN).max(VRID_MAX),
      address: ipv4AddressSchema,
      priority: z.int().min(VRRP_PRIORITY_MIN).max(VRRP_PRIORITY_MAX),
      preempt: z.boolean(),
    }),
  ),
  /** BGP-4 (routeurs uniquement, v12) : AS, voisins externes et réseaux annoncés ; null sans BGP. */
  bgp: z
    .strictObject({
      as: z.int().min(BGP_AS_MIN).max(BGP_AS_MAX),
      neighbors: z.array(z.strictObject({ address: ipv4AddressSchema, remoteAs: z.int().min(BGP_AS_MIN).max(BGP_AS_MAX) })).max(BGP_MAX_NEIGHBORS),
      networks: z.array(z.strictObject({ address: ipv4AddressSchema, prefixLength: z.int().min(0).max(32) })).max(BGP_MAX_NETWORKS),
    })
    .nullable(),
  /**
   * ONT autorisés par port d'OLT (OLT uniquement, v13) : numéro de série et
   * identifiant d'ONU attribué à l'activation ; vide ailleurs.
   */
  ponAuthorizations: z.record(
    portIdSchema,
    z.array(z.strictObject({ serial: ponSerialSchema, onuId: z.int().min(0).max(ONU_ID_MAX["xgs-pon"]), services: ponServicesSchema })).max(PON_MAX_AUTHORIZATIONS),
  ),
  /**
   * Profils de service d'un OLT (v14) : VLAN, débits descendant et montant
   * (montant null pour l'IPTV) ; vide ailleurs ou sans service.
   */
  ponServices: z.partialRecord(z.enum(PON_SERVICES), z.strictObject({ vlan: vlanIdSchema, downstream: ponRateSchema, upstream: ponRateSchema.nullable() })),
  /** Numéro de série d'un ONT (v13) ; null pour les autres équipements. */
  /** Numéro de série d'usine : ONT (format PON) ou équipement géré par le Cloud Manager (v26). */
  serialNumber: z.union([ponSerialSchema, cloudSerialSchema]).nullable(),
  /** Ports TCP et UDP en écoute d'un PC serveur (v17), dans l'ordre canonique, sans doublon ; vide ailleurs. */
  listeningPorts: z
    .array(z.strictObject({ protocol: z.enum(APP_PROTOCOLS), port: z.int().min(APP_PORT_MIN).max(APP_PORT_MAX) }))
    .max(MAX_LISTENING_PORTS)
    .refine((ports) => ports.every((item, index) => index === 0 || compareListening(ports[index - 1] ?? item, item) < 0), "ordre canonique sans doublon"),
  /** Pare-feu (NG-100 uniquement, v18) ; null pour les autres équipements. */
  firewall: firewallSchema.nullable(),
  /**
   * Numéros des lignes d'abonnés d'un central téléphonique (v40), par port : dix chiffres sans
   * séparateur, d'une tranche réservée à la fiction (validation) ; vide ailleurs.
   */
  lineNumbers: z.record(portIdSchema, z.string().regex(PHONE_NUMBER_PATTERN, "numéro à dix chiffres")),
  /** Compte SIP d'un téléphone IP (v41) : adresse de l'IPBX et extension ; null ailleurs. */
  sip: z.strictObject({ server: ipv4AddressSchema, extension: z.string().regex(SIP_EXTENSION_PATTERN, "extension") }).nullable(),
  /** Extensions d'un IPBX (v41), en ordre croissant, sans doublon ; vide ailleurs. */
  pbxExtensions: z
    .array(z.string().regex(SIP_EXTENSION_PATTERN, "extension"))
    .max(SIP_MAX_EXTENSIONS)
    .refine((list) => list.every((item, index) => index === 0 || compareExtensions(list[index - 1] ?? item, item) < 0), "ordre croissant sans doublon"),
  /**
   * Priorité à la voix (v42) : file d'émission prioritaire stricte pour les paquets marqués DSCP EF, sur tous les
   * ports de l'équipement (switch, routeur, pare-feu, modem, DSLAM) ; faux ailleurs.
   */
  voicePriority: z.boolean(),
});

const locationPart = z.string().trim().min(1).max(LIMITS.maxLocationLength).nullable();

/** Étiquette (v36) : 1 à 24 caractères imprimables, sans espace en tête ni en fin. */
export const LABEL_PATTERN = /^[^\p{Cc}\s](?:[^\p{Cc}]*[^\p{Cc}\s])?$/u;
const labelSchema = z.string().max(LIMITS.maxLabelLength).regex(LABEL_PATTERN, "étiquette invalide");
const placeNameSchema = z.string().max(PHYSICAL_LIMITS.maxNameLength).regex(PLACE_NAME_PATTERN, "nom de lieu invalide");

const deviceSchema = z.strictObject({
  id: idSchema,
  model: z.enum(DEVICE_MODEL_IDS),
  name: deviceNameSchema,
  /**
   * Implantation (v16) : rue, immeuble et logement ou étage, renseignés
   * librement ; null si rien n'est renseigné. Purement descriptive : sans
   * effet sur le réseau.
   */
  location: z
    .strictObject({ street: locationPart, building: locationPart, unit: locationPart })
    .refine((location) => location.street !== null || location.building !== null || location.unit !== null, "implantation vide")
    .nullable(),
  /** Étiquettes des ports (v36), par identifiant de port : repérage de l'installation, sans effet sur le réseau. */
  portLabels: z.record(portIdSchema, labelSchema),
  /** Modules insérés (v38), par emplacement : SFP cuivre ou optique. */
  modules: z.record(portIdSchema, z.enum(MODULE_IDS)),
  bay: z.enum(CAMPUS_BAYS).optional(),
  poeSupply: z.enum(POE_SUPPLIES).optional(),
});

const endpointSchema = z.strictObject({
  deviceId: idSchema,
  portId: portIdSchema,
});

/** Fibres monomodes (G.652.D, G.657.A2) et multimodes OM1 à OM4 (v38, liens Ethernet optiques seulement). */
export const FIBER_TYPES = ["G.652.D", "G.657.A2", "OM1", "OM2", "OM3", "OM4"] as const;
export const FIBER_CABLES = ["distribution", "short"] as const;

/**
 * Propriétés d'une fibre (lien entre deux ports fibre) : longueur en mètres,
 * type de fibre et catégorie du câble : « distribution » (câble de transport
 * ou de distribution) ou « short » (câble court : jarretière, câble intérieur,
 * câble de raccordement d'abonné). null pour un câble cuivre.
 */
const fiberSchema = z.strictObject({
  length: z.number().min(LIMITS.minFiberLength).max(LIMITS.maxFiberLength),
  type: z.enum(FIBER_TYPES),
  cable: z.enum(FIBER_CABLES),
});

/** Catégories de câble à paires torsadées (ISO/IEC 11801 classes D, E, EA, F, FA). */
export const COPPER_CATEGORIES = ["5e", "6", "6A", "7", "7A"] as const;
/** Blindage : écran global (U sans, F feuillard, S tresse) / blindage des paires (UTP sans, FTP feuillard). */
export const COPPER_SHIELDINGS = ["U/UTP", "F/UTP", "U/FTP", "S/FTP"] as const;
/** Brochage d'une extrémité : deux extrémités identiques font un câble droit, différentes un câble croisé. */
export const COPPER_WIRINGS = ["T568A", "T568B"] as const;

/**
 * Propriétés d'un câble cuivre (v34) : catégorie, blindage, brochage de chaque
 * extrémité (dans l'ordre des extrémités du lien) et longueur réelle en mètres,
 * indépendante de la position des symboles. null pour une fibre.
 */
const copperSchema = z.strictObject({
  category: z.enum(COPPER_CATEGORIES),
  shielding: z.enum(COPPER_SHIELDINGS),
  ends: z.tuple([z.enum(COPPER_WIRINGS), z.enum(COPPER_WIRINGS)]),
  length: z.number().min(LIMITS.minCopperLength).max(LIMITS.maxCopperLength),
});

const linkSchema = z.strictObject({
  id: idSchema,
  endpoints: z.tuple([endpointSchema, endpointSchema]),
  fiber: fiberSchema.nullable(),
  copper: copperSchema.nullable(),
  serial: z.strictObject({ dce: z.literal([0, 1]), clockBps: z.literal([0, 64000, 128000, 256000, 512000, 1000000, 2000000]) }).optional(),
  docsis: z.strictObject({ allowed: z.boolean(), initialCut: z.boolean() }).optional(),
  /** Étiquette du câble (v36), ou null : repérage de l'installation, sans effet sur le réseau. */
  label: labelSchema.nullable(),
  /**
   * Ligne téléphonique (v39), entre deux prises RJ11 : longueurs de ses tronçons en 4/10 mm et en
   * 6/10 mm (m) ; null pour un autre lien.
   */
  line: z
    .strictObject({ length04: z.number().min(0).max(LINE_MAX_SECTION_M), length06: z.number().min(0).max(LINE_MAX_SECTION_M) })
    .refine((line) => line.length04 + line.length06 > 0, "ligne de longueur nulle")
    .nullable(),
});

/** Pannes optiques (fibre, connecteur, épissure). */
export const OPTICAL_FAULT_KINDS = ["cut", "bend", "dirty-connector", "bad-splice", "polish-mismatch"] as const;
/**
 * Défauts d'un câble cuivre (v35), sur un lien cuivre :
 * - paire ouverte, court-circuit (dans une paire ou avec une autre paire), câble écrasé : à une distance ;
 * - paire inversée, paires croisées, paire dédoublée : au connecteur d'une extrémité.
 */
export const COPPER_FAULT_KINDS = ["pair-open", "pair-short", "pair-reversed", "pairs-crossed", "split-pair", "crushed"] as const;
/** Défaut d'une ligne téléphonique (v39) : paire coupée à une distance du central. */
export const LINE_FAULT_KINDS = ["line-cut"] as const;
export const FAULT_KINDS = [...OPTICAL_FAULT_KINDS, ...COPPER_FAULT_KINDS, ...LINE_FAULT_KINDS] as const;
/** Paires d'un câble à paires torsadées, par couleur (TIA-568 : paire 1 bleue, 2 orange, 3 verte, 4 marron). */
export const COPPER_PAIRS = ["blue", "orange", "green", "brown"] as const;

/**
 * Panne injectée par le formateur : une perte supplémentaire (distincte de la
 * perte nominale du composant), une coupure ou une incompatibilité de
 * raccordement. Visible dans le projet ; masquée pendant un exercice.
 */
const faultSchema = z.strictObject({
  id: idSchema,
  kind: z.enum(FAULT_KINDS),
  target: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("link"), linkId: idSchema }),
    z.strictObject({ kind: z.literal("port"), deviceId: idSchema, portId: portIdSchema }),
  ]),
  /** Perte supplémentaire en dB (courbure, connecteur sale, épissure défectueuse) ; null sinon. */
  extraLoss: z.number().min(LIMITS.minFaultLoss).max(LIMITS.maxFaultLoss).nullable(),
  /**
   * Coupure ou courbure (v15) : distance en mètres depuis la première extrémité
   * du lien, choisie par le formateur ; null si elle n'est pas renseignée
   * (l'OTDR ne la localise alors qu'à la section de fibre près). Défaut cuivre
   * (v35) : obligatoire pour une paire ouverte, un court-circuit ou un écrasement.
   */
  positionM: z.number().min(0).max(LIMITS.maxFiberLength).nullable(),
  /** Défaut cuivre (v35) : paire concernée (null pour une panne optique, une paire dédoublée ou un écrasement). */
  pair: z.enum(COPPER_PAIRS).nullable(),
  /** Seconde paire : court-circuit entre deux paires, paires croisées ; null sinon. */
  otherPair: z.enum(COPPER_PAIRS).nullable(),
  /** Extrémité du lien (0 ou 1) dont le connecteur porte le défaut : paire inversée, paires croisées, paire dédoublée ; null sinon. */
  end: z.union([z.literal(0), z.literal(1)]).nullable(),
});

const coordinateSchema = z.number().min(-LIMITS.maxCoordinate).max(LIMITS.maxCoordinate);

/** SSID d'un site ou d'un modèle de configuration (v27, politique en v29). */
const cloudSsidsSchema = z
  .array(
    z.strictObject({
      name: z.string().regex(SSID_PATTERN),
      security: z.enum(SSID_SECURITIES),
      passphrase: z.string().regex(PASSPHRASE_PATTERN).nullable(),
      vlan: vlanIdSchema,
      captivePortal: z.boolean(),
      /** Politique de groupe appliquée aux clients du SSID (v29), ou null. */
      policy: z.string().regex(CLOUD_POLICY_PATTERN).nullable(),
    }),
  )
  .max(CLOUD_LIMITS.ssidsPerSite);

export const nfgDocumentSchema = z.strictObject({
  format: z.literal(NFG_FORMAT),
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  models: z.strictObject({ catalog: z.literal(CATALOG_VERSION) }),
  metadata: z.strictObject({
    id: idSchema,
    name: z.string().trim().min(1).max(LIMITS.maxProjectNameLength),
    description: z.string().max(LIMITS.maxDescriptionLength),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  }),
  topology: z.strictObject({
    devices: z.array(deviceSchema).max(LIMITS.maxDevices),
    links: z.array(linkSchema).max(LIMITS.maxLinks),
  }),
  configurations: z.record(idSchema, deviceConfigSchema),
  faults: z.array(faultSchema).max(LIMITS.maxFaults),
  /**
   * Vue physique (v37) : lieux imbriqués (ville, bâtiment, étage, local), baies des locaux et
   * placement des équipements (en baie à une unité, ou dans un local). Sans effet sur le réseau.
   */
  physical: z.strictObject({
    places: z
      .array(z.strictObject({ id: idSchema, kind: z.enum(PLACE_KINDS), name: placeNameSchema, parent: idSchema.nullable() }))
      .max(PHYSICAL_LIMITS.maxPlaces),
    racks: z
      .array(z.strictObject({ id: idSchema, name: placeNameSchema, room: idSchema, units: z.number().int().min(1).max(PHYSICAL_LIMITS.maxRackUnits) }))
      .max(PHYSICAL_LIMITS.maxRacks),
    placements: z.record(
      idSchema,
      z.union([z.strictObject({ rack: idSchema, unit: z.number().int().min(1).max(PHYSICAL_LIMITS.maxRackUnits) }), z.strictObject({ room: idSchema })]),
    ),
  }),
  /**
   * Cloud Manager simulé (v26) : organisation, contrôleur (équipement CLOUD-1
   * du réseau), sites, inventaire des équipements revendiqués par numéro de
   * série avec la configuration de leurs ports. null : pas de Cloud Manager.
   */
  cloud: z
    .strictObject({
      organization: z.string().trim().min(1).max(CLOUD_LIMITS.organizationLength),
      controller: idSchema.nullable(),
      sites: z
        .array(
          z.strictObject({
            name: z.string().regex(CLOUD_SITE_PATTERN),
            /** SSID du site (v27) : sécurité, phrase pédagogique (SSID personnels), VLAN, portail captif. */
            ssids: cloudSsidsSchema,
            /** Modèle de configuration dont le site reprend les SSID (v32), ou null. */
            template: z.string().regex(CLOUD_SITE_PATTERN).nullable(),
            /** Position sur la carte schématique des sites (v32), ou null. */
            map: z.strictObject({ x: z.int().min(0).max(SITE_MAP_MAX), y: z.int().min(0).max(SITE_MAP_MAX) }).nullable(),
            /** VPN intersites automatique (v33) : pare-feu du site, son interface WAN et les réseaux du site ; null : hors du maillage. */
            vpn: z.strictObject({ firewall: idSchema, wan: interfaceIdSchema, networks: z.array(tunnelNetworkSchema).min(1).max(SITE_VPN_NETWORKS) }).nullable(),
          }),
        )
        .max(CLOUD_LIMITS.sites),
      /** Modèles de configuration (v32) : SSID partagés par les sites qui y sont liés. */
      templates: z.array(z.strictObject({ name: z.string().regex(CLOUD_SITE_PATTERN), ssids: cloudSsidsSchema })).max(CLOUD_LIMITS.templates),
      /** Politiques de groupe (v29) : catégories web bloquées et limite de débit par client, appliquées par les points d'accès. */
      policies: z
        .array(
          z.strictObject({
            name: z.string().regex(CLOUD_POLICY_PATTERN),
            blockedCategories: z.array(z.enum(WEB_CATEGORIES)).max(WEB_CATEGORIES.length),
            rateLimitMbps: z.int().min(POLICY_RATE_MIN).max(POLICY_RATE_MAX).nullable(),
          }),
        )
        .max(CLOUD_LIMITS.policies),
      /** Micrologiciel cible par modèle géré (v30) : le contrôleur fait mettre à jour les équipements qui en ont un autre. */
      firmware: z.partialRecord(z.enum(DEVICE_MODEL_IDS), z.string().regex(/^\d{1,2}\.\d{1,2}\.\d{1,2}$/)),
      /** Opérateurs du Cloud Manager du projet (v31) : administration ou lecture seule ; aucun = tout le monde administre. */
      operators: z.array(z.strictObject({ name: z.string().regex(IDENTITY_PATTERN), role: z.enum(CLOUD_ROLES) })).max(CLOUD_LIMITS.operators),
      /** Comptes 802.1X pédagogiques (v27), vérifiés par le contrôleur. */
      users: z.array(z.strictObject({ identity: z.string().regex(IDENTITY_PATTERN), password: z.string().regex(USER_PASSWORD_PATTERN) })).max(CLOUD_LIMITS.users),
      inventory: z
        .array(
          z.strictObject({
            serial: cloudSerialSchema,
            site: z.string().regex(CLOUD_SITE_PATTERN),
            ports: z.record(portIdSchema, switchportSchema),
            /** Ports désactivés à distance (v28), appliqués une fois l'équipement adopté. */
            disabledPorts: z.array(portIdSchema).max(64),
            /** Ports dont le PoE est coupé (v28) ; activé par défaut sur une source PoE. */
            poeOff: z.array(portIdSchema).max(64),
          }),
        )
        .max(CLOUD_LIMITS.inventory),
    })
    .nullable(),
  layout: z.strictObject({
    devices: z.record(idSchema, z.strictObject({ x: coordinateSchema, y: coordinateSchema })),
    /** Annotations libres : du texte affiché sur le canevas, sans effet sur le réseau. */
    annotations: z
      .array(
        z.strictObject({
          id: idSchema,
          text: z.string().trim().min(1).max(LIMITS.maxAnnotationLength),
          x: coordinateSchema,
          y: coordinateSchema,
        }),
      )
      .max(LIMITS.maxAnnotations),
  }),
});

export type NfgDocument = z.infer<typeof nfgDocumentSchema>;
export type Device = NfgDocument["topology"]["devices"][number];
export type DeviceLocation = NonNullable<Device["location"]>;
export type Link = NfgDocument["topology"]["links"][number];
export type LinkEndpoint = Link["endpoints"][number];
export type DeviceConfig = NfgDocument["configurations"][string];
export type StaticRoute = DeviceConfig["staticRoutes"][number];
export type Position = NfgDocument["layout"]["devices"][string];
export type Annotation = NfgDocument["layout"]["annotations"][number];
export type Fiber = NonNullable<Link["fiber"]>;
export type FiberType = Fiber["type"];
export type Line = NonNullable<Link["line"]>;
export type Copper = NonNullable<Link["copper"]>;
export type CopperCategory = Copper["category"];
export type CopperShielding = Copper["shielding"];
export type CopperWiring = Copper["ends"][number];
export type Fault = NfgDocument["faults"][number];
export type FaultKind = Fault["kind"];
export type Physical = NfgDocument["physical"];
export type Place = Physical["places"][number];
export type Rack = Physical["racks"][number];
export type Placement = NonNullable<Physical["placements"][string]>;
export type CopperFaultKind = (typeof COPPER_FAULT_KINDS)[number];
export type CopperPair = (typeof COPPER_PAIRS)[number];
export type FaultTarget = Fault["target"];
