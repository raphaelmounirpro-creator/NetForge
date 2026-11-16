import type { NfgDocument } from "./schema.js";
import type { Switchport } from "./vlan.js";

/**
 * Cloud Manager simulé (v26) : organisation, sites et inventaire des
 * équipements gérés, revendiqués par numéro de série. Fonctions pures
 * partagées par le format, la console et le moteur. Aucun texte : codes et
 * paramètres seulement.
 */

/** Interface de gestion intégrée d'un équipement géré (non câblable, reliée à sa commutation). */
export const MANAGEMENT_INTERFACE = "mgmt";

/** Numéro de série d'un équipement géré NetForge : « NFS- » puis deux groupes de 4 chiffres hexadécimaux. */
export const CLOUD_SERIAL_PATTERN = /^NFS-[0-9A-F]{4}-[0-9A-F]{4}$/;

/** Nom de site : lettre initiale, puis lettres, chiffres, « _ », « . » ou « - » (32 caractères au plus). */
export const CLOUD_SITE_PATTERN = /^[A-Za-z][A-Za-z0-9_.-]{0,31}$/;

export const CLOUD_LIMITS = { organizationLength: 64, sites: 16, inventory: 64, ssidsPerSite: 4, users: 32, policies: 8, operators: 16, templates: 8 } as const;

/** VPN intersites automatique (v33) : réseaux annoncés par site, au plus. */
export const SITE_VPN_NETWORKS = 8;

/** Nom du tunnel créé automatiquement vers un autre site. */
export function autoVpnTunnelName(site: string): string {
  return `AUTO-${site}`.slice(0, 32);
}

/** Carte schématique des sites (v32) : coordonnées entières de 0 à 100, sans fond de carte. */
export const SITE_MAP_MAX = 100;

/**
 * SSID effectifs d'un site : ceux de son modèle de configuration s'il est lié
 * à un modèle (v32), sinon les siens.
 */
export function siteSsids<S>(
  cloud: { readonly sites: ReadonlyArray<{ readonly name: string; readonly template: string | null; readonly ssids: readonly S[] }>; readonly templates: ReadonlyArray<{ readonly name: string; readonly ssids: readonly S[] }> },
  siteName: string,
): readonly S[] {
  const site = cloud.sites.find((item) => item.name === siteName);
  if (!site) return [];
  const template = site.template === null ? undefined : cloud.templates.find((item) => item.name === site.template);
  return template ? template.ssids : site.ssids;
}

/** Rôles des opérateurs du Cloud Manager du projet (v31) : pédagogiques, sans lien avec les comptes NetForge. */
export const CLOUD_ROLES = ["admin", "read-only"] as const;
export type CloudRole = (typeof CLOUD_ROLES)[number];

export function isCloudRole(value: string): value is CloudRole {
  return (CLOUD_ROLES as readonly string[]).includes(value);
}

/**
 * L'opérateur peut-il modifier le Cloud Manager ? Sans opérateur déclaré,
 * tout le monde administre ; sinon seul un administrateur déclaré le peut.
 */
export function cloudCanEdit(cloud: { readonly operators: ReadonlyArray<{ readonly name: string; readonly role: CloudRole }> } | null, operator: string | null): boolean {
  if (!cloud || cloud.operators.length === 0) return true;
  return cloud.operators.some((item) => item.name === operator && item.role === "admin");
}

/** Politique de groupe (v29) : nom comme un site ; limite de débit par client, en Mb/s. */
export const CLOUD_POLICY_PATTERN = CLOUD_SITE_PATTERN;
export const POLICY_RATE_MIN = 1;
export const POLICY_RATE_MAX = 1000;

