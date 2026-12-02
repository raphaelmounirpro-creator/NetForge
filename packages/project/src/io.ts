import { DEVICE_MODELS, getModel, type DeviceModelId } from "./catalog.js";
import { formatPonSerial } from "./pon.js";
import { error, type Issue } from "./issues.js";
import { STP_DEFAULT_PRIORITY } from "./stp.js";
import { CURRENT_SCHEMA_VERSION, LIMITS, NFG_FORMAT, nfgDocumentSchema, type NfgDocument } from "./schema.js";
import { validateDocument } from "./validation.js";

export type ParseResult = { ok: true; document: NfgDocument; warnings: Issue[] } | { ok: false; errors: Issue[] };

const MAX_REPORTED_SCHEMA_ERRORS = 10;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Version 1 → 2 : ajout des routes statiques (liste vide pour chaque
 * équipement). Une structure inattendue est laissée telle quelle : la
 * validation du schéma la refusera ensuite avec un message précis.
 */
function migrateV1toV2(doc: Record<string, unknown>): Record<string, unknown> {
  const configurations = doc["configurations"];
  if (!isRecord(configurations)) return { ...doc, schemaVersion: 2 };
  const migrated: Record<string, unknown> = {};
  for (const [deviceId, config] of Object.entries(configurations)) {
    // Une clé déjà présente (fichier v1 retouché à la main) n'est pas écrasée :
    // elle sera validée par le schéma v2 plutôt que perdue silencieusement.
    migrated[deviceId] = isRecord(config) ? { ...config, staticRoutes: config["staticRoutes"] ?? [] } : config;
  }
  return { ...doc, schemaVersion: 2, configurations: migrated };
}

/** Version 2 → 3 : ajout des annotations libres (liste vide). */
function migrateV2toV3(doc: Record<string, unknown>): Record<string, unknown> {
  const layout = doc["layout"];
  if (!isRecord(layout)) return { ...doc, schemaVersion: 3 };
  return { ...doc, schemaVersion: 3, layout: { ...layout, annotations: layout["annotations"] ?? [] } };
}

/**
 * Version 3 → 4 : catalogue 2 (équipements FTTH, aucun modèle existant
 * modifié), propriété « fiber » des liens (null : tous les liens v3 sont en
 * cuivre) et liste des pannes (vide).
 */
function migrateV3toV4(doc: Record<string, unknown>): Record<string, unknown> {
  const topology = doc["topology"];
  const links: unknown[] | null = isRecord(topology) && Array.isArray(topology["links"]) ? (topology["links"] as unknown[]) : null;
  return {
    ...doc,
    schemaVersion: 4,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 1 ? { ...doc["models"], catalog: 2 } : doc["models"],
    topology:
      isRecord(topology) && links
        ? { ...topology, links: links.map((link) => (isRecord(link) ? { ...link, fiber: link["fiber"] ?? null } : link)) }
        : topology,
    faults: doc["faults"] ?? [],
  };
}

/**
 * Version 4 → 5 : VLAN et STP. Chaque configuration reçoit une table de
 * ports de switch vide (tous les ports en accès dans le VLAN 1) ; un switch
 * reçoit STP désactivé (priorité 32768), les autres équipements aucune
 * configuration STP. Comportement identique à la version 4 : une boucle
 * existante reste une boucle (cas d'étude).
 */
function migrateV4toV5(doc: Record<string, unknown>): Record<string, unknown> {
  const configurations = doc["configurations"];
  if (!isRecord(configurations)) return { ...doc, schemaVersion: 5 };
  const topology = doc["topology"];
  const devices: unknown[] = isRecord(topology) && Array.isArray(topology["devices"]) ? (topology["devices"] as unknown[]) : [];
  const switches = new Set(
    devices.flatMap((device) =>
      isRecord(device) && typeof device["id"] === "string" && typeof device["model"] === "string" && isSwitchModel(device["model"]) ? [device["id"]] : [],
    ),
  );
  const migrated: Record<string, unknown> = {};
  for (const [id, config] of Object.entries(configurations)) {
    migrated[id] = isRecord(config)
      ? {
          ...config,
          switchports: config["switchports"] ?? {},
          stp: config["stp"] ?? (switches.has(id) ? { enabled: false, priority: STP_DEFAULT_PRIORITY } : null),
        }
      : config;
  }
  return { ...doc, schemaVersion: 5, configurations: migrated };
}

