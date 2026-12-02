import type { DslTechnology } from "./dsl.js";
/**
 * Catalogue des modèles d'équipements génériques NetForge.
 *
 * Les ports sont définis par le modèle : le document de projet ne stocke que
 * l'identifiant du modèle. Toute modification des ports d'un modèle existant
 * impose d'incrémenter CATALOG_VERSION et d'écrire une migration.
 * Version 2 : ajout des équipements FTTH (aucun modèle existant modifié).
 * Version 3 : ajout de l'OLT et de l'ONT XGS-PON (aucun modèle existant modifié).
 * Version 4 : ajout du pare-feu NG-100 (aucun modèle existant modifié).
 * Version 5 : ajout du contrôleur CLOUD-1 et du switch géré SC-24P (aucun modèle existant modifié).
 * Version 6 : ajout du point d'accès AP-1 et du portable LAPTOP-1 (aucun modèle existant modifié).
 * Version 9 : profil cuivre de chaque port RJ45 (débits, MDI ou MDI-X, croisement automatique), sans
 * changement de comportement pour les modèles existants ; ajout du poste PC-100, du switch S-8 (10/100
 * sans croisement automatique) et du switch S-24X (quatre ports 10GBASE-T).
 * Version 10 : correction automatique de polarité et repli de débit dans chaque profil cuivre ; sans
 * changement de comportement sur un câble sans défaut.
 * Version 11 : panneau de brassage PP-24 et prise murale PM-2, équipements cuivre passifs (aucun
 * modèle existant modifié).
 * Version 12 : hauteur en baie (unités) des modèles montables, pour la vue physique ; sans effet sur
 * le réseau.
 * Version 13 : emplacements de modules SFP/SFP+ ; switch S-24S (remplacement à chaud) et routeur R-300
 * (sans remplacement à chaud) ajoutés, aucun modèle existant modifié.
 * Version 14 : accès xDSL ; DSLAM ADSL2+ et VDSL2, modem DSL (aucun modèle existant modifié).
 * Version 15 : téléphonie analogique ; poste analogique, filtre ADSL et central téléphonique (aucun
 * modèle existant modifié).
 * Version 16 : téléphonie sur IP ; téléphone IP alimenté en PoE et IPBX (aucun modèle existant modifié).
 * Version 17 : quatre switches Campus fixes avec emplacements SFP/SFP+.
 * Version 18 : quatre variantes Campus fixes avec liaisons montantes à 1 Gb/s.
 * Version 19 : deux variantes Campus fixes à budget PoE partiel.
 * Version 20 : deux variantes Campus fixes à ports cuivre multigigabit.
 * Version 21 : deux variantes Campus fixes avec emplacements SFP28.
 * Version 22 : quatre switches Campus compacts avec liaisons montantes cuivre et SFP+.
 */
export const CATALOG_VERSION = 30;

export const CAMPUS_BAYS = ["4G", "4X", "2Y", "2Q"] as const;
export type CampusBay = (typeof CAMPUS_BAYS)[number];
export const POE_SUPPLIES = ["ac-1", "ac-2", "dc-1", "dc-2", "ac-dc", "aux-80", "aux-150"] as const;
export type PoeSupply = (typeof POE_SUPPLIES)[number];

export type DeviceKind =
  | "pc"
  | "cloud"
  | "switch"
  | "ap"
  | "router"
  | "firewall"
  | "olt"
  | "ont"
  | "odf"
  | "splitter"
  | "pbo"
  | "pto"
  | "splice-box"
  | "patch-panel"
  | "outlet"
  | "dslam"
  | "modem"
  | "analog-phone"
  | "dsl-filter"
  | "exchange"
  | "ip-phone"
  | "ipbx";

/**
 * Connectique physique : un câble ne relie que deux ports de même support ; une interface sans fil
 * (« wifi ») ne se câble jamais. « idc » (v11) : raccordement arrière d'un panneau ou d'une prise,
 * où le câble d'installation est serti (connecteur autodénudant) ; il ne reçoit jamais de cordon.
 * « sfp » (v13) : emplacement de module ; son support effectif est celui du module inséré.
 * « rj11 » (v14) : prise de ligne téléphonique (paire de cuivre téléphonique, xDSL et voix ; poste,
 * filtre et central en v15).
 */
export type PortMedium = "rj45" | "fiber" | "wifi" | "idc" | "sfp" | "rj11" | "serial" | "console" | "coax";

/** Connecteur optique : format (SC, LC) et polissage (APC angle, UPC droit). */
export type FiberConnector = "SC/APC" | "SC/UPC" | "LC/APC" | "LC/UPC";

/** Débits Ethernet sur paires torsadées modélisés : 10BASE-T, 100BASE-TX, 1000BASE-T, 2.5GBASE-T, 5GBASE-T, 10GBASE-T. */
export type EthernetSpeed = 10 | 100 | 1000 | 2500 | 5000 | 10000;

