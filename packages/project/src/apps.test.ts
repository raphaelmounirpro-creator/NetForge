import { describe, expect, it } from "vitest";
import { MAX_LISTENING_PORTS, parseAppPort, serviceName } from "./apps.js";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { setListeningPort } from "./commands.js";
import { parseNfgValue, serializeNfg } from "./io.js";
import type { NfgDocument } from "./schema.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

const codes = (result: { ok: boolean; errors?: Array<{ code: string }> }) => result.errors?.map((issue) => issue.code);

function session(doc: NfgDocument, deviceId: string, lines: readonly string[]): NfgDocument {
  let mode: CliMode = OPERATION_MODE;
  let current = doc;
  for (const line of lines) {
    const result = interpret(current, deviceId, mode, line);
    mode = result.mode;
    if (!result.ok) throw new Error(`refus : ${line} ${JSON.stringify(result.error ?? result.issues)}`);
    if (result.edit) current = expectOk(result.edit(current));
  }
  return current;
}

function refusal(doc: NfgDocument, deviceId: string, line: string) {
  const result = interpret(doc, deviceId, OPERATION_MODE, line);
  return result.ok ? null : (result.error?.code ?? result.issues.map((issue) => issue.code).join(","));
}

const base = () => projectWith(["srv", "PC"], ["r1", "R-200"]);

describe("applications de test : ports en écoute", () => {
  it("lit un numéro de port en décimal, de 1 à 65535, sans zéro initial ni signe", () => {
    expect(["1", "80", " 443 ", "65535"].map(parseAppPort)).toEqual([1, 80, 443, 65535]);
    expect(["0", "65536", "080", "-1", "+80", "8.0", "", "http", "1e3"].map(parseAppPort)).toEqual(Array.from({ length: 9 }, () => null));
  });

  it("nomme les ports connus du registre de l'IANA, selon le protocole", () => {
    expect([serviceName("tcp", 80), serviceName("tcp", 443), serviceName("udp", 53), serviceName("tcp", 53), serviceName("udp", 80), serviceName("tcp", 8080)]).toEqual([
      "http",
      "https",
      "domain",
      "domain",
      null,
      null,
    ]);
  });

  it("ouvre des ports dans l'ordre canonique (TCP puis UDP, numéros croissants) et les ferme", () => {
    let doc = base();
    for (const [protocol, port] of [["udp", 53], ["tcp", 443], ["tcp", 80]] as const) doc = expectOk(setListeningPort(doc, { deviceId: "srv", protocol, port, listening: true }));
    expect(doc.configurations["srv"]?.listeningPorts).toEqual([
      { protocol: "tcp", port: 80 },
      { protocol: "tcp", port: 443 },
      { protocol: "udp", port: 53 },
    ]);
    doc = expectOk(setListeningPort(doc, { deviceId: "srv", protocol: "tcp", port: 443, listening: false }));
    expect(doc.configurations["srv"]?.listeningPorts).toEqual([
      { protocol: "tcp", port: 80 },
      { protocol: "udp", port: 53 },
    ]);
    expect(validateDocument(doc)).toEqual([]);
  });

  it("refuse un port déjà ouvert, un port fermé, un protocole ou un numéro invalide, un équipement qui n'est pas un PC, et plus de 16 ports", () => {
    const open = expectOk(setListeningPort(base(), { deviceId: "srv", protocol: "tcp", port: 80, listening: true }));
    expect(codes(setListeningPort(open, { deviceId: "srv", protocol: "tcp", port: 80, listening: true }))).toEqual(["app.already-listening"]);
    expect(codes(setListeningPort(open, { deviceId: "srv", protocol: "udp", port: 80, listening: false }))).toEqual(["app.not-listening"]);
    expect(codes(setListeningPort(open, { deviceId: "srv", protocol: "sctp", port: 80, listening: true }))).toEqual(["app.invalid-protocol"]);
    expect(codes(setListeningPort(open, { deviceId: "srv", protocol: "tcp", port: 70000, listening: true }))).toEqual(["app.invalid-port"]);
    expect(codes(setListeningPort(open, { deviceId: "r1", protocol: "tcp", port: 80, listening: true }))).toEqual(["app.not-a-pc"]);
    let full = base();
    for (let port = 1; port <= MAX_LISTENING_PORTS; port += 1) full = expectOk(setListeningPort(full, { deviceId: "srv", protocol: "tcp", port, listening: true }));
    expect(codes(setListeningPort(full, { deviceId: "srv", protocol: "udp", port: 9, listening: true }))).toEqual(["app.too-many-ports"]);
  });

  it("migre un projet version 16 : aucun port en écoute, document sinon inchangé", () => {
    const doc = base();
    const configurations = Object.fromEntries(Object.entries(doc.configurations).map(([id, { listeningPorts: _ports, ...config }]) => [id, config]));
    const result = parseNfgValue({ ...doc, schemaVersion: 16, configurations });
    expect(result.ok && result.document).toEqual(doc);
  });

  it("refuse à l'import des ports en désordre ou en double, et des ports sur un routeur", () => {
    const doc = expectOk(setListeningPort(base(), { deviceId: "srv", protocol: "tcp", port: 80, listening: true }));
    const raw = JSON.parse(serializeNfg(doc)) as { configurations: Record<string, { listeningPorts: unknown[] }> };
    const withPorts = (deviceId: string, ports: unknown[]) => ({ ...raw, configurations: { ...raw.configurations, [deviceId]: { ...raw.configurations[deviceId], listeningPorts: ports } } });
    expect(parseNfgValue(withPorts("srv", [{ protocol: "udp", port: 53 }, { protocol: "tcp", port: 80 }])).ok).toBe(false);
    expect(parseNfgValue(withPorts("srv", [{ protocol: "tcp", port: 80 }, { protocol: "tcp", port: 80 }])).ok).toBe(false);
    const onRouter = parseNfgValue(withPorts("r1", [{ protocol: "tcp", port: 80 }]));
    expect(onRouter.ok ? [] : onRouter.errors.map((issue) => issue.code)).toContain("app.not-a-pc");
  });
});

