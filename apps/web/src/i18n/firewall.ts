import type { DeviceView, FirewallLogView, FirewallSessionView, FirewallView } from "@netforge/engine";
import { formatClockTime, ROOT_DOMAIN, type FirewallConfig, type FirewallProfile, type FirewallSchedule, type FirewallVirtualIp } from "@netforge/project";
import { fill, messages } from "./index";
import { formatDuration, formatSimTime, spiText } from "./simulation";

/** Textes de l'état d'exécution du pare-feu, partagés par le panneau et la console. */
const t = messages.firewall;
const r = t.runtime;

export function firewallPolicyLabel(policy: { readonly id: number; readonly name: string }): string {
  return policy.name === "" ? fill(t.policyUnnamed, { id: policy.id }) : fill(t.policyNamed, { id: policy.id, name: policy.name });
}

export function firewallSessionText(session: FirewallSessionView): string {
  return fill(r.session, {
    id: session.id,
    protocol: session.protocol.toUpperCase(),
    source: session.source,
    sourcePort: session.sourcePort,
    destination: session.destination,
    destinationPort: session.destinationPort,
    nat:
      session.natSource === session.source && session.natSourcePort === session.sourcePort && session.natDestination === session.destination && session.natDestinationPort === session.destinationPort
        ? ""
        : fill(r.sessionNat, { source: session.natSource, sourcePort: session.natSourcePort, destination: session.natDestination, destinationPort: session.natDestinationPort }),
    fromZone: t.zones[session.fromZone],
    toZone: t.zones[session.toZone],
    policyId: session.policyId,
    state: r.states[session.state],
    packets: session.packets,
    expires: formatSimTime(session.expiresAt),
  }) + (session.domain === ROOT_DOMAIN ? "" : fill(r.domainSuffix, { domain: session.domain }));
}

export function firewallLogText(entry: FirewallLogView): string {
  const domain = entry.domain === ROOT_DOMAIN ? "" : fill(r.domainSuffix, { domain: entry.domain });
  return fill(r.logEntry, {
    time: formatSimTime(entry.time),
    action: t.actions[entry.action],
    policy: entry.policyId === 0 ? r.implicitPolicy : fill(r.policy, { id: entry.policyId }),
    protocol: entry.protocol.toUpperCase(),
    source: entry.source,
    destination: entry.destination,
    port: entry.port === null ? "" : fill(r.port, { port: entry.port }),
    fromZone: entry.fromZone ? t.zones[entry.fromZone] : t.zoneNone,
    toZone: entry.toZone ? t.zones[entry.toZone] : t.zoneNone,
    event:
      entry.event === "traffic" || entry.detail === null
        ? ""
        : fill(r.logEvent, { event: t.events[entry.event], detail: entry.detail in t.categories ? t.categories[entry.detail as keyof typeof t.categories] : entry.detail in t.applications ? t.applications[entry.detail as keyof typeof t.applications] : entry.detail }),
  }) + domain;
}

/** Pare-feux logiques : interfaces et sessions de chacun (vide sans pare-feu logique). */
export function domainLines(view: FirewallView): string[] {
  return view.domains.map((domain) => fill(r.domainLine, { name: domain.name, interfaces: domain.interfaces.length === 0 ? r.domainNone : domain.interfaces.join(", "), sessions: domain.sessions }));
}

export function profileText(item: FirewallProfile): string {
  const options = [item.ips ? t.profileIps : "", item.antivirus ? t.profileAntivirus : "", item.tlsInspection ? t.profileTls : ""].filter(Boolean);
  return fill(t.profileText, {
    categories: item.categories.length === 0 ? t.profileNoBlock : item.categories.map((category) => t.categories[category]).join(", "),
    applications: item.applications.length === 0 ? t.profileNoBlock : item.applications.map((application) => t.applications[application]).join(", "),
    options: options.length === 0 ? "" : ` · ${options.join(" · ")}`,
  });
}

export function firewallClockText(clock: { readonly day: keyof typeof t.days; readonly minutes: number }): string {
  return fill(r.wallClock, { day: t.days[clock.day], time: `${String(Math.floor(clock.minutes / 60)).padStart(2, "0")}:${String(clock.minutes % 60).padStart(2, "0")}` });
}

