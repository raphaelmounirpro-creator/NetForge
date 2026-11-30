import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel } from "./helpers";

/*
 * Câblage cuivre (phase 12, tranche 1) sur le projet copper.nfg.json :
 * - atelier 10/100 : PC1 (PC-100) — SW1 (S-8) — l3 — SW2 (S-8) — PC2 (PC-100) ; l3 est un câble droit
 *   entre deux ports MDI-X sans croisement automatique : aucun lien ;
 * - baie 10GBASE-T : PC3 — X1 (S-24X) te1 — l6 (catégorie 6, 70 m) — te1 X2 — PC4 : lien limité à 1 Gb/s.
 */
const fixture = fileURLToPath(new URL("./fixtures/copper.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const runtime = (page: Page) => page.getByRole("complementary", { name: "État d'exécution" });
const dock = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name, exact: true });
const views = (page: Page) => page.getByRole("tablist", { name: "Vues du projet" });
const log = (page: Page) => dock(page).getByRole("log");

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

async function consoleOf(page: Page, device: string): Promise<void> {
  await tab(page, "Console").click();
  await dock(page).getByLabel("Équipement", { exact: true }).selectOption({ label: device });
}

async function simulate(page: Page): Promise<void> {
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
}

async function selectUplink(page: Page): Promise<void> {
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner le lien SW1 · fe8 ↔ SW2 · fe8" }).click();
}

test("câble droit entre deux switches 10/100 : aucun lien expliqué ; câble croisé au formulaire : lien à 100 Mb/s et ping réussi", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Cuivre cat 6 U/UTP, 15 m, droit" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Cuivre cat 6 U/UTP, 70 m, droit" })).toBeVisible();

  await simulate(page);
  await finish(page);
  // Journal : la couche physique est expliquée dès 0 s ; la liste des câbles écrit l'état établi.
  await expect(dock(page)).toContainText("Aucun lien sur le câble SW1 fe8 ↔ SW2 fe8 : câble droit entre deux ports de même brochage, sans croisement automatique : il faut un câble croisé.");
  await expect(dock(page)).toContainText("Le câble X1 te1 ↔ X2 te1 établit le lien à 1 Gb/s au lieu de 10 Gb/s");
  await expect(actions(page)).toContainText("en service · aucun lien");
  await expect(actions(page)).toContainText("en service · lien limité à 1 Gb/s (ports jusqu'à 10 Gb/s)");
  await consoleOf(page, "PC1");
  await line(page, "ping 192.168.10.2 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("1 envoyé(s), 0 reçu(s)");
  await consoleOf(page, "SW1");
  await line(page, "show interfaces");
  await expect(log(page)).toContainText("Lien physique");
  await expect(log(page)).toContainText("aucun lien");

  await selectUplink(page);
  const cable = propertiesPanel(page).getByRole("form", { name: "Câble cuivre" });
  await expect(cable).toContainText("Câble droit (même brochage aux deux extrémités)");
  await cable.getByLabel("Brochage côté SW1 · fe8").selectOption("T568A");
  await expect(cable).toContainText("Câble croisé (T568A d'un côté, T568B de l'autre)");
  await cable.getByRole("button", { name: "Appliquer" }).click();
  await expect(page.getByRole("cell", { name: "Cuivre cat 6 U/UTP, 15 m, croisé" })).toBeVisible();

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await consoleOf(page, "PC1");
  await line(page, "ping 192.168.10.2 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("1 envoyé(s), 1 reçu(s)");
  await selectUplink(page);
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(runtime(page)).toContainText("Lien physique : ● lien établi à 100 Mb/s");
  await page.screenshot({ path: "test-results/copper-1440.png" });
});

test("câble 10GBASE-T : catégorie 6A à la console, même document que le formulaire ; refus d'un blindage inexistant", async ({ page }) => {
  await load(page);
  await simulate(page);
  await consoleOf(page, "X1");
  await line(page, "configure");
  await line(page, "cable te1 7 U/UTP T568B T568B 70");
  await expect(log(page)).toContainText("Un câble de catégorie 7 n'existe pas en U/UTP");
  await line(page, "cable te1 6A U/FTP T568B T568B 70");
  await line(page, "end");
  await expect(log(page)).not.toContainText("Argument inattendu");
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Cuivre cat 6A U/FTP, 70 m, droit" })).toBeVisible();
  await page.getByRole("button", { name: "Sélectionner le lien X1 · te1 ↔ X2 · te1" }).click();
  const cable = propertiesPanel(page).getByRole("form", { name: "Câble cuivre" });
  await expect(cable.getByLabel("Catégorie")).toHaveValue("6A");
  await expect(cable.getByLabel("Blindage")).toHaveValue("U/FTP");
  await expect(cable.getByLabel("Longueur (m)")).toHaveValue("70");
  // Formulaire : la catégorie 7 n'offre que le S/FTP.
  await cable.getByLabel("Catégorie").selectOption("7");
  await expect(cable.getByLabel("Blindage")).toHaveValue("S/FTP");
  await expect(cable.getByLabel("Blindage").getByRole("option")).toHaveCount(1);

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await tab(page, "Journal").click();
  await expect(dock(page)).not.toContainText("Le câble X1 te1 ↔ X2 te1 établit le lien à 1 Gb/s");
  await consoleOf(page, "X1");
  await line(page, "show interfaces");
  await expect(log(page)).toContainText("lien établi à 10 Gb/s");
});
