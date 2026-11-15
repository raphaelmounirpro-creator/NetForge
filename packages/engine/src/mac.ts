/**
 * Adresses MAC simulées.
 *
 * Le projet ne stocke pas d'adresse MAC : chaque port reçoit une adresse
 * « administrée localement » (premier octet 02 : bit U/L à 1, bit de groupe
 * à 0 ; voir docs/protocols/ethernet-commutation.md) dérivée de
 * l'identifiant de l'équipement et du port. Elle reste donc identique
 * d'une session et d'une simulation à l'autre pour le même projet.
 */
export type MacAddress = string;

export const BROADCAST_MAC: MacAddress = "ff:ff:ff:ff:ff:ff";

/** Adresse de groupe (bit de poids faible du premier octet à 1) : diffusion ou multidiffusion. */
export function isGroupMac(mac: MacAddress): boolean {
  return (Number.parseInt(mac.slice(0, 2), 16) & 1) === 1;
}

/**
 * MAC de multidiffusion d'un groupe IPv4 : 01:00:5e suivi des 23 bits de poids
 * faible de l'adresse (RFC 1112 §6.4).
 */
export function multicastMac(address: number): MacAddress {
  const low = address & 0x7fffff;
  return ["01:00:5e", hex((low >>> 16) & 0xff), hex((low >>> 8) & 0xff), hex(low & 0xff)].join(":");
}

/** MAC virtuelle d'un routeur VRRP pour IPv4 : 00-00-5E-00-01-{VRID} (RFC 5798 §7.3). */
export function vrrpMac(vrid: number): MacAddress {
  return `00:00:5e:00:01:${(vrid & 0xff).toString(16).padStart(2, "0")}`;
}

/**
 * MAC virtuelle d'une adresse de haute disponibilité (choix NetForge) : bloc
 * administré localement 02:4e:46 (« NF »), groupe, deux derniers octets de
 * l'adresse. Identique sur les deux membres d'une même grappe.
 */
export function haVirtualMac(group: number, address: number): MacAddress {
  const hex = (value: number) => (value & 0xff).toString(16).padStart(2, "0");
  return `02:4e:46:${hex(group)}:${hex(address >>> 8)}:${hex(address)}`;
}

/** FNV-1a 32 bits : hachage simple et stable, sans dépendance. */
function fnv1a(text: string, offset = 0x811c9dc5): number {
  let hash = offset >>> 0;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

const hex = (value: number) => value.toString(16).padStart(2, "0");

/** 02:xx suivi de 32 bits de hachage : 40 bits dérivés de la clé et du numéro d'essai. */
function candidate(key: string, attempt: number): MacAddress {
  const text = `${key}#${String(attempt)}`;
  const high = fnv1a(text, 0x050c5d1f) & 0xff;
  const low = fnv1a(text);
  return ["02", hex(high), hex(low >>> 24), hex((low >>> 16) & 0xff), hex((low >>> 8) & 0xff), hex(low & 0xff)].join(":");
}

/**
 * Attribue une adresse unique à chaque clé « équipement/port ». Les clés sont
 * traitées dans l'ordre lexicographique : une collision (très improbable)
 * se résout toujours de la même façon, quel que soit l'ordre du document.
 */
export function assignMacs(keys: readonly string[]): Map<string, MacAddress> {
  const result = new Map<string, MacAddress>();
  const used = new Set<MacAddress>([BROADCAST_MAC]);
  for (const key of [...keys].sort()) {
    let attempt = 0;
    let mac = candidate(key, attempt);
    while (used.has(mac)) {
      attempt += 1;
      mac = candidate(key, attempt);
    }
    used.add(mac);
    result.set(key, mac);
  }
  return result;
}