/** Tunnels VPN : état, cause, SPI et compteurs (panneau d'exécution et console). */
export function tunnelLines(view: FirewallView): Array<{ label: string; detail: string; up: boolean }> {
  const s = messages.simulation;
  return view.tunnels.map((tunnel) => ({
    label: fill(r.tunnel, {
      name: tunnel.name,
      interface: tunnel.interface,
      peer: tunnel.peer,
      status: s.vpnStatuses[tunnel.status],
      reason: tunnel.reason === null ? "" : fill(r.tunnelReason, { reason: tunnel.reason === "dpd" ? r.tunnelDeadPeer : s.ikeReasons[tunnel.reason] }),
    }),
    detail: fill(r.tunnelDetail, {
      local: tunnel.localNetworks.join(", "),
      remote: tunnel.remoteNetworks.join(", "),
      role: s.vpnRoles[tunnel.initiator ? "initiator" : "responder"],
      inbound: tunnel.inboundSpi === null ? "—" : spiText(tunnel.inboundSpi),
      outbound: tunnel.outboundSpi === null ? "—" : spiText(tunnel.outboundSpi),
      out: tunnel.packetsOut,
      in: tunnel.packetsIn,
      misses: tunnel.dpdMisses === 0 ? "" : fill(r.tunnelMisses, { misses: tunnel.dpdMisses }),
    }),
    up: tunnel.status === "up",
  }));
}

/** Haute disponibilité : rôle et priorités, pair, adresses virtuelles, sessions recopiées. */
export function haLines(view: FirewallView): { lines: string[]; active: boolean } | null {
  const ha = view.ha;
  if (!ha) return null;
  const s = messages.simulation;
  return {
    lines: [
      fill(r.haLine, { group: ha.group, role: s.haRoles[ha.role], effective: ha.effectivePriority, priority: ha.priority }),
      ha.peer ? fill(r.haPeer, { role: s.haRoles[ha.peer.role], priority: ha.peer.priority, time: formatSimTime(ha.peer.lastSeen) }) : r.haNoPeer,
      ...ha.virtualAddresses.map((item) => fill(r.haVirtual, { address: item.address, interface: item.interface, mac: item.mac })),
      fill(r.haSynced, { count: ha.syncedSessions }),
    ],
    active: ha.role === "active",
  };
}

/** Gestion d'un équipement géré : état, site, contrôleur, version appliquée. */
export function managedLines(view: NonNullable<DeviceView["managed"]>): { label: string; detail: string; ok: boolean } {
  return {
    label: fill(r.managedLine, { serial: view.serial, status: r.managedStatuses[view.status], site: view.site === null ? "" : fill(r.managedSite, { site: view.site }) }),
    detail: fill(r.managedDetail, {
      controller: view.controller ?? r.none,
      version: view.appliedVersion ?? r.none,
      firmware: view.firmware,
      update: view.update === null ? "" : fill(r.managedUpdate, { version: view.update.version, phase: r.updatePhases[view.update.phase], until: formatSimTime(view.update.until) }),
      contact: view.lastContact === null ? r.none : formatSimTime(view.lastContact),
      missed: view.missed === 0 ? "" : fill(r.managedMissed, { missed: view.missed }),
    }),
    ok: view.status === "adopted",
  };
}

/** Équipements vus par le contrôleur du Cloud Manager. */
export function controllerLines(view: NonNullable<DeviceView["controller"]>): Array<{ label: string; detail: string; online: boolean }> {
  return view.devices.map((device) => ({
    label: fill(r.controllerLine, { serial: device.serial, status: r.controllerStatuses[device.status], claimed: device.claimed ? fill(r.controllerClaimed, { site: device.site ?? r.none }) : r.controllerUnclaimed }),
    detail: fill(r.controllerDetail, {
      public: device.publicAddress,
      management: device.managementAddress ?? r.none,
      reported: device.reportedVersion ?? r.none,
      expected: device.expectedVersion ?? r.none,
      firmware: device.firmware ?? r.none,
      target: device.targetFirmware === null ? "" : fill(r.controllerTarget, { version: device.targetFirmware }),
      seen: formatSimTime(device.lastSeen),
    }),
    online: device.status === "online",
  }));
}

/** Postes connectés à l'accès distant d'un pare-feu. */
export function remoteClientLines(view: FirewallView): Array<{ label: string; detail: string }> {
  return view.remoteClients.map((client) => ({
    label: fill(r.remoteClient, { address: client.address, peer: client.peer }),
    detail: fill(r.remoteClientDetail, {
      inbound: spiText(client.inboundSpi),
      outbound: client.outboundSpi === null ? "—" : spiText(client.outboundSpi),
      out: client.packetsOut,
      in: client.packetsIn,
      misses: client.dpdMisses === 0 ? "" : fill(r.tunnelMisses, { misses: client.dpdMisses }),
    }),
  }));
}

