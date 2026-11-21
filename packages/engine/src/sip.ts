import { SIP_PORT } from "@netforge/project";
import { fromMilliseconds, fromSeconds, type SimTime } from "./time.js";

/**
 * SIP simplifié (v41) : messages, rendu texte et temporisations. Sources :
 * RFC 3261 (rfc-editor.org, consultée le 2026-11-21) et Wikipédia « Session
 * Initiation Protocol », « List of SIP response codes ». Simplifications :
 * docs/protocols/sip.md.
 */

/** Méthodes modélisées (RFC 3261 §7.1). */
export type SipMethod = "REGISTER" | "INVITE" | "ACK" | "BYE" | "CANCEL";

/** Codes de réponse modélisés, avec leur phrase (RFC 3261 §21). */
export const SIP_REASONS = {
  100: "Trying",
  180: "Ringing",
  200: "OK",
  404: "Not Found",
  408: "Request Timeout",
  480: "Temporarily Unavailable",
  486: "Busy Here",
  487: "Request Terminated",
} as const;

export type SipStatus = keyof typeof SIP_REASONS;

/**
 * Message SIP transporté sur UDP : requête (méthode, URI) ou réponse (code),
 * en-têtes utiles (Via, From, To, Call-ID, CSeq, Contact, Expires) et corps
 * SDP éventuel (offre ou réponse audio G.711, sans négociation détaillée).
 */
export interface SipMessage {
  readonly kind: "sip";
  readonly method: SipMethod | null;
  readonly requestUri: string | null;
  readonly status: SipStatus | null;
  /** Émetteur de la transaction : adresse et branche (RFC 3261 §8.1.1.7, préfixe « z9hG4bK »). */
  readonly via: { readonly address: string; readonly branch: string };
  readonly from: { readonly uri: string; readonly tag: string };
  readonly to: { readonly uri: string; readonly tag: string | null };
  readonly callId: string;
  readonly cseq: { readonly sequence: number; readonly method: SipMethod };
  readonly contact: string | null;
  readonly expires: number | null;
  /** Adresse annoncée pour l'audio dans le corps SDP (null : pas de corps). */
  readonly sdpAddress: string | null;
}

/** Port RTP annoncé dans le SDP : celui des exemples de la RFC 3264 (choix NetForge, flux audio en tranche 4). */
export const SIP_RTP_PORT = 49170;

/** T1 : estimation du temps d'aller-retour, 500 ms (RFC 3261 §17.1.1.1) ; T2 : 4 s (§17.1.2.2). */
export const SIP_T1: SimTime = fromMilliseconds(500);
export const SIP_T2: SimTime = fromSeconds(4);
/** Délai d'abandon d'une transaction (temporisations B et F) : 64 × T1 = 32 s. */
export const SIP_TRANSACTION_TIMEOUT: SimTime = 64 * SIP_T1;
/** Durée d'enregistrement demandée (Expires), 3 600 s (valeur par défaut de la RFC 3261 §10.2.1.1). */
export const SIP_REGISTER_EXPIRES = 3600;

/** Corps SDP d'un appel audio G.711 (μ-law, type 0), rendu en texte (RFC 4566) pour en compter les octets. */
export function sdpText(address: string, sessionId: number): string {
  return [
    "v=0",
    `o=- ${String(sessionId)} ${String(sessionId)} IN IP4 ${address}`,
    "s=-",
    `c=IN IP4 ${address}`,
    "t=0 0",
    `m=audio ${String(SIP_RTP_PORT)} RTP/AVP 0`,
    "a=rtpmap:0 PCMU/8000",
    "",
  ].join("\r\n");
}

/** Texte du message tel qu'émis (ligne de départ, en-têtes, ligne vide, corps). */
export function sipText(message: SipMessage): string {
  const body = message.sdpAddress === null ? "" : sdpText(message.sdpAddress, message.cseq.sequence);
  const start =
    message.method !== null
      ? `${message.method} ${message.requestUri ?? ""} SIP/2.0`
      : `SIP/2.0 ${String(message.status ?? 0)} ${message.status === null ? "" : SIP_REASONS[message.status]}`;
  const headers = [
    start,
    `Via: SIP/2.0/UDP ${message.via.address}:${String(SIP_PORT)};branch=${message.via.branch}`,
    "Max-Forwards: 70",
    `From: <${message.from.uri}>;tag=${message.from.tag}`,
    `To: <${message.to.uri}>${message.to.tag === null ? "" : `;tag=${message.to.tag}`}`,
    `Call-ID: ${message.callId}`,
    `CSeq: ${String(message.cseq.sequence)} ${message.cseq.method}`,
    ...(message.contact === null ? [] : [`Contact: <${message.contact}>`]),
    ...(message.expires === null ? [] : [`Expires: ${String(message.expires)}`]),
    ...(body === "" ? [] : ["Content-Type: application/sdp"]),
    `Content-Length: ${String(body.length)}`,
  ];
  return `${headers.join("\r\n")}\r\n\r\n${body}`;
}

/** Octets du message (texte ASCII). */
export function sipBytes(message: SipMessage): number {
  return sipText(message).length;
}

/** Libellé court : méthode, ou code et phrase. */
export function sipLabel(message: SipMessage): string {
  return message.method ?? `${String(message.status ?? 0)} ${message.status === null ? "" : SIP_REASONS[message.status]}`;
}