/** SSID : 1 à 32 lettres, chiffres, « _ », « . » ou « - » (sans espace, pour la console). */
export const SSID_PATTERN = /^[A-Za-z0-9_.-]{1,32}$/;
/** Sécurités d'un SSID : ouvert, WPA2 ou WPA3 personnel (phrase), WPA2 Entreprise (802.1X, comptes du Cloud Manager). */
export const SSID_SECURITIES = ["open", "wpa2-psk", "wpa3-sae", "wpa2-enterprise"] as const;
export type SsidSecurity = (typeof SSID_SECURITIES)[number];
/** Phrase d'un SSID personnel : 8 à 63 caractères imprimables (règle NetForge alignée sur l'usage WPA). */
export const PASSPHRASE_PATTERN = /^[\x20-\x7E]{8,63}$/;
/** Identité 802.1X pédagogique : lettre initiale, puis lettres, chiffres, « _ », « . », « - » ou « @ ». */
export const IDENTITY_PATTERN = /^[A-Za-z][A-Za-z0-9_.@-]{0,63}$/;
/** Mot de passe 802.1X pédagogique : 1 à 64 caractères imprimables, sans espace. */
export const USER_PASSWORD_PATTERN = /^[\x21-\x7E]{1,64}$/;

export function isSsidSecurity(value: string): value is SsidSecurity {
  return (SSID_SECURITIES as readonly string[]).includes(value);
}

/**
 * Empreinte d'un mot de passe 802.1X pédagogique (FNV-1a 32 bits) : le point
 * d'accès transmet l'empreinte au contrôleur, jamais le mot de passe. Ce
 * n'est pas une protection réelle (un vrai réseau utilise EAP et RADIUS).
 */
export function credentialDigest(identity: string, password: string): string {
  let hash = 0x811c9dc5;
  for (const char of `${identity}\u0000${password}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** Canal de gestion simulé : port UDP fictif de la plage dynamique (un vrai service utiliserait un tunnel chiffré). */
export const CLOUD_PORT = 49_998;
/** Rendez-vous des équipements gérés avec le contrôleur toutes les 10 s ; perte constatée après 3 rendez-vous sans réponse (valeurs NetForge). */
export const CLOUD_CHECKIN_SECONDS = 10;
export const CLOUD_MISSED_CHECKINS = 3;

export type CloudConfig = NonNullable<NfgDocument["cloud"]>;
export type CloudInventoryEntry = CloudConfig["inventory"][number];

export function formatCloudSerial(index: number): string {
  const hex = index.toString(16).toUpperCase().padStart(8, "0");
  return `NFS-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

/** Plus petit numéro de série géré libre (NFS-0000-0001, puis suivants). */
export function nextCloudSerial(used: Iterable<string>): string {
  const taken = new Set(used);
  let index = 1;
  while (taken.has(formatCloudSerial(index))) index += 1;
  return formatCloudSerial(index);
}

/** Numéro de série saisi (casse et espaces tolérés), ou null s'il n'a pas le format NetForge. */
export function normalizeCloudSerial(text: string): string | null {
  const serial = text.trim().toUpperCase();
  return CLOUD_SERIAL_PATTERN.test(serial) ? serial : null;
}

export function isCloudSiteName(value: string): boolean {
  return CLOUD_SITE_PATTERN.test(value);
}

/** Écriture stable d'une valeur JSON (clés triées) : base de l'empreinte de configuration. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value !== null && typeof value === "object") {
    return `{${Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

/**
 * Version de configuration d'un équipement revendiqué : empreinte FNV-1a
 * 32 bits (8 chiffres hexadécimaux) du site et des ports. Deux configurations
 * identiques ont la même version ; l'équipement compare la sienne à celle du
 * contrôleur pour savoir s'il doit appliquer la nouvelle.
 */
export function cloudConfigVersion(entry: {
  readonly site: string;
  readonly ports: Readonly<Record<string, Switchport>>;
  readonly disabledPorts?: readonly string[];
  readonly poeOff?: readonly string[];
  readonly ssids?: unknown;
}): string {
  let hash = 0x811c9dc5;
  for (const char of stable({ site: entry.site, ports: entry.ports, disabledPorts: entry.disabledPorts ?? [], poeOff: entry.poeOff ?? [], ssids: entry.ssids ?? [] })) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