/** Client VPN d'un PC : passerelle, état et cause, adresse attribuée et compteurs. */
export function vpnClientLine(client: NonNullable<DeviceView["vpnClient"]>): { label: string; detail: string; up: boolean } {
  const s = messages.simulation;
  const reason =
    client.reason === null ? "" : client.reason === "dpd" ? r.vpnClientDeadPeer : client.reason === "local" ? r.vpnClientLocal : s.ikeReasons[client.reason];
  return {
    label: fill(r.vpnClientLine, { gateway: client.gateway, status: s.vpnStatuses[client.status], reason: reason === "" ? "" : fill(r.tunnelReason, { reason }) }),
    detail: fill(r.vpnClientDetail, {
      address: client.address ?? "—",
      networks: client.networks.length === 0 ? "—" : client.networks.join(", "),
      inbound: client.inboundSpi === null ? "—" : spiText(client.inboundSpi),
      outbound: client.outboundSpi === null ? "—" : spiText(client.outboundSpi),
      out: client.packetsOut,
      in: client.packetsIn,
    }),
    up: client.status === "up",
  };
}

/** État SD-WAN : membre actif, cible des sondes, puis chaque membre (configuration et état). */
export function sdwanLines(view: FirewallView): Array<{ label: string; detail: string; up: boolean }> | null {
  const sdwan = view.sdwan;
  if (!sdwan) return null;
  return sdwan.members.map((member) => ({
    label: fill(r.sdwanMember, { interface: member.interface, gateway: member.gateway, priority: member.priority }),
    detail: fill(r.sdwanMemberState, {
      state: r.sdwanStates[member.state],
      failures: member.failures,
      successes: member.successes,
      rtt: member.lastRtt === null ? "" : fill(r.sdwanRtt, { rtt: formatDuration(member.lastRtt) }),
    }),
    up: member.state === "up",
  }));
}

export function sdwanSummary(view: FirewallView): string[] {
  const sdwan = view.sdwan;
  if (!sdwan) return [r.sdwanNone];
  return [
    sdwan.active === null ? r.sdwanNoActive : fill(r.sdwanActive, { interface: sdwan.active }),
    sdwan.target === null ? r.sdwanTargetGateway : fill(r.sdwanTarget, { target: sdwan.target }),
  ];
}

/** Politiques dans l'ordre avec leurs compteurs, puis le refus implicite. */
export function firewallHitLines(view: FirewallView): Array<{ label: string; detail: string; enabled: boolean }> {
  return [
    ...view.policies.map((policy) => ({
      label: firewallPolicyLabel(policy),
      detail: [t.actions[policy.action], policy.enabled ? "" : t.flagDisabled, fill(r.hits, { count: policy.hits })].filter(Boolean).join(" · "),
      enabled: policy.enabled,
    })),
    { label: r.implicit, detail: fill(r.hits, { count: view.implicitHits }), enabled: true },
  ];
}

export function vipText(item: FirewallVirtualIp): string {
  return fill(t.vipText, {
    interface: item.interface,
    external: item.external,
    externalPort: item.protocol === null ? "" : ` ${item.protocol.toUpperCase()} ${String(item.externalPort)}`,
    mapped: item.mapped,
    mappedPort: item.protocol === null ? "" : ` ${item.protocol.toUpperCase()} ${String(item.mappedPort)}`,
  });
}

export function scheduleText(item: FirewallSchedule): string {
  return fill(t.scheduleText, { days: item.days.map((day) => t.days[day]).join(", "), start: formatClockTime(item.start), end: formatClockTime(item.end) });
}

/** Objets et groupes, une ligne chacun (console « show firewall objects »). */
export function firewallObjectLines(firewall: FirewallConfig): string[] {
  const lines = [
    ...firewall.addresses.map((item) => `${item.name}  ${item.address}/${String(item.prefixLength)}`),
    ...firewall.addressGroups.map((item) => `${item.name}  { ${item.members.join(", ")} }`),
    ...firewall.services.map((item) => `${item.name}  ${item.protocol.toUpperCase()} ${item.from === item.to ? String(item.from) : `${String(item.from)}-${String(item.to)}`}`),
    ...firewall.serviceGroups.map((item) => `${item.name}  { ${item.members.join(", ")} }`),
    ...firewall.pools.map((item) => `${item.name}  ${item.start}-${item.end}`),
    ...firewall.virtualIps.map((item) => `${item.name}  ${vipText(item)}`),
    ...firewall.schedules.map((item) => `${item.name}  ${scheduleText(item)}`),
    ...firewall.profiles.map((item) => `${item.name}  ${profileText(item)}`),
    ...firewall.domains.map((item) => `${item.name}  ${item.interfaces.join(", ")}`),
  ];
  return lines.length > 0 ? lines : [t.noObjects];
}