/** Version 5 → 6 : adressage manuel conservé, aucun serveur DHCP par défaut. */
function migrateV5toV6(doc: Record<string, unknown>): Record<string, unknown> {
  const configurations = doc["configurations"];
  if (!isRecord(configurations)) return { ...doc, schemaVersion: 6 };
  return {
    ...doc,
    schemaVersion: 6,
    configurations: Object.fromEntries(Object.entries(configurations).map(([id, config]) => [id, isRecord(config) ? {
      ...config,
      interfaces: isRecord(config["interfaces"])
        ? Object.fromEntries(Object.entries(config["interfaces"]).map(([port, value]) => [port, isRecord(value) ? { ...value, dhcp: value["dhcp"] ?? false } : value]))
        : config["interfaces"],
      dhcpPools: config["dhcpPools"] ?? {},
    } : config])),
  };
}

function isSwitchModel(model: string): boolean {
  return model in DEVICE_MODELS && getModel(model as DeviceModelId).kind === "switch";
}

/** Version 6 → 7 : aucun résolveur ni service DNS activé implicitement. */
function migrateV6toV7(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  return {
    ...doc,
    schemaVersion: 7,
    configurations: isRecord(configs)
      ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, dnsServer: null, dnsRecords: null } : config]))
      : configs,
  };
}

/** Version 7 → 8 : aucun routeur ne participe à RIP. */
function migrateV7toV8(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  return {
    ...doc,
    schemaVersion: 8,
    configurations: isRecord(configs)
      ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, ripInterfaces: {} } : config]))
      : configs,
  };
}

/** Version 8 → 9 : aucun routeur ne participe à OSPF. */
function migrateV8toV9(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  return {
    ...doc,
    schemaVersion: 9,
    configurations: isRecord(configs)
      ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, ospfInterfaces: {} } : config]))
      : configs,
  };
}

/** Version 9 → 10 : aucun groupe VRRP. */
function migrateV9toV10(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  return {
    ...doc,
    schemaVersion: 10,
    configurations: isRecord(configs)
      ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, vrrpGroups: {} } : config]))
      : configs,
  };
}

/** Version 10 → 11 : toutes les interfaces OSPF existantes sont dans la dorsale (zone 0.0.0.0). */
function migrateV10toV11(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  const withArea = (interfaces: unknown) =>
    isRecord(interfaces) ? Object.fromEntries(Object.entries(interfaces).map(([id, value]) => [id, isRecord(value) ? { ...value, area: "0.0.0.0" } : value])) : interfaces;
  return {
    ...doc,
    schemaVersion: 11,
    configurations: isRecord(configs)
      ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, ospfInterfaces: withArea(config["ospfInterfaces"]) } : config]))
      : configs,
  };
}

/** Version 11 → 12 : aucun routeur ne participe à BGP. */
function migrateV11toV12(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  return {
    ...doc,
    schemaVersion: 12,
    configurations: isRecord(configs)
      ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, bgp: null } : config]))
      : configs,
  };
}

/**
 * Version 12 → 13 : catalogue 3 (OLT et ONT XGS-PON ajoutés, aucun modèle
 * modifié). Chaque ONT reçoit un numéro de série NetForge, dans l'ordre des
 * équipements (NFGE00000001, NFGE00000002…) ; aucun OLT n'a d'ONT autorisé :
 * les ONT existants sont découverts mais pas enregistrés tant que le
 * formateur ne les autorise pas.
 */
function migrateV12toV13(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  const topology = doc["topology"];
  const devices: unknown[] = isRecord(topology) && Array.isArray(topology["devices"]) ? (topology["devices"] as unknown[]) : [];
  const serials = new Map<string, string>();
  for (const device of devices) {
    if (!isRecord(device) || typeof device["id"] !== "string" || typeof device["model"] !== "string") continue;
    if (!Object.hasOwn(DEVICE_MODELS, device["model"])) continue;
    if (getModel(device["model"] as DeviceModelId).kind === "ont") serials.set(device["id"], formatPonSerial(serials.size + 1));
  }
  return {
    ...doc,
    schemaVersion: 13,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 2 ? { ...doc["models"], catalog: 3 } : doc["models"],
    configurations: isRecord(configs)
      ? Object.fromEntries(
          Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, ponAuthorizations: {}, serialNumber: serials.get(id) ?? null } : config]),
        )
      : configs,
  };
}

