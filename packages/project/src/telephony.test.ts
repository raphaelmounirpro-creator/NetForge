import { describe, expect, it } from "vitest";
import { getModel } from "./catalog.js";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { connectPorts, setLineNumber } from "./commands.js";
import { parseNfgValue } from "./io.js";
import type { CommandResult, NfgDocument } from "./index.js";
import { chainLine, DEFAULT_CORD, filterPassThrough, isFictionalNumber, lineChain, nextFreeNumber, normalizePhoneNumber } from "./telephony.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

/* Téléphonie analogique (phase 13, tranche 2, format v40, catalogue 15). */
const codes = (result: CommandResult) => (result.ok ? [] : result.errors.map((issue) => issue.code));
const link = (doc: NfgDocument, linkId: string, a: string, b: string) => {
  const [deviceA = "", portA = ""] = a.split("/");
  const [deviceB = "", portB = ""] = b.split("/");
  return expectOk(connectPorts(doc, { linkId, a: { deviceId: deviceA, portId: portA }, b: { deviceId: deviceB, portId: portB } }));
};

/**
 * Central et DSLAM d'un côté, abonné de l'autre, la même paire partagée grâce aux filtres :
 * CENTRAL1 line1 — l1 — phone FC line — l2 (ligne) — line FA phone — l3 — TEL1 ;
 * DSLAM1 dsl1 — l4 — dsl FC ; FA dsl — l5 — dsl0 BOX1.
 */
function shared(): NfgDocument {
  let doc = projectWith(["central1", "CENTRAL-24"], ["dslam1", "DSLAM-V24"], ["fc", "FILTRE-ADSL"], ["fa", "FILTRE-ADSL"], ["tel1", "TEL-A"], ["box1", "BOX-DSL"]);
  doc = link(doc, "l1", "central1/line1", "fc/phone");
  doc = link(doc, "l2", "fc/line", "fa/line");
  doc = link(doc, "l3", "fa/phone", "tel1/line");
  doc = link(doc, "l4", "dslam1/dsl1", "fc/dsl");
  return link(doc, "l5", "fa/dsl", "box1/dsl0");
}

