import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel } from "./helpers";

/*
 * Brassage (phase 12, tranche 3) sur patching.nfg.json :
 * SW1 ge1 — cordon 2 m — PP1 p1/r1 — lien permanent « B1-12 » (85 m) — PM1 r1/p1 — cordon 3 m — PC1 ;
 * PC2 sur SW1 ge2 ; PC3 sur la prise PM1 p2, dont l'arrière n'est raccordé à rien.
 */
const fixture = fileURLToPath(new URL("./fixtures/patching.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const dock = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name, exact: true });
const views = (page: Page) => page.getByRole("tablist", { name: "Vues du projet" });
const log = (page: Page) => dock(page).getByRole("log");
const cables = (page: Page) => page.getByRole("complementary", { name: "Câbles cuivre" });
const tools = (page: Page) => page.getByRole("complementary", { name: "Outils de câblage" });
const results = (page: Page) => tools(page).getByRole("region", { name: "Résultats du test" });

async function load(page: Page): Promise<void> {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
}

async function finish(page: Page): Promise<void> {
  await bar(page).getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await expect(bar(page)).toContainText("Tous les échanges en cours sont calculés");
}

async function line(page: Page, command: string): Promise<void> {
  await dock(page).getByRole("textbox").fill(command);
  await dock(page).getByRole("textbox").press("Enter");
}

test("ping de bout en bout à travers prise, lien permanent, panneau et cordons ; canal incomplet expliqué ; diagnostic du port sur tout le canal", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await expect(dock(page)).toContainText("Aucun lien sur le câble PC3 eth0 ↔ PM1 p2 : la chaîne de câbles s'arrête sur un panneau ou une prise");
  await tab(page, "Console").click();
  await dock(page).getByLabel("Équipement", { exact: true }).selectOption({ label: "PC2" });
  // Le panneau et la prise ne sont pas des équipements de console.
  await expect(dock(page).getByLabel("Équipement", { exact: true }).getByRole("option", { name: "PP1" })).toHaveCount(0);
  await line(page, "ping 192.168.40.1 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("1 envoyé(s), 1 reçu(s)");
  await dock(page).getByLabel("Équipement", { exact: true }).selectOption({ label: "SW1" });
  await line(page, "cable-test ge1");
  await expect(log(page)).toContainText("Test de câble de ge1 (réflectométrie du port, vers PC1 eth0)");
  await expect(log(page)).toContainText("Paire 1-2 : ✓ conforme, 90 m");
});

test("mesure du lien permanent et du canal ; étiquettes visibles et modifiables ; panneau ajouté depuis la palette", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Câblage", exact: true }).click();
  await expect(cables(page)).toContainText("B1-12 · cat 6 U/UTP · 85 m · droit");
  await cables(page).getByRole("button", { name: "Sélectionner le câble PP1 r1 ↔ PM1 r1" }).click();
  // Lien permanent seul : 85 m, limite 90 m.
  await expect(results(page).getByRole("status")).toContainText("lien permanent");
  await expect(results(page).getByRole("status")).toContainText("✓ Réussi");
  await expect(results(page).getByRole("row", { name: /Longueur/ })).toContainText("≤ 90 m");
  // Canal complet : du switch au poste, 90 m, limite 100 m.
  await tools(page).getByLabel("Mesure").selectOption({ label: "Canal complet, de bout en bout" });
  await expect(results(page).getByRole("status")).toContainText("canal");
  await expect(results(page).getByRole("row", { name: /Longueur/ })).toContainText("≤ 100 m");
  await expect(tools(page)).toContainText("Boîtier distant : PC1 eth0");
  await expect(results(page)).toContainText("Câbles mesurés : SW1 ge1 ↔ PP1 p1 (B1-12) ; PP1 r1 ↔ PM1 r1 [B1-12] ; PM1 p1 (B1-12) ↔ PC1 eth0");

  // Étiquettes : câble renommé depuis ses propriétés, port du panneau visible.
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner le lien PP1 · r1 ↔ PM1 · r1" }).click();
  await propertiesPanel(page).getByLabel("Étiquette du câble").fill("B2-07");
  await propertiesPanel(page).getByLabel("Étiquette du câble").press("Enter");
  await views(page).getByRole("tab", { name: "Câblage", exact: true }).click();
  await expect(cables(page)).toContainText("B2-07 · cat 6 U/UTP · 85 m · droit");

  // Panneau ajouté depuis la palette : passif, ports en façade et à l'arrière.
  await views(page).getByRole("tab", { name: "Topologie", exact: true }).click();
  await page.getByRole("button", { name: /Panneau de brassage PP-24/ }).click();
  await expect(propertiesPanel(page)).toContainText("Équipement passif : ni adresse ni configuration.");
  await expect(propertiesPanel(page)).toContainText("p12prise RJ45 · relié broche à broche à r12");
  await expect(propertiesPanel(page).getByLabel("Étiquette de r12")).toBeVisible();
  await page.screenshot({ path: "test-results/patching-1440.png" });
});