/**
 * Version 13 → 14 : aucun OLT n'a de profil de service, aucun ONT autorisé
 * n'a de service souscrit.
 */
function migrateV13toV14(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  const withServices = (authorizations: unknown) =>
    isRecord(authorizations)
      ? Object.fromEntries(
          Object.entries(authorizations).map(([port, entries]) => [port, Array.isArray(entries) ? entries.map((entry: unknown) => (isRecord(entry) ? { ...entry, services: [] } : entry)) : entries]),
        )
      : authorizations;
  return {
    ...doc,
    schemaVersion: 14,
    configurations: isRecord(configs)
      ? Object.fromEntries(
          Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, ponAuthorizations: withServices(config["ponAuthorizations"]), ponServices: {} } : config]),
        )
      : configs,
  };
}

/** Version 14 → 15 : aucune panne n'a de position le long de sa fibre. */
function migrateV14toV15(doc: Record<string, unknown>): Record<string, unknown> {
  const faults = doc["faults"];
  return {
    ...doc,
    schemaVersion: 15,
    faults: Array.isArray(faults) ? faults.map((fault: unknown) => (isRecord(fault) ? { ...fault, positionM: null } : fault)) : faults,
  };
}

/** Version 15 → 16 : aucun équipement n'a d'implantation renseignée. */
function migrateV15toV16(doc: Record<string, unknown>): Record<string, unknown> {
  const topology = doc["topology"];
  if (!isRecord(topology) || !Array.isArray(topology["devices"])) return { ...doc, schemaVersion: 16 };
  const devices = (topology["devices"] as unknown[]).map((device) => (isRecord(device) ? { ...device, location: null } : device));
  return { ...doc, schemaVersion: 16, topology: { ...topology, devices } };
}

/** Version 16 → 17 : aucun PC n'écoute de port TCP ou UDP. */
function migrateV16toV17(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  return {
    ...doc,
    schemaVersion: 17,
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, listeningPorts: [] } : config])) : configs,
  };
}

/** Version 17 → 18 : catalogue 4 (pare-feu NG-100) ; aucun équipement n'a de configuration de pare-feu. */
function migrateV17toV18(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  return {
    ...doc,
    schemaVersion: 18,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 3 ? { ...doc["models"], catalog: 4 } : doc["models"],
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, firewall: null } : config])) : configs,
  };
}

/** Version 18 → 19 : pare-feu sans NAT, sans adresse virtuelle ni horaire ; horloge lundi 9 h 00. */
function migrateV18toV19(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  const upgrade = (firewall: unknown) =>
    isRecord(firewall)
      ? {
          ...firewall,
          policies: Array.isArray(firewall["policies"]) ? firewall["policies"].map((policy: unknown) => (isRecord(policy) ? { ...policy, sourceNat: null, schedule: null } : policy)) : firewall["policies"],
          pools: [],
          virtualIps: [],
          schedules: [],
          clock: { day: "mon", minutes: 540 },
        }
      : firewall;
  return {
    ...doc,
    schemaVersion: 19,
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, firewall: upgrade(config["firewall"]) } : config])) : configs,
  };
}

/** Version 19 → 20 : aucun profil de sécurité, aucune politique inspectée. */
function migrateV19toV20(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  const upgrade = (firewall: unknown) =>
    isRecord(firewall)
      ? { ...firewall, policies: Array.isArray(firewall["policies"]) ? firewall["policies"].map((policy: unknown) => (isRecord(policy) ? { ...policy, profile: null } : policy)) : firewall["policies"], profiles: [] }
      : firewall;
  return {
    ...doc,
    schemaVersion: 20,
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, firewall: upgrade(config["firewall"]) } : config])) : configs,
  };
}

