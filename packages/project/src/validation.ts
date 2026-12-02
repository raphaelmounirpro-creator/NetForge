import { findPort, firmwareOf, getModel, hasHostStack, isCopperMedium, isForwarding, isManagedModel, isOptical, type DeviceModelId } from "./catalog.js";
import { canRouteIpv6, supportsIpv6Port, ipv6Network, parseIpv6 } from "./ipv6.js";
import { copperChain, copperFaultKey, faultParametersValid, isCopperFault, shieldingAllowed } from "./copper.js";
import { checkPhysical } from "./physical.js";
import { lineLength } from "./dsl.js";
import { isFictionalNumber, VOICE_PRIORITY_KINDS } from "./telephony.js";
import { effectiveMedium, isCage, isMultimode, supportsPortModule } from "./modules.js";
import { CLOUD_SERIAL_PATTERN, MANAGEMENT_INTERFACE } from "./cloud.js";
import { NAT_INTERFACE, isFirewallName, isPredefinedAddress, isPredefinedService, shadowedPolicies, domainOf } from "./firewall.js";
import { isDnsAddress } from "./dns.js";
import { ONU_ID_MAX, PON_SERVICES, isDownstreamOnly, isOnuId, ponTechnologyOf } from "./pon.js";
import { error, warning, type Issue } from "./issues.js";
import {
  broadcastAddress,
  formatIpv4,
  inSameSubnet,
  networkAddress,
  networkCidr,
  parseIpv4,
  subnetsOverlap,
  unassignableReason,
  type Ipv4Interface,
  type UnassignableReason,
} from "./ipv4.js";
import { LIMITS, type Device, type FaultKind, type Link, type NfgDocument, type StaticRoute } from "./schema.js";
import { parseSubinterface, switchportOf, type Switchport } from "./vlan.js";

/**
 * Validation sémantique d'un document déjà conforme au schéma.
 *
 * Erreurs : le document est incohérent (références, unicité, adresses non
 * attribuables) et ne peut pas être accepté.
 * Avertissements : configuration suspecte mais possible. Ils sont signalés
 * sans bloquer, car un laboratoire de dépannage doit pouvoir contenir une
 * passerelle erronée ou une adresse en double.
 */
export function validateDocument(doc: NfgDocument): Issue[] {
  return [...checkIntegrity(doc), ...checkAddressing(doc), ...checkRoutes(doc), ...checkSwitchLoops(doc), ...checkVlans(doc), ...checkDhcp(doc), ...checkVrrp(doc), ...checkOspfAreas(doc), ...checkBgp(doc), ...checkPon(doc), ...checkFirewall(doc), ...checkCloud(doc), ...checkFaults(doc), ...checkPhysical(doc)];
}

/**
 * Cloud Manager (v26) : un équipement géré porte un numéro de série NetForge
 * unique et aucune configuration de port locale (ses ports viennent du Cloud
 * Manager) ; contrôleur = équipement CLOUD-1 du projet ; sites uniques ;
 * inventaire sans doublon, dans des sites connus, avec des ports du modèle
 * (erreurs). Numéro revendiqué sans équipement dans le projet : avertissement
 * (l'équipement peut arriver plus tard).
 */
function checkCloud(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const managed = new Map<string, Device[]>();
  for (const device of doc.topology.devices) {
    if (!isManagedModel(device.model)) continue;
    const config = doc.configurations[device.id];
    const base = { deviceId: device.id, deviceName: device.name };
    const serial = config?.serialNumber ?? null;
    if (serial === null || !CLOUD_SERIAL_PATTERN.test(serial)) issues.push(error("cloud.invalid-serial", { ...base, value: serial ?? "" }));
    else managed.set(serial, [...(managed.get(serial) ?? []), device]);
    if (config && Object.keys(config.switchports).length > 0) issues.push(error("cloud.managed-device", base));
  }
  for (const [serial, owners] of managed) {
    if (owners.length > 1) issues.push(error("cloud.duplicate-serial", { serial, devices: owners.map((device) => device.name).join(", ") }));
  }
  const cloud = doc.cloud;
  if (!cloud) return issues;
  if (cloud.controller !== null) {
    const controller = doc.topology.devices.find((device) => device.id === cloud.controller);
    if (!controller || getModel(controller.model).kind !== "cloud") issues.push(error("cloud.controller-invalid", { deviceId: cloud.controller, deviceName: controller?.name ?? cloud.controller }));
  }
  const siteNames = cloud.sites.map((site) => site.name);
  const templateNames = cloud.templates.map((item) => item.name);
  for (const name of templateNames.filter((item, index) => templateNames.indexOf(item) !== index || siteNames.includes(item))) issues.push(error("cloud.duplicate-site", { name }));
  for (const site of cloud.sites) if (site.template !== null && !templateNames.includes(site.template)) issues.push(error("template.unknown", { name: site.template }));
  // VPN intersites : pare-feu existant, interface WAN adressée, un pare-feu par site.
  for (const site of cloud.sites) {
    const vpn = site.vpn;
    if (!vpn) continue;
    const device = doc.topology.devices.find((item) => item.id === vpn.firewall);
    const shared = cloud.sites.filter((other) => other.vpn?.firewall === vpn.firewall).length > 1;
    if (!device || getModel(device.model).kind !== "firewall") issues.push(error("cloud.vpn-invalid", { site: site.name, reason: "firewall" }));
    else if (!doc.configurations[device.id]?.interfaces[vpn.wan]?.ipv4) issues.push(error("cloud.vpn-invalid", { site: site.name, reason: "wan" }));
    else if (shared) issues.push(error("cloud.vpn-invalid", { site: site.name, reason: "shared" }));
  }
  // SSID des sites et des modèles : mêmes règles.
  for (const site of [...cloud.sites, ...cloud.templates]) {
    const names = site.ssids.map((ssid) => ssid.name);
    for (const name of names.filter((item, index) => names.indexOf(item) !== index)) issues.push(error("wifi.duplicate-ssid", { name, site: site.name }));
    for (const ssid of site.ssids) {
      const personal = ssid.security === "wpa2-psk" || ssid.security === "wpa3-sae";
      if (personal !== (ssid.passphrase !== null)) issues.push(error("wifi.invalid-passphrase", { name: ssid.name }));
    }
  }
  for (const [model, version] of Object.entries(cloud.firmware)) {
    const firmware = firmwareOf(model as DeviceModelId);
    if (!firmware?.available.includes(version)) issues.push(error("firmware.invalid", { model, version, versions: firmware?.available.join(", ") ?? "" }));
  }
  const operatorNames = cloud.operators.map((item) => item.name);
  for (const name of operatorNames.filter((item, index) => operatorNames.indexOf(item) !== index)) issues.push(error("operator.invalid", { name }));
  if (cloud.operators.length > 0 && !cloud.operators.some((item) => item.role === "admin")) issues.push(error("operator.last-admin", { name: "" }));
  const policyNames = cloud.policies.map((policy) => policy.name);
  for (const name of policyNames.filter((item, index) => policyNames.indexOf(item) !== index)) issues.push(error("policy.invalid", { name, min: 1, max: 1000 }));
  for (const site of [...cloud.sites, ...cloud.templates]) {
    for (const ssid of site.ssids) if (ssid.policy !== null && !policyNames.includes(ssid.policy)) issues.push(error("policy.unknown", { name: ssid.policy }));
  }
  const identities = cloud.users.map((user) => user.identity);
  for (const identity of identities.filter((item, index) => identities.indexOf(item) !== index)) issues.push(error("wifi.invalid-user", { identity }));
  for (const name of siteNames.filter((item, index) => siteNames.indexOf(item) !== index)) issues.push(error("cloud.duplicate-site", { name }));
  const claimed = new Set<string>();
  for (const entry of cloud.inventory) {
    if (claimed.has(entry.serial)) issues.push(error("cloud.duplicate-serial", { serial: entry.serial, devices: "" }));
    claimed.add(entry.serial);
    if (!siteNames.includes(entry.site)) issues.push(error("cloud.unknown-site", { name: entry.site }));
    const device = managed.get(entry.serial)?.[0];
    if (!device) {
      issues.push(warning("cloud.serial-unknown", { serial: entry.serial }));
      continue;
    }
    if (entry.poeOff.length > 0 && getModel(device.model).poeBudgetW === undefined) issues.push(error("poe.not-supported", { deviceId: device.id, deviceName: device.name }));
    for (const portId of [...Object.keys(entry.ports), ...entry.disabledPorts, ...entry.poeOff]) {
      if (!findPort(device.model, portId)) issues.push(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId }));
    }
  }
  return issues;
}

