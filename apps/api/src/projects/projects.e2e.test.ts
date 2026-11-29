import { ftthScenario, lanScenario, vlanScenario } from "@netforge/engine";
import { CURRENT_SCHEMA_VERSION, parseNfgValue, renameProject, serializeNfg, type NfgDocument } from "@netforge/project";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Browser, expectStatus, signedIn, startTestApp, type TestApp } from "../test-support/test-app.js";

/*
 * Projets privés : isolation des comptes, révisions et conflits, validation
 * du contenu, relecture en base et après redémarrage de l'API.
 */
let test: TestApp;

beforeEach(async () => {
  test = await startTestApp();
});

afterEach(async () => {
  await test.close();
});

const code = (body: unknown) => (body as { code?: string }).code;

function withId(doc: NfgDocument, id: string, name = doc.metadata.name): NfgDocument {
  return { ...doc, metadata: { ...doc.metadata, id, name } };
}

const ID_A = "5b0f8d2e-1c4a-4d7e-9b2a-3f6c8e1d0a11";
const ID_B = "7c1e9f3a-2d5b-4e8f-8c3b-4a7d9f2e1b22";

describe("projets du compte", () => {
  it("applique un lot VLAN au compte et refuse les écritures invalides, périmées ou en lecture seule", async () => {
    const owner = await signedIn(test, "proprietaire@exemple.test");
    const reader = await signedIn(test, "lecteur@exemple.test");
    const editor = await signedIn(test, "collaborateur@exemple.test");
    const id = `/api/projects/${ID_A}`;
    const path = `${id}/configuration`;
    const document = withId(vlanScenario(), ID_A);
    expectStatus(await owner.post("/api/projects", { document }), 201);
    expectStatus(await owner.post(`${id}/partages`, { email: "lecteur@exemple.test" }), 201);
    expectStatus(await owner.post(`${id}/partages`, { email: "collaborateur@exemple.test", canEdit: true }), 201);
    expectStatus(await reader.get(`/api/projects/recus/${ID_A}`), 200);
    const targets = [{ deviceId: "sw1", portId: "ge24" }, { deviceId: "sw2", portId: "ge24" }];
    const batch = (selected = targets, allowedVlans = [20]) => JSON.stringify({
      version: 1,
      changes: [{ operation: "vlan-policy", targets: selected, switchport: { mode: "trunk", nativeVlan: 1, allowedVlans } }],
    });
    const initial: unknown = (await owner.get(id)).body;
    expectStatus(await owner.agent.post(path).send({ batch: batch(), expectedRevision: 1 }), 403);
    expectStatus(await reader.post(path, { batch: batch(), expectedRevision: 1 }), 404);
    const invalid = await owner.post(path, {
      batch: batch([{ deviceId: "sw1", portId: "ge24" }, { deviceId: "sw2", portId: "absent" }]),
      expectedRevision: 1,
    });
    expectStatus(invalid, 400);
    expect(invalid.body).toMatchObject({ code: "project.invalid", issues: [{ code: "config.unknown-port" }] });
    expect((await owner.get(id)).body).toEqual(initial);

    const saved = await editor.post(path, { batch: batch(), expectedRevision: 1 });
    expectStatus(saved, 200);
    expect(saved.headers["cache-control"]).toBe("no-store");
    expect(saved.body).toMatchObject({ revision: 2 });
    const configured: unknown = (await owner.get(id)).body;
    expect(configured).toMatchObject({
      revision: 2,
      document: { configurations: {
        sw1: { switchports: { ge24: { allowedVlans: [20] } } },
        sw2: { switchports: { ge24: { allowedVlans: [20] } } },
      } },
    });
    const stale = await owner.post(path, { batch: batch(targets, [10]), expectedRevision: 1 });
    expectStatus(stale, 409);
    expect(stale.body).toEqual({ code: "project.conflict", storedRevision: 2 });
    expect((await owner.get(id)).body).toEqual(configured);

    const concurrent = await Promise.all([
      owner.post(path, { batch: batch(targets, [10]), expectedRevision: 2 }),
      editor.post(path, { batch: batch(targets, [30]), expectedRevision: 2 }),
    ]);
    expect(concurrent.map((response) => response.status).sort()).toEqual([200, 409]);
    const winningVlans = concurrent[0].status === 200 ? [10] : [30];
    expect((await owner.get(id)).body).toMatchObject({
      revision: 3,
      document: { configurations: {
        sw1: { switchports: { ge24: { allowedVlans: winningVlans } } },
        sw2: { switchports: { ge24: { allowedVlans: winningVlans } } },
      } },
    });
  });

  it("publie uniquement la fiche choisie par le propriétaire et la retire sur demande", async () => {
    const owner = await signedIn(test, "proprietaire@exemple.test");
    const visitor = new Browser(test);
    const other = await signedIn(test, "autre@exemple.test");
    const id = `/api/projects/${ID_A}`;
    const path = `${id}/fiche-publique`;
    await owner.post("/api/projects", { document: withId(lanScenario(), ID_A, "Nom privé") });
    expect((await visitor.get("/api/galerie")).body).toEqual({ cards: [] });
    expectStatus(await other.post(path, { title: "Refusé" }), 404);
    expectStatus(await owner.post(path, { title: "Fiche du réseau" }), 201);
    const publicResult = await visitor.get("/api/galerie");
    expectStatus(publicResult, 200);
    expect(publicResult.headers["cache-control"]).toBe("no-store");
    expect(publicResult.body).toEqual({ cards: [{ projectId: ID_A, title: "Fiche du réseau", deviceCount: 3, linkCount: 2 }] });
    expectStatus(await other.get(id), 404);
    expectStatus(await other.delete(path), 404);
    expectStatus(await owner.delete(path), 200);
    expect((await visitor.get("/api/galerie")).body).toEqual({ cards: [] });
  });

  it("applique le droit d’édition explicite et refuse une révision concurrente", async () => {
    const owner = await signedIn(test, "proprietaire@exemple.test");
    const editor = await signedIn(test, "collaborateur@exemple.test");
    const id = `/api/projects/${ID_A}`;
    const doc = withId(lanScenario(), ID_A);
    expectStatus(await owner.post("/api/projects", { document: doc }), 201);
    const granted = await owner.post(`${id}/partages`, { email: "collaborateur@exemple.test", canEdit: true });
    expectStatus(granted, 201);
    const { id: shareId } = granted.body as { id: string };
    expectStatus(await editor.get(id), 200);
    expectStatus(await owner.put(id, { document: withId(doc, ID_A, "Version du propriétaire"), expectedRevision: 1 }), 200);
    const proposed = withId(doc, ID_A, "Version du collaborateur");
    expect((await editor.put(id, { document: proposed, expectedRevision: 1 })).body).toEqual({ code: "project.conflict", storedRevision: 2 });
    expect((await editor.get(id)).body).toMatchObject({ document: { metadata: { name: "Version du propriétaire" } } });
    expectStatus(await editor.put(id, { document: proposed, expectedRevision: 2 }), 200);
    expectStatus(await editor.delete(id), 404);
    expectStatus(await editor.get(`${id}/partages`), 404);
    expectStatus(await owner.delete(`${id}/partages/${shareId}`), 200);
    expectStatus(await editor.get(id), 404);
    expectStatus(await editor.get(`/api/projects/recus/${ID_A}`), 404);
    expectStatus(await editor.put(id, { document: doc, expectedRevision: 3 }), 404);
    const batch = JSON.stringify({ version: 1, changes: [{
      operation: "switchport", deviceId: "sw1", portId: "ge1", switchport: { mode: "access", vlan: 20 },
    }] });
    expectStatus(await editor.post(`${id}/configuration`, { batch, expectedRevision: 3 }), 404);
    expect((await owner.get(id)).body).toMatchObject({ revision: 3, document: { metadata: { name: "Version du collaborateur" } } });
  });

  it("accorde et révoque une lecture privée pour le seul destinataire vérifié", async () => {
    const owner = await signedIn(test, "proprietaire@exemple.test");
    const recipient = await signedIn(test, "destinataire@exemple.test");
    const outsider = await signedIn(test, "autre@exemple.test");
    const document = withId(lanScenario(), ID_A);
    const url = `/api/projects/${ID_A}/partages`;
    const copy = `/api/projects/recus/${ID_A}`;
    expectStatus(await owner.post("/api/projects", { document }), 201);
    expect((await recipient.get("/api/projects/recus")).body).toEqual({ projects: [] });
    expectStatus(await recipient.get(copy), 404);
    expectStatus(await owner.post(url, { email: "proprietaire@exemple.test" }), 400);
    expectStatus(await outsider.post(url, { email: "destinataire@exemple.test" }), 404);
    const granted = await owner.post(url, { email: "Destinataire@EXEMPLE.test" });
    expectStatus(granted, 201);
    const share = granted.body as { id: string; email: string };
    expect(share.email).toBe("destinataire@exemple.test");
    expect((await owner.post(url, { email: share.email })).body).toEqual(share);
    expect((await owner.get(url)).body).toEqual({ shares: [share] });
    expect((await recipient.get("/api/projects/recus")).body).toMatchObject({ projects: [{ id: ID_A }] });
    const received = await recipient.get(copy);
    expectStatus(received, 200);
    expect(received.headers["cache-control"]).toBe("no-store");
    expect(received.body).toMatchObject({ document });
    expectStatus(await recipient.put(`/api/projects/${ID_A}`, { document, expectedRevision: 1 }), 404);
    expectStatus(await outsider.get(copy), 404);
    expectStatus(await outsider.delete(`${url}/${share.id}`), 404);
    expectStatus(await owner.delete(`${url}/${share.id}`), 200);
    expectStatus(await recipient.get(copy), 404);
    expect((await recipient.get("/api/projects/recus")).body).toEqual({ projects: [] });
  });

  it("refuse tout accès sans session", async () => {
    const anonymous = new Browser(test);
    expect((await anonymous.get("/api/projects")).status).toBe(401);
    expect((await anonymous.post("/api/projects", { document: withId(lanScenario(), ID_A) })).status).toBe(401);
  });

  it("enregistre, liste, relit et met à jour avec révision ; contenu relu en base", async () => {
    const browser = await signedIn(test, "eleve@exemple.test");
    const doc = withId(ftthScenario(), ID_A, "Réseau FTTH de l'élève");
    const created = await browser.post("/api/projects", { document: doc });
    expect([created.status, (created.body as { revision: number }).revision]).toEqual([201, 1]);

    const list = await browser.get("/api/projects");
    expect(list.body).toMatchObject({ projects: [{ id: ID_A, name: "Réseau FTTH de l'élève", revision: 1, deviceCount: 11, linkCount: 12 }] });

    const read = await browser.get(`/api/projects/${ID_A}`);
    // JSONB réordonne les clés : le contenu est comparé en objet, puis relu comme le fera l'interface.
    const stored = (read.body as { document: unknown }).document;
    expect(stored).toEqual(doc);
    const reparsed = parseNfgValue(stored);
    expect(reparsed.ok && serializeNfg(reparsed.document)).toBe(serializeNfg(doc));

    const renamed = renameProject(doc, { name: "Renommé" });
    if (!renamed.ok) throw new Error("renommage attendu");
    const updated = await browser.put(`/api/projects/${ID_A}`, { document: renamed.document, expectedRevision: 1 });
    expect([updated.status, (updated.body as { revision: number }).revision]).toEqual([200, 2]);
    const row = await test.prisma.project.findUniqueOrThrow({ where: { id: ID_A } });
    expect([row.name, row.revision, (row.content as { metadata: { name: string } }).metadata.name]).toEqual(["Renommé", 2, "Renommé"]);
  });

  it("détecte un conflit de révision sans rien écraser", async () => {
    const browser = await signedIn(test, "eleve@exemple.test");
    const doc = withId(lanScenario(), ID_A);
    await browser.post("/api/projects", { document: doc });
    expectStatus(await browser.put(`/api/projects/${ID_A}`, { document: withId(doc, ID_A, "Version 2"), expectedRevision: 1 }), 200);
    const stale = await browser.put(`/api/projects/${ID_A}`, { document: withId(doc, ID_A, "Version obsolète"), expectedRevision: 1 });
    expect([stale.status, stale.body]).toEqual([409, { code: "project.conflict", storedRevision: 2 }]);
    expect((await test.prisma.project.findUniqueOrThrow({ where: { id: ID_A } })).name).toBe("Version 2");
    const duplicate = await browser.post("/api/projects", { document: doc });
    expect([duplicate.status, duplicate.body]).toEqual([409, { code: "project.conflict", storedRevision: 2 }]);
  });

  it("isole les comptes : lecture, modification, suppression et identifiant refusés à un autre compte", async () => {
    const owner = await signedIn(test, "proprietaire@exemple.test");
    const intruder = await signedIn(test, "autre@exemple.test");
    await owner.post("/api/projects", { document: withId(lanScenario(), ID_A) });
    expect((await intruder.get("/api/projects")).body).toEqual({ projects: [] });
    const read = await intruder.get(`/api/projects/${ID_A}`);
    expect([read.status, code(read.body)]).toEqual([404, "project.not-found"]);
    const write = await intruder.put(`/api/projects/${ID_A}`, { document: withId(lanScenario(), ID_A, "Pirate"), expectedRevision: 1 });
    expect(write.status).toBe(404);
    expect((await intruder.delete(`/api/projects/${ID_A}`)).status).toBe(404);
    // Même identifiant : conflit, sans révéler la révision du projet d'autrui.
    const steal = await intruder.post("/api/projects", { document: withId(lanScenario(), ID_A) });
    expect([steal.status, steal.body]).toEqual([409, { code: "project.conflict", storedRevision: null }]);
    expect((await test.prisma.project.findUniqueOrThrow({ where: { id: ID_A } })).name).toBe(lanScenario().metadata.name);
  });

  it("refuse un contenu invalide avec les codes du format, et un identifiant qui n'est pas un UUID", async () => {
    const browser = await signedIn(test, "eleve@exemple.test");
    const invalid = await browser.post("/api/projects", { document: { format: "netforge-project", schemaVersion: 4 } });
    expect([invalid.status, code(invalid.body)]).toEqual([400, "project.invalid"]);
    expect((invalid.body as { issues: { code: string }[] }).issues[0]?.code).toBe("import.schema");
    const badId = await browser.post("/api/projects", { document: withId(lanScenario(), "projet-1") });
    expect(code(badId.body)).toBe("project.invalid");
    const mismatch = await browser.put(`/api/projects/${ID_A}`, { document: withId(lanScenario(), ID_B), expectedRevision: 1 });
    expect(code(mismatch.body)).toBe("project.invalid");
  });

  it("migre un ancien format à l'enregistrement et traite le nom comme une simple donnée", async () => {
    const browser = await signedIn(test, "eleve@exemple.test");
    const current = withId(lanScenario(), ID_A, "<img src=x onerror=alert(1)>");
    const { faults: _faults, ...withoutFaults } = current;
    const versionThree = { ...withoutFaults, schemaVersion: 3, models: { catalog: 1 }, topology: { ...current.topology, links: current.topology.links.map(({ fiber: _fiber, ...link }) => link) } };
    expectStatus(await browser.post("/api/projects", { document: versionThree }), 201);
    const read = await browser.get(`/api/projects/${ID_A}`);
    expect(read.headers["content-type"]).toMatch(/^application\/json/);
    expect(read.headers["x-content-type-options"]).toBe("nosniff");
    expect((read.body as { document: NfgDocument }).document.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect((read.body as { document: NfgDocument }).document.metadata.name).toBe("<img src=x onerror=alert(1)>");
  });

  it("supprime un projet et conserve les données après redémarrage de l'API", async () => {
    const browser = await signedIn(test, "eleve@exemple.test");
    await browser.post("/api/projects", { document: withId(lanScenario(), ID_A) });
    await browser.post("/api/projects", { document: withId(ftthScenario(), ID_B) });
    expectStatus(await browser.delete(`/api/projects/${ID_A}`), 200);
    expect((await browser.get(`/api/projects/${ID_A}`)).status).toBe(404);
    await test.close();
    test = await startTestApp({}, { reset: false });
    const again = await signedIn(test, "eleve2@exemple.test");
    expect((await again.get("/api/projects")).body).toEqual({ projects: [] });
    expect(await test.prisma.project.count()).toBe(1);
  });
});