/** Version 20 → 21 : aucun pare-feu n'a de SD-WAN. */
function migrateV20toV21(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  const upgrade = (firewall: unknown) => (isRecord(firewall) ? { ...firewall, sdwan: null } : firewall);
  return {
    ...doc,
    schemaVersion: 21,
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, firewall: upgrade(config["firewall"]) } : config])) : configs,
  };
}

function migrateV21toV22(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  const upgrade = (firewall: unknown) => (isRecord(firewall) ? { ...firewall, tunnels: [] } : firewall);
  return {
    ...doc,
    schemaVersion: 22,
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, firewall: upgrade(config["firewall"]) } : config])) : configs,
  };
}

function migrateV22toV23(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  const upgrade = (firewall: unknown) => (isRecord(firewall) ? { ...firewall, remoteAccess: null } : firewall);
  return {
    ...doc,
    schemaVersion: 23,
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, firewall: upgrade(config["firewall"]) } : config])) : configs,
  };
}

function migrateV23toV24(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  const upgrade = (firewall: unknown) => (isRecord(firewall) ? { ...firewall, ha: null } : firewall);
  return {
    ...doc,
    schemaVersion: 24,
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, firewall: upgrade(config["firewall"]) } : config])) : configs,
  };
}

function migrateV24toV25(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  const upgrade = (firewall: unknown) => (isRecord(firewall) ? { ...firewall, domains: [] } : firewall);
  return {
    ...doc,
    schemaVersion: 25,
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, firewall: upgrade(config["firewall"]) } : config])) : configs,
  };
}

/** Version 25 → 26 : catalogue 5 (contrôleur et switch géré) ; aucun Cloud Manager. */
function migrateV25toV26(doc: Record<string, unknown>): Record<string, unknown> {
  return {
    ...doc,
    schemaVersion: 26,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 4 ? { ...doc["models"], catalog: 5 } : doc["models"],
    cloud: null,
  };
}

/** Version 26 → 27 : catalogue 6 (point d'accès et portable) ; sites sans SSID, aucun compte 802.1X. */
function migrateV26toV27(doc: Record<string, unknown>): Record<string, unknown> {
  const cloud = doc["cloud"];
  return {
    ...doc,
    schemaVersion: 27,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 5 ? { ...doc["models"], catalog: 6 } : doc["models"],
    cloud: isRecord(cloud)
      ? { ...cloud, sites: Array.isArray(cloud["sites"]) ? cloud["sites"].map((site: unknown) => (isRecord(site) ? { ...site, ssids: [] } : site)) : cloud["sites"], users: [] }
      : cloud,
  };
}

/** v27 → v28 : état des ports (activation, PoE) dans l'inventaire du Cloud Manager ; catalogue 7 (PoE). */
function migrateV27toV28(doc: Record<string, unknown>): Record<string, unknown> {
  const cloud = doc["cloud"];
  return {
    ...doc,
    schemaVersion: 28,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 6 ? { ...doc["models"], catalog: 7 } : doc["models"],
    cloud: isRecord(cloud)
      ? { ...cloud, inventory: Array.isArray(cloud["inventory"]) ? cloud["inventory"].map((entry: unknown) => (isRecord(entry) ? { ...entry, disabledPorts: [], poeOff: [] } : entry)) : cloud["inventory"] }
      : cloud,
  };
}

/** v28 → v29 : politiques de groupe (aucune) et politique des SSID (aucune). */
function migrateV28toV29(doc: Record<string, unknown>): Record<string, unknown> {
  const cloud = doc["cloud"];
  const withPolicy = (site: unknown) =>
    isRecord(site) && Array.isArray(site["ssids"]) ? { ...site, ssids: site["ssids"].map((ssid: unknown) => (isRecord(ssid) ? { ...ssid, policy: null } : ssid)) } : site;
  return {
    ...doc,
    schemaVersion: 29,
    cloud: isRecord(cloud) ? { ...cloud, sites: Array.isArray(cloud["sites"]) ? cloud["sites"].map(withPolicy) : cloud["sites"], policies: [] } : cloud,
  };
}