/**
 * Profil cuivre d'un port RJ45 (v9 du catalogue), explicite et propre au modèle :
 * - débits pris en charge ;
 * - brochage du port : MDI (poste, routeur) ou MDI-X (switch, croisement interne) ;
 * - croisement automatique (auto-MDIX) : le port s'adapte au câble, droit ou croisé ;
 * - hors des conditions de tous les débits (catégorie, longueur) : lien au plus bas débit commun,
 *   signalé hors spécification, ou aucun lien. Jamais de panne aléatoire ;
 * - correction automatique de polarité (v10) : une paire inversée n'empêche pas le lien ;
 * - repli de débit (v10, « downshift ») : si les paires 4-5 ou 7-8 ne permettent pas le débit à
 *   quatre paires convenu par l'autonégociation, le port se replie sur un débit à deux paires.
 */
export interface CopperProfile {
  readonly speeds: readonly EthernetSpeed[];
  readonly mdi: "mdi" | "mdi-x";
  readonly autoMdix: boolean;
  readonly outOfSpec: "lowest-speed" | "no-link";
  readonly autoPolarity: boolean;
  readonly downshift: boolean;
}

/** Profils des modèles NetForge. */
export const COPPER_PROFILES = {
  /**
   * Poste, routeur, pare-feu, point d'accès : 10/100/1000, croisement automatique (comme tout port
   * 1000BASE-T en pratique), correction de polarité, repli de débit.
   */
  gigabitHost: { speeds: [10, 100, 1000], mdi: "mdi", autoMdix: true, outOfSpec: "lowest-speed", autoPolarity: true, downshift: true },
  /** Switch gigabit : comme un poste, mais sans repli de débit (choix du profil NetForge, pour rendre le repli observable). */
  gigabitSwitch: { speeds: [10, 100, 1000], mdi: "mdi-x", autoMdix: true, outOfSpec: "lowest-speed", autoPolarity: true, downshift: false },
  /** Matériel 10/100 ancien : ni croisement ni correction de polarité automatiques, aucun lien hors spécification. */
  fastHost: { speeds: [10, 100], mdi: "mdi", autoMdix: false, outOfSpec: "no-link", autoPolarity: false, downshift: false },
  fastSwitch: { speeds: [10, 100], mdi: "mdi-x", autoMdix: false, outOfSpec: "no-link", autoPolarity: false, downshift: false },
  multigigabitSwitch: { speeds: [100, 1000, 2500, 5000, 10000], mdi: "mdi-x", autoMdix: true, outOfSpec: "lowest-speed", autoPolarity: true, downshift: true },
  /** Port 10GBASE-T de switch : 100/1000/10000, croisement automatique, correction de polarité, repli de débit. */
  tenGigabitSwitch: { speeds: [100, 1000, 10000], mdi: "mdi-x", autoMdix: true, outOfSpec: "lowest-speed", autoPolarity: true, downshift: true },
} as const satisfies Record<string, CopperProfile>;

export interface PortSpec {
  id: string;
  medium: PortMedium;
  /** Débit maximal d'un port cuivre (Mb/s) ; 0 pour un port fibre (non simulé en Ethernet). */
  speedMbps: number;
  /** Port RJ45 : profil cuivre (v9 du catalogue). */
  copper?: CopperProfile;
  /** Port cuivre réservé aux données sur un équipement qui peut fournir du PoE. */
  poeOut?: false;
  /**
   * Port fibre à connecteur (une jarretière s'y branche : connexion appariée),
   * ou null pour une entrée de câble, dont la fibre est épissurée à l'intérieur.
   */
  connector: FiberConnector | null;
}

/** Élément optique traversé à l'intérieur d'un équipement passif. */
export type OpticalElementSpec = { readonly kind: "splice"; readonly port: string } | { readonly kind: "coupler"; readonly ratio: number };

/** Chemin interne entre deux ports d'un équipement passif, avec ses éléments (dans le sens from → to). */
export interface ChannelSpec {
  readonly from: string;
  readonly to: string;
  readonly elements: readonly OpticalElementSpec[];
}

/** Profils d'émetteur-récepteur : GPON classe B+ (UIT-T G.984.2) et XGS-PON classe N1 (UIT-T G.9807.1). */
export type OpticalProfileId = "gpon-b+-olt" | "gpon-b+-ont" | "xgs-pon-n1-olt" | "xgs-pon-n1-ont";

export interface DeviceModelSpec {
  kind: DeviceKind;
  /** Préfixe des noms attribués automatiquement (PC1, SW1, R1…). */
  namePrefix: string;
  /** Vrai si les ports portent une configuration IPv4. */
  ipCapable: boolean;
  ports: readonly PortSpec[];
  /** Équipements passifs : chemins internes entre ports. */
  channels?: readonly ChannelSpec[];
  /** Émetteur-récepteur optique (OLT, ONT). */
  optical?: OpticalProfileId;
  /** Géré par le Cloud Manager : interface de gestion « mgmt » intégrée et numéro de série NetForge. */
  managed?: boolean;
  /** Source PoE (v28) : puissance totale que l'équipement peut fournir sur ses ports, en watts (valeur du modèle NetForge). */
  poeBudgetW?: number;
  poePortMaxW?: 60 | 90;
  poeSupplies?: Readonly<Partial<Record<PoeSupply, number>>>;
  bays?: readonly CampusBay[];
  /** Équipement alimenté par PoE (v28) : classe IEEE 802.3 annoncée. */
  poeClass?: PoeClass;
  /** Équipement géré (v30) : micrologiciel d'usine et versions fictives disponibles. */
  firmware?: { readonly factory: string; readonly available: readonly string[] };
  /** Montable en baie (v12) : hauteur en unités (1 U = 44,45 mm) ; absent pour un poste, une prise, un point d'accès… */
  rackUnits?: number;
  /**
   * Emplacements de modules SFP/SFP+ (v13) : profil commun aux emplacements du modèle. Remplacement à
   * chaud : un module s'insère ou se retire pendant le fonctionnement ; sinon, l'équipement doit être arrêté.
   */
  cages?: { readonly hotSwap: boolean; readonly maxSpeedMbps?: number };
  /**
   * Équipement xDSL (v14) : DSLAM (côté central, une technologie) ou modem (côté abonné, qui se
   * synchronise sur la technologie du DSLAM, ADSL2+ ou VDSL2).
   */
  dsl?: { readonly role: "dslam" | "modem"; readonly technology: DslTechnology };
}

