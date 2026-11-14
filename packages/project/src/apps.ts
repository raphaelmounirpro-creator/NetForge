/**
 * Applications de test (v17) : un PC serveur écoute des ports TCP ou UDP ;
 * un PC client teste une connexion vers une adresse et un port. Le contenu
 * applicatif n'est pas modélisé : seule l'ouverture de la connexion compte.
 */

export const APP_PROTOCOLS = ["tcp", "udp"] as const;
export type AppProtocol = (typeof APP_PROTOCOLS)[number];

export const APP_PORT_MIN = 1;
export const APP_PORT_MAX = 65535;
export const MAX_LISTENING_PORTS = 16;

export interface ListeningPort {
  readonly protocol: AppProtocol;
  readonly port: number;
}

/**
 * Noms de service du registre de l'IANA (« Service Name and Transport
 * Protocol Port Number Registry », consulté le 2026-11-14), affichés à côté
 * du numéro. Liste courte et pédagogique : un port absent reste utilisable.
 */
export const WELL_KNOWN_SERVICES: Readonly<Record<AppProtocol, Readonly<Record<number, string>>>> = {
  tcp: { 21: "ftp", 22: "ssh", 23: "telnet", 25: "smtp", 53: "domain", 80: "http", 110: "pop3", 143: "imap", 443: "https" },
  udp: { 53: "domain", 123: "ntp", 161: "snmp", 514: "syslog" },
};

export function isAppProtocol(value: string): value is AppProtocol {
  return (APP_PROTOCOLS as readonly string[]).includes(value);
}

export function isAppPort(value: number): boolean {
  return Number.isInteger(value) && value >= APP_PORT_MIN && value <= APP_PORT_MAX;
}

/** Numéro de port saisi en décimal sans zéro initial (1 à 65535), ou null. */
export function parseAppPort(text: string): number | null {
  const trimmed = text.trim();
  if (!/^[1-9]\d{0,4}$/.test(trimmed)) return null;
  const port = Number(trimmed);
  return isAppPort(port) ? port : null;
}

export function serviceName(protocol: AppProtocol, port: number): string | null {
  return WELL_KNOWN_SERVICES[protocol][port] ?? null;
}

/** Ordre canonique des ports en écoute : TCP puis UDP, numéros croissants. */
export function compareListening(a: ListeningPort, b: ListeningPort): number {
  return a.protocol === b.protocol ? a.port - b.port : a.protocol === "tcp" ? -1 : 1;
}