describe("applications de test : console", () => {
  it("« server add|delete » produit le même document que les formulaires", () => {
    const byConsole = session(base(), "srv", ["server add TCP 80", "server add udp 53", "server add tcp 22", "server delete tcp 22"]);
    let byForms = base();
    for (const [protocol, port, listening] of [["tcp", 80, true], ["udp", 53, true], ["tcp", 22, true], ["tcp", 22, false]] as const) {
      byForms = expectOk(setListeningPort(byForms, { deviceId: "srv", protocol, port, listening }));
    }
    expect(byConsole).toEqual(byForms);
  });

  it("rejoue la configuration d'un PC serveur : les lignes produites redonnent les mêmes ports", () => {
    const doc = session(base(), "srv", ["server add udp 53", "server add tcp 443"]);
    const lines = configurationCommands(doc, "srv");
    expect(lines).toEqual(["server add tcp 443", "server add udp 53"]);
    expect(session(base(), "srv", lines).configurations["srv"]?.listeningPorts).toEqual(doc.configurations["srv"]?.listeningPorts);
  });

  it("« connect » demande un test TCP par défaut, UDP sur demande ; refuse un port invalide ou un mot inattendu", () => {
    const tcp = interpret(base(), "srv", OPERATION_MODE, "connect www.lab 80");
    const udp = interpret(base(), "srv", OPERATION_MODE, "connect 10.0.0.5 53 udp");
    expect(tcp.ok && tcp.request).toEqual({ kind: "connect", destination: "www.lab", port: 80, protocol: "tcp" });
    expect(udp.ok && udp.request).toEqual({ kind: "connect", destination: "10.0.0.5", port: 53, protocol: "udp" });
    expect([refusal(base(), "srv", "connect 10.0.0.5 0"), refusal(base(), "srv", "connect 10.0.0.5 80 sctp"), refusal(base(), "srv", "connect 10.0.0.5")]).toEqual([
      "app.invalid-port",
      "cli.unexpected-argument",
      "cli.missing-argument",
    ]);
    expect(refusal(base(), "srv", "server add sctp 80")).toBe("app.invalid-protocol");
    expect(refusal(base(), "r1", "netstat")).not.toBeNull();
  });
});