/** v29 → v30 : aucune version cible de micrologiciel ; catalogue 8 (micrologiciels des modèles gérés). */
function migrateV29toV30(doc: Record<string, unknown>): Record<string, unknown> {
  const cloud = doc["cloud"];
  return {
    ...doc,
    schemaVersion: 30,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 7 ? { ...doc["models"], catalog: 8 } : doc["models"],
    cloud: isRecord(cloud) ? { ...cloud, firmware: {} } : cloud,
  };
}

/** v30 → v31 : aucun opérateur déclaré (tout le monde administre, comme avant). */
function migrateV30toV31(doc: Record<string, unknown>): Record<string, unknown> {
  const cloud = doc["cloud"];
  return { ...doc, schemaVersion: 31, cloud: isRecord(cloud) ? { ...cloud, operators: [] } : cloud };
}

/** v31 → v32 : aucun modèle de configuration, sites sans modèle ni position sur la carte. */
function migrateV31toV32(doc: Record<string, unknown>): Record<string, unknown> {
  const cloud = doc["cloud"];
  return {
    ...doc,
    schemaVersion: 32,
    cloud: isRecord(cloud)
      ? { ...cloud, sites: Array.isArray(cloud["sites"]) ? cloud["sites"].map((site: unknown) => (isRecord(site) ? { ...site, template: null, map: null } : site)) : cloud["sites"], templates: [] }
      : cloud,
  };
}

/** v32 → v33 : aucun site dans le maillage VPN automatique. */
function migrateV32toV33(doc: Record<string, unknown>): Record<string, unknown> {
  const cloud = doc["cloud"];
  return {
    ...doc,
    schemaVersion: 33,
    cloud: isRecord(cloud) ? { ...cloud, sites: Array.isArray(cloud["sites"]) ? cloud["sites"].map((site: unknown) => (isRecord(site) ? { ...site, vpn: null } : site)) : cloud["sites"] } : cloud,
  };
}

/**
 * v33 → v34 : catalogue 9 (profils cuivre, sans changement pour les modèles existants) ; chaque
 * câble cuivre reçoit le câble par défaut (catégorie 6, U/UTP, droit T568B, 2 m), entre ports à
 * croisement automatique : le lien et son débit restent ceux d'avant. Une fibre n'a pas de cuivre.
 */
function migrateV33toV34(doc: Record<string, unknown>): Record<string, unknown> {
  const topology = doc["topology"];
  const links = isRecord(topology) ? topology["links"] : undefined;
  return {
    ...doc,
    schemaVersion: 34,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 8 ? { ...doc["models"], catalog: 9 } : doc["models"],
    topology:
      isRecord(topology) && Array.isArray(links)
        ? {
            ...topology,
            links: links.map((link: unknown) =>
              isRecord(link) ? { ...link, copper: link["fiber"] === null ? { category: "6", shielding: "U/UTP", ends: ["T568B", "T568B"], length: 2 } : null } : link,
            ),
          }
        : topology,
  };
}

/**
 * v34 → v35 : défauts de paires des câbles cuivre. Chaque panne existante
 * (optique) reçoit une paire, une seconde paire et une extrémité vides ; le
 * catalogue 10 ajoute la correction de polarité et le repli de débit aux
 * profils cuivre, sans effet sur un câble sans défaut.
 */
function migrateV34toV35(doc: Record<string, unknown>): Record<string, unknown> {
  const faults = doc["faults"];
  return {
    ...doc,
    schemaVersion: 35,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 9 ? { ...doc["models"], catalog: 10 } : doc["models"],
    faults: Array.isArray(faults) ? faults.map((fault: unknown) => (isRecord(fault) ? { ...fault, pair: null, otherPair: null, end: null } : fault)) : faults,
  };
}

/**
 * v35 → v36 : étiquettes des câbles et des ports (vides) ; catalogue 11
 * (panneau de brassage et prise murale cuivre, aucun modèle existant modifié).
 */
function migrateV35toV36(doc: Record<string, unknown>): Record<string, unknown> {
  const topology = doc["topology"];
  if (!isRecord(topology)) return { ...doc, schemaVersion: 36 };
  const devices = topology["devices"];
  const links = topology["links"];
  return {
    ...doc,
    schemaVersion: 36,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 10 ? { ...doc["models"], catalog: 11 } : doc["models"],
    topology: {
      ...topology,
      devices: Array.isArray(devices) ? devices.map((device: unknown) => (isRecord(device) ? { ...device, portLabels: {} } : device)) : devices,
      links: Array.isArray(links) ? links.map((link: unknown) => (isRecord(link) ? { ...link, label: null } : link)) : links,
    },
  };
}

