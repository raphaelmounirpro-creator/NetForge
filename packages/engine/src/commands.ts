import type { ModuleId } from "@netforge/project";
import type { TraceParams } from "./trace.js";

/**
 * Actions de l'utilisateur transmises au moteur. Elles sont validées à la
 * réception puis appliquées comme un événement à l'instant courant, donc à
 * une frontière d'événements bien définie.
 */
export type SimCommand =
  | {
      readonly type: "ping";
      readonly deviceId: string;
      /** Adresse IPv4, ou nom d'hôte résolu d'abord par le serveur DNS du poste. */
      readonly destination: string;
      /** Nombre d'échos (défaut 4, maximum 20). */
      readonly count?: number | undefined;
    }
  | { readonly type: "traceroute"; readonly deviceId: string; readonly destination: string; readonly maxHops?: number | undefined }
  | {
      /** Panne injectée : coupe ou rétablit un câble existant. */
      readonly type: "set-link";
      readonly linkId: string;
      readonly up: boolean;
    }
  | {
      /**
       * Remplacement à chaud (v38) : insère un module dans un emplacement SFP, ou le retire (null).
       * Admis seulement si les emplacements du modèle se remplacent à chaud.
       */
      readonly type: "set-module";
      readonly deviceId: string;
      readonly portId: string;
      readonly module: ModuleId | null;
    }
  | {
      /** Vide une table apprise : cache ARP (PC, routeur) ou table MAC (switch). */
      readonly type: "clear-table";
      readonly deviceId: string;
      readonly table: "arp" | "mac";
    }
  | {
      /** Client DHCP d'un PC : renouveler le bail (ou en obtenir un) ou le libérer. */
      readonly type: "dhcp";
      readonly deviceId: string;
      readonly action: "renew" | "release";
    }
  | {
      /** Résolution d'un nom par le serveur DNS d'un PC (nslookup). */
      readonly type: "nslookup";
      readonly deviceId: string;
      readonly name: string;
    }
  | {
      /** Requête web simulée d'un PC (v20) : « http:// » ou « https:// », hôte (nom ou adresse), port facultatif, chemin. */
      readonly type: "web";
      readonly deviceId: string;
      readonly url: string;
    }
  | {
      /** Client VPN d'accès distant d'un PC : connexion à la passerelle (adresse publique du pare-feu) avec un identifiant de clé simulé. */
      readonly type: "vpn-connect";
      readonly deviceId: string;
      readonly gateway: string;
      readonly keyId: string;
    }
  | {
      /** Déconnexion du client VPN d'un PC. */
      readonly type: "vpn-disconnect";
      readonly deviceId: string;
    }
  | {
      /**
       * Association d'un poste sans fil à un SSID (v27) : phrase pour un SSID
       * personnel, identité et mot de passe pour un SSID 802.1X.
       */
      readonly type: "wifi-connect";
      readonly deviceId: string;
      readonly ssid: string;
      readonly passphrase: string | null;
      readonly identity: string | null;
      readonly password: string | null;
    }
  | {
      /** Dissociation du poste sans fil. */
      readonly type: "wifi-disconnect";
      readonly deviceId: string;
    }
  | {
      /** Acceptation des conditions du portail captif (clic sur la page du portail, simplifié). */
      readonly type: "wifi-accept";
      readonly deviceId: string;
    }
  | {
      /** Poste analogique (v40) : décrocher, raccrocher, composer un numéro (une fois la tonalité reçue). */
      readonly type: "phone";
      readonly deviceId: string;
      readonly action: "off-hook" | "on-hook" | "dial";
      readonly number?: string | undefined;
    }
  | {
      /** Générateur de trafic d'un PC (v42) : flux UDP sans réponse vers une adresse, à un débit et pendant une durée. */
      readonly type: "traffic";
      readonly deviceId: string;
      readonly destination: string;
      readonly rateMbps: number;
      readonly seconds: number;
    }
  | {
      /** Test de connexion TCP ou UDP d'un PC (v17) vers une adresse IPv4 ou un nom, et un port. */
      readonly type: "connect";
      readonly deviceId: string;
      readonly destination: string;
      readonly protocol: "tcp" | "udp";
      readonly port: number;
    };

export const COMMAND_ERROR_CODES = [
  "command.unknown-device",
  "command.not-a-pc",
  "command.invalid-destination",
  "command.invalid-count",
  "command.unknown-link",
  "command.not-a-cage",
  "command.unsupported-module",
  "command.not-hot-swappable",
  "command.wrong-table",
  "command.not-dhcp-client",
  "command.invalid-name",
  "command.too-many-pings",
  "command.too-many-lookups",
  "command.invalid-port",
  "command.invalid-url",
  "command.too-many-connections",
  "command.invalid-key",
  "command.no-vpn-client",
  "command.not-wireless",
  "command.invalid-ssid",
  "command.no-wifi",
  "command.no-portal",
  "command.not-a-phone",
  "command.phone-off-hook",
  "command.phone-on-hook",
  "command.phone-no-dial-tone",
  "command.invalid-number",
  "command.invalid-rate",
  "command.invalid-duration",
  "command.interrupted",
] as const;

export type CommandErrorCode = (typeof COMMAND_ERROR_CODES)[number];

export type CommandOutcome =
  | { readonly ok: true; readonly sessionId: string | null }
  | { readonly ok: false; readonly code: CommandErrorCode; readonly params: TraceParams };
