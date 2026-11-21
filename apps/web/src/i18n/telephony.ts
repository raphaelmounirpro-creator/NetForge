import type { DeviceView, ExchangeView, PhoneView, TraceCode, TraceParams } from "@netforge/engine";
import { fill, messages } from "./index";
import { meters } from "./dsl";
import { qualityLines } from "./quality";
import type { NameIndex } from "./simulation";

/** Textes de la téléphonie analogique : numéros, états des postes et des lignes, traces et console. */
const p = messages.telephony;
const s = messages.sip;

/** Numéro à dix chiffres écrit par groupes de deux : « 01 99 00 00 02 » ; tout autre numéro tel quel. */
export function formatPhoneNumber(number: string): string {
  return /^\d{10}$/.test(number) ? number.replace(/(\d{2})(?=\d)/g, "$1 ") : number;
}

const isKey = <T extends object>(table: T, value: unknown): value is keyof T => typeof value === "string" && value in table;
const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Valeurs des gabarits « phone.* » et « call.* ». */
export function telephonyValues(code: TraceCode, params: TraceParams, names: NameIndex): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of ["number", "callerNumber"] as const) {
    const value = params[key];
    values[`${key}Text`] = typeof value === "string" && value !== "" ? formatPhoneNumber(value) : p.lineNone;
  }
  const toDevice = typeof params["toDeviceId"] === "string" ? names.device(params["toDeviceId"]) : null;
  values["calleeText"] = toDevice ?? fill(p.calleeLine, { numberText: values["numberText"] ?? "" });
  const reason = params["reason"];
  if (code === "phone.no-dial-tone" && isKey(p.services, reason)) {
    values["reasonText"] = fill(p.services[reason], {
      position: typeof params["positionM"] === "number" ? meters(params["positionM"]) : "",
      fromName: text(params["fromName"]),
      linePortId: text(params["linePortId"]),
      exchangeName: text(params["exchangeName"]),
    });
    values["reasonTechnical"] = p.servicesTechnical[reason];
    if (reason === "not-registered") values["reasonText"] = fill(p.services["not-registered"], { failureText: failureText(params["failure"]) });
  }
  if (code === "call.ringing-no-phone" && isKey(p.deadLines, reason)) values["reasonText"] = fill(p.deadLines[reason], { toDevice: toDevice ?? "" });
  return values;
}

/** Cause d'un enregistrement SIP manqué (null : encore en cours). */
function failureText(failure: unknown): string {
  return isKey(s.failures, failure) ? s.failures[failure] : s.failures.pending;
}

/** Valeurs des gabarits « sip.* » : sens du message, cause d'un échec, réponse reçue. */
export function sipValues(params: TraceParams): Record<string, string> {
  const values: Record<string, string> = {};
  const label = params["method"] ?? params["status"];
  if ((typeof label === "string" || typeof label === "number") && label in s.meanings) values["meaning"] = s.meanings[label as keyof typeof s.meanings];
  if (params["reason"] !== undefined || params["failure"] !== undefined) {
    const failure = params["reason"] ?? params["failure"];
    values["failureText"] = failureText(failure);
    values["failureTechnical"] = isKey(s.failuresTechnical, failure) ? s.failuresTechnical[failure] : "";
  }
  const status = params["status"];
  if (typeof status === "number" && status in s.statuses) values["statusText"] = s.statuses[status as keyof typeof s.statuses];
  // Délai dépassé côté appelant : l'IPBX lui-même n'a pas répondu.
  if (status === 408 && params["reason"] !== null && params["reason"] !== undefined) values["statusText"] = s.localTimeout;
  return values;
}

/** Motif d'absence de service d'un poste, d'après sa vue (coupure du formateur comprise). */
function serviceText(view: PhoneView, exchangeName: string | null): string {
  if (view.service === null) return "";
  if (view.service === "not-registered") {
    const sip = view.sip;
    const failure = sip === null ? s.registrations.none : sip.failure === null ? s.failures.pending : failureText(sip.failure);
    return fill(p.services["not-registered"], { failureText: failure });
  }
  return fill(p.services[view.service], {
    position: view.cut === null || view.cut.positionM === null ? "" : meters(view.cut.positionM),
    fromName: view.cut?.fromName ?? "",
    linePortId: view.linePortId ?? "",
    exchangeName: exchangeName ?? "",
  });
}