/**
 * Pare-feu (v18) : configuration présente sur un NG-100 seulement ; ports
 * connus ; noms uniques par famille (objets et groupes), hors prédéfinis ;
 * adresses de réseau ; plages de ports ; groupes sans groupe imbriqué ;
 * références des politiques et identifiants uniques (erreurs). Politique
 * masquée par une politique antérieure : avertissement.
 */
function checkFirewall(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  for (const device of doc.topology.devices) {
    const config = doc.configurations[device.id];
    const model = getModel(device.model);
    const base = { deviceId: device.id, deviceName: device.name };
    const firewall = config?.firewall ?? null;
    if (model.kind !== "firewall") {
      if (firewall) issues.push(error("firewall.not-supported", base));
      continue;
    }
    if (!firewall) {
      issues.push(error("firewall.missing", base));
      continue;
    }
    for (const portId of [...Object.keys(firewall.zones), ...firewall.adminPing]) {
      if (!findPort(device.model, portId)) issues.push(error("firewall.unknown-port", { ...base, portId }));
    }
    const families = [
      { objects: firewall.addresses.map((item) => item.name), groups: firewall.addressGroups, predefined: isPredefinedAddress },
      { objects: firewall.services.map((item) => item.name), groups: firewall.serviceGroups, predefined: isPredefinedService },
    ];
    for (const family of families) {
      const names = [...family.objects, ...family.groups.map((group) => group.name)];
      const seen = new Set<string>();
      for (const name of names) {
        if (!isFirewallName(name)) issues.push(error("firewall.invalid-name", { ...base, value: name }));
        else if (family.predefined(name)) issues.push(error("firewall.reserved-name", { ...base, name }));
        else if (seen.has(name)) issues.push(error("firewall.duplicate-name", { ...base, name }));
        seen.add(name);
      }
      for (const group of family.groups) {
        const unknown = group.members.find((member) => !family.objects.includes(member) && !family.predefined(member));
        if (unknown !== undefined) issues.push(error("firewall.unknown-object", { ...base, name: unknown }));
      }
    }
    for (const item of firewall.addresses) {
      const value = parseIpv4(item.address);
      if (value === null || networkAddress(value, item.prefixLength) >>> 0 !== value >>> 0) {
        issues.push(error("firewall.not-network-address", { ...base, name: item.name, address: item.address, prefixLength: item.prefixLength }));
      }
    }
    for (const item of firewall.services) {
      if (item.from > item.to) issues.push(error("firewall.invalid-port-range", { ...base, from: item.from, to: item.to }));
    }
    const addressNames = new Set([...firewall.addresses, ...firewall.addressGroups].map((item) => item.name));
    const serviceNames = new Set([...firewall.services, ...firewall.serviceGroups].map((item) => item.name));
    const ids = new Set<number>();
    for (const policy of firewall.policies) {
      if (ids.has(policy.id)) issues.push(error("firewall.duplicate-policy-id", { ...base, id: policy.id }));
      ids.add(policy.id);
      const unknown =
        [...policy.sources, ...policy.destinations].find((name) => !addressNames.has(name) && !isPredefinedAddress(name)) ??
        policy.services.find((name) => !serviceNames.has(name) && !isPredefinedService(name));
      if (unknown !== undefined) issues.push(error("firewall.unknown-object", { ...base, name: unknown, policyId: policy.id }));
      if (policy.sourceNat !== null && policy.sourceNat !== NAT_INTERFACE && !firewall.pools.some((item) => item.name === policy.sourceNat)) issues.push(error("firewall.unknown-pool", { ...base, name: policy.sourceNat }));
      if (policy.schedule !== null && !firewall.schedules.some((item) => item.name === policy.schedule)) issues.push(error("firewall.unknown-schedule", { ...base, name: policy.schedule }));
      if (policy.profile !== null && !firewall.profiles.some((item) => item.name === policy.profile)) issues.push(error("firewall.unknown-profile", { ...base, name: policy.profile }));
    }
    for (const pool of firewall.pools) {
      const start = parseIpv4(pool.start);
      const end = parseIpv4(pool.end);
      if (start === null || end === null || start >>> 0 > end >>> 0) issues.push(error("firewall.invalid-range", { ...base, start: pool.start, end: pool.end }));
    }
    for (const vip of firewall.virtualIps) {
      if (!findPort(device.model, vip.interface)) issues.push(error("firewall.unknown-port", { ...base, portId: vip.interface }));
      if ((vip.protocol === null) !== (vip.externalPort === null) || (vip.externalPort === null) !== (vip.mappedPort === null)) issues.push(error("firewall.invalid-vip", { ...base, name: vip.name }));
    }
    for (const schedule of firewall.schedules) {
      if (schedule.start >= schedule.end) issues.push(error("firewall.invalid-schedule", { ...base, name: schedule.name }));
    }
    // SD-WAN (v21) : membres sur des ports connus, sans doublon ; passerelle dans le réseau de l'interface (avertissement).
    const members = firewall.sdwan?.members ?? [];
    for (const [index, member] of members.entries()) {
      if (!findPort(device.model, member.interface)) issues.push(error("firewall.unknown-port", { ...base, portId: member.interface }));
      if (members.findIndex((item) => item.interface === member.interface) !== index) issues.push(error("sdwan.duplicate-member", { ...base, portId: member.interface }));
      const ipv4 = config?.interfaces[member.interface]?.ipv4;
      const gateway = parseIpv4(member.gateway);
      const own = ipv4 ? parseIpv4(ipv4.address) : null;
      if (!ipv4 || gateway === null || own === null || !inSameSubnet(gateway, own, ipv4.prefixLength)) issues.push(warning("sdwan.gateway-not-connected", { ...base, portId: member.interface, gateway: member.gateway }));
    }
    // Tunnels (v22) : port connu, adressé (avertissement), un tunnel par pair.
    for (const [index, tunnel] of firewall.tunnels.entries()) {
      if (!findPort(device.model, tunnel.interface)) issues.push(error("firewall.unknown-port", { ...base, portId: tunnel.interface }));
      else if (!config?.interfaces[tunnel.interface]?.ipv4) issues.push(warning("vpn.interface-no-address", { ...base, name: tunnel.name, portId: tunnel.interface }));
      if (firewall.tunnels.findIndex((item) => item.peer === tunnel.peer) !== index) issues.push(error("vpn.duplicate-peer", { ...base, name: tunnel.name, peer: tunnel.peer }));
    }
    // Pare-feux logiques (v25) : ports connus, une interface dans un seul pare-feu logique.
    for (const domain of firewall.domains) {
      for (const portId of domain.interfaces) {
        if (!findPort(device.model, portId)) issues.push(error("firewall.unknown-port", { ...base, portId }));
        const owner = firewall.domains.find((item) => item.interfaces.includes(portId));
        if (owner && owner.name !== domain.name) issues.push(error("domain.interface-taken", { ...base, portId, domain: owner.name }));
      }
    }
    // HA (v24) : ports connus, adresse virtuelle dans le réseau de son interface (avertissement), pas deux fois la même.
    const ha = firewall.ha;
    if (ha) {
      for (const portId of [ha.heartbeat, ...ha.monitored, ...ha.virtualAddresses.map((item) => item.interface)]) {
        if (!findPort(device.model, portId)) issues.push(error("firewall.unknown-port", { ...base, portId }));
      }
      for (const [index, item] of ha.virtualAddresses.entries()) {
        if (ha.virtualAddresses.findIndex((other) => other.address === item.address) !== index) issues.push(error("ha.duplicate-virtual", { ...base, address: item.address }));
        const ipv4 = config?.interfaces[item.interface]?.ipv4;
        const value = parseIpv4(item.address);
        const own = ipv4 ? parseIpv4(ipv4.address) : null;
        if (!ipv4 || value === null || own === null || !inSameSubnet(value, own, ipv4.prefixLength) || value === own) issues.push(warning("ha.virtual-not-connected", { ...base, portId: item.interface, address: item.address }));
      }
    }
    const remote = firewall.remoteAccess;
    if (remote) {
      if (!findPort(device.model, remote.interface)) issues.push(error("firewall.unknown-port", { ...base, portId: remote.interface }));
      else if (!config?.interfaces[remote.interface]?.ipv4) issues.push(warning("vpn.remote-access-no-address", { ...base, portId: remote.interface }));
    }
    for (const family of [firewall.pools, firewall.virtualIps, firewall.schedules, firewall.profiles, firewall.tunnels]) {
      const names = family.map((item) => item.name);
      for (const name of names.filter((item, index) => names.indexOf(item) !== index)) issues.push(error("firewall.duplicate-name", { ...base, name }));
    }
    for (const shadowed of shadowedPolicies(firewall)) issues.push(warning("firewall.policy-shadowed", { ...base, policyId: shadowed.policyId, by: shadowed.by }));
  }
  return issues;
}

