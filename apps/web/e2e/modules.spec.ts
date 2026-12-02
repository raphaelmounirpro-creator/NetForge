import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel } from "./helpers";

/*
 * Modules et fibre Ethernet (phase 12, tranche 5) sur modules.nfg.json :
 * PC1 — SW1 (S-24S) sfp1 — fibre G.652.D de 300 m — sfp1 SW2 (S-24S) — PC2, modules SFP-SX (multimode) aux deux bouts ;
 * R1 (R-300, emplacements non remplaçables à chaud) relié à SW1 par un module SFP-T.
 */
const fixture = fileURLToPath(new URL("./fixtures/modules.nfg.json", import.meta.url));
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
  // Rien en attente (remplacement de module déjà calculé) : le bouton est désactivé.
  const button = bar(page).getByRole("button", { name: "Terminer les échanges", exact: true });
  await expect(async () => {
    if (await button.isEnabled()) await button.click();
    // Bouton désactivé : plus aucun échange en cours à calculer.
    await expect(button).toBeDisabled({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

async function pingPc2(page: Page): Promise<void> {
  await tab(page, "Console").click();
  await dock(page).getByLabel("Équipement", { exact: true }).selectOption({ label: "PC1" });
  await dock(page).getByRole("textbox").fill("ping 192.168.50.2 -n 1");
  await dock(page).getByRole("textbox").press("Enter");
  await finish(page);
}

async function inspect(page: Page, device: string): Promise<void> {
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: device });
}

test("Campus modulaire : baie, alimentation et compatibilité du transceiver dans les propriétés", async ({ page }) => {
  await load(page);
  await page.getByRole("button", { name: /^Switch Campus modulaire 24PXG / }).click();
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Général", exact: true }).click();
  await panel.getByLabel("Module de baie montante").selectOption("2Q");
  await panel.getByLabel("Alimentation PoE").selectOption("ac-2");
  await panel.getByRole("button", { name: "Appliquer le matériel" }).click();
  await expect(panel.getByText("740 W sur l'ensemble des ports", { exact: true })).toBeVisible();
  await panel.getByLabel("Alimentation PoE").selectOption("ac-dc");
  await panel.getByRole("button", { name: "Appliquer le matériel" }).click();
  await expect(panel.getByText("720 W sur l'ensemble des ports", { exact: true })).toBeVisible();
  await panel.getByRole("tab", { name: "Interfaces", exact: true }).click();
  const cage = panel.getByRole("group", { name: "Port sfp1", exact: true });
  await cage.getByLabel("Module de sfp1").selectOption("QSFP+-LR4");
  await cage.getByRole("button", { name: "Équiper" }).click();
  await expect(cage.getByLabel("Module de sfp1")).toHaveValue("QSFP+-LR4");
  await expect(panel.getByRole("group", { name: "Port sfp3", exact: true })).toContainText("Emplacement indisponible");

  await panel.getByRole("tab", { name: "Général", exact: true }).click();
  await panel.getByLabel("Module de baie montante").selectOption("2Y");
  await panel.getByRole("button", { name: "Appliquer le matériel" }).click();
  await expect(panel.getByRole("alert")).toContainText("ne prend pas en charge le module QSFP+-LR4");
});

test("module multimode sur fibre monomode : aucun lien expliqué ; fibre OM3 au formulaire : ping ; remplacement à chaud selon le profil", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await expect(dock(page)).toContainText("Aucun lien sur le câble SW1 sfp1 ↔ SW2 sfp1 : SFP-SX (1000BASE-SX, multimode 850 nm) n'admet pas une fibre G.652.D.");

  // Correction dans le projet : fibre multimode OM3.
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner le lien SW1 · sfp1 ↔ SW2 · sfp1" }).click();
  const fiber = propertiesPanel(page).getByRole("form", { name: "Fibre" });
  await fiber.getByLabel("Type de fibre").selectOption("OM3");
  await fiber.getByRole("button", { name: "Appliquer" }).click();
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await pingPc2(page);
  await expect(log(page)).toContainText("1 envoyé(s), 1 reçu(s)");

  // S-24S : module retiré puis remis pendant la simulation.
  await inspect(page, "SW2");
  const modules = runtime(page).getByRole("region", { name: "Modules (remplacement à chaud)" });
  await modules.getByLabel("Module pour sfp1").selectOption({ label: "vide" });
  await modules.getByRole("button", { name: "Remplacer sfp1" }).click();
  await finish(page);
  await tab(page, "Journal").click();
  await expect(dock(page)).toContainText("Module SFP-SX (1000BASE-SX, multimode 850 nm) retiré à chaud de SW2 sfp1 : ce port perd son lien.");
  await expect(modules).toContainText("sfp1 · vide");
  await modules.getByLabel("Module pour sfp1").selectOption({ label: "SFP-SX (1000BASE-SX, multimode 850 nm)" });
  await modules.getByRole("button", { name: "Remplacer sfp1" }).click();
  await finish(page);
  await pingPc2(page);
  await expect(log(page).last()).toContainText("1 envoyé(s), 1 reçu(s)");

  // R-300 : emplacements non remplaçables à chaud, aucun remplacement proposé pendant la simulation.
  await inspect(page, "R1");
  const fixed = runtime(page).getByRole("region", { name: "Modules (remplacement à chaud)" });
  await expect(fixed).toContainText("Emplacements non remplaçables à chaud");
  await expect(fixed.getByRole("button")).toHaveCount(0);
  await page.screenshot({ path: "test-results/modules-1440.png" });
});

test("module d'un emplacement réglé dans les propriétés ; câble cuivre refusé sur un module optique", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner SW1" }).click();
  await propertiesPanel(page).getByRole("tab", { name: "Interfaces" }).click();
  const cage = propertiesPanel(page).getByRole("group", { name: "Port sfp1", exact: true });
  await expect(cage.getByLabel("Module de sfp1")).toHaveValue("SFP-SX");
  await cage.getByLabel("Module de sfp1").selectOption("SFP-T");
  await cage.getByRole("button", { name: "Équiper" }).click();
  await expect(cage).toContainText("Impossible de relier SW1 sfp1 à SW2 sfp1 : un câble relie deux ports de même nature");
});
