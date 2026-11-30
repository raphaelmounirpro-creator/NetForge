import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel } from "./helpers";

/*
 * Accès xDSL (phase 13, tranche 1) sur dsl.nfg.json :
 * SRV (10.0.0.1) — DSLAM1 (VDSL2) dsl1 — ligne de 1 km en 4/10 mm — dsl0 BOX1 (modem en pont) — PC1 (10.0.0.2).
 */
const fixture = fileURLToPath(new URL("./fixtures/dsl.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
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
  // Rien en attente : le bouton est désactivé ; sinon, on termine les échanges.
  const button = bar(page).getByRole("button", { name: "Terminer les échanges", exact: true });
  await expect(async () => {
    if (await button.isEnabled()) await button.click();
    await expect(button).toBeDisabled({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

async function line(page: Page, device: string, command: string): Promise<void> {
  await tab(page, "Console").click();
  await dock(page).getByLabel("Équipement", { exact: true }).selectOption({ label: device });
  await dock(page).getByRole("textbox").fill(command);
  await dock(page).getByRole("textbox").press("Enter");
}

async function pingFromConsole(page: Page): Promise<void> {
  await line(page, "SRV", "ping 10.0.0.2 -n 1");
  await bar(page).getByRole("button", { name: "Terminer les échanges", exact: true }).click();
}

async function simulate(page: Page, reset: boolean): Promise<void> {
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  if (reset) await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
}

async function selectLine(page: Page): Promise<void> {
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner le lien DSLAM1 · dsl1 ↔ BOX1 · dsl0" }).click();
}

test("ligne VDSL2 : synchronisation estimée expliquée, ping à travers modem et DSLAM, « show dsl » ; ligne allongée au formulaire : débit plus faible", async ({ page }) => {
  await load(page);
  await simulate(page, false);
  await expect(dock(page)).toContainText("La ligne DSLAM1 dsl1 ↔ BOX1 dsl0 se synchronise en VDSL2 (17a) : 30,0 Mbit/s descendant, 6,0 Mbit/s montant");
  await expect(actions(page)).toContainText("VDSL2 (17a) 30,0 ↓ 6,0 ↑ Mbit/s");
  await pingFromConsole(page);
  await expect(log(page)).toContainText("1 envoyé(s), 1 reçu(s)");
  await line(page, "BOX1", "show dsl");
  await expect(log(page)).toContainText("VDSL2 (17a) synchronisé : 30,0 Mbit/s descendant, 6,0 Mbit/s montant (estimation NetForge)");

  await selectLine(page);
  const form = propertiesPanel(page).getByRole("form", { name: "Ligne téléphonique" });
  await form.getByLabel("Longueur en 4/10 mm (m)").fill("3000");
  await form.getByRole("button", { name: "Appliquer" }).click();
  const estimate = propertiesPanel(page).getByRole("region", { name: "Débits estimés (NetForge)" });
  await expect(estimate).toContainText("Affaiblissement estimé : 45,0 dB");
  // 45 dB, entre 39,6 dB (7,4 Mbit/s) et 47,6 dB (5,4 Mbit/s) du tableau source : 6,0 Mbit/s.
  await expect(estimate).toContainText("ADSL2+ : 6,0 Mbit/s descendant");
  await estimate.getByText("Hypothèses et sources").click();
  await expect(estimate).toContainText("base Ariase de novembre 2009");
  await simulate(page, true);
  await tab(page, "Journal").click();
  await expect(dock(page)).toContainText("se synchronise en VDSL2 (17a) : 6,0 Mbit/s descendant");
  await page.screenshot({ path: "test-results/xdsl-1440.png" });
});

test("ligne coupée par le formateur : aucune synchronisation expliquée, ping en échec ; ligne rétablie : synchronisation", async ({ page }) => {
  await load(page);
  await selectLine(page);
  const faults = propertiesPanel(page).getByRole("region", { name: "Défaut de la ligne (formateur)" });
  await faults.getByLabel("Couper la ligne à (m depuis DSLAM1)").fill("400");
  await faults.getByRole("button", { name: "Couper la ligne" }).click();
  await expect(faults).toContainText("Ligne coupée à 400 m de DSLAM1");
  await simulate(page, false);
  await expect(dock(page)).toContainText("Aucun lien sur le câble DSLAM1 dsl1 ↔ BOX1 dsl0 : aucun signal reçu : la ligne est interrompue.");
  await pingFromConsole(page);
  await expect(log(page)).toContainText("0 reçu(s)");

  await selectLine(page);
  await faults.getByRole("button", { name: "Rétablir la ligne" }).click();
  await simulate(page, true);
  await tab(page, "Journal").click();
  await expect(dock(page)).toContainText("se synchronise en VDSL2 (17a)");
});
