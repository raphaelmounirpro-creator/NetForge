import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * Profils de sécurité simulés (phase 10, tranche 4) : PC1 navigue vers des
 * sites fictifs « .example » à travers FW1 (profil STRICT : jeux et sites
 * malveillants, vidéo, IPS, antivirus ; sans inspection TLS).
 */
const fixture = new URL("./fixtures/security.nfg.json", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const runtime = (page: Page) => page.getByRole("complementary", { name: "État d'exécution" });
const dock = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });

async function finish(page: Page): Promise<void> {
  await bar(page).getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await expect(bar(page)).toContainText("Tous les échanges en cours sont calculés");
}

async function request(page: Page, url: string): Promise<void> {
  const form = actions(page).getByRole("form", { name: "Requête web" });
  await form.getByLabel("Adresse (http:// ou https://)", { exact: true }).fill(url);
  await form.getByRole("button", { name: "Envoyer la requête", exact: true }).click();
  await finish(page);
}

test("IPS simulé : requête normale, signature fictive et motif du diagnostic exporté", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  const results = actions(page).getByRole("list", { name: "Résultats des tests de connexion" });
  await request(page, "http://actu.example/");
  await expect(results).toContainText("Réponse 200");
  await request(page, "http://actu.example/?test=%3Cscript");
  await expect(results).toContainText("signature IPS : NF-1002");
  await dock(page).getByRole("tab", { name: "Diagnostic défensif", exact: true }).click();
  const report = dock(page).getByRole("region", { name: "Diagnostic défensif", exact: true });
  await expect(report.getByRole("list").getByRole("listitem")).toHaveCount(1);
  await expect(report.getByRole("list")).toContainText("signature IPS : NF-1002");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    report.getByRole("button", { name: "Exporter le diagnostic en JSON", exact: true }).click(),
  ]);
  const exported = await readFile(await download.path(), "utf8");
  expect(exported).toContain('"code": "fw.blocked"');
  expect(exported).toContain('signature IPS : NF-1002');
});

test("le capteur envoie un relevé au collecteur puis le trunk isole le VLAN 30", async ({ page }) => {
  const iotFixture = new URL("./fixtures/iot.nfg.json", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(iotFixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  const client = actions(page).getByLabel("Client", { exact: true });
  await client.selectOption("sensor");
  await request(page, "http://192.0.2.20/?temperature=21");
  await expect(actions(page).getByRole("list", { name: "Résultats des tests de connexion" })).toContainText("Réponse 200");

  await page.getByRole("tab", { name: "Topologie", exact: true }).click();
  await selectDevice(page, "SW2");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Interfaces", exact: true }).click();
  const trunk = panel.getByRole("group", { name: "Port ge24", exact: true });
  await trunk.getByLabel("VLAN autorisés", { exact: true }).fill("40");
  await trunk.getByRole("button", { name: "Appliquer", exact: true }).click();
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration", exact: true }).click();
  await client.selectOption("sensor");
  await request(page, "http://192.0.2.20/?temperature=21");
  await dock(page).getByRole("tab", { name: "Journal", exact: true }).click();
  const journal = page.getByRole("list", { name: "Journal des décisions du moteur", exact: true });
  await expect(journal.getByRole("button", { name: /SW2 refuse sur ge24 une trame du VLAN 30/ }).first()).toBeVisible();
});

test("profils de sécurité : site autorisé, catégorie bloquée, fichier de test arrêté ; profil au formulaire, journal et console", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  await expect(panel.getByRole("list", { name: "Profils de sécurité" })).toContainText("STRICT · Jeux, Sites malveillants · Vidéo en ligne · IPS (signatures fictives) · Antivirus (fichier de test)");
  await expect(panel.getByRole("list", { name: "Politiques (dans l'ordre d'évaluation)" })).toContainText("profil STRICT");

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Envoyer la requête", exact: true })).toBeEnabled();
  const results = actions(page).getByRole("list", { name: "Résultats des tests de connexion" });
  await request(page, "http://actu.example/");
  await expect(results).toContainText("PC1 → http://actu.example/");
  await expect(results).toContainText("✓ Réponse 200 de 198.51.100.10 : index.html");
  await request(page, "http://www.jeu.example/");
  await expect(results).toContainText("✕ Bloquée par FW1 (catégorie : Jeux) : page de blocage reçue.");
  await page.screenshot({ path: "test-results/security-1440.png" });

  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW1" });
  await expect(runtime(page).getByRole("region", { name: "Journal du trafic", exact: true })).toContainText("catégorie web : Jeux");

  // Console du poste : le fichier de test de l'EICAR est arrêté dans la réponse.
  await page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name: "Console", exact: true }).click();
  await dock(page).getByLabel("Équipement", { exact: true }).selectOption({ label: "PC1" });
  await dock(page).getByRole("textbox").fill("web http://stockage.example/eicar.com");
  await dock(page).getByRole("textbox").press("Enter");
  await finish(page);
  await expect(dock(page).getByRole("log")).toContainText("Bloquée par FW1 (antivirus : eicar.com) : page de blocage reçue.");
});
