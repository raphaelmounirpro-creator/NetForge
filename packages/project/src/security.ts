/**
 * Profils de sécurité simulés du pare-feu (v20) : métadonnées pédagogiques,
 * documentées dans docs/protocols/pare-feu.md. Aucune base réelle : les sites
 * sont fictifs (domaine réservé « .example », RFC 2606 §2), les signatures IPS
 * aussi ; seuls les noms du fichier de test antivirus sont ceux de l'EICAR.
 */

export const WEB_CATEGORIES = ["news", "finance", "games", "entertainment", "social", "malicious", "unclassified"] as const;
export type WebCategory = (typeof WEB_CATEGORIES)[number];

export const APPLICATIONS = ["web", "messaging", "video", "cloud-storage", "online-games"] as const;
export type Application = (typeof APPLICATIONS)[number];

/** Sites fictifs connus : catégorie web et application reconnue (un sous-domaine hérite du domaine). */
export const SIMULATED_SITES: Readonly<Record<string, { readonly category: WebCategory; readonly application: Application }>> = {
  "actu.example": { category: "news", application: "web" },
  "banque.example": { category: "finance", application: "web" },
  "jeu.example": { category: "games", application: "online-games" },
  "video.example": { category: "entertainment", application: "video" },
  "social.example": { category: "social", application: "messaging" },
  "stockage.example": { category: "unclassified", application: "cloud-storage" },
  "danger.example": { category: "malicious", application: "web" },
};

/** Catégorie et application d'un nom d'hôte (ou d'une adresse) : site connu, sinon « non classé » et navigation web. */
export function siteOf(host: string): { readonly category: WebCategory; readonly application: Application; readonly known: boolean } {
  const name = host.toLowerCase();
  const domain = Object.keys(SIMULATED_SITES).find((item) => name === item || name.endsWith(`.${item}`));
  const site = domain === undefined ? undefined : SIMULATED_SITES[domain];
  return site ? { ...site, known: true } : { category: "unclassified", application: "web", known: false };
}

/** Signatures IPS fictives : un motif cherché dans le chemin demandé (casse ignorée). */
export const IPS_SIGNATURES = [
  { id: "NF-1001", kind: "traversal", pattern: "../" },
  { id: "NF-1002", kind: "script", pattern: "<script" },
  { id: "NF-1003", kind: "sql", pattern: "union select" },
] as const;
export type IpsSignature = (typeof IPS_SIGNATURES)[number];

export function ipsMatch(path: string): IpsSignature | null {
  const lower = decodeURIComponentSafe(path).toLowerCase();
  return IPS_SIGNATURES.find((signature) => lower.includes(signature.pattern)) ?? null;
}

function decodeURIComponentSafe(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Fichier de test antivirus : noms publiés par l'EICAR (eicar.org, consulté le 2026-11-14). */
export const ANTIVIRUS_TEST_FILES = ["eicar.com", "eicar.com.txt", "eicar.com.zip", "eicar.com-2.zip"] as const;

export function isAntivirusTestFile(file: string | null): boolean {
  return file !== null && (ANTIVIRUS_TEST_FILES as readonly string[]).includes(file.toLowerCase());
}

export interface WebUrl {
  readonly scheme: "http" | "https";
  readonly host: string;
  readonly port: number;
  readonly path: string;
}

/**
 * URL d'une requête web simulée : « http:// » ou « https:// », hôte (nom ou
 * adresse IPv4), port facultatif, chemin (« / » par défaut) ; null sinon.
 */
export function parseWebUrl(text: string): WebUrl | null {
  const match = /^(https?):\/\/([A-Za-z0-9.-]+)(?::([1-9]\d{0,4}))?(\/[^\s]*)?$/.exec(text.trim());
  if (!match) return null;
  const scheme = match[1] === "https" ? "https" : "http";
  const port = match[3] === undefined ? (scheme === "https" ? 443 : 80) : Number(match[3]);
  if (port > 65535) return null;
  const path = match[4] ?? "/";
  if (path.length > 200) return null;
  return { scheme, host: (match[2] ?? "").toLowerCase(), port, path };
}

/** Fichier demandé : dernier segment du chemin, « index.html » pour un répertoire. */
export function requestedFile(path: string): string {
  const withoutQuery = path.split("?")[0] ?? path;
  const last = withoutQuery.split("/").at(-1) ?? "";
  return last === "" ? "index.html" : last;
}
