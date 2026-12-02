import type { LinkSpeed, PhyLink, TraceParams } from "@netforge/engine";
import { isModuleId, MODULES, SPEED_REQUIREMENTS, type CopperCategory, type DeviceModelSpec } from "@netforge/project";
import { fill, messages } from "./index";
import { dslLedShort, dslLedText } from "./dsl";

/** Textes du câblage cuivre : débits, causes d'un lien absent ou limité, voyants, ports d'un modèle. */
const c = messages.copper;

function isSpeed(value: unknown): value is LinkSpeed {
  return typeof value === "number" && Object.hasOwn(c.speeds, value);
}

export function speedText(speed: LinkSpeed): string {
  return c.speeds[speed];
}

/** Longueur au format français : « 2,5 m ». */
export function formatMeters(length: number): string {
  return `${String(length).replace(".", ",")} m`;
}

function cableText(category: unknown, length: unknown): string {
  return typeof category === "string" && typeof length === "number" ? fill(c.cable, { category, length: String(length).replace(".", ",") }) : "";
}

/** Cause d'une trace de couche physique, aux deux niveaux d'explication. */
function reasonKey(params: TraceParams): keyof typeof c.reasons | null {
  const reason = params["reason"];
  const variant = params["speedMbps"] === null ? "no-link" : "limited";
  if (reason === "crossing") return params["crossover"] === true ? "crossing-crossed" : "crossing-straight";
  if (
    reason === "no-common-speed" ||
    reason === "pairs" ||
    reason === "wiring" ||
    reason === "polarity" ||
    reason === "incomplete" ||
    reason === "no-module" ||
    reason === "module-mismatch" ||
    reason === "fiber-mode" ||
    reason === "fiber-reach" ||
    reason === "line-cut" ||
    reason === "line-attenuation" ||
    reason === "dsl-ends" ||
    reason === "filtered"
  )
    return reason;
  if (reason === "cable" || reason === "four-pairs" || reason === "next" || reason === "return-loss") return `${reason}-${variant}`;
  return null;
}

/** Cause d'un lien hors spécification : longueur et catégorie (tranche 1), diaphonie ou réflexions. */
function outOfSpecValues(params: TraceParams, cable: string): Record<string, string> {
  const reason = params["reason"];
  if (reason === "next" || reason === "return-loss") return { outOfSpecText: c.outOfSpec[reason], outOfSpecTechnical: c.outOfSpecTechnical[reason] };
  return { outOfSpecText: cable, outOfSpecTechnical: fill(c.outOfSpecTechnical.cable, { cable }) };
}

/** Modules d'un lien optique (v38) : nom, norme, longueur d'onde, type de fibre et portée. */
function moduleFields(params: TraceParams): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const [key, prefix] of [
    ["module", ""],
    ["otherModule", "other"],
  ] as const) {
    const value = params[key];
    if (typeof value !== "string" || !isModuleId(value)) continue;
    const spec = MODULES[value];
    fields[prefix === "" ? "moduleText" : "otherModuleText"] = messages.modules[value];
    fields[prefix === "" ? "standard" : "otherStandard"] = spec.standard;
    if (prefix === "" && spec.kind === "optical") fields["wavelength"] = String(spec.wavelengthNm).replace(/\B(?=(\d{3})+$)/, " ");
  }
  if (typeof params["fiberType"] === "string") fields["fiberType"] = params["fiberType"];
  if (typeof params["reachM"] === "number") fields["reach"] = String(params["reachM"]);
  return fields;
}