/** v36 → v37 : vue physique vide (aucun lieu, aucune baie, aucun placement) ; catalogue 12 (hauteur en baie des modèles). */
function migrateV36toV37(doc: Record<string, unknown>): Record<string, unknown> {
  return {
    ...doc,
    schemaVersion: 37,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 11 ? { ...doc["models"], catalog: 12 } : doc["models"],
    physical: { places: [], racks: [], placements: {} },
  };
}

/** v37 → v38 : aucun module inséré ; catalogue 13 (emplacements SFP, deux modèles ajoutés). */
function migrateV37toV38(doc: Record<string, unknown>): Record<string, unknown> {
  const topology = doc["topology"];
  const devices = isRecord(topology) ? topology["devices"] : undefined;
  return {
    ...doc,
    schemaVersion: 38,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 12 ? { ...doc["models"], catalog: 13 } : doc["models"],
    topology:
      isRecord(topology) && Array.isArray(devices) ? { ...topology, devices: devices.map((device: unknown) => (isRecord(device) ? { ...device, modules: {} } : device)) } : topology,
  };
}

/** v38 → v39 : aucune ligne téléphonique (lien sans ligne) ; catalogue 14 (DSLAM et modem DSL). */
function migrateV38toV39(doc: Record<string, unknown>): Record<string, unknown> {
  const topology = doc["topology"];
  const links = isRecord(topology) ? topology["links"] : undefined;
  return {
    ...doc,
    schemaVersion: 39,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 13 ? { ...doc["models"], catalog: 14 } : doc["models"],
    topology: isRecord(topology) && Array.isArray(links) ? { ...topology, links: links.map((link: unknown) => (isRecord(link) ? { ...link, line: null } : link)) } : topology,
  };
}

/** v39 → v40 : aucune ligne numérotée (configuration sans numéro) ; catalogue 15 (poste analogique, filtre ADSL, central). */
function migrateV39toV40(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  return {
    ...doc,
    schemaVersion: 40,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 14 ? { ...doc["models"], catalog: 15 } : doc["models"],
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, lineNumbers: {} } : config])) : configs,
  };
}

/** v40 → v41 : aucun compte SIP ni extension ; catalogue 16 (téléphone IP, IPBX). */
function migrateV40toV41(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  return {
    ...doc,
    schemaVersion: 41,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 15 ? { ...doc["models"], catalog: 16 } : doc["models"],
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, sip: null, pbxExtensions: [] } : config])) : configs,
  };
}

/** v41 → v42 : aucune priorité à la voix. */
function migrateV41toV42(doc: Record<string, unknown>): Record<string, unknown> {
  const configs = doc["configurations"];
  return {
    ...doc,
    schemaVersion: 42,
    configurations: isRecord(configs) ? Object.fromEntries(Object.entries(configs).map(([id, config]) => [id, isRecord(config) ? { ...config, voicePriority: false } : config])) : configs,
  };
}

/** v42 → v43 : ajout de modèles au catalogue. */
function migrateV47toV48(doc: Record<string, unknown>): Record<string, unknown> {
  const models = doc["models"];
  return {
    ...doc,
    schemaVersion: 48,
    models: isRecord(models) && models["catalog"] === 21 ? { ...models, catalog: 22 } : models,
  };
}

function migrateV46toV47(doc: Record<string, unknown>): Record<string, unknown> {
  const models = doc["models"];
  return {
    ...doc,
    schemaVersion: 47,
    models: isRecord(models) && models["catalog"] === 20 ? { ...models, catalog: 21 } : models,
  };
}

function migrateV45toV46(doc: Record<string, unknown>): Record<string, unknown> {
  const models = doc["models"];
  return {
    ...doc,
    schemaVersion: 46,
    models: isRecord(models) && models["catalog"] === 19 ? { ...models, catalog: 20 } : models,
  };
}

