import { getModel, isCopperFault, isOptical, type NfgDocument } from "@netforge/project";

/** Sérialisation à clés triées : deux objets égaux donnent toujours le même texte. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/**
 * Empreinte de la partie simulée d'un projet : équipements Ethernet/IP, câbles
 * cuivre et leurs défauts (v35 : ils changent la couche physique),
 * configurations et Cloud Manager. La disposition, les métadonnées et
 * le réseau optique (analysé à part, sans simulation) en sont exclus : déplacer
 * un symbole, renommer le projet, régler une fibre ou injecter une panne
 * optique n'impose pas de réinitialiser la simulation (D-022, D-036). Seule
 * exception : la position des points d'accès et des postes sans fil, qui
 * choisit le point d'accès auquel un poste s'associe (D-076).
 */
export function networkFingerprint(doc: NfgDocument): string {
  const devices = doc.topology.devices.filter((device) => !isOptical(getModel(device.model).kind));
  const ids = new Set(devices.map((device) => device.id));
  return canonical({
    devices,
    // Fibres : seules celles entre deux équipements Ethernet (modules SFP, v38) sont simulées.
    links: doc.topology.links.filter((link) => link.fiber === null || link.endpoints.every((end) => ids.has(end.deviceId))),
    // Défauts cuivre et ligne coupée (v39) : ils changent la couche physique.
    cableFaults: doc.faults.filter((fault) => isCopperFault(fault.kind) || fault.kind === "line-cut"),
    configurations: Object.fromEntries(Object.entries(doc.configurations).filter(([id]) => ids.has(id))),
    cloud: doc.cloud,
    wireless: Object.fromEntries(
      devices
        .filter((device) => getModel(device.model).kind === "ap" || getModel(device.model).ports.some((port) => port.medium === "wifi"))
        .map((device) => [device.id, doc.layout.devices[device.id] ?? null]),
    ),
  });
}
