import type { ModuleId } from "@netforge/project";
import type { PlaybackSpeed } from "@netforge/engine";
import { fill, messages } from "../../i18n";
import { useLabStore } from "../lab/store";
import { SimulationClient, type Reply, type WorkerPort } from "./client";
import { useConsoleStore } from "./consoleStore";
import { networkFingerprint } from "./fingerprint";
import { useObservationStore } from "./observation";
import { useSimulationStore } from "./store";
import { cableLabels } from "../../i18n/simulation";

/** Graine fixe : la même session donne toujours la même trace (affichée dans la vue). */
export const SIMULATION_SEED = 1;

export interface SimulationController {
  /** Charge le projet (document courant) dans le moteur ; remplace toute autre simulation. */
  start: (projectId: string) => Promise<void>;
  /** Réinitialise : recharge la configuration actuelle du projet, vide paquets, tables et compteurs. */
  reset: () => Promise<void>;
  play: (speed: PlaybackSpeed) => Promise<Reply>;
  pause: () => Promise<Reply>;
  step: () => Promise<Reply>;
  finish: () => Promise<Reply>;
  traceroute: (deviceId: string, destination: string) => Promise<Reply>;
  ping: (deviceId: string, destination: string, count: number) => Promise<Reply>;
  setLink: (linkId: string, up: boolean) => Promise<Reply>;
  /** Remplacement à chaud d'un module (null : le retirer). */
  setModule: (deviceId: string, portId: string, module: ModuleId | null) => Promise<Reply>;
  clearTable: (deviceId: string, table: "arp" | "mac") => Promise<Reply>;
  dhcp: (deviceId: string, action: "renew" | "release") => Promise<Reply>;
  nslookup: (deviceId: string, name: string) => Promise<Reply>;
  connect: (deviceId: string, destination: string, port: number, protocol: "tcp" | "udp") => Promise<Reply>;
  web: (deviceId: string, url: string) => Promise<Reply>;
  vpnConnect: (deviceId: string, gateway: string, keyId: string) => Promise<Reply>;
  vpnDisconnect: (deviceId: string) => Promise<Reply>;
  wifiConnect: (deviceId: string, ssid: string, passphrase: string | null, identity: string | null, password: string | null) => Promise<Reply>;
  wifiDisconnect: (deviceId: string) => Promise<Reply>;
  wifiAccept: (deviceId: string) => Promise<Reply>;
  /** Générateur de trafic d'un PC (v42). */
  traffic: (deviceId: string, destination: string, rateMbps: number, seconds: number) => Promise<Reply>;
  /** Poste analogique (v40) : décrocher, raccrocher, composer un numéro. */
  phone: (deviceId: string, action: "off-hook" | "on-hook" | "dial", number?: string) => Promise<Reply>;
  /** Arrête la simulation (projet fermé). */
  stop: () => void;
  /** Changement de projet actif : la simulation d'un autre projet est mise en pause. */
  onActiveProjectChange: (activeId: string | null) => void;
}

const NOT_LOADED: Reply = { ok: false, code: "sim.not-loaded", params: {}, issues: [] };