function migrateV44toV45(doc: Record<string, unknown>): Record<string, unknown> {
  const models = doc["models"];
  return {
    ...doc,
    schemaVersion: 45,
    models: isRecord(models) && models["catalog"] === 18 ? { ...models, catalog: 19 } : models,
  };
}

function migrateV43toV44(doc: Record<string, unknown>): Record<string, unknown> {
  const models = doc["models"];
  return {
    ...doc,
    schemaVersion: 44,
    models: isRecord(models) && models["catalog"] === 17 ? { ...models, catalog: 18 } : models,
  };
}

function migrateV42toV43(doc: Record<string, unknown>): Record<string, unknown> {
  const models = doc["models"];
  return {
    ...doc,
    schemaVersion: 43,
    models: isRecord(models) && models["catalog"] === 16 ? { ...models, catalog: 17 } : models,
  };
}

/**
 * Migrations explicites : MIGRATIONS[v] transforme un document de la version
 * v en version v + 1. Chaque nouvelle version ajoute ici une étape testée.
 */
const MIGRATIONS: Readonly<Record<number, (doc: Record<string, unknown>) => Record<string, unknown>>> = {
  1: migrateV1toV2,
  2: migrateV2toV3,
  3: migrateV3toV4,
  4: migrateV4toV5,
  5: migrateV5toV6,
  6: migrateV6toV7,
  7: migrateV7toV8,
  8: migrateV8toV9,
  9: migrateV9toV10,
  10: migrateV10toV11,
  11: migrateV11toV12,
  12: migrateV12toV13,
  13: migrateV13toV14,
  14: migrateV14toV15,
  15: migrateV15toV16,
  16: migrateV16toV17,
  17: migrateV17toV18,
  18: migrateV18toV19,
  19: migrateV19toV20,
  20: migrateV20toV21,
  21: migrateV21toV22,
  22: migrateV22toV23,
  23: migrateV23toV24,
  24: migrateV24toV25,
  25: migrateV25toV26,
  26: migrateV26toV27,
  27: migrateV27toV28,
  28: migrateV28toV29,
  29: migrateV29toV30,
  30: migrateV30toV31,
  31: migrateV31toV32,
  32: migrateV32toV33,
  33: migrateV33toV34,
  34: migrateV34toV35,
  35: migrateV35toV36,
  36: migrateV36toV37,
  37: migrateV37toV38,
  38: migrateV38toV39,
  39: migrateV39toV40,
  40: migrateV40toV41,
  41: migrateV41toV42,
  42: migrateV42toV43,
  43: migrateV43toV44,
  44: migrateV44toV45,
  45: migrateV45toV46,
  46: migrateV46toV47,
  47: migrateV47toV48,
  48: (doc) => ({ ...doc, schemaVersion: 49 }),
  49: (doc) => ({ ...doc, schemaVersion: 50 }),
  50: (doc) => ({ ...doc, schemaVersion: 51 }),
  51: (doc) => ({
    ...doc,
    schemaVersion: 52,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 22 ? { ...doc["models"], catalog: 23 } : doc["models"],
  }),
  52: (doc) => ({ ...doc, schemaVersion: 53 }),
  53: (doc) => ({
    ...doc,
    schemaVersion: 54,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 23 ? { ...doc["models"], catalog: 24 } : doc["models"],
  }),
  54: (doc) => ({
    ...doc,
    schemaVersion: 55,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 24 ? { ...doc["models"], catalog: 25 } : doc["models"],
  }),
  55: (doc) => ({
    ...doc,
    schemaVersion: 56,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 25 ? { ...doc["models"], catalog: 26 } : doc["models"],
  }),
  56: (doc) => ({ ...doc, schemaVersion: 57 }),
  57: (doc) => ({ ...doc, schemaVersion: 58 }),
  58: (doc) => ({ ...doc, schemaVersion: 59 }),
  59: (doc) => ({ ...doc, schemaVersion: 60 }),
  60: (doc) => ({
    ...doc,
    schemaVersion: 61,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 26 ? { ...doc["models"], catalog: 27 } : doc["models"],
  }),
  61: (doc) => ({
    ...doc,
    schemaVersion: 62,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 27 ? { ...doc["models"], catalog: 28 } : doc["models"],
  }),
  62: (doc) => ({
    ...doc,
    schemaVersion: 63,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 28 ? { ...doc["models"], catalog: 29 } : doc["models"],
  }),
  63: (doc) => ({
    ...doc,
    schemaVersion: 64,
    models: isRecord(doc["models"]) && doc["models"]["catalog"] === 29 ? { ...doc["models"], catalog: 30 } : doc["models"],
  }),
};

