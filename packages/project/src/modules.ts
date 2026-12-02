import { findPort, getModel, type CopperProfile, type PortMedium } from "./catalog.js";
import type { Device, FiberType } from "./schema.js";

/**
 * Modules enfichables (v38) : un emplacement SFP/SFP+ d'un switch ou d'un
 * routeur reçoit un module cuivre (prise RJ45) ou optique (connecteur LC).
 * Portées et longueurs d'onde : pages Wikipédia « Gigabit Ethernet » et
 * « 10 Gigabit Ethernet », citant IEEE 802.3 (docs/protocols/cuivre.md).
 */
export const MODULE_IDS = ["SFP-T", "SFP-SX", "SFP-LX", "SFP+-SR", "SFP+-LR", "SFP28-SR", "SFP28-LR", "QSFP+-LR4"] as const;
export type ModuleId = (typeof MODULE_IDS)[number];

export type OpticalStandard = "1000BASE-SX" | "1000BASE-LX" | "10GBASE-SR" | "10GBASE-LR" | "25GBASE-SR" | "25GBASE-LR" | "40GBASE-LR4";

export type ModuleSpec =
  | {
      readonly kind: "copper";
      readonly standard: "1000BASE-T";
      /** Profil du port RJ45 du module : 1000BASE-T seulement (un module SFP 1000BASE-T ne fonctionne en général pas à 100 Mb/s). */
      readonly copper: CopperProfile;
    }
  | {
      readonly kind: "optical";
      readonly standard: OpticalStandard;
      readonly speedMbps: 1000 | 10000 | 25000 | 40000;
      readonly wavelengthNm: 850 | 1310;
      /** Portée maximale par type de fibre (m) ; un type absent n'est pas admis par ce module. */
      readonly reachM: Readonly<Partial<Record<FiberType, number>>>;
    };

export const MODULES: Readonly<Record<ModuleId, ModuleSpec>> = {
  "SFP-T": { kind: "copper", standard: "1000BASE-T", copper: { speeds: [1000], mdi: "mdi-x", autoMdix: true, outOfSpec: "no-link", autoPolarity: true, downshift: false } },
  /** 850 nm, multimode : 275 m en 62,5/125 (OM1), 550 m en 50/125 (OM2, et au moins autant en OM3 et OM4). */
  "SFP-SX": { kind: "optical", standard: "1000BASE-SX", speedMbps: 1000, wavelengthNm: 850, reachM: { OM1: 275, OM2: 550, OM3: 550, OM4: 550 } },
  /** 1 310 nm : 5 km en monomode ; 550 m en multimode. */
  "SFP-LX": { kind: "optical", standard: "1000BASE-LX", speedMbps: 1000, wavelengthNm: 1310, reachM: { "G.652.D": 5000, "G.657.A2": 5000, OM1: 550, OM2: 550, OM3: 550, OM4: 550 } },
  /** 850 nm, multimode : 33 m (OM1), 82 m (OM2), 300 m (OM3), 400 m (OM4). */
  "SFP+-SR": { kind: "optical", standard: "10GBASE-SR", speedMbps: 10000, wavelengthNm: 850, reachM: { OM1: 33, OM2: 82, OM3: 300, OM4: 400 } },
  /** 1 310 nm, monomode : 10 km. */
  "SFP+-LR": { kind: "optical", standard: "10GBASE-LR", speedMbps: 10000, wavelengthNm: 1310, reachM: { "G.652.D": 10000, "G.657.A2": 10000 } },
  "SFP28-SR": { kind: "optical", standard: "25GBASE-SR", speedMbps: 25000, wavelengthNm: 850, reachM: { OM3: 70, OM4: 100 } },
  "SFP28-LR": { kind: "optical", standard: "25GBASE-LR", speedMbps: 25000, wavelengthNm: 1310, reachM: { "G.652.D": 10000, "G.657.A2": 10000 } },
  "QSFP+-LR4": { kind: "optical", standard: "40GBASE-LR4", speedMbps: 40000, wavelengthNm: 1310, reachM: { "G.652.D": 10000 } },
};

function moduleSpeed(id: ModuleId): number {
  const spec = MODULES[id];
  return spec.kind === "copper" ? Math.max(...spec.copper.speeds) : spec.speedMbps;
}

export function supportsModule(model: Device["model"], id: ModuleId): boolean {
  const cages = getModel(model).cages;
  if (cages === undefined) return false;
  return moduleSpeed(id) <= (cages.maxSpeedMbps ?? 10000);
}

type ModuleHost = Pick<Device, "model" | "bay">;

export function supportsPortModule(device: ModuleHost, portId: string, id: ModuleId): boolean {
  if (!isCage(device, portId)) return false;
  const speed = moduleSpeed(id);
  switch (device.bay) {
    case "4G": return speed === 1000;
    case "4X": return speed <= 10000;
    case "2Y": return speed === 25000;
    case "2Q": return speed === 40000;
    default: return supportsModule(device.model, id);
  }
}

export function isModuleId(value: string): value is ModuleId {
  return (MODULE_IDS as readonly string[]).includes(value);
}

/** Emplacement de module d'un équipement (port de support « sfp »). */
export function isCage(device: ModuleHost, portId: string): boolean {
  if (findPort(device.model, portId)?.medium !== "sfp") return false;
  const bays = getModel(device.model).bays;
  if (!bays) return true;
  if (device.bay === undefined || !bays.includes(device.bay)) return false;
  return device.bay === "4G" || device.bay === "4X" || portId === "sfp1" || portId === "sfp2";
}

/** Remplacement à chaud admis par les emplacements du modèle (profil du modèle). */
export function hotSwappable(device: Pick<Device, "model">): boolean {
  return getModel(device.model).cages?.hotSwap === true;
}

/**
 * Support effectif d'un port : celui du module inséré pour un emplacement
 * (RJ45 pour un module cuivre, fibre pour un module optique ; null sans
 * module), celui du port sinon.
 */
export function effectiveMedium(device: Pick<Device, "model" | "modules">, portId: string): PortMedium | null {
  const port = findPort(device.model, portId);
  if (!port) return null;
  if (port.medium !== "sfp") return port.medium;
  const module = device.modules[portId];
  if (module === undefined) return null;
  return MODULES[module].kind === "copper" ? "rj45" : "fiber";
}

/** Profil cuivre effectif d'un port : celui du module cuivre d'un emplacement, ou celui du port. */
export function effectiveCopperProfile(device: Pick<Device, "model" | "modules">, portId: string): CopperProfile | null {
  const port = findPort(device.model, portId);
  if (!port) return null;
  if (port.medium !== "sfp") return port.copper ?? null;
  const module = device.modules[portId];
  const spec = module === undefined ? undefined : MODULES[module];
  return spec?.kind === "copper" ? spec.copper : null;
}

/** Débit maximal effectif d'un port (Mb/s) : celui du module pour un emplacement. */
export function effectiveSpeed(device: Pick<Device, "model" | "modules">, portId: string): number {
  const port = findPort(device.model, portId);
  if (!port) return 0;
  if (port.medium !== "sfp") return port.speedMbps;
  const module = device.modules[portId];
  if (module === undefined) return 0;
  const spec = MODULES[module];
  return spec.kind === "copper" ? Math.max(...spec.copper.speeds) : spec.speedMbps;
}

/** Fibre multimode (OM1 à OM4) ; les autres types modélisés sont monomodes. */
export function isMultimode(type: FiberType): boolean {
  return type.startsWith("OM");
}
