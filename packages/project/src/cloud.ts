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

export const CLOUD_LIMITS = { organizationLength: 64, sites: 16, inventory: 64 } as const;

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
export function cloudConfigVersion(entry: { readonly site: string; readonly ports: Readonly<Record<string, Switchport>> }): string {
  let hash = 0x811c9dc5;
  for (const char of stable({ site: entry.site, ports: entry.ports })) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