/** Clés qui modifieraient le prototype des objets reconstruits : toujours refusées. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Parcours itératif borné : refuse les structures trop profondes, trop
 * volumineuses ou porteuses de clés réservées, avant toute autre analyse.
 */
function checkStructure(value: unknown): Issue | null {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 1 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
    nodes += 1;
    if (nodes > LIMITS.maxJsonNodes) return error("import.too-many-nodes", { max: LIMITS.maxJsonNodes });
    if (typeof current.node !== "object" || current.node === null) continue;
    if (current.depth > LIMITS.maxJsonDepth) return error("import.too-deep", { max: LIMITS.maxJsonDepth });
    for (const [key, child] of Object.entries(current.node)) {
      if (FORBIDDEN_KEYS.has(key)) return error("import.forbidden-key", { key });
      stack.push({ node: child, depth: current.depth + 1 });
    }
  }
  return null;
}

/** Taille UTF-8 d'un texte, sans dépendre de TextEncoder (paquet sans DOM). */
function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;
    bytes += codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;
  }
  return bytes;
}

function migrateToCurrent(raw: Record<string, unknown>): { ok: true; value: Record<string, unknown> } | { ok: false; error: Issue } {
  const version = raw["schemaVersion"];
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: error("import.unsupported-version", { version: String(version) }) };
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    return { ok: false, error: error("import.future-version", { version, supported: CURRENT_SCHEMA_VERSION }) };
  }
  let value = raw;
  for (let step = version; step < CURRENT_SCHEMA_VERSION; step += 1) {
    const migrate = MIGRATIONS[step];
    if (!migrate) return { ok: false, error: error("import.unsupported-version", { version }) };
    value = migrate(value);
  }
  return { ok: true, value };
}

/**
 * Valide une valeur externe (import, stockage local) et renvoie un document
 * à la version courante. Aucune donnée n'est exécutée ni interprétée comme du code.
 */
export function parseNfgValue(raw: unknown): ParseResult {
  const structureIssue = checkStructure(raw);
  if (structureIssue) return { ok: false, errors: [structureIssue] };
  if (!isRecord(raw) || raw["format"] !== NFG_FORMAT) {
    return { ok: false, errors: [error("import.not-netforge")] };
  }
  const migrated = migrateToCurrent(raw);
  if (!migrated.ok) return { ok: false, errors: [migrated.error] };

  const parsed = nfgDocumentSchema.safeParse(migrated.value);
  if (!parsed.success) {
    const errors = parsed.error.issues
      .slice(0, MAX_REPORTED_SCHEMA_ERRORS)
      .map((issue) => error("import.schema", { path: issue.path.map(String).join(".") || "(racine)" }));
    return { ok: false, errors };
  }
  const issues = validateDocument(parsed.data);
  const errors = issues.filter((issue) => issue.severity === "error");
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, document: parsed.data, warnings: issues };
}

/** Analyse le texte d'un fichier .nfg.json, taille comprise. */
export function parseNfgText(text: string): ParseResult {
  // Un caractère UTF-16 occupe au moins un octet : rejet immédiat d'un texte trop long.
  if (text.length > LIMITS.maxImportBytes || utf8ByteLength(text) > LIMITS.maxImportBytes) {
    return { ok: false, errors: [error("import.too-large", { maxBytes: LIMITS.maxImportBytes })] };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: [error("import.invalid-json")] };
  }
  return parseNfgValue(raw);
}

/** Sérialisation stable et lisible (indentation de 2 espaces). */
export function serializeNfg(doc: NfgDocument): string {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/** Nom de fichier d'export dérivé du nom du projet. */
export function exportFileName(doc: NfgDocument): string {
  const base = doc.metadata.name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return `${base || "projet"}.nfg.json`;
}