/** État d'un poste pour le panneau de simulation : crochet et tonalité (ou sonnerie), ligne, service, correspondant. */
export function phoneStatusLines(name: string, view: PhoneView, names: NameIndex): string[] {
  const exchange = view.exchangeId === null ? null : names.device(view.exchangeId);
  const peer = view.peer ? formatPhoneNumber(view.peer.number) : "";
  const lines = [view.ringing ? fill(p.ringingStatus, { phone: name, peer }) : fill(p.status, { phone: name, hook: p.hooks[view.hook], tone: p.tones[view.tone] })];
  if (view.number !== null && exchange !== null && view.linePortId !== null) lines.push(fill(p.line, { number: formatPhoneNumber(view.number), exchange, port: view.linePortId }));
  if (view.sip) lines.push(fill(s.line, { extension: view.sip.extension, server: view.sip.server, state: s.registrations[view.sip.registration] }));
  if (view.service !== null) lines.push(fill(p.noService, { reason: serviceText(view, exchange) }));
  if (view.peer && !view.ringing) lines.push(fill(p.peer, { number: peer }));
  return lines;
}

/** Commande « show sip » : téléphone IP (enregistrement, crochet, appel) ou IPBX (extensions, contacts, appels). */
export function showSip(view: DeviceView): string[] {
  const c = s.console;
  if (view.pbx) {
    if (view.pbx.extensions.length === 0) return [c.pbxNone];
    return view.pbx.extensions.map((item) =>
      fill(c.pbxRow, {
        extension: item.extension,
        contact: item.contact ?? c.notRegistered,
        state: fill(p.lineStates[item.state], { peer: item.peer ?? "" }),
      }),
    );
  }
  const phone = view.phone;
  if (!phone?.sip) return [fill(c.noAccount, { phone: view.name })];
  const lines = [fill(c.phone, { phone: view.name, extension: phone.sip.extension, server: phone.sip.server, state: s.registrations[phone.sip.registration] })];
  if (phone.service !== null) lines.push(fill(p.noService, { reason: serviceText(phone, null) }));
  lines.push(fill(c.hook, { hook: p.hooks[phone.hook], tone: phone.ringing ? p.console.peerStates.ringing : p.tones[phone.tone] }));
  if (phone.peer) {
    const state = phone.ringing ? p.console.peerStates.ringing : phone.tone === "conversation" ? p.console.peerStates.conversation : p.console.peerStates.ringback;
    lines.push(fill(c.peer, { state, peer: phone.peer.number }));
  }
  // Dernier flux de voix reçu (v42) : mesures et score simulé.
  if (phone.quality) lines.push(...qualityLines(phone.quality));
  return lines;
}

/** Commande « show phone » : état du poste d'après le moteur. */
export function showPhone(name: string, view: PhoneView, names: NameIndex): string[] {
  const c = p.console;
  const exchange = view.exchangeId === null ? null : names.device(view.exchangeId);
  const peer = view.peer ? formatPhoneNumber(view.peer.number) : "";
  const lines = [view.ringing ? fill(c.ringing, { phone: name, peer }) : fill(c.phone, { phone: name, hook: p.hooks[view.hook], tone: p.tones[view.tone] })];
  if (view.number !== null && exchange !== null && view.linePortId !== null) lines.push(fill(c.line, { number: formatPhoneNumber(view.number), exchange, port: view.linePortId }));
  if (view.service !== null) lines.push(fill(c.noService, { reason: serviceText(view, exchange) }));
  if (view.peer) {
    const state = view.ringing ? c.peerStates.ringing : view.tone === "conversation" ? c.peerStates.conversation : c.peerStates.ringback;
    const device = view.peer.deviceId === null ? "" : ` (${names.device(view.peer.deviceId)})`;
    lines.push(fill(c.peer, { state, peer: `${peer}${device}` }));
  }
  return lines;
}

/** Commande « show lines » : chaque ligne du central, son numéro, son poste et son état. */
export function showLines(view: ExchangeView, names: NameIndex): string[] {
  const c = p.console;
  if (view.lines.length === 0) return [c.noLines];
  return view.lines.map((line) =>
    fill(c.lineRow, {
      port: line.portId,
      number: line.number === null ? p.lineNone : formatPhoneNumber(line.number),
      phone: line.phoneId === null ? c.noPhone : names.device(line.phoneId),
      state: fill(p.lineStates[line.state], { peer: line.peerNumber === null ? "" : formatPhoneNumber(line.peerNumber) }),
    }),
  );
}