/**
 * PON (v13) : autorisations sur les ports d'un OLT seulement, identifiant
 * d'ONU dans la plage de la technologie, numéros de série et identifiants
 * uniques par port (erreurs) ; numéro de série réservé aux ONT. ONT sans
 * numéro de série, ou deux ONT au même numéro : avertissements (un
 * laboratoire de dépannage peut les contenir).
 */
function checkPon(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const owners = new Map<string, Device[]>();
  for (const device of doc.topology.devices) {
    const config = doc.configurations[device.id];
    const model = getModel(device.model);
    const base = { deviceId: device.id, deviceName: device.name };
    if (model.kind === "ont") {
      const serial = config?.serialNumber ?? null;
      if (serial === null) issues.push(warning("pon.missing-serial", base));
      else owners.set(serial, [...(owners.get(serial) ?? []), device]);
    } else if (config && config.serialNumber !== null && !isManagedModel(device.model)) {
      issues.push(error("pon.not-ont", base));
    }
    if (!config) continue;
    const ports = Object.entries(config.ponAuthorizations);
    const profiles = PON_SERVICES.flatMap((service) => {
      const profile = config.ponServices[service];
      return profile ? [{ service, profile }] : [];
    });
    if (ports.length === 0 && profiles.length === 0) continue;
    const technology = ponTechnologyOf(device.model);
    if (model.kind !== "olt" || technology === null) {
      issues.push(error("pon.not-olt", base));
      continue;
    }
    // Profils de service : garanti ≤ maximum, flux montant selon le service, VLAN distincts.
    const vlans = new Map<number, string>();
    for (const { service, profile } of profiles) {
      if ([profile.downstream, profile.upstream].some((rate) => rate !== null && rate.guaranteedKbps > rate.maxKbps)) issues.push(error("pon.service-invalid-rate", { ...base, service }));
      if ((profile.upstream === null) !== isDownstreamOnly(service)) issues.push(error("pon.service-direction", { ...base, service }));
      const other = vlans.get(profile.vlan);
      if (other !== undefined) issues.push(error("pon.service-duplicate-vlan", { ...base, vlan: profile.vlan, services: `${other}, ${service}` }));
      vlans.set(profile.vlan, service);
    }
    for (const [portId, entries] of ports) {
      if (!findPort(device.model, portId)) issues.push(error("pon.not-pon-port", { ...base, portId }));
      const serials = new Set<string>();
      const ids = new Set<number>();
      for (const entry of entries) {
        if (!isOnuId(technology, entry.onuId)) issues.push(error("pon.invalid-onu-id", { ...base, portId, value: String(entry.onuId), max: ONU_ID_MAX[technology] }));
        if (serials.has(entry.serial)) issues.push(error("pon.duplicate-serial", { ...base, portId, serial: entry.serial }));
        if (ids.has(entry.onuId)) issues.push(error("pon.duplicate-onu-id", { ...base, portId, onuId: entry.onuId }));
        for (const service of entry.services) {
          if (!config.ponServices[service]) issues.push(error("pon.service-undefined", { ...base, portId, serial: entry.serial, service }));
        }
        serials.add(entry.serial);
        ids.add(entry.onuId);
      }
    }
  }
  for (const [serial, devices] of owners) {
    if (devices.length > 1) issues.push(warning("pon.duplicate-ont-serial", { serial, deviceNames: devices.map((device) => device.name).join(", ") }));
  }
  return issues;
}

/**
 * BGP (v12) : routeurs seulement ; voisins externes (AS différent), uniques ;
 * réseaux annoncés en adresse de réseau, uniques (erreurs). Voisin hors des
 * réseaux directement connectés : avertissement (session impossible, eBGP à
 * un saut).
 */
function checkBgp(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const interfaces = configuredInterfaces(doc);
  for (const device of doc.topology.devices) {
    const bgp = doc.configurations[device.id]?.bgp;
    if (!bgp) continue;
    const base = { deviceId: device.id, deviceName: device.name };
    if (getModel(device.model).kind !== "router") {
      issues.push(error("bgp.not-supported", base));
      continue;
    }
    const own = interfaces.filter((item) => item.device.id === device.id);
    const neighbors = new Set<string>();
    for (const neighbor of bgp.neighbors) {
      if (neighbors.has(neighbor.address)) issues.push(error("bgp.duplicate-neighbor", { ...base, address: neighbor.address }));
      neighbors.add(neighbor.address);
      if (neighbor.remoteAs === bgp.as) issues.push(error("bgp.internal-neighbor", { ...base, address: neighbor.address, as: bgp.as }));
      const value = parseIpv4(neighbor.address) ?? 0;
      if (!own.some((item) => inSameSubnet(value, parseIpv4(item.ipv4.address) ?? 0, item.ipv4.prefixLength) && item.ipv4.address !== neighbor.address)) {
        issues.push(warning("bgp.neighbor-not-connected", { ...base, address: neighbor.address }));
      }
    }
    const networks = new Set<string>();
    for (const network of bgp.networks) {
      const cidr = `${network.address}/${String(network.prefixLength)}`;
      if (networks.has(cidr)) issues.push(error("bgp.duplicate-network", { ...base, network: cidr }));
      networks.add(cidr);
      const value = parseIpv4(network.address) ?? 0;
      if (networkAddress(value, network.prefixLength) !== value) issues.push(error("bgp.not-network-address", { ...base, network: cidr, expected: formatIpv4(networkAddress(value, network.prefixLength)) }));
    }
  }
  return issues;
}

/**
 * Zones OSPF (v11), avertissements : un routeur relié à plusieurs zones sans
 * la dorsale (pas de liens virtuels, ses résumés ne servent à personne) ;
 * deux routeurs d'un même réseau placés dans des zones différentes (leurs
 * Hello seront rejetés, aucun voisinage).
 */
function checkOspfAreas(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const seen = new Map<string, { deviceName: string; portId: string; area: string }>();
  for (const device of doc.topology.devices) {
    const config = doc.configurations[device.id];
    if (!config || getModel(device.model).kind !== "router") continue;
    const areas = new Set(Object.values(config.ospfInterfaces).map((item) => item.area));
    if (areas.size > 1 && !areas.has("0.0.0.0")) {
      issues.push(warning("ospf.abr-without-backbone", { deviceId: device.id, deviceName: device.name, areas: [...areas].sort().join(", ") }));
    }
    for (const [portId, item] of Object.entries(config.ospfInterfaces)) {
      const ipv4 = config.interfaces[portId]?.ipv4;
      if (!ipv4 || item.mode !== "active") continue;
      const network = networkCidr(ipv4);
      const first = seen.get(network);
      if (!first) seen.set(network, { deviceName: device.name, portId, area: item.area });
      else if (first.area !== item.area) {
        issues.push(
          warning("ospf.area-mismatch", { deviceId: device.id, deviceName: device.name, portId, area: item.area, network, otherDeviceName: first.deviceName, otherPortId: first.portId, otherArea: first.area }),
        );
      }
    }
  }
  return issues;
}

/**
 * Groupes VRRP d'un même VRID sur un même réseau : ils doivent annoncer la
 * même adresse virtuelle (avertissement, possible dans un exercice de dépannage).
 */