/** Versions fictives des micrologiciels NetForge (aucun micrologiciel réel). */
const NETFORGE_FIRMWARE = { factory: "1.0.0", available: ["1.0.0", "1.1.0", "1.2.0"] } as const;

/** Micrologiciel d'un modèle géré (null pour un modèle non géré). */
export function firmwareOf(modelId: DeviceModelId): { readonly factory: string; readonly available: readonly string[] } | null {
  return getModel(modelId).firmware ?? null;
}

export type PoeClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/**
 * Puissance réservée au port de la source pour chaque classe PoE, en watts
 * La source réserve la puissance maximale de la classe. Le tableau 1 du
 * livre blanc Catalyst 9200CX indique les puissances PSE des classes 4 à 8.
 */
export const POE_CLASS_PSE_W: Readonly<Record<PoeClass, number>> = { 0: 15.4, 1: 4, 2: 7, 3: 15.4, 4: 30, 5: 45, 6: 60, 7: 75, 8: 90 };

/** Puissance qu'un équipement alimenté demande à sa source (null : pas alimenté par PoE). */
export function poeDemandW(modelId: DeviceModelId): number | null {
  const poeClass = getModel(modelId).poeClass;
  return poeClass === undefined ? null : POE_CLASS_PSE_W[poeClass];
}

function rj45Ports(prefix: string, from: number, to: number, copper: CopperProfile): PortSpec[] {
  const ports: PortSpec[] = [];
  for (let index = from; index <= to; index += 1) {
    ports.push({ id: `${prefix}${String(index)}`, medium: "rj45", speedMbps: Math.max(...copper.speeds), connector: null, copper });
  }
  return ports;
}

/** Profil cuivre d'un port (null pour un port fibre ou sans fil). */
export function copperProfileOf(modelId: DeviceModelId, portId: string): CopperProfile | null {
  return findPort(modelId, portId)?.copper ?? null;
}

/** Prises RJ45 d'un équipement cuivre passif : sans profil ni débit (rien n'y est émis). */
function jackPorts(prefix: string, count: number): PortSpec[] {
  return Array.from({ length: count }, (_, index) => ({ id: `${prefix}${String(index + 1)}`, medium: "rj45" as const, speedMbps: 0, connector: null }));
}

/** Raccordements arrière (connecteurs autodénudants) d'un équipement cuivre passif. */
function idcPorts(prefix: string, count: number): PortSpec[] {
  return Array.from({ length: count }, (_, index) => ({ id: `${prefix}${String(index + 1)}`, medium: "idc" as const, speedMbps: 0, connector: null }));
}

/**
 * Équipement cuivre passif : chaque prise avant pN est reliée broche à broche à son raccordement
 * arrière rN (chemin interne sans élément optique).
 */
function copperPassive(kind: "patch-panel" | "outlet", namePrefix: string, count: number): DeviceModelSpec {
  return {
    kind,
    namePrefix,
    ipCapable: false,
    ...(kind === "patch-panel" ? { rackUnits: 1 } : {}),
    ports: [...jackPorts("p", count), ...idcPorts("r", count)],
    channels: Array.from({ length: count }, (_, index) => ({ from: `r${String(index + 1)}`, to: `p${String(index + 1)}`, elements: [] })),
  };
}

/** Prises de ligne téléphonique (RJ11) : le débit est celui de la synchronisation xDSL. */
function lineJacks(prefix: string, from: number, to: number): PortSpec[] {
  return Array.from({ length: to - from + 1 }, (_, index) => ({ id: `${prefix}${String(from + index)}`, medium: "rj11" as const, speedMbps: 0, connector: null }));
}

/** DSLAM : 24 lignes et un port gigabit vers le réseau de l'opérateur. */
function dslam(technology: DslTechnology): DeviceModelSpec {
  return {
    kind: "dslam",
    namePrefix: "DSLAM",
    ipCapable: false,
    ports: [...lineJacks("dsl", 1, 24), ...rj45Ports("ge", 1, 1, COPPER_PROFILES.gigabitSwitch)],
    rackUnits: 1,
    dsl: { role: "dslam", technology },
  };
}

/**
 * Filtre ADSL (v15) : prise « line » vers la ligne, « phone » vers le poste (filtre passe-bas : la
 * voix seulement), « dsl » vers le modem (reliée directement à la ligne). Passif, jamais simulé :
 * la voix le traverse entre ses trois prises, l'xDSL seulement entre « line » et « dsl ».
 */
export const FILTER_PORTS = { line: "line", phone: "phone", dsl: "dsl" } as const;

