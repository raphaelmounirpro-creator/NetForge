import type { FirewallLogView, FirewallSessionView, FirewallView } from "@netforge/engine";
import type { FirewallConfig } from "@netforge/project";
import { fill, messages } from "./index";
import { formatSimTime } from "./simulation";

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
    fromZone: t.zones[session.fromZone],
    toZone: t.zones[session.toZone],
    policyId: session.policyId,
    state: r.states[session.state],
    packets: session.packets,
    expires: formatSimTime(session.expiresAt),
  });
}

export function firewallLogText(entry: FirewallLogView): string {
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
  });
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

/** Objets et groupes, une ligne chacun (console « show firewall objects »). */
export function firewallObjectLines(firewall: FirewallConfig): string[] {
  const lines = [
    ...firewall.addresses.map((item) => `${item.name}  ${item.address}/${String(item.prefixLength)}`),
    ...firewall.addressGroups.map((item) => `${item.name}  { ${item.members.join(", ")} }`),
    ...firewall.services.map((item) => `${item.name}  ${item.protocol.toUpperCase()} ${item.from === item.to ? String(item.from) : `${String(item.from)}-${String(item.to)}`}`),
    ...firewall.serviceGroups.map((item) => `${item.name}  { ${item.members.join(", ")} }`),
  ];
  return lines.length > 0 ? lines : [t.noObjects];
}