function checkVrrp(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const seen = new Map<string, { deviceName: string; portId: string; address: string }>();
  for (const device of doc.topology.devices) {
    const config = doc.configurations[device.id];
    if (!config || getModel(device.model).kind !== "router") continue;
    for (const [portId, group] of Object.entries(config.vrrpGroups)) {
      const ipv4 = config.interfaces[portId]?.ipv4;
      if (!ipv4) continue;
      const key = `${networkCidr(ipv4)}|${String(group.vrid)}`;
      const first = seen.get(key);
      if (!first) {
        seen.set(key, { deviceName: device.name, portId, address: group.address });
      } else if (first.address !== group.address) {
        issues.push(
          warning("vrrp.address-mismatch", { deviceId: device.id, deviceName: device.name, portId, vrid: group.vrid, address: group.address, otherDeviceName: first.deviceName, otherPortId: first.portId, otherAddress: first.address }),
        );
      }
    }
  }
  return issues;
}

/**
 * Plages DHCP d'un routeur : interface adressée, plage croissante faite
 * d'adresses attribuables du réseau de l'interface (erreurs). Passerelle hors
 * de ce réseau et adresse manuelle d'un autre équipement dans la plage
 * (risque de conflit) : avertissements, possibles dans un exercice de dépannage.
 */
function checkDhcp(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const statics = configuredInterfaces(doc);
  for (const device of doc.topology.devices) {
    const config = doc.configurations[device.id];
    if (!config || getModel(device.model).kind !== "router") continue;
    const scopes = [
      ...Object.entries(config.dhcpPools).map(([id, pool]) => ({ id, pool, ipv4: config.interfaces[id]?.ipv4, remote: false })),
      ...Object.entries(config.dhcpRelayPools ?? {}).map(([id, pool]) => ({ id, pool, ipv4: { address: id, prefixLength: pool.prefixLength }, remote: true })),
    ];
    for (const [portId, server] of Object.entries(config.dhcpRelays ?? {})) {
      const base = { deviceId: device.id, deviceName: device.name, portId };
      if (!config.interfaces[portId]?.ipv4) issues.push(error("dhcp.interface-not-addressed", base));
      if (unassignableReason({ address: server, prefixLength: 32 }) !== null ||
          Object.values(config.interfaces).some((item) => item.ipv4?.address === server)) {
        issues.push(error("dhcp.invalid-relay-server", { ...base, server }));
      }
    }
    for (const { id: portId, pool, ipv4, remote } of scopes) {
      const base = { deviceId: device.id, deviceName: device.name, portId };
      if (!ipv4) {
        issues.push(error("dhcp.interface-not-addressed", base));
        continue;
      }
      const start = parseIpv4(pool.start) ?? 0;
      const end = parseIpv4(pool.end) ?? 0;
      if (start > end) {
        issues.push(error("dhcp.invalid-range", { ...base, start: pool.start, end: pool.end }));
        continue;
      }
      const own = parseIpv4(ipv4.address) ?? 0;
      if (remote && (pool.gateway !== ipv4.address || unassignableReason(ipv4) !== null || (own >= start && own <= end))) {
        issues.push(error("dhcp.invalid-relay-pool", { ...base, relay: portId }));
        continue;
      }
      const usable = (value: number) =>
        inSameSubnet(value, own, ipv4.prefixLength) && unassignableReason({ address: formatIpv4(value), prefixLength: ipv4.prefixLength }) === null;
      if (!usable(start) || !usable(end)) {
        issues.push(error("dhcp.range-outside-subnet", { ...base, start: pool.start, end: pool.end, network: networkCidr(ipv4) }));
        continue;
      }
      if (!inSameSubnet(parseIpv4(pool.gateway) ?? 0, own, ipv4.prefixLength)) {
        issues.push(warning("dhcp.gateway-outside-subnet", { ...base, gateway: pool.gateway, network: networkCidr(ipv4) }));
      }
      for (const other of statics) {
        const value = parseIpv4(other.ipv4.address) ?? 0;
        if (other.device.id === device.id || value < start || value > end) continue;
        issues.push(
          warning("dhcp.range-contains-static", { ...base, address: other.ipv4.address, otherDeviceId: other.device.id, otherDeviceName: other.device.name, otherPortId: other.portId }),
        );
      }
    }
  }
  return issues;
}

/**
 * Incohérences VLAN fréquentes, signalées sans bloquer (cas d'étude) : modes
 * différents ou VLAN natifs différents aux deux extrémités d'un lien entre
 * switches, sous-interfaces de routeur reliées à un port d'accès.
 */
function checkVlans(doc: NfgDocument): Issue[] {
  const devices = new Map(doc.topology.devices.map((device) => [device.id, device]));
  const issues: Issue[] = [];
  const kindOf = (id: string) => {
    const device = devices.get(id);
    return device ? getModel(device.model).kind : null;
  };
  for (const link of doc.topology.links) {
    const [a, b] = link.endpoints;
    const deviceA = devices.get(a.deviceId);
    const deviceB = devices.get(b.deviceId);
    if (!deviceA || !deviceB) continue;
    if (kindOf(a.deviceId) === "switch" && kindOf(b.deviceId) === "switch") {
      const portA = intendedSwitchport(doc, a.deviceId, a.portId);
      const portB = intendedSwitchport(doc, b.deviceId, b.portId);
      const params = { linkId: link.id, deviceId: deviceA.id, deviceName: deviceA.name, portId: a.portId, otherDeviceId: deviceB.id, otherDeviceName: deviceB.name, otherPortId: b.portId };
      if (portA.mode !== portB.mode) issues.push(warning("vlan.mode-mismatch", params));
      else if (portA.mode === "trunk" && portB.mode === "trunk" && portA.nativeVlan !== portB.nativeVlan) {
        issues.push(warning("vlan.native-mismatch", { ...params, vlan: portA.nativeVlan, otherVlan: portB.nativeVlan }));
      }
      continue;
    }
    for (const [router, sw] of [
      [a, b],
      [b, a],
    ] as const) {
      if (kindOf(router.deviceId) !== "router" || kindOf(sw.deviceId) !== "switch") continue;
      const interfaces = doc.configurations[router.deviceId]?.interfaces ?? {};
      const hasSubinterfaces = Object.keys(interfaces).some((id) => parseSubinterface(id)?.parent === router.portId);
      const switchDevice = devices.get(sw.deviceId);
      const routerDevice = devices.get(router.deviceId);
      if (hasSubinterfaces && switchDevice && routerDevice && intendedSwitchport(doc, sw.deviceId, sw.portId).mode === "access") {
        issues.push(warning("vlan.subinterfaces-on-access-port", { deviceId: routerDevice.id, deviceName: routerDevice.name, portId: router.portId, otherDeviceId: switchDevice.id, otherDeviceName: switchDevice.name, otherPortId: sw.portId }));
      }
    }
  }
  return issues;
}

/**
 * Configuration voulue d'un port de switch : celle du Cloud Manager pour un
 * switch géré revendiqué (appliquée une fois adopté), sinon la configuration locale.
 */
function intendedSwitchport(doc: NfgDocument, deviceId: string, portId: string): Switchport {
  const config = doc.configurations[deviceId];
  const entry = config?.serialNumber ? doc.cloud?.inventory.find((item) => item.serial === config.serialNumber) : undefined;
  return switchportOf(entry ? entry.ports : config?.switchports, portId);
}

/**
 * Compatibilité des connectiques : un câble relie deux ports de même support
 * (cuivre ou fibre) ; un lien fibre porte ses propriétés de fibre, un câble cuivre
 * celles de son câble (v34), chacun seulement les siennes.
 */