/** Emplacements de modules : sans débit propre, celui du module inséré s'applique. */
function cagePorts(prefix: string, from: number, to: number): PortSpec[] {
  return Array.from({ length: to - from + 1 }, (_, index) => ({ id: `${prefix}${String(from + index)}`, medium: "sfp" as const, speedMbps: 0, connector: null }));
}

function fiberPorts(prefix: string, count: number, connector: FiberConnector | null): PortSpec[] {
  return Array.from({ length: count }, (_, index) => ({ id: `${prefix}${String(index + 1)}`, medium: "fiber" as const, speedMbps: 0, connector }));
}

/** Chemins « une entrée → une sortie », avec une épissure côté entrée. */
function spliceChannels(fromPrefix: string, toPrefix: string, count: number): ChannelSpec[] {
  return Array.from({ length: count }, (_, index) => ({
    from: `${fromPrefix}${String(index + 1)}`,
    to: `${toPrefix}${String(index + 1)}`,
    elements: [{ kind: "splice" as const, port: `${fromPrefix}${String(index + 1)}` }],
  }));
}

/**
 * Coupleur 1:N : la fibre d'entrée et chaque fibre de sortie sont épissurées
 * aux amorces du coupleur ; chaque chemin entrée → sortie traverse donc une
 * épissure, le coupleur, puis une seconde épissure.
 */
function splitter(ratio: number): DeviceModelSpec {
  const outputs = fiberPorts("o", ratio, null);
  return {
    kind: "splitter",
    namePrefix: "CPL",
    ipCapable: false,
    ports: [{ id: "com", medium: "fiber", speedMbps: 0, connector: null }, ...outputs],
    channels: outputs.map((output) => ({
      from: "com",
      to: output.id,
      elements: [{ kind: "splice", port: "com" }, { kind: "coupler", ratio }, { kind: "splice", port: output.id }],
    })),
  };
}

function campusSwitch(portCount: number, poeBudgetW?: number, maxSpeedMbps?: number, multigigPorts = 0, uplinkCount = 4): DeviceModelSpec {
  const gigabitPorts = portCount - multigigPorts;
  return {
    kind: "switch",
    namePrefix: "SW",
    ipCapable: false,
    ports: [
      ...rj45Ports("ge", 1, gigabitPorts, COPPER_PROFILES.gigabitSwitch),
      ...rj45Ports("ge", gigabitPorts + 1, portCount, COPPER_PROFILES.multigigabitSwitch),
      ...cagePorts("sfp", 1, uplinkCount),
    ],
    rackUnits: 1,
    cages: { hotSwap: true, ...(maxSpeedMbps === undefined ? {} : { maxSpeedMbps }) },
    ...(poeBudgetW === undefined ? {} : { poeBudgetW }),
  };
}

function managedAccessSwitch(portCount: number, poeBudgetW?: number): DeviceModelSpec {
  const { rackUnits: _rackUnits, ...hardware } = campusSwitch(portCount, poeBudgetW, 1000, 0, portCount === 8 ? 2 : 4);
  return { ...hardware, ...(portCount === 8 ? {} : { rackUnits: 1 }), managed: true, firmware: NETFORGE_FIRMWARE };
}

function fastAccessSwitch(portCount: number, poeBudgetW?: number): DeviceModelSpec {
  const base = campusSwitch(portCount, poeBudgetW, 1000);
  return { ...base, ports: [...rj45Ports("ge", 1, portCount, COPPER_PROFILES.fastSwitch), ...cagePorts("sfp", 1, 4)] };
}

function edgeAccessSwitch(portCount: number, poePorts = 0, poeBudgetW?: number): DeviceModelSpec {
  const base = campusSwitch(portCount, poeBudgetW, 10000);
  if (poeBudgetW === undefined || poePorts === portCount) return base;
  return { ...base, ports: base.ports.map((port, index) => port.medium === "rj45" && index >= poePorts ? { ...port, poeOut: false } : port) };
}

function campusCompact(portCount: number, copperUplinks: number, poeBudgetW?: number, multigigPorts = 0, fiberUplinks = 2): DeviceModelSpec {
  const gigabitPorts = portCount - multigigPorts;
  const uplinks = rj45Ports("up", 1, copperUplinks, COPPER_PROFILES.gigabitSwitch).map((port) => ({ ...port, poeOut: false as const }));
  return {
    kind: "switch",
    namePrefix: "SW",
    ipCapable: false,
    ports: [
      ...rj45Ports("ge", 1, gigabitPorts, COPPER_PROFILES.gigabitSwitch),
      ...rj45Ports("ge", gigabitPorts + 1, portCount, COPPER_PROFILES.multigigabitSwitch),
      ...uplinks,
      ...cagePorts("sfp", 1, fiberUplinks),
    ],
    ...(fiberUplinks > 0 ? { cages: { hotSwap: true } } : {}),
    ...(poeBudgetW === undefined ? {} : { poeBudgetW }),
  };
}

// Pour un montage CA + CC, NetForge additionne les budgets unitaires avec
// un plafond de 30 W par port PoE+ du châssis.
const campusPower24 = { "ac-1": 370, "ac-2": 740, "dc-1": 485, "dc-2": 740, "ac-dc": 720 } as const;
const campusPower48 = { "ac-1": 740, "ac-2": 1440, "dc-1": 485, "dc-2": 970, "ac-dc": 1225 } as const;
const campusPower48Partial = { "ac-1": 370, "ac-2": 740, "dc-1": 485, "dc-2": 970, "ac-dc": 855 } as const;