/** Valeurs des gabarits « phy.* » : débits, câble et cause (débutant et technique). */
export function phyValues(params: TraceParams): Record<string, string> {
  const values: Record<string, string> = {};
  // Extrémités du lien établi (ports actifs aux bouts d'une chaîne, ou port et dernier équipement passif atteint).
  const [device, port, other, otherPort] = [params["deviceName"], params["portId"], params["otherDeviceName"], params["otherPortId"]];
  if (typeof device === "string" && typeof port === "string" && typeof other === "string" && typeof otherPort === "string") values["link"] = `${device} ${port} ↔ ${other} ${otherPort}`;
  const speed = params["speedMbps"];
  const max = params["maxSpeedMbps"];
  if (isSpeed(speed)) values["speedText"] = speedText(speed);
  if (isSpeed(max)) values["maxSpeedText"] = speedText(max);
  const category = params["category"];
  const length = params["lengthM"];
  values["cableText"] = cableText(category, length);
  Object.assign(values, outOfSpecValues(params, values["cableText"]));
  const key = reasonKey(params);
  if (key === null) return values;
  const fields = {
    cable: values["cableText"],
    max: values["maxSpeedText"] ?? "",
    category: typeof category === "string" ? category : "",
    length: typeof length === "number" ? String(length).replace(".", ",") : "",
    attenuationText: typeof params["attenuationDb"] === "number" ? params["attenuationDb"].toFixed(1).replace(".", ",") : "",
    ...moduleFields(params),
  };
  values["reasonText"] = fill(c.reasons[key], fields);
  if (key === "cable-limited" && isSpeed(max) && max !== 25000 && max !== 40000 && typeof category === "string") {
    const maxLength = SPEED_REQUIREMENTS[max].maxLengthM[category as CopperCategory];
    values["reasonTechnical"] =
      maxLength === undefined ? fill(c.technical["cable-limited-category"], fields) : fill(c.technical["cable-limited"], { ...fields, maxLength: String(maxLength) });
  } else {
    values["reasonTechnical"] = fill(c.technical[key], fields);
  }
  return values;
}

/** Texte du voyant d'un câble : état du lien et débit établis par le moteur. */
export function ledText(phy: PhyLink, up: boolean): string {
  if (phy.docsis) return c.docsis[phy.docsis];
  if (!up) return c.led.cut;
  // Câble de ligne qui ne porte que la voix (v40) : pas de débit, la paire continue ou coupée.
  if (phy.voice) return phy.status === "ok" ? c.led.voice : c.led["voice-cut"];
  const dsl = dslLedText(phy);
  if (dsl !== null) return dsl;
  if (phy.status === "no-link" || phy.speedMbps === null) return c.led["no-link"];
  const speed = speedText(phy.speedMbps);
  if (phy.status === "limited") return fill(c.led.limited, { speed, max: phy.maxSpeedMbps === null ? "" : speedText(phy.maxSpeedMbps) });
  return fill(c.led[phy.status], { speed });
}

/** Libellé court du voyant sur le canevas : « 1G », « 100M », « ✕ ». */
export function ledShort(phy: PhyLink, up: boolean): string {
  if (phy.docsis) return phy.docsis === "registered" ? c.docsisMark : c.noLinkMark;
  if (phy.voice) return up && phy.status === "ok" ? c.voiceMark : c.noLinkMark;
  const dsl = up ? dslLedShort(phy) : null;
  if (dsl !== null) return dsl;
  return !up || phy.speedMbps === null ? c.noLinkMark : c.shortSpeeds[phy.speedMbps];
}

/** Ports RJ45 d'un modèle, regroupés par profil : « 24 port(s) RJ45 10 Mb/s / 100 Mb/s / 1 Gb/s, MDI-X, croisement automatique ». */
export function copperPortsText(model: DeviceModelSpec): string {
  const p = messages.properties;
  const groups = new Map<string, { count: number; text: string }>();
  for (const port of model.ports) {
    if (!port.copper) continue;
    const { speeds, mdi, autoMdix } = port.copper;
    const key = `${speeds.join("/")}|${mdi}|${String(autoMdix)}`;
    const group = groups.get(key) ?? { count: 0, text: "" };
    group.count += 1;
    group.text = fill(p.ports, {
      count: group.count,
      speeds: speeds.map(speedText).join(" / "),
      mdi: p.portsMdi[mdi],
      autoMdix: autoMdix ? p.portsAutoMdix : p.portsNoAutoMdix,
    });
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => group.text).join(p.portsSeparator);
}