describe("Téléphonie analogique : modèles, raccordements, numéros", () => {
  it("poste, filtre et central : prises de ligne RJ11 ; la voix traverse le filtre partout, l'xDSL seulement entre ligne et modem", () => {
    expect(getModel("TEL-A").ports.map((port) => `${port.id}:${port.medium}`)).toEqual(["line:rj11"]);
    expect(getModel("FILTRE-ADSL").ports.map((port) => port.id)).toEqual(["line", "phone", "dsl"]);
    expect(getModel("CENTRAL-24").ports.filter((port) => port.medium === "rj11")).toHaveLength(24);
    expect(["line", "phone", "dsl"].map((port) => [filterPassThrough(port, "voice"), filterPassThrough(port, "dsl")])).toEqual([
      [["phone", "dsl"], ["dsl"]],
      [["line", "dsl"], []],
      [["line", "phone"], ["line"]],
    ]);
  });

  it("raccordement : cordon de 2 m vers la prise téléphone ou modem d'un filtre, ligne de 1 km ailleurs", () => {
    const doc = shared();
    expect(doc.topology.links.map((item) => [item.id, item.line])).toEqual([
      ["l1", DEFAULT_CORD],
      ["l2", { length04: 1000, length06: 0 }],
      ["l3", DEFAULT_CORD],
      ["l4", DEFAULT_CORD],
      ["l5", DEFAULT_CORD],
    ]);
    expect(validateDocument(doc)).toEqual([]);
  });

  it("chaîne xDSL : du DSLAM au modem à travers les deux filtres (ligne ↔ modem), longueurs additionnées ; arrêtée sur la prise téléphone d'un filtre", () => {
    const doc = shared();
    const chain = lineChain(doc, "l2");
    expect(chain && [chain.segments.map((segment) => segment.link.id), chain.ends.map((end) => `${end.deviceId}/${end.portId}`)]).toEqual([
      ["l4", "l2", "l5"],
      ["dslam1/dsl1", "box1/dsl0"],
    ]);
    expect(chain && chainLine(chain)).toEqual({ length04: 1004, length06: 0 });
    // Modem branché sur la prise téléphone du filtre : la chaîne s'y arrête (filtre passe-bas).
    let swapped = projectWith(["dslam1", "DSLAM-V24"], ["fa", "FILTRE-ADSL"], ["box1", "BOX-DSL"]);
    swapped = link(swapped, "l1", "dslam1/dsl1", "fa/line");
    swapped = link(swapped, "l2", "fa/phone", "box1/dsl0");
    expect([lineChain(swapped, "l1"), lineChain(swapped, "l2")].map((item) => item?.ends.map((end) => `${end.deviceId}/${end.portId}`))).toEqual([
      ["dslam1/dsl1", "fa/line"],
      ["fa/phone", "box1/dsl0"],
    ]);
    expect(lineChain(doc, "missing")).toBeNull();
  });

  it("numéros : tranches réservées à la fiction seulement, forme canonique, unicité, ligne d'un central", () => {
    expect([normalizePhoneNumber("01 99 00 00 01"), normalizePhoneNumber("01.99.00.00.01"), normalizePhoneNumber("0199"), normalizePhoneNumber("1199000001")]).toEqual(["0199000001", "0199000001", null, null]);
    expect(["0199000001", "0261910042", "0639989999", "0142000000", "0612345678"].map(isFictionalNumber)).toEqual([true, true, true, false, false]);
    let doc = shared();
    expect(nextFreeNumber(doc)).toBe("0199000001");
    doc = expectOk(setLineNumber(doc, { deviceId: "central1", portId: "line1", number: "01 99 00 00 01" }));
    expect(doc.configurations["central1"]?.lineNumbers).toEqual({ line1: "0199000001" });
    expect(nextFreeNumber(doc)).toBe("0199000002");
    // Même numéro sur la même ligne : admis (sans changement) ; sur une autre ligne : refusé.
    expect(setLineNumber(doc, { deviceId: "central1", portId: "line1", number: "0199000001" }).ok).toBe(true);
    expect(codes(setLineNumber(doc, { deviceId: "central1", portId: "line2", number: "0199000001" }))).toEqual(["phone.duplicate-number"]);
    expect(codes(setLineNumber(doc, { deviceId: "central1", portId: "line2", number: "01 42 00 00 00" }))).toEqual(["phone.number-not-fictional"]);
    expect(codes(setLineNumber(doc, { deviceId: "central1", portId: "line2", number: "12345" }))).toEqual(["phone.invalid-number"]);
    expect(codes(setLineNumber(doc, { deviceId: "central1", portId: "line99", number: "0199000002" }))).toEqual(["config.unknown-port"]);
    expect(codes(setLineNumber(doc, { deviceId: "tel1", portId: "line", number: "0199000002" }))).toEqual(["phone.number-not-supported"]);
    doc = expectOk(setLineNumber(doc, { deviceId: "central1", portId: "line1", number: null }));
    expect(doc.configurations["central1"]?.lineNumbers).toEqual({});
  });

  it("import : numéro hors des tranches de fiction, en double, sur un autre équipement ou sur un port inconnu refusés", () => {
    const doc = expectOk(setLineNumber(shared(), { deviceId: "central1", portId: "line1", number: "0199000001" }));
    const withNumbers = (central: Record<string, string>, other: Record<string, string> = {}) =>
      parseNfgValue({
        ...doc,
        configurations: {
          ...doc.configurations,
          central1: { ...doc.configurations["central1"], lineNumbers: central },
          tel1: { ...doc.configurations["tel1"], lineNumbers: other },
        },
      });
    const errors = (result: ReturnType<typeof parseNfgValue>) => (result.ok ? [] : result.errors.map((issue) => issue.code));
    expect(errors(withNumbers({ line1: "0142000000" }))).toEqual(["phone.number-not-fictional"]);
    expect(errors(withNumbers({ line1: "0199000001", line2: "0199000001" }))).toEqual(["phone.duplicate-number"]);
    expect(errors(withNumbers({}, { line: "0199000003" }))).toEqual(["phone.number-not-supported"]);
    expect(errors(withNumbers({ ge1: "0199000004" }))).toEqual(["config.unknown-port"]);
    expect(errors(withNumbers({ line1: "01 99 00 00 01" }))).toEqual(["import.schema"]);
  });

  it("console : « number set » et « number clear » = mêmes commandes que le formulaire ; « dial » accepte un numéro par groupes", () => {
    const doc = shared();
    const configure = interpret(doc, "central1", OPERATION_MODE, "configure");
    expect(configure.ok && configure.mode).toEqual({ kind: "config" });
    const set = interpret(doc, "central1", { kind: "config" }, "number set LINE1 01 99 00 00 01");
    const viaCli = set.ok && set.edit ? set.edit(doc) : null;
    expect(viaCli?.ok && viaCli.document).toEqual(expectOk(setLineNumber(doc, { deviceId: "central1", portId: "line1", number: "0199000001" })));
    const cleared = interpret(viaCli?.ok ? viaCli.document : doc, "central1", { kind: "config" }, "number clear line1");
    const after = cleared.ok && cleared.edit && viaCli?.ok ? cleared.edit(viaCli.document) : null;
    expect(after?.ok && after.document.configurations["central1"]?.lineNumbers).toEqual({});
    const unknown = interpret(doc, "central1", { kind: "config" }, "number set ge0 0199000001");
    expect(unknown.ok ? null : unknown.error?.code).toBe("cli.unknown-port");
    const requests = ["off-hook", "dial 01 99 00 00 02", "on-hook", "show phone"].map((line) => {
      const result = interpret(doc, "tel1", OPERATION_MODE, line);
      return result.ok ? result.request : null;
    });
    expect(requests).toEqual([
      { kind: "phone", action: "off-hook" },
      { kind: "phone", action: "dial", number: "0199000002" },
      { kind: "phone", action: "on-hook" },
      { kind: "show-phone" },
    ]);
    const lines = interpret(doc, "central1", OPERATION_MODE, "show lines");
    expect(lines.ok && lines.request).toEqual({ kind: "show-lines" });
    const elsewhere = interpret(doc, "tel1", OPERATION_MODE, "configure");
    expect(elsewhere.ok ? null : elsewhere.error?.code).toBe("cli.unknown-command");
  });

  it("migration v39 → v40 : configurations sans numéro, catalogue 15", () => {
    const doc = shared();
    const old = {
      ...doc,
      schemaVersion: 39,
      models: { catalog: 14 },
      configurations: Object.fromEntries(Object.entries(doc.configurations).map(([id, { lineNumbers: _numbers, ...config }]) => [id, config])),
    };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document).toEqual(doc);
  });
});

describe("Téléphonie analogique : configuration rejouée", () => {
  it("« show config » du central : numéros des lignes, rejoués par la console à l'identique", () => {
    let doc = expectOk(setLineNumber(shared(), { deviceId: "central1", portId: "line1", number: "0199000001" }));
    doc = expectOk(setLineNumber(doc, { deviceId: "central1", portId: "line3", number: "0261910042" }));
    const lines = configurationCommands(doc, "central1");
    expect(lines).toEqual(["configure", "hostname CENTRAL1", "number set line1 0199000001", "number set line3 0261910042", "end"]);
    let replayed = shared();
    let mode: CliMode = OPERATION_MODE;
    for (const line of lines) {
      const result = interpret(replayed, "central1", mode, line);
      if (!result.ok) throw new Error(line);
      mode = result.mode;
      if (result.edit) replayed = expectOk(result.edit(replayed));
    }
    expect(replayed.configurations["central1"]?.lineNumbers).toEqual(doc.configurations["central1"]?.lineNumbers);
  });
});