function campusModular(portCount: number, poeSupplies?: DeviceModelSpec["poeSupplies"], multigigPorts = 0): DeviceModelSpec {
  return {
    ...campusSwitch(portCount, poeSupplies?.["ac-1"], 40000, multigigPorts),
    bays: multigigPorts > 0 ? ["4X", "2Y", "2Q"] : ["4G", "4X"],
    ...(poeSupplies === undefined ? {} : { poeSupplies }),
  };
}

export function devicePoeBudget(device: { model: DeviceModelId; poeSupply?: PoeSupply | undefined }): number | undefined {
  const model = getModel(device.model);
  return (device.poeSupply === undefined ? undefined : model.poeSupplies?.[device.poeSupply]) ?? model.poeBudgetW;
}

/** Une sortie PoE est un port RJ45 natif du modèle, sauf s’il est réservé aux données. */
export function canSourcePoe(modelId: DeviceModelId, portId: string): boolean {
  const model = getModel(modelId);
  const port = model.ports.find((item) => item.id === portId);
  return model.poeBudgetW !== undefined && port?.medium === "rj45" && port.poeOut !== false;
}

export function poePortLimitW(modelId: DeviceModelId, portId: string): number | null {
  return canSourcePoe(modelId, portId) ? (getModel(modelId).poePortMaxW ?? POE_CLASS_PSE_W[4]) : null;
}

function poeTestDevice(poeClass: PoeClass): DeviceModelSpec {
  return { kind: "pc", namePrefix: "PD", ipCapable: true, ports: rj45Ports("eth", 0, 0, COPPER_PROFILES.gigabitHost), poeClass };
}

