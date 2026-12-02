import { cliPrompt, configurationCommands, interpret, type CliRequest } from "@netforge/project";
import { fill, formatIssue, messages } from "../../i18n";
import { formatCliError, helpLines, ipconfig, netstat, showArp, showDhcp, showDns, showInterfaces, showLldp, showMac, showOspf, showOspfDatabase, showRip, showVrrp, showBgp, showBandwidth, showPon, showRoutes, showStp, showVlans } from "../../i18n/console";
import { firewallHitLines, firewallLogText, firewallObjectLines, firewallSessionText, controllerLines, haLines, managedLines, remoteClientLines, sdwanLines, sdwanSummary, tunnelLines, vpnClientLine } from "../../i18n/firewall";
import { formatCommandError } from "../../i18n/simulation";
import { showWifi } from "../../i18n/wifi";
import { showPoe } from "../../i18n/poe";
import { cableTestLines } from "../../i18n/cabling";
import { showDsl } from "../../i18n/dsl";
import { formatPhoneNumber, showLines, showPhone, showSip } from "../../i18n/telephony";
import { useLabStore } from "../lab/store";
import { consoleKey, EMPTY_CONSOLE, useConsoleStore } from "./consoleStore";
import { networkFingerprint } from "./fingerprint";
import { simulation } from "./services";
import { useSimulationStore } from "./store";

const t = messages.console;

/**
 * Exécute une ligne de console : l'interpréteur (pur) décide de l'intention ;
 * les modifications passent par la même commande métier que les formulaires
 * (apply du projet), les demandes d'exécution par le moteur.
 */
export async function runConsoleLine(projectId: string, deviceId: string, line: string): Promise<void> {
  const lab = useLabStore.getState();
  const doc = lab.projects[projectId]?.document;
  const device = doc?.topology.devices.find((item) => item.id === deviceId);
  if (!doc || !device) return;
  const key = consoleKey(projectId, deviceId);
  const consoles = useConsoleStore.getState();
  const current = consoles.consoles[key] ?? EMPTY_CONSOLE;
  consoles.append(key, "input", [`${cliPrompt(device, current.mode)} ${line}`]);
  if (line.trim() !== "") consoles.remember(key, line.trim());

  const result = interpret(doc, deviceId, current.mode, line);
  consoles.setMode(key, result.mode);
  if (!result.ok) {
    consoles.append(key, "error", result.error ? formatCliError(result.error) : result.issues.map(formatIssue));
    return;
  }
  if (result.edit) {
    const applied = lab.apply(projectId, result.edit);
    if (!applied) consoles.append(key, "error", [t.readonly]);
    else if (!applied.ok) consoles.append(key, "error", applied.errors.map(formatIssue));
    else {
      const session = useSimulationStore.getState().session;
      const stale = session?.projectId === projectId && session.fingerprint !== networkFingerprint(applied.document);
      consoles.append(key, "info", [stale ? t.appliedStale : t.applied]);
      if (applied.warnings.length > 0) consoles.append(key, "error", applied.warnings.map(formatIssue));
    }
  }
  if (result.request) await handleRequest(projectId, deviceId, key, result.request);
}