function checkMedia(link: Link, devices: ReadonlyMap<string, Device>): Issue[] {
  const ends = link.endpoints.map((end) => {
    const device = devices.get(end.deviceId);
    const spec = device ? findPort(device.model, end.portId) : undefined;
    // Emplacement SFP (v38) : support du module inséré.
    const medium = device && spec ? effectiveMedium(device, spec.id) : null;
    return device && spec ? { device, port: { ...spec, medium: medium ?? spec.medium } } : null;
  });
  const [a, b] = ends;
  if (!a?.port || !b?.port) return [];
  const empty = [a, b].find((end) => end.port.medium === "sfp");
  if (empty) return [error("module.missing", { linkId: link.id, deviceName: empty.device.name, portId: empty.port.id })];
  if (a.port.medium === "wifi" || b.port.medium === "wifi") {
    // Une interface sans fil s'associe à un SSID pendant la simulation ; elle ne se câble pas.
    const wireless = a.port.medium === "wifi" ? { device: a.device, port: a.port } : { device: b.device, port: b.port };
    return [error("link.wireless-port", { linkId: link.id, deviceId: wireless.device.id, deviceName: wireless.device.name, portId: wireless.port.id })];
  }
  if (a.port.medium !== b.port.medium) {
    return [
      error("link.incompatible-media", {
        linkId: link.id,
        deviceId: a.device.id,
        deviceName: a.device.name,
        portId: a.port.id,
        otherDeviceName: b.device.name,
        otherPortId: b.port.id,
      }),
    ];
  }
  if (a.port.medium === "fiber" && link.fiber === null) return [error("link.fiber-missing", { linkId: link.id })];
  if (a.port.medium !== "fiber" && link.fiber !== null) return [error("link.fiber-unexpected", { linkId: link.id })];
  if (a.port.medium === "rj11" && link.line === null) return [error("link.line-missing", { linkId: link.id })];
  if (a.port.medium !== "rj11" && link.line !== null) return [error("link.line-unexpected", { linkId: link.id })];
  if ((a.port.medium === "serial") !== (link.serial !== undefined)) return [error("serial.link-invalid", { linkId: link.id })];
  if ((a.port.medium === "coax") !== (link.docsis !== undefined) || (link.docsis && a.device.model === b.device.model)) {
    return [error("docsis.link-invalid", { linkId: link.id })];
  }
  if (a.port.medium === "console" && ((a.device.model === "CONSOLE-1") === (b.device.model === "CONSOLE-1"))) {
    return [error("serial.console-endpoints", { linkId: link.id })];
  }
  if (isCopperMedium(a.port.medium) && link.copper === null) return [error("link.copper-missing", { linkId: link.id })];
  if (!isCopperMedium(a.port.medium) && link.copper !== null) return [error("link.copper-unexpected", { linkId: link.id })];
  if (link.fiber && isMultimode(link.fiber.type) && isOptical(getModel(a.device.model).kind) && isOptical(getModel(b.device.model).kind)) {
    // Le bilan FTTH suppose une fibre monomode : le multimode est réservé aux liens Ethernet optiques.
    return [error("link.multimode-ftth", { linkId: link.id, type: link.fiber.type })];
  }
  if (link.copper && !shieldingAllowed(link.copper.category, link.copper.shielding)) {
    return [error("link.copper-shielding", { category: link.copper.category, shielding: link.copper.shielding })];
  }
  return [];
}

/** Ports d'un équipement où une épissure interne existe (cible possible d'une épissure défectueuse). */
export function splicePorts(device: Device): Set<string> {
  const ports = new Set<string>();
  for (const channel of getModel(device.model).channels ?? []) {
    for (const element of channel.elements) if (element.kind === "splice") ports.add(element.port);
  }
  return ports;
}

const LOSS_FAULTS: ReadonlySet<FaultKind> = new Set<FaultKind>(["bend", "dirty-connector", "bad-splice"]);

/**
 * Cohérence des pannes : cible existante et adaptée au type de panne, perte indiquée si nécessaire,
 * paramètres d'un défaut cuivre (paire, extrémité, position) conformes à son type (v35).
 */
function checkFaults(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const seen = new Set<string>();
  for (const fault of doc.faults) {
    const base = { faultId: fault.id, kind: fault.kind };
    const target = fault.target;
    const copper = isCopperFault(fault.kind);
    const key = `${copper ? copperFaultKey(fault) : fault.kind}|${target.kind === "link" ? target.linkId : `${target.deviceId}/${target.portId}`}`;
    if (seen.has(key)) issues.push(error("fault.duplicate", base));
    seen.add(key);
    if (LOSS_FAULTS.has(fault.kind) !== (fault.extraLoss !== null)) issues.push(error("fault.invalid-loss", { ...base, min: LIMITS.minFaultLoss, max: LIMITS.maxFaultLoss }));
    const parameters = faultParametersValid(fault);
    if (!parameters) issues.push(error("fault.invalid-parameters", base));

    if (target.kind === "link") {
      const link = doc.topology.links.find((item) => item.id === target.linkId);
      if (!link) issues.push(error("fault.unknown-target", base));
      else if (fault.kind === "line-cut") {
        // Ligne coupée (v39) : sur une ligne téléphonique, position obligatoire et comprise dans sa longueur.
        if (link.line === null) issues.push(error("fault.invalid-target", base));
        else if (fault.positionM === null) issues.push(error("fault.invalid-parameters", base));
        else if (fault.positionM > lineLength(link.line)) issues.push(error("fault.position-out-of-range", { ...base, position: fault.positionM, length: lineLength(link.line) }));
      } else if (copper) {
        // Défaut cuivre : sur un câble cuivre, position comprise dans sa longueur.
        if (link.copper === null) issues.push(error("fault.invalid-target", base));
        else if (parameters && fault.positionM !== null && fault.positionM > link.copper.length) {
          issues.push(error("fault.position-out-of-range", { ...base, position: fault.positionM, length: link.copper.length }));
        }
      } else if (link.fiber === null || (fault.kind !== "cut" && fault.kind !== "bend")) issues.push(error("fault.invalid-target", base));
      else if (fault.positionM !== null && fault.positionM > link.fiber.length) {
        issues.push(error("fault.position-out-of-range", { ...base, position: fault.positionM, length: link.fiber.length }));
      }
      continue;
    }
    if (copper || fault.kind === "line-cut") {
      issues.push(error("fault.invalid-target", base));
      continue;
    }
    if (fault.positionM !== null) issues.push(error("fault.position-not-supported", base));
    const device = doc.topology.devices.find((item) => item.id === target.deviceId);
    const port = device ? findPort(device.model, target.portId) : undefined;
    if (!device || !port) {
      issues.push(error("fault.unknown-target", base));
      continue;
    }
    const valid =
      fault.kind === "bad-splice" ? splicePorts(device).has(port.id) : (fault.kind === "dirty-connector" || fault.kind === "polish-mismatch") && port.connector !== null;
    if (!valid) issues.push(error("fault.invalid-target", base));
  }
  return issues;
}