export function createSimulationController(createWorker: () => WorkerPort): SimulationController {
  const store = useSimulationStore.getState;
  const client = new SimulationClient(createWorker, {
    onUpdate: (update) => {
      // Mesures de performance séparées : calcul dans le Worker, puis intégration côté interface.
      performance.mark("nf:engine-compute", { detail: update.computeMs });
      performance.mark("nf:update-start");
      // Nouveau chargement ou réinitialisation : les décisions inspectées n'existent plus.
      if (update.full) {
        useObservationStore.getState().reset();
        useConsoleStore.getState().forgetWatches();
      }
      store().applyUpdate(update);
      const session = store().session;
      if (session) useConsoleStore.getState().syncPings(session);
      performance.measure("nf:update-apply", "nf:update-start");
    },
    onFailure: () => {
      store().workerFailed();
    },
  });

  const whenLoaded = (request: () => Promise<Reply>): Promise<Reply> => {
    const session = store().session;
    return session?.phase === "ready" && !session.workerError ? request() : Promise.resolve(NOT_LOADED);
  };

  const start = async (projectId: string) => {
    const project = useLabStore.getState().projects[projectId];
    if (!project) return;
    const doc = project.document;
    if (store().session?.workerError) client.terminate();
    store().begin(projectId, doc.metadata.name, networkFingerprint(doc), cableLabels(doc));
    const reply = await client.request({ type: "load", document: doc, seed: SIMULATION_SEED });
    if (!reply.ok && store().session?.projectId === projectId) store().loadFailed(reply.issues);
  };

  return {
    start,
    reset: async () => {
      const session = store().session;
      if (session) await start(session.projectId);
    },
    play: (speed) => whenLoaded(() => client.request({ type: "play", speed })),
    pause: () => whenLoaded(() => client.request({ type: "pause" })),
    step: () => whenLoaded(() => client.request({ type: "step" })),
    finish: () => whenLoaded(() => client.request({ type: "finish" })),
    traceroute: (deviceId, destination) =>
      whenLoaded(() => client.request({ type: "command", command: { type: "traceroute", deviceId, destination } })),
    ping: (deviceId, destination, count) =>
      whenLoaded(() => client.request({ type: "command", command: { type: "ping", deviceId, destination, count } })),
    setLink: (linkId, up) => whenLoaded(() => client.request({ type: "command", command: { type: "set-link", linkId, up } })),
    setModule: (deviceId, portId, module) => whenLoaded(() => client.request({ type: "command", command: { type: "set-module", deviceId, portId, module } })),
    traffic: (deviceId, destination, rateMbps, seconds) => whenLoaded(() => client.request({ type: "command", command: { type: "traffic", deviceId, destination, rateMbps, seconds } })),
    phone: (deviceId, action, number) =>
      whenLoaded(() => client.request({ type: "command", command: number === undefined ? { type: "phone", deviceId, action } : { type: "phone", deviceId, action, number } })),
    clearTable: (deviceId, table) => whenLoaded(() => client.request({ type: "command", command: { type: "clear-table", deviceId, table } })),
    dhcp: (deviceId, action) => whenLoaded(() => client.request({ type: "command", command: { type: "dhcp", deviceId, action } })),
    nslookup: (deviceId, name) => whenLoaded(() => client.request({ type: "command", command: { type: "nslookup", deviceId, name } })),
    connect: (deviceId, destination, port, protocol) => whenLoaded(() => client.request({ type: "command", command: { type: "connect", deviceId, destination, port, protocol } })),
    web: (deviceId, url) => whenLoaded(() => client.request({ type: "command", command: { type: "web", deviceId, url } })),
    vpnConnect: (deviceId, gateway, keyId) => whenLoaded(() => client.request({ type: "command", command: { type: "vpn-connect", deviceId, gateway, keyId } })),
    vpnDisconnect: (deviceId) => whenLoaded(() => client.request({ type: "command", command: { type: "vpn-disconnect", deviceId } })),
    wifiConnect: (deviceId, ssid, passphrase, identity, password) =>
      whenLoaded(() => client.request({ type: "command", command: { type: "wifi-connect", deviceId, ssid, passphrase, identity, password } })),
    wifiDisconnect: (deviceId) => whenLoaded(() => client.request({ type: "command", command: { type: "wifi-disconnect", deviceId } })),
    wifiAccept: (deviceId) => whenLoaded(() => client.request({ type: "command", command: { type: "wifi-accept", deviceId } })),
    stop: () => {
      client.terminate();
      store().clear();
    },
    onActiveProjectChange: (activeId) => {
      const session = store().session;
      if (!session || session.projectId === activeId || session.mode === "paused") return;
      void client.request({ type: "pause" });
      if (activeId) useLabStore.getState().setNotice(activeId, fill(messages.simulation.pausedOther, { name: session.projectName }));
    },
  };
}