async function handleRequest(projectId: string, deviceId: string, key: string, request: CliRequest): Promise<void> {
  const consoles = useConsoleStore.getState();
  const doc = useLabStore.getState().projects[projectId]?.document;
  if (!doc) return;
  const session = useSimulationStore.getState().session;
  const own = session?.projectId === projectId ? session : null;
  const view = own?.devices[deviceId];
  const stale = own !== null && own.fingerprint !== networkFingerprint(doc);

  const runtime = (lines: (names: NonNullable<typeof own>["names"]) => string[]) => {
    if (!own || !view) {
      consoles.append(key, "error", [t.notLoaded]);
      return;
    }
    consoles.append(key, "output", lines(own.names));
    if (stale) consoles.append(key, "info", [t.staleNote]);
  };

  switch (request.kind) {
    case "help":
      consoles.append(key, "output", helpLines(request.entries));
      return;
    case "clear-screen":
      consoles.clear(key);
      return;
    case "show-config": {
      const lines = configurationCommands(doc, deviceId);
      consoles.append(key, "output", lines.length > 0 ? lines : [t.noConfig]);
      return;
    }
    case "ipconfig":
      consoles.append(key, "output", ipconfig(doc, deviceId, view));
      return;
    case "show-vlans":
      consoles.append(key, "output", showVlans(doc, deviceId));
      return;
    case "show-pon":
      consoles.append(key, "output", showPon(doc, deviceId));
      return;
    case "show-bandwidth":
      consoles.append(key, "output", showBandwidth(doc, deviceId));
      return;
    case "show-dsl":
      // Estimation d'après le document, comme dans les propriétés de la ligne.
      consoles.append(key, "output", showDsl(doc, deviceId));
      return;
    case "cable-test":
      // Diagnostic du PHY : réflectométrie calculée par le moteur sur le câble du document.
      consoles.append(key, "output", cableTestLines(doc, deviceId, request.portId));
      return;
    case "show-interfaces":
      runtime(() => (view ? showInterfaces(view, own.linkPhy, own.links) : []));
      return;
    case "show-ospfv3":
      runtime(() => {
        const protocol = view?.ipv6?.ospfv3;
        if (!protocol) return [t.ospfv3Disabled];
        if (request.table === "database") return protocol.database.length
          ? [t.ospfv3DatabaseHeader, ...protocol.database.map(({ area, routerId, neighbors, prefixes }) =>
            `${String(area)}  ${routerId}  ${neighbors.join(", ") || "—"}  ${prefixes.join(", ") || "—"}`)]
          : [t.ospfv3EmptyDatabase];
        if (request.table === "neighbor") return protocol.neighbors.length
          ? [t.ospfv3NeighborHeader, ...protocol.neighbors.map(({ routerId, portId, address, area }) => `${routerId}  ${portId}  ${address}  ${String(area)}`)]
          : [t.ospfv3NoNeighbors];
        return [`OSPFv3 ${String(protocol.processId)} · Router ID ${protocol.routerId ?? "—"}`, ...protocol.interfaces.map(({ portId, area, up }) =>
          `${portId}  Area ${String(area)}  ${up ? "up" : "down"}`)];
      });
      return;
    case "show-ipv6":
      runtime(() => {
        const ipv6 = view?.ipv6;
        if (!ipv6) return [t.ipv6Unavailable];
        if (request.table === "interface brief") return ipv6.interfaces.flatMap(({ portId, up, addresses }) => [
          `${portId} [${up ? "up/up" : "down/down"}]`,
          ...addresses.map(({ address, prefixLength }) => `  ${address}/${String(prefixLength)}`),
        ]);
        if (request.table === "neighbors") return ipv6.neighbors.length
          ? [t.ipv6NeighborHeader, ...ipv6.neighbors.map(({ address, mac, portId }) => `${address}  ${mac}  ${portId}`)]
          : [t.ipv6NoNeighbors];
        const routes = ipv6.routes.filter((route) => request.table === "route" || route.kind === "static");
        return routes.length ? routes.map(({ destination, prefixLength, portId, nextHop, kind }) =>
          `${kind === "connected" ? "C" : kind === "static" ? "S" : kind === "slaac" ? "RA" : "O"}  ${destination}/${String(prefixLength)} via ${nextHop ?? t.ipv6Connected}, ${portId}`) : [t.ipv6NoRoutes];
      });
      return;
    case "show-routes":
      runtime(() => (view ? showRoutes(view) : []));
      return;
    case "show-arp":
      runtime((names) => (view ? showArp(view, names) : []));
      return;
    case "show-mac":
      runtime((names) => (view ? showMac(view, names) : []));
      return;
    case "show-stp":
      runtime((names) => (view ? showStp(view, names) : []));
      return;
    case "show-lldp":
      runtime((names) => (view ? showLldp(view, names) : []));
      return;
    case "show-etherchannel":
      runtime(() => view?.linkAggregation?.length
        ? view.linkAggregation.flatMap(({ group, capacityMbps, members }) => [
          fill(t.lagGroup, { group, capacityMbps }),
          ...members.map(({ portId, status }) => fill(t.lagMember, { portId, status: t.lagStates[status] })),
        ])
        : [t.lagNone]);
      return;
    case "show-dhcp":
      runtime((names) => (view ? showDhcp(view, names) : []));
      return;
    case "show-dns":
      runtime(() => (view ? showDns(view) : []));
      return;
    case "show-rip":
      runtime(() => (view ? showRip(view) : []));
      return;
    case "show-ospf":
      runtime(() => (view ? showOspf(view) : []));
      return;
    case "show-ospf-database":
      runtime(() => (view ? showOspfDatabase(view) : []));
      return;
    case "show-bgp":
      runtime(() => (view ? showBgp(view) : []));
      return;
    case "show-vrrp":
      runtime(() => (view ? showVrrp(view) : []));
      return;
    case "nslookup": {
      const reply = await simulation.nslookup(deviceId, request.name);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      consoles.append(key, "output", [fill(t.nslookupStart, { name: request.name })]);
      watchSession(key, reply.sessionId);
      if (stale) consoles.append(key, "info", [t.staleNote]);
      return;
    }
    case "netstat":
      runtime(() => (view ? netstat(view) : []));
      return;
    case "show-firewall-objects": {
      const firewall = doc.configurations[deviceId]?.firewall;
      consoles.append(key, "output", firewall ? firewallObjectLines(firewall) : [t.noConfig]);
      return;
    }
    case "show-firewall-policies":
      runtime(() => (view?.firewall ? firewallHitLines(view.firewall).map((line) => `${line.label} · ${line.detail}`) : []));
      return;
    case "show-firewall-sessions":
      runtime(() => (view?.firewall ? (view.firewall.sessions.length === 0 ? [messages.firewall.runtime.sessionsNone] : view.firewall.sessions.map(firewallSessionText)) : []));
      return;
    case "show-cloud":
      runtime(() => {
        if (view?.managed) {
          const line = managedLines(view.managed);
          return [line.label, line.detail];
        }
        if (view?.controller) {
          const lines = controllerLines(view.controller).map((line) => `${line.label} · ${line.detail}`);
          return [view.controller.organization, ...(lines.length === 0 ? [messages.firewall.runtime.controllerNone] : lines)];
        }
        return [messages.firewall.runtime.controllerNone];
      });
      return;
    case "show-ha":
      runtime(() => (view?.firewall ? (haLines(view.firewall)?.lines ?? [messages.firewall.haNone]) : []));
      return;
    case "show-wifi":
      runtime(() => (view ? showWifi(view) : []));
      return;
    case "show-poe":
      runtime((names) => (view ? showPoe(view.poe, names) : []));
      return;
    case "show-phone":
      runtime((names) => (view?.phone ? showPhone(view.name, view.phone, names) : []));
      return;
    case "show-lines":
      runtime((names) => (view?.exchange ? showLines(view.exchange, names) : []));
      return;
    case "show-sip":
      runtime(() => (view ? showSip(view) : []));
      return;
    case "traffic": {
      const reply = await simulation.traffic(deviceId, request.destination, request.rateMbps, request.seconds);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      consoles.append(key, "output", [fill(messages.quality.consoleStart, { destination: request.destination, rate: String(request.rateMbps).replace(".", ","), seconds: String(request.seconds).replace(".", ",") })]);
      if (stale) consoles.append(key, "info", [t.staleNote]);
      return;
    }
    case "phone": {
      // Poste analogique (v40) : l'action est appliquée par le moteur, son résultat s'écrit au journal.
      const reply = await simulation.phone(deviceId, request.action, request.action === "dial" ? request.number : undefined);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      // Le résultat (tonalité, sonnerie, occupation…) est expliqué au journal ; « show phone » donne l'état.
      consoles.append(key, "output", [request.action === "dial" ? fill(messages.telephony.console.sent.dial, { number: formatPhoneNumber(request.number) }) : messages.telephony.console.sent[request.action]]);
      if (stale) consoles.append(key, "info", [t.staleNote]);
      return;
    }
    case "wifi-connect": {
      const reply = await simulation.wifiConnect(deviceId, request.ssid, request.passphrase, request.identity, request.password);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      consoles.append(key, "output", [fill(messages.wifi.connectStart, { ssid: request.ssid })]);
      if (stale) consoles.append(key, "info", [t.staleNote]);
      return;
    }
    case "wifi-disconnect":
    case "wifi-accept": {
      const reply = request.kind === "wifi-disconnect" ? await simulation.wifiDisconnect(deviceId) : await simulation.wifiAccept(deviceId);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      consoles.append(key, "output", [request.kind === "wifi-disconnect" ? messages.wifi.disconnectStart : messages.wifi.acceptStart]);
      return;
    }
    case "show-vpn":
      runtime(() => {
        if (view?.kind === "pc") {
          if (!view.vpnClient) return [messages.simulation.vpnNoClient];
          const line = vpnClientLine(view.vpnClient);
          return [`${line.label} · ${line.detail}`];
        }
        if (!view?.firewall) return [];
        const lines = [...tunnelLines(view.firewall), ...remoteClientLines(view.firewall)].map((line) => `${line.label} · ${line.detail}`);
        return lines.length === 0 ? [messages.firewall.noObjects] : lines;
      });
      return;
    case "vpn-connect": {
      const reply = await simulation.vpnConnect(deviceId, request.gateway, request.keyId);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      consoles.append(key, "output", [fill(messages.simulation.vpnConnectStart, { gateway: request.gateway })]);
      if (stale) consoles.append(key, "info", [t.staleNote]);
      return;
    }
    case "vpn-disconnect": {
      const reply = await simulation.vpnDisconnect(deviceId);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      consoles.append(key, "output", [messages.simulation.vpnDisconnectStart]);
      return;
    }
    case "show-sdwan":
      runtime(() => (view?.firewall ? [...sdwanSummary(view.firewall), ...(sdwanLines(view.firewall) ?? []).map((line) => `${line.label} · ${line.detail}`)] : []));
      return;
    case "show-firewall-log":
      runtime(() => (view?.firewall ? (view.firewall.log.length === 0 ? [messages.firewall.runtime.logNone] : view.firewall.log.map(firewallLogText)) : []));
      return;
    case "web": {
      const reply = await simulation.web(deviceId, request.url);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      consoles.append(key, "output", [fill(t.webStart, { url: request.url })]);
      watchSession(key, reply.sessionId);
      return;
    }
    case "connect": {
      const reply = await simulation.connect(deviceId, request.destination, request.port, request.protocol);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      consoles.append(key, "output", [fill(t.connectStart, { protocol: request.protocol.toUpperCase(), destination: request.destination, port: request.port })]);
      watchSession(key, reply.sessionId);
      return;
    }
    case "dhcp": {
      const reply = await simulation.dhcp(deviceId, request.action);
      consoles.append(key, reply.ok ? "info" : "error", [reply.ok ? messages.simulation.runtime.dhcpQueued : formatCommandError(reply.code, reply.params)]);
      return;
    }
    case "clear-table": {
      const reply = await simulation.clearTable(deviceId, request.table);
      consoles.append(key, reply.ok ? "info" : "error", [reply.ok ? t.tableCleared[request.table] : formatCommandError(reply.code, reply.params)]);
      return;
    }
    case "traceroute": {
      const reply = await simulation.traceroute(deviceId, request.destination);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      consoles.append(key, "output", [fill(t.tracerouteStart, { destination: request.destination })]);
      watchSession(key, reply.sessionId);
      return;
    }
    case "ping": {
      const reply = await simulation.ping(deviceId, request.destination, request.count);
      if (!reply.ok) {
        consoles.append(key, "error", [formatCommandError(reply.code, reply.params)]);
        return;
      }
      consoles.append(key, "output", [fill(t.pingStart, { count: request.count, destination: request.destination })]);
      watchSession(key, reply.sessionId);
      return;
    }
  }
}

/** Suit un ping ou un nslookup : ses résultats s'afficheront dans la console au fil du calcul. */
function watchSession(key: string, sessionId: string | null): void {
  const consoles = useConsoleStore.getState();
  if (sessionId) {
    consoles.watch(sessionId, key);
    const latest = useSimulationStore.getState().session;
    if (latest) consoles.syncPings(latest);
  }
  if (useSimulationStore.getState().session?.mode === "paused") consoles.append(key, "info", [t.pingPaused]);
}