function checkIntegrity(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const devices = new Map<string, Device>();
  const names = new Set<string>();
  /** Ligne qui porte chaque numéro déjà vu (v40). */
  const numberOwners = new Map<string, { deviceName: string; portId: string }>();
  /** Téléphone qui porte chaque compte « serveur/extension » déjà vu (v41). */
  const sipOwners = new Map<string, string>();

  for (const device of doc.topology.devices) {
    const model = getModel(device.model);
    if (device.bay !== undefined && !model.bays?.includes(device.bay)) {
      issues.push(error("device.unsupported-bay", { deviceName: device.name }));
    }
    if (device.poeSupply !== undefined && model.poeSupplies?.[device.poeSupply] === undefined) {
      issues.push(error("device.unsupported-power-supply", { deviceName: device.name }));
    }
    if (devices.has(device.id)) {
      issues.push(error("device.duplicate-id", { deviceId: device.id }));
    }
    for (const portId of Object.keys(device.portLabels)) {
      if (!findPort(device.model, portId)) issues.push(error("label.unknown-port", { deviceName: device.name, portId }));
    }
    for (const [portId, module] of Object.entries(device.modules)) {
      if (!isCage(device, portId)) issues.push(error("module.not-a-cage", { deviceName: device.name, portId }));
      else if (!supportsPortModule(device, portId, module)) issues.push(error("module.unsupported", { deviceName: device.name, portId, module }));
    }
    devices.set(device.id, device);
    const key = device.name.toLowerCase();
    if (names.has(key)) {
      issues.push(error("device.duplicate-name", { deviceId: device.id, name: device.name }));
    }
    names.add(key);
  }

  const linkIds = new Set<string>();
  const usedPorts = new Set<string>();
  for (const link of doc.topology.links) {
    if (linkIds.has(link.id)) issues.push(error("link.duplicate-id", { linkId: link.id }));
    linkIds.add(link.id);

    for (const endpoint of link.endpoints) {
      const device = devices.get(endpoint.deviceId);
      if (!device) {
        issues.push(error("link.unknown-device", { linkId: link.id, deviceId: endpoint.deviceId }));
        continue;
      }
      const port = findPort(device.model, endpoint.portId);
      if (!port) {
        issues.push(error("link.unknown-port", { deviceId: device.id, deviceName: device.name, portId: endpoint.portId }));
        continue;
      }
      const portKey = `${device.id}/${port.id}`;
      if (usedPorts.has(portKey)) {
        issues.push(error("link.port-in-use", { deviceId: device.id, deviceName: device.name, portId: port.id }));
      }
      usedPorts.add(portKey);
    }

    const [a, b] = link.endpoints;
    if (a.deviceId === b.deviceId) {
      const name = devices.get(a.deviceId)?.name ?? a.deviceId;
      issues.push(error("link.same-device", { deviceId: a.deviceId, deviceName: name }));
    }
    issues.push(...checkMedia(link, devices));
  }

  for (const device of devices.values()) {
    const config = doc.configurations[device.id];
    if (!config) {
      issues.push(error("config.missing", { deviceId: device.id, deviceName: device.name }));
    } else {
      const model = getModel(device.model);
      // RIP (v8) : routeurs seulement, interfaces existantes ; une interface sans adresse ne participe pas (avertissement).
      for (const portId of Object.keys(config.ripInterfaces)) {
        const base = { deviceId: device.id, deviceName: device.name, portId };
        const sub = parseSubinterface(portId);
        if (model.kind !== "router") issues.push(error("rip.not-supported", base));
        else if ((portId.includes(".") && !sub) || !findPort(device.model, sub ? sub.parent : portId)) issues.push(error("config.unknown-port", base));
        else if (!config.interfaces[portId]?.ipv4) issues.push(warning("rip.interface-not-addressed", base));
      }
      // OSPF (v9) : mêmes règles que RIP.
      for (const portId of Object.keys(config.ospfInterfaces)) {
        const base = { deviceId: device.id, deviceName: device.name, portId };
        const sub = parseSubinterface(portId);
        if (model.kind !== "router") issues.push(error("ospf.not-supported", base));
        else if ((portId.includes(".") && !sub) || !findPort(device.model, sub ? sub.parent : portId)) issues.push(error("config.unknown-port", base));
        else if (!config.interfaces[portId]?.ipv4) issues.push(warning("ospf.interface-not-addressed", base));
      }
      // VRRP (v10) : routeurs seulement, interface existante et adressée, adresse virtuelle attribuable dans son réseau.
      for (const [portId, group] of Object.entries(config.vrrpGroups)) {
        const base = { deviceId: device.id, deviceName: device.name, portId };
        const sub = parseSubinterface(portId);
        const ipv4 = config.interfaces[portId]?.ipv4;
        if (model.kind !== "router") issues.push(error("vrrp.not-supported", base));
        else if ((portId.includes(".") && !sub) || !findPort(device.model, sub ? sub.parent : portId)) issues.push(error("config.unknown-port", base));
        else if (!ipv4) issues.push(warning("vrrp.interface-not-addressed", base));
        else {
          const value = parseIpv4(group.address) ?? 0;
          const own = parseIpv4(ipv4.address) ?? 0;
          if (!inSameSubnet(value, own, ipv4.prefixLength) || unassignableReason({ address: group.address, prefixLength: ipv4.prefixLength }) !== null) {
            issues.push(error("vrrp.address-outside-subnet", { ...base, address: group.address, network: networkCidr(ipv4) }));
          }
        }
      }
      // DNS (v7) : résolveur sur un PC, service sur un routeur, adresses d'hôte attribuables.
      if (config.dnsServer !== null) {
        if (model.kind !== "pc") issues.push(error("dns.client-not-supported", { deviceId: device.id, deviceName: device.name }));
        if (!isDnsAddress(config.dnsServer)) issues.push(error("dns.invalid-address", { value: config.dnsServer }));
      }
      // Numéros de lignes (v40) : central seulement, prise de ligne existante, tranche réservée à la fiction, numéro unique.
      const numbered = Object.entries(config.lineNumbers);
      if (numbered.length > 0 && model.kind !== "exchange") issues.push(error("phone.number-not-supported", { deviceId: device.id, deviceName: device.name }));
      else {
        for (const [portId, number] of numbered) {
          if (findPort(device.model, portId)?.medium !== "rj11") issues.push(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId }));
          else if (!isFictionalNumber(number)) issues.push(error("phone.number-not-fictional", { number }));
          const owner = numberOwners.get(number);
          if (owner === undefined) numberOwners.set(number, { deviceName: device.name, portId });
          else issues.push(error("phone.duplicate-number", { number, deviceName: owner.deviceName, portId: owner.portId }));
        }
      }
      // Téléphonie sur IP (v41) : compte SIP sur un téléphone IP, extensions sur un IPBX ; une extension par poste et par serveur.
      if (config.sip !== null) {
        if (model.kind !== "ip-phone") issues.push(error("sip.not-supported", { deviceId: device.id, deviceName: device.name }));
        else if (!isDnsAddress(config.sip.server)) issues.push(error("sip.invalid-server", { value: config.sip.server }));
        else {
          const key = `${config.sip.server}/${config.sip.extension}`;
          const owner = sipOwners.get(key);
          if (owner === undefined) sipOwners.set(key, device.name);
          else issues.push(error("sip.duplicate-extension", { extension: config.sip.extension, server: config.sip.server, deviceName: owner, otherDeviceName: device.name }));
        }
      }
      if (config.pbxExtensions.length > 0 && model.kind !== "ipbx") issues.push(error("pbx.not-supported", { deviceId: device.id, deviceName: device.name }));
      // Priorité à la voix (v42) : équipements qui acheminent des trames seulement.
      if (config.voicePriority && !(VOICE_PRIORITY_KINDS as readonly string[]).includes(model.kind)) issues.push(error("qos.not-supported", { deviceId: device.id, deviceName: device.name }));
      // Applications de test (v17) : seuls les PC écoutent des ports (ordre et bornes vérifiés par le schéma).
      if (config.listeningPorts.length > 0 && model.kind !== "pc") issues.push(error("app.not-a-pc", { deviceId: device.id, deviceName: device.name }));
      if (config.dnsRecords !== null) {
        if (model.kind !== "router") issues.push(error("dns.server-not-supported", { deviceId: device.id, deviceName: device.name }));
        for (const address of Object.values(config.dnsRecords)) {
          if (!isDnsAddress(address)) issues.push(error("dns.invalid-address", { value: address }));
        }
      }
      if (config.ospfv3) {
        if (!canRouteIpv6(device.model)) issues.push(error("ipv6.routing-not-supported", {}));
        for (const portId of Object.keys(config.ospfv3.areas)) {
          if (!supportsIpv6Port(device.model, portId)) issues.push(error("ipv6.interface-not-supported", { portId }));
        }
      }
      if (config.ipv6Forwarding && !canRouteIpv6(device.model)) issues.push(error("ipv6.routing-not-supported", {}));
      for (const [portId, address] of Object.entries(config.ipv6Interfaces ?? {})) {
        if (!supportsIpv6Port(device.model, portId)) {
          issues.push(error("ipv6.interface-not-supported", { portId }));
        }
        if (address.slaac && (model.kind !== "pc" || address.global !== null)) issues.push(error("ipv6.slaac-invalid-interface", { portId }));
        if (address.advertise && (!canRouteIpv6(device.model) || !config.ipv6Forwarding || address.global?.prefixLength !== 64)) {
          issues.push(error("ipv6.advertise-invalid-interface", { portId }));
        }
        if (address.dhcpClient && (model.kind !== "pc" || address.global !== null || address.slaac)) issues.push(error("dhcpv6.client-invalid-interface", { portId }));
        if (address.dhcpPool) {
          const first = parseIpv6(address.dhcpPool.start);
          const last = parseIpv6(address.dhcpPool.end);
          const own = address.global ? parseIpv6(address.global.address) : null;
          if (!canRouteIpv6(device.model) || address.global?.prefixLength !== 64 || first === null || last === null || own === null ||
            first > last || last - first >= 256n || first === ipv6Network(first, 64) || (own >= first && own <= last) ||
            ipv6Network(first, 64) !== ipv6Network(own, 64) || ipv6Network(last, 64) !== ipv6Network(own, 64)) {
            issues.push(error("dhcpv6.invalid-pool", { portId }));
          }
        }
      }
      for (const route of config.ipv6Routes ?? []) {
        const address = parseIpv6(route.destination);
        if ((!canRouteIpv6(device.model) && model.kind !== "pc") || address === null ||
          ipv6Network(address, route.prefixLength) !== address || (route.outPort && !supportsIpv6Port(device.model, route.outPort))) {
          issues.push(error("ipv6.invalid-route", { value: route.destination }));
        }
      }
      for (const [portId, portConfig] of Object.entries(config.interfaces)) {
        if (portConfig.ipv4 && findPort(device.model, portId)?.medium === "console") {
          issues.push(error("serial.console-address", { portId }));
        }
        if (portId.includes(".")) {
          // Sous-interface 802.1Q (v5) : routeur seulement, port parent existant, VLAN 1 à 4094.
          const sub = parseSubinterface(portId);
          if (!sub) issues.push(error("config.invalid-subinterface", { deviceId: device.id, deviceName: device.name, portId }));
          else if (model.kind !== "router") issues.push(error("config.subinterface-not-supported", { deviceId: device.id, deviceName: device.name, portId }));
          else if (!findPort(device.model, sub.parent)) issues.push(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: sub.parent }));
        } else if (!findPort(device.model, portId) && !(portId === MANAGEMENT_INTERFACE && isManagedModel(device.model))) {
          issues.push(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId }));
        } else if (portConfig.ipv4 !== null && !model.ipCapable && portId !== MANAGEMENT_INTERFACE) {
          issues.push(error("config.not-ip-capable", { deviceId: device.id, deviceName: device.name }));
        }
        if (portConfig.dhcp) {
          // Adressage automatique : PC seulement, sans adresse ni passerelle manuelles.
          const params = { deviceId: device.id, deviceName: device.name, portId };
          if (model.kind !== "pc" && !(portId === MANAGEMENT_INTERFACE && isManagedModel(device.model))) issues.push(error("config.dhcp-client-not-supported", params));
          else if (portConfig.ipv4 !== null) issues.push(error("config.dhcp-with-address", params));
          else if (config.defaultGateway !== null) issues.push(error("config.dhcp-with-gateway", { ...params, gateway: config.defaultGateway }));
        }
      }
      const poolIds = Object.keys(config.dhcpPools);
      const relayIds = Object.keys(config.dhcpRelays ?? {});
      if ((poolIds.length > 0 || relayIds.length > 0 || Object.keys(config.dhcpRelayPools ?? {}).length > 0) && model.kind !== "router") {
        issues.push(error("config.dhcp-server-not-supported", { deviceId: device.id, deviceName: device.name }));
      }
      for (const portId of new Set([...poolIds, ...relayIds])) {
        const sub = parseSubinterface(portId);
        if ((portId.includes(".") && !sub) || !findPort(device.model, sub ? sub.parent : portId)) {
          issues.push(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId }));
        }
      }
      if (config.stp !== null && model.kind !== "switch") issues.push(error("config.stp-not-supported", { deviceId: device.id, deviceName: device.name }));
      if (config.lldp && model.kind !== "switch" && model.kind !== "router") issues.push(error("config.lldp-not-supported", { deviceName: device.name }));
      const aggregationIds = Object.keys(config.linkAggregation ?? {});
      const switchportIds = new Set([...Object.keys(config.switchports), ...Object.keys(config.macLimits ?? {}), ...(config.dhcpTrustedPorts ?? [])]);
      const hasInspection = config.dhcpTrustedPorts !== undefined || config.arpBindings !== undefined;
      if ((Object.keys(config.macLimits ?? {}).length > 0 || aggregationIds.length > 0 || hasInspection) && isManagedModel(device.model)) {
        issues.push(error("cloud.managed-device", { deviceId: device.id, deviceName: device.name }));
      }
      if ((switchportIds.size > 0 || aggregationIds.length > 0 || hasInspection) && model.kind !== "switch") {
        issues.push(error("config.switchports-not-supported", { deviceId: device.id, deviceName: device.name }));
      }
      for (const portId of switchportIds) {
        if (!findPort(device.model, portId)) issues.push(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId }));
      }
      for (const portId of aggregationIds) {
        if (!findPort(device.model, portId) && !isCage(device, portId)) {
          issues.push(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId }));
        }
      }
      if (config.defaultGateway !== null && !hasHostStack(device.model)) {
        issues.push(error("config.gateway-not-supported", { deviceId: device.id, deviceName: device.name }));
      }
      if (config.staticRoutes.length > 0 && !isForwarding(model.kind)) {
        issues.push(error("config.routes-not-supported", { deviceId: device.id, deviceName: device.name }));
      }
    }
    if (!(device.id in doc.layout.devices)) {
      issues.push(error("layout.missing", { deviceId: device.id, deviceName: device.name }));
    }
  }
  for (const deviceId of Object.keys(doc.configurations)) {
    if (!devices.has(deviceId)) issues.push(error("config.unknown-device", { deviceId }));
  }
  for (const deviceId of Object.keys(doc.layout.devices)) {
    if (!devices.has(deviceId)) issues.push(error("layout.unknown-device", { deviceId }));
  }
  const annotationIds = new Set<string>();
  for (const annotation of doc.layout.annotations) {
    if (annotationIds.has(annotation.id)) issues.push(error("annotation.duplicate-id", { annotationId: annotation.id }));
    annotationIds.add(annotation.id);
  }
  return issues;
}

