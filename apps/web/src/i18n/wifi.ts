import type { DeviceView } from "@netforge/engine";
import { fill, messages } from "./index";
import { formatSimTime } from "./simulation";

/** Textes de l'état Wi-Fi (portable et point d'accès), partagés par le panneau, la console et le formulaire. */
const w = messages.wifi;

export function wifiClientLine(view: NonNullable<DeviceView["wifi"]>): { label: string; detail: string; ok: boolean } {
  const associated = view.status === "associated";
  return {
    label: fill(w.clientLine, {
      ssid: view.ssid ?? w.none,
      status: w.statuses[view.status],
      reason: view.reason === null || associated ? "" : fill(w.clientReason, { reason: w.reasons[view.reason] }),
    }),
    detail: fill(w.clientDetail, {
      ap: view.apName ?? w.none,
      bssid: view.bssid ?? w.none,
      security: view.security === null ? w.none : w.securities[view.security],
      vlan: view.vlan ?? w.none,
      identity: view.identity === null ? "" : fill(w.clientIdentity, { identity: view.identity }),
      portal: w.portals[view.portal],
    }),
    ok: associated,
  };
}

/** SSID diffusés par un point d'accès (port interne, BSSID, nombre de clients). */
export function accessPointSsidLines(view: NonNullable<DeviceView["accessPoint"]>): Array<{ label: string; detail: string }> {
  return view.ssids.map((ssid) => ({
    label: fill(w.apSsid, { name: ssid.name, security: w.securities[ssid.security], vlan: ssid.vlan, clients: ssid.clients }),
    detail: fill(w.apSsidDetail, { port: ssid.portId, bssid: ssid.bssid, portal: ssid.captivePortal ? w.apSsidPortal : "" }),
  }));
}

/** Clients associés d'un point d'accès : MAC, IP apprise, SSID, identité 802.1X, portail captif. */
export function accessPointClientLines(view: NonNullable<DeviceView["accessPoint"]>): Array<{ label: string; detail: string }> {
  return view.clients.map((client) => ({
    label: fill(w.apClient, { name: client.deviceName, mac: client.mac, ssid: client.ssid }),
    detail: fill(w.apClientDetail, {
      address: client.address ?? w.none,
      identity: client.identity === null ? "" : fill(w.clientIdentity, { identity: client.identity }),
      portal: w.portals[client.portal],
      since: formatSimTime(client.since),
    }),
  }));
}

/** Sortie de « show wifi » : association du portable, ou SSID puis clients du point d'accès. */
export function showWifi(view: DeviceView): string[] {
  if (view.wifi) {
    const line = wifiClientLine(view.wifi);
    return [line.label, line.detail];
  }
  if (!view.accessPoint) return [];
  const ssids = accessPointSsidLines(view.accessPoint).map((line) => `${line.label} · ${line.detail}`);
  const clients = accessPointClientLines(view.accessPoint).map((line) => `${line.label} · ${line.detail}`);
  return [
    w.apTitle,
    ...(ssids.length === 0 ? [w.apNone] : ssids),
    w.apClientsTitle,
    ...(clients.length === 0 ? [w.apClientsNone] : clients),
  ];
}
