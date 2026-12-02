import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel } from "./helpers";

const simulation = (page: Page) => page.getByRole("tab", { name: "Simulation", exact: true });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const journal = (page: Page) => page.getByRole("tabpanel", { name: "Journal", exact: true });

async function finish(page: Page): Promise<void> {
  const finishButton = bar(page).getByRole("button", { name: "Terminer les échanges", exact: true });
  await expect(async () => {
    if (await finishButton.isEnabled()) await finishButton.click();
    await expect(finishButton).toBeDisabled({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

async function ping(page: Page, received: string): Promise<void> {
  await actions(page).getByLabel("Destination (adresse ou nom)").fill("192.0.2.20");
  await actions(page).getByLabel("Nombre d'échos").fill("1");
  await actions(page).getByRole("button", { name: "Lancer le ping", exact: true }).click();
  await page.getByRole("tab", { name: "Pings", exact: true }).click();
  await finish(page);
  await expect(page.getByRole("list", { name: "Résultats des pings" })).toContainText(`1 envoyé(s), ${received} reçu(s)`);
}

async function selectCoax(page: Page): Promise<void> {
  await page.getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner le lien CM1 · rf0 ↔ CMTS1 · rf0", exact: true }).click();
}

test("DOCSIS : diagnostiquer la coupure coaxiale, réparer et confirmer le ping dans le parcours guidé", async ({ page }) => {
  await page.goto("/parcours");
  await page.getByRole("article", { name: "Le modem sans signal", exact: true })
    .getByRole("button", { name: "Commencer l'exercice", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  const guide = page.getByRole("region", { name: "Guide de l'exercice" });
  await expect(actions(page)).toContainText("DOCSIS · aucun signal coaxial");
  await ping(page, "0");
  await page.getByRole("tab", { name: "Journal", exact: true }).click();
  await expect(journal(page)).toContainText("CM1 ne reçoit plus de signal");
  await guide.getByRole("button", { name: "Vérifier", exact: true }).click();
  await guide.getByRole("radio", { name: "Le modem ne reçoit plus de signal coaxial.", exact: true }).check();
  await guide.getByRole("button", { name: "Valider", exact: true }).click();
  await selectCoax(page);
  const panel = propertiesPanel(page);
  await expect(panel.getByLabel("Câble coaxial coupé au démarrage", { exact: true })).toHaveCount(0);
  await panel.getByRole("button", { name: "Rebrancher le câble coaxial", exact: true }).click();
  await guide.getByRole("button", { name: "Vérifier la correction", exact: true }).click();
  await simulation(page).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await expect(actions(page)).toContainText("DOCSIS · enregistrement en cours");
  await finish(page);
  await expect(actions(page)).toContainText("DOCSIS · modem enregistré");
  await ping(page, "1");
  await guide.getByRole("button", { name: "Vérifier", exact: true }).click();
  await guide.getByRole("button", { name: "Terminer l'exercice", exact: true }).click();
  await expect(guide).toContainText("Exercice terminé : 100 / 100 points.");
});

test("DOCSIS : le signal arrive mais le CMTS refuse le modem jusqu’à correction de l’autorisation", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fileURLToPath(new URL("./fixtures/docsis-refused.nfg.json", import.meta.url)));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await simulation(page).click();
  await expect(actions(page)).toContainText("DOCSIS · enregistrement en cours");
  await finish(page);
  await expect(actions(page)).toContainText("DOCSIS · enregistrement refusé");
  await expect(journal(page)).toContainText("Le CMTS refuse l’enregistrement de CM1");
  await ping(page, "0");
  await selectCoax(page);
  await propertiesPanel(page).getByLabel("Autoriser l’enregistrement du modem côté CMTS", { exact: true }).check();
  await simulation(page).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await expect(actions(page)).toContainText("DOCSIS · enregistrement en cours");
  await finish(page);
  await expect(actions(page)).toContainText("DOCSIS · modem enregistré");
  await ping(page, "1");
});