interface ConfiguredInterface {
  device: Device;
  portId: string;
  ipv4: Ipv4Interface;
}

/** Interfaces portant une adresse IPv4, dans l'ordre du document. */
export function configuredInterfaces(doc: NfgDocument): ConfiguredInterface[] {
  const result: ConfiguredInterface[] = [];
  for (const device of doc.topology.devices) {
    const config = doc.configurations[device.id];
    if (!config) continue;
    for (const port of getModel(device.model).ports) {
      const ipv4 = config.interfaces[port.id]?.ipv4;
      if (ipv4) result.push({ device, portId: port.id, ipv4 });
      // Sous-interfaces du port, par VLAN croissant.
      const subinterfaces = Object.entries(config.interfaces)
        .flatMap(([id, value]) => {
          const sub = parseSubinterface(id);
          return sub?.parent === port.id && value.ipv4 ? [{ id, vlan: sub.vlan, ipv4: value.ipv4 }] : [];
        })
        .sort((a, b) => a.vlan - b.vlan);
      for (const sub of subinterfaces) result.push({ device, portId: sub.id, ipv4: sub.ipv4 });
    }
    // Équipement géré : interface de gestion intégrée (v26).
    const management = isManagedModel(device.model) ? config.interfaces[MANAGEMENT_INTERFACE]?.ipv4 : undefined;
    if (management) result.push({ device, portId: MANAGEMENT_INTERFACE, ipv4: management });
  }
  return result;
}

function checkAddressing(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const interfaces = configuredInterfaces(doc);

  for (const item of interfaces) {
    const reason = unassignableReason(item.ipv4);
    if (reason) {
      issues.push(
        error("ipv4.unassignable", {
          deviceId: item.device.id,
          deviceName: item.device.name,
          portId: item.portId,
          address: item.ipv4.address,
          reason,
        }),
      );
    }
  }

  // Un même équipement ne peut pas avoir deux interfaces dans des réseaux qui se chevauchent.
  for (let i = 0; i < interfaces.length; i += 1) {
    for (let j = i + 1; j < interfaces.length; j += 1) {
      const a = interfaces[i];
      const b = interfaces[j];
      if (!a || !b) continue;
      if (a.device.id === b.device.id && subnetsOverlap(a.ipv4, b.ipv4)) {
        issues.push(
          error("ipv4.overlap", {
            deviceId: b.device.id,
            deviceName: b.device.name,
            portId: b.portId,
            otherPortId: a.portId,
            network: networkCidr(a.ipv4),
          }),
        );
      }
      if (a.ipv4.address === b.ipv4.address && a.device.id !== b.device.id) {
        issues.push(
          warning("ipv4.duplicate-address", {
            deviceId: b.device.id,
            deviceName: b.device.name,
            portId: b.portId,
            address: b.ipv4.address,
            otherDeviceId: a.device.id,
            otherDeviceName: a.device.name,
            otherPortId: a.portId,
          }),
        );
      }
    }
  }

  for (const device of doc.topology.devices) {
    const gateway = doc.configurations[device.id]?.defaultGateway;
    if (!gateway) continue;
    issues.push(...checkGateway(doc, device, gateway));
  }
  return issues;
}