export const DEVICE_MODELS = {
  PC: { kind: "pc", namePrefix: "PC", ipCapable: true, ports: rj45Ports("eth", 0, 0, COPPER_PROFILES.gigabitHost) },
  "PC-100": { kind: "pc", namePrefix: "PC", ipCapable: true, ports: rj45Ports("eth", 0, 0, COPPER_PROFILES.fastHost) },
  "IOT-1": { kind: "pc", namePrefix: "IOT", ipCapable: true, ports: rj45Ports("eth", 0, 0, COPPER_PROFILES.fastHost) },
  "CLOUD-1": { kind: "cloud", namePrefix: "CLOUD", ipCapable: true, ports: rj45Ports("eth", 0, 0, COPPER_PROFILES.gigabitHost), rackUnits: 1 },
  "S-24": { kind: "switch", namePrefix: "SW", ipCapable: false, ports: rj45Ports("ge", 1, 24, COPPER_PROFILES.gigabitSwitch), rackUnits: 1 },
  "S-8": { kind: "switch", namePrefix: "SW", ipCapable: false, ports: rj45Ports("fe", 1, 8, COPPER_PROFILES.fastSwitch), rackUnits: 1 },
  "S-24X": {
    kind: "switch",
    namePrefix: "SW",
    ipCapable: false,
    ports: [...rj45Ports("ge", 1, 24, COPPER_PROFILES.gigabitSwitch), ...rj45Ports("te", 1, 4, COPPER_PROFILES.tenGigabitSwitch)],
    rackUnits: 1,
  },
  "S-24S": {
    kind: "switch",
    namePrefix: "SW",
    ipCapable: false,
    ports: [...rj45Ports("ge", 1, 24, COPPER_PROFILES.gigabitSwitch), ...cagePorts("sfp", 1, 4)],
    rackUnits: 1,
    cages: { hotSwap: true },
  },
  "CAMPUS-24T-4G": campusSwitch(24, undefined, 1000),
  "CAMPUS-24T-4X": campusSwitch(24),
  "CAMPUS-48T-4G": campusSwitch(48, undefined, 1000),
  "CAMPUS-48T-4X": campusSwitch(48),
  "CAMPUS-24P-4G": campusSwitch(24, 370, 1000),
  "CAMPUS-24P-4X": campusSwitch(24, 370),
  "CAMPUS-48P-4G": campusSwitch(48, 740, 1000),
  "CAMPUS-48P-4X": campusSwitch(48, 740),
  "CAMPUS-48PL-4G": campusSwitch(48, 370, 1000),
  "CAMPUS-48PL-4X": campusSwitch(48, 370),
  "CAMPUS-24PXG-4X": campusSwitch(24, 370, undefined, 8),
  "CAMPUS-48PXG-4X": campusSwitch(48, 740, undefined, 12),
  "CAMPUS-24PXG-2Y": campusSwitch(24, 370, 25000, 8, 2),
  "CAMPUS-48PXG-2Y": campusSwitch(48, 740, 25000, 8, 2),
  "CAMPUS-CX-8P-2X2G": campusCompact(8, 2, 240),
  "CAMPUS-CX-12P-2X2G": campusCompact(12, 2, 240),
  "CAMPUS-CX-8P-2XGH": campusCompact(8, 2, 240),
  "CAMPUS-CX-12P-2XGH": campusCompact(12, 2, 240),
  "CAMPUS-CX-12T-2X2G": campusCompact(12, 3),
  "CAMPUS-CX-8UXG-2X": { ...campusCompact(8, 0, 240, 4), poePortMaxW: 60 },
  "CAMPUS-CX-8UXG-2XH": { ...campusCompact(8, 0, 240, 4), poePortMaxW: 60 },
  "CAMPUS-CX-8PT-2G": { ...campusCompact(8, 2, 59.5, 0, 0), poeSupplies: { "aux-80": 59.5, "aux-150": 129.5 } },
  "CAMPUS-M-24T": campusModular(24),
  "CAMPUS-M-24P": campusModular(24, campusPower24),
  "CAMPUS-M-24PB": campusModular(24, campusPower24),
  "CAMPUS-M-24PXG": campusModular(24, campusPower24, 8),
  "CAMPUS-M-48T": campusModular(48),
  "CAMPUS-M-48P": campusModular(48, campusPower48),
  "CAMPUS-M-48PL": campusModular(48, campusPower48Partial),
  "CAMPUS-M-48PB": campusModular(48, campusPower48),
  "CAMPUS-M-48PXG": campusModular(48, campusPower48, 8),
  "ACCESS-16T-2G": campusSwitch(16, undefined, 1000, 0, 2),
  "ACCESS-8T-2G": campusSwitch(8, undefined, 1000, 0, 2),
  "ACCESS-8P-2G": campusSwitch(8, 67, 1000, 0, 2),
  "ACCESS-8FP-2G": campusSwitch(8, 120, 1000, 0, 2),
  "ACCESS-16P-2G": campusSwitch(16, 120, 1000, 0, 2),
  "ACCESS-16FP-2G": campusSwitch(16, 240, 1000, 0, 2),
  "ACCESS-24T-4G": campusSwitch(24, undefined, 1000),
  "ACCESS-24P-4G": campusSwitch(24, 195, 1000),
  "ACCESS-24FP-4G": campusSwitch(24, 370, 1000),
  "ACCESS-48T-4G": campusSwitch(48, undefined, 1000),
  "ACCESS-48P-4G": campusSwitch(48, 370, 1000),
  "ACCESS-48FP-4G": campusSwitch(48, 740, 1000),
  "ACCESS-24T-4X": campusSwitch(24, undefined, 10000),
  "ACCESS-24P-4X": campusSwitch(24, 195, 10000),
  "ACCESS-24FP-4X": campusSwitch(24, 370, 10000),
  "ACCESS-48T-4X": campusSwitch(48, undefined, 10000),
  "ACCESS-48P-4X": campusSwitch(48, 370, 10000),
  "ACCESS-48FP-4X": campusSwitch(48, 740, 10000),
  "ACCESS-FE-24T-4G": fastAccessSwitch(24),
  "ACCESS-FE-24P-4G": fastAccessSwitch(24, 195),
  "ACCESS-FE-48T-4G": fastAccessSwitch(48),
  "ACCESS-FE-48P-4G": fastAccessSwitch(48, 370),
  "EDGE-SW-24T-4X": edgeAccessSwitch(24),
  "EDGE-SW-24P-4X": edgeAccessSwitch(24, 12, 185),
  "EDGE-SW-24FP-4X": edgeAccessSwitch(24, 24, 370),
  "EDGE-SW-48T-4X": edgeAccessSwitch(48),
  "EDGE-SW-48P-4X": edgeAccessSwitch(48, 24, 370),
  "EDGE-SW-48FP-4X": edgeAccessSwitch(48, 48, 740),
  "DSLAM-A24": dslam("adsl2+"),
  "DSLAM-V24": dslam("vdsl2"),
  "CMTS-1": {
    kind: "dslam", namePrefix: "CMTS", ipCapable: false, rackUnits: 1,
    ports: [{ id: "rf0", medium: "coax", speedMbps: 100, connector: null }, ...rj45Ports("ge", 0, 0, COPPER_PROFILES.gigabitSwitch)],
  },
  "MODEM-CABLE": {
    kind: "modem", namePrefix: "CM", ipCapable: false,
    ports: [{ id: "rf0", medium: "coax", speedMbps: 100, connector: null }, ...rj45Ports("lan", 1, 1, COPPER_PROFILES.gigabitSwitch)],
  },
  "BOX-DSL": {
    kind: "modem",
    namePrefix: "BOX",
    ipCapable: false,
    // Modem en pont : la ligne et quatre ports LAN, sans routage ni adresse (choix NetForge).
    ports: [...lineJacks("dsl", 0, 0), ...rj45Ports("lan", 1, 4, COPPER_PROFILES.gigabitSwitch)],
    dsl: { role: "modem", technology: "vdsl2" },
  },
  "TEL-A": { kind: "analog-phone", namePrefix: "TEL", ipCapable: false, ports: [{ id: "line", medium: "rj11", speedMbps: 0, connector: null }] },
  "FILTRE-ADSL": {
    kind: "dsl-filter",
    namePrefix: "FLT",
    ipCapable: false,
    ports: [FILTER_PORTS.line, FILTER_PORTS.phone, FILTER_PORTS.dsl].map((id) => ({ id, medium: "rj11" as const, speedMbps: 0, connector: null })),
  },
  // Central téléphonique simulé : 24 lignes d'abonnés, numéros configurés ligne par ligne.
  "CENTRAL-24": { kind: "exchange", namePrefix: "CENTRAL", ipCapable: false, ports: lineJacks("line", 1, 24), rackUnits: 2 },
  // Téléphonie sur IP (v16) : téléphone alimenté en PoE (classe 2), IPBX (registrar et agent dos à dos SIP).
  "TEL-IP": { kind: "ip-phone", namePrefix: "TELIP", ipCapable: true, ports: rj45Ports("eth", 0, 0, COPPER_PROFILES.gigabitHost), poeClass: 2 },
  "IPBX-1": { kind: "ipbx", namePrefix: "IPBX", ipCapable: true, ports: rj45Ports("eth", 0, 0, COPPER_PROFILES.gigabitHost), rackUnits: 1 },
  "PSE-4T-90W": { kind: "switch", namePrefix: "PSE", ipCapable: false, ports: rj45Ports("ge", 1, 4, COPPER_PROFILES.gigabitSwitch), poeBudgetW: 180, poePortMaxW: 90 },
  "PD-5": poeTestDevice(5),
  "PD-6": poeTestDevice(6),
  "PD-7": poeTestDevice(7),
  "PD-8": poeTestDevice(8),
  "SC-24P": { kind: "switch", namePrefix: "SW", ipCapable: false, ports: rj45Ports("ge", 1, 24, COPPER_PROFILES.gigabitSwitch), managed: true, poeBudgetW: 60, firmware: NETFORGE_FIRMWARE, rackUnits: 1 },
  "CLOUD-8T-2G": managedAccessSwitch(8),
  "CLOUD-8P-2G": managedAccessSwitch(8, 67),
  "CLOUD-8FP-2G": managedAccessSwitch(8, 124),
  "CLOUD-24T-4G": managedAccessSwitch(24),
  "CLOUD-24P-4G": managedAccessSwitch(24, 370),
  "CLOUD-48T-4G": managedAccessSwitch(48),
  "CLOUD-48P-4G": managedAccessSwitch(48, 370),
  "CLOUD-48FP-4G": managedAccessSwitch(48, 740),
  "AP-1": { kind: "ap", namePrefix: "AP", ipCapable: false, ports: rj45Ports("eth", 0, 0, COPPER_PROFILES.gigabitHost), managed: true, poeClass: 4, firmware: NETFORGE_FIRMWARE },
  "CLOUD-AP-2G5": { kind: "ap", namePrefix: "AP", ipCapable: false,
    ports: rj45Ports("eth", 0, 0, { ...COPPER_PROFILES.gigabitHost, speeds: [100, 1000, 2500] }),
    managed: true, poeClass: 4, firmware: NETFORGE_FIRMWARE },
  "LAPTOP-1": { kind: "pc", namePrefix: "LAP", ipCapable: true, ports: [{ id: "wlan0", medium: "wifi", speedMbps: 300, connector: null }] },
  "R-200": { kind: "router", namePrefix: "R", ipCapable: true, ports: rj45Ports("ge", 0, 3, COPPER_PROFILES.gigabitHost), rackUnits: 1 },
  "R-SERIAL": { kind: "router", namePrefix: "R", ipCapable: true, rackUnits: 1, ports: [
    ...rj45Ports("ge", 0, 2, COPPER_PROFILES.gigabitHost),
    { id: "serial0", medium: "serial", speedMbps: 2, connector: null },
    { id: "serial1", medium: "serial", speedMbps: 2, connector: null },
    { id: "console", medium: "console", speedMbps: 0.0096, connector: null },
  ] },
  "CONSOLE-1": { kind: "pc", namePrefix: "TERM", ipCapable: false, ports: [
    { id: "terminal", medium: "console", speedMbps: 0.0096, connector: null },
  ] },
  "R-300": {
    kind: "router",
    namePrefix: "R",
    ipCapable: true,
    ports: [...rj45Ports("ge", 0, 1, COPPER_PROFILES.gigabitHost), ...cagePorts("sfp", 0, 1)],
    rackUnits: 1,
    cages: { hotSwap: false },
  },
  "NG-100": { kind: "firewall", namePrefix: "FW", ipCapable: true, ports: rj45Ports("ge", 0, 5, COPPER_PROFILES.gigabitHost), rackUnits: 1 },
  "EDGE-FW-5G": { kind: "firewall", namePrefix: "FW", ipCapable: true, ports: rj45Ports("ge", 0, 4, COPPER_PROFILES.gigabitHost) },
  "EDGE-FW-10P": { kind: "firewall", namePrefix: "FW", ipCapable: true, ports: rj45Ports("ge", 0, 9, COPPER_PROFILES.gigabitHost) },
  "OLT-16": { kind: "olt", namePrefix: "OLT", ipCapable: false, ports: fiberPorts("pon", 16, "SC/UPC"), optical: "gpon-b+-olt", rackUnits: 2 },
  "OLT-XGS-8": { kind: "olt", namePrefix: "OLT", ipCapable: false, ports: fiberPorts("pon", 8, "SC/UPC"), optical: "xgs-pon-n1-olt", rackUnits: 1 },
  "ONT-1G": { kind: "ont", namePrefix: "ONT", ipCapable: false, ports: [{ id: "pon", medium: "fiber", speedMbps: 0, connector: "SC/APC" }], optical: "gpon-b+-ont" },
  "ONT-10G": { kind: "ont", namePrefix: "ONT", ipCapable: false, ports: [{ id: "pon", medium: "fiber", speedMbps: 0, connector: "SC/APC" }], optical: "xgs-pon-n1-ont" },
  "ODF-12": {
    kind: "odf",
    namePrefix: "ODF",
    ipCapable: false,
    // Arrière : entrées de câble épissurées ; avant : connecteurs pour les jarretières.
    ports: [...fiberPorts("r", 12, null), ...fiberPorts("f", 12, "SC/APC")],
    channels: spliceChannels("r", "f", 12),
    rackUnits: 1,
  },
  "SPL-2": splitter(2),
  "SPL-4": splitter(4),
  "SPL-8": splitter(8),
  "SPL-16": splitter(16),
  "SPL-32": splitter(32),
  "SPL-64": splitter(64),
  "PBO-8": {
    kind: "pbo",
    namePrefix: "PBO",
    ipCapable: false,
    ports: [...fiberPorts("in", 8, null), ...fiberPorts("out", 8, null)],
    channels: spliceChannels("in", "out", 8),
  },
  PTO: {
    kind: "pto",
    namePrefix: "PTO",
    ipCapable: false,
    // Câble de raccordement épissuré à l'arrière, prise à connecteur côté client.
    ports: [
      { id: "in", medium: "fiber", speedMbps: 0, connector: null },
      { id: "out", medium: "fiber", speedMbps: 0, connector: "SC/APC" },
    ],
    channels: [{ from: "in", to: "out", elements: [{ kind: "splice", port: "in" }] }],
  },
  "PP-24": copperPassive("patch-panel", "PP", 24),
  "PM-2": copperPassive("outlet", "PM", 2),
  "BPE-12": {
    kind: "splice-box",
    namePrefix: "BPE",
    ipCapable: false,
    ports: [...fiberPorts("a", 12, null), ...fiberPorts("b", 12, null)],
    channels: spliceChannels("a", "b", 12),
  },
} as const satisfies Record<string, DeviceModelSpec>;