function checkGateway(doc: NfgDocument, device: Device, gateway: string): Issue[] {
  const base = { deviceId: device.id, deviceName: device.name, gateway };
  const gatewayValue = parseIpv4(gateway);
  if (gatewayValue === null) return [];
  const reason = unassignableReason({ address: gateway, prefixLength: 32 });
  if (reason) return [error("gateway.unassignable", { ...base, reason })];

  const own = configuredInterfaces(doc).filter((item) => item.device.id === device.id);
  if (own.length === 0) return [warning("gateway.without-address", base)];
  if (own.some((item) => item.ipv4.address === gateway)) return [warning("gateway.is-own-address", base)];
  const reachable = own.some((item) => {
    const address = parseIpv4(item.ipv4.address);
    return address !== null && inSameSubnet(address, gatewayValue, item.ipv4.prefixLength);
  });
  const first = own[0];
  return reachable || !first ? [] : [warning("gateway.outside-subnet", { ...base, network: networkCidr(first.ipv4) })];
}

/** Raison pour laquelle un prochain saut n'est pas une adresse d'hôte joignable. */
function nextHopReason(nextHop: number, own: readonly ConfiguredInterface[]): UnassignableReason | null {
  const generic = unassignableReason({ address: formatIpv4(nextHop), prefixLength: 32 });
  if (generic) return generic;
  for (const item of own) {
    const address = parseIpv4(item.ipv4.address);
    if (address === null || item.ipv4.prefixLength > 30 || !inSameSubnet(address, nextHop, item.ipv4.prefixLength)) continue;
    if (nextHop === networkAddress(address, item.ipv4.prefixLength)) return "network-address";
    if (nextHop === broadcastAddress(address, item.ipv4.prefixLength)) return "broadcast-address";
  }
  return null;
}

function checkRoute(device: Device, route: StaticRoute, own: readonly ConfiguredInterface[]): Issue[] {
  const base = { deviceId: device.id, deviceName: device.name, destination: route.destination, prefixLength: route.prefixLength };
  const destination = parseIpv4(route.destination);
  const nextHop = parseIpv4(route.nextHop);
  if (destination === null || nextHop === null) return [];
  const issues: Issue[] = [];

  // Comme sur un routeur réel, la destination doit être l'adresse du réseau
  // (ex. 10.0.2.0/24 et non 10.0.2.7/24) : sinon la saisie est ambiguë.
  const network = networkAddress(destination, route.prefixLength);
  if (network !== destination) {
    issues.push(error("route.not-network-address", { ...base, network: formatIpv4(network) }));
  }

  const reason = nextHopReason(nextHop, own);
  if (reason) {
    issues.push(error("route.invalid-next-hop", { ...base, nextHop: route.nextHop, reason }));
  } else if (own.some((item) => item.ipv4.address === route.nextHop)) {
    issues.push(error("route.next-hop-is-own-address", { ...base, nextHop: route.nextHop }));
  } else {
    // Simplification documentée : le prochain saut doit appartenir à un réseau
    // directement connecté (pas de résolution récursive). La route est
    // acceptée mais restera inactive tant que ce n'est pas le cas.
    const connected = own.some((item) => {
      const address = parseIpv4(item.ipv4.address);
      return address !== null && inSameSubnet(address, nextHop, item.ipv4.prefixLength);
    });
    if (!connected) issues.push(warning("route.next-hop-not-connected", { ...base, nextHop: route.nextHop }));
  }
  return issues;
}

function checkRoutes(doc: NfgDocument): Issue[] {
  const issues: Issue[] = [];
  const interfaces = configuredInterfaces(doc);
  for (const device of doc.topology.devices) {
    const routes = doc.configurations[device.id]?.staticRoutes ?? [];
    if (routes.length === 0 || !isForwarding(getModel(device.model).kind)) continue;
    const own = interfaces.filter((item) => item.device.id === device.id);
    const firewall = doc.configurations[device.id]?.firewall;
    const seen = new Set<string>();
    for (const route of routes) {
      // Pare-feux logiques (v25) : un même préfixe peut exister une fois par pare-feu logique (celui de l'interface du prochain saut).
      const nextHop = parseIpv4(route.nextHop);
      const exit = nextHop === null ? undefined : own.find((item) => {
        const address = parseIpv4(item.ipv4.address);
        return address !== null && inSameSubnet(nextHop, address, item.ipv4.prefixLength);
      });
      const domain = firewall && firewall.domains.length > 0 && exit ? `${domainOf(firewall, exit.portId)}|` : "";
      const key = `${domain}${route.destination}/${String(route.prefixLength)}`;
      if (seen.has(key)) {
        issues.push(
          error("route.duplicate", {
            deviceId: device.id,
            deviceName: device.name,
            destination: route.destination,
            prefixLength: route.prefixLength,
          }),
        );
        continue;
      }
      seen.add(key);
      issues.push(...checkRoute(device, route, own));
    }
  }
  return issues;
}

/**
 * Boucle de commutation : un cycle formé uniquement de switches (câbles
 * parallèles compris), dont au moins un switch n'a pas STP activé : une
 * trame diffusée peut y tourner indéfiniment. Une boucle entre switches qui
 * ont tous STP activé est normale (redondance). Avertissement seulement.
 */
function checkSwitchLoops(doc: NfgDocument): Issue[] {
  const switches = new Map(
    doc.topology.devices.filter((device) => getModel(device.model).kind === "switch").map((device) => [device.id, device]),
  );
  const parent = new Map<string, string>();
  const root = (id: string): string => {
    let current = id;
    for (let next = parent.get(current); next !== undefined && next !== current; next = parent.get(current)) current = next;
    return current;
  };
  const loops: { link: Link; deviceA: Device; deviceB: Device }[] = [];
  // Un lien qui traverse un panneau ou une prise (v36) relie les ports actifs aux extrémités de sa chaîne.
  const chained = new Set<string>();
  const grouped = new Set<string>();
  for (const link of doc.topology.links) {
    if (chained.has(link.id)) continue;
    const chain = link.copper ? copperChain(doc, link.id) : null;
    for (const segment of chain?.segments ?? []) chained.add(segment.link.id);
    const [a, b] = chain ? chain.ends : link.endpoints;
    const deviceA = switches.get(a.deviceId);
    const deviceB = switches.get(b.deviceId);
    if (!deviceA || !deviceB || deviceA.id === deviceB.id) continue;
    const groupA = doc.configurations[a.deviceId]?.linkAggregation?.[a.portId];
    const groupB = doc.configurations[b.deviceId]?.linkAggregation?.[b.portId];
    if (groupA !== undefined || groupB !== undefined) {
      if (groupA === undefined || groupB === undefined) continue;
      const bundle = [a.deviceId + "/" + String(groupA), b.deviceId + "/" + String(groupB)].sort().join("|");
      if (grouped.has(bundle)) continue;
      grouped.add(bundle);
    }
    const rootA = root(deviceA.id);
    const rootB = root(deviceB.id);
    if (rootA === rootB) loops.push({ link, deviceA, deviceB });
    else parent.set(rootA, rootB);
  }
  // Composantes protégées : tous leurs switches ont STP activé.
  const unprotected = new Set([...switches.keys()].filter((id) => doc.configurations[id]?.stp?.enabled !== true).map(root));
  return loops
    .filter(({ deviceA }) => unprotected.has(root(deviceA.id)))
    .map(({ link, deviceA, deviceB }) =>
      warning("topology.switch-loop", { linkId: link.id, deviceId: deviceA.id, deviceName: deviceA.name, otherDeviceId: deviceB.id, otherDeviceName: deviceB.name }),
    );
}