export type DeviceModelId = keyof typeof DEVICE_MODELS;

export const DEVICE_MODEL_IDS = Object.keys(DEVICE_MODELS) as [DeviceModelId, ...DeviceModelId[]];

export function getModel(modelId: DeviceModelId): DeviceModelSpec {
  return DEVICE_MODELS[modelId];
}

export function findPort(modelId: DeviceModelId, portId: string): PortSpec | undefined {
  return getModel(modelId).ports.find((port) => port.id === portId);
}

/** Vrai pour les équipements du réseau optique (aucun trafic Ethernet simulé). */
export function isOptical(kind: DeviceKind): boolean {
  return kind === "olt" || kind === "ont" || kind === "odf" || kind === "splitter" || kind === "pbo" || kind === "pto" || kind === "splice-box";
}

/** Équipement cuivre passif (panneau de brassage, prise murale) : traversé par le lien Ethernet, jamais simulé lui-même. */
export function isPassiveCopper(kind: DeviceKind): boolean {
  return kind === "patch-panel" || kind === "outlet";
}

/** Port relié broche à broche à celui-ci dans un équipement cuivre passif (prise avant ↔ raccordement arrière), ou null. */
export function passThroughPort(modelId: DeviceModelId, portId: string): string | null {
  const model = getModel(modelId);
  if (!isPassiveCopper(model.kind)) return null;
  const channel = (model.channels ?? []).find((item) => item.from === portId || item.to === portId);
  return channel ? (channel.from === portId ? channel.to : channel.from) : null;
}

/** Support cuivre : prise RJ45 ou raccordement autodénudant ; un lien entre deux tels ports porte un câble cuivre. */
export function isCopperMedium(medium: PortMedium): boolean {
  return medium === "rj45" || medium === "idc";
}

/** Modèle géré par le Cloud Manager (interface « mgmt », numéro de série NetForge). */
export function isManagedModel(modelId: DeviceModelId): boolean {
  return getModel(modelId).managed === true;
}

/** Modèle doté d'une pile IP d'hôte (passerelle par défaut) : PC, contrôleur, équipement géré, téléphone IP, IPBX. */
export function hasHostStack(modelId: DeviceModelId): boolean {
  const kind = getModel(modelId).kind;
  return kind === "pc" || kind === "cloud" || kind === "ip-phone" || kind === "ipbx" || isManagedModel(modelId);
}

/** Filtre ADSL (v15) : équipement passif de la ligne téléphonique, traversé, jamais simulé. */
export function isLineFilter(kind: DeviceKind): boolean {
  return kind === "dsl-filter";
}

/** Équipement de téléphonie analogique simulé (v15) : poste ou central. */
export function isVoiceDevice(kind: DeviceKind): boolean {
  return kind === "analog-phone" || kind === "exchange";
}

/** Pont de niveau 2 (commutation, VLAN) : switch ou point d'accès. */
export function isBridge(kind: DeviceKind): boolean {
  return kind === "switch" || kind === "ap" || kind === "dslam" || kind === "modem";
}

/** Équipement qui relaie des paquets IPv4 entre ses interfaces (routes statiques, ARP de routeur) : routeur ou pare-feu. */
export function isForwarding(kind: DeviceKind): boolean {
  return kind === "router" || kind === "firewall";
}
