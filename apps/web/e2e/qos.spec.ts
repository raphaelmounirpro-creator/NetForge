import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel } from "./helpers";

/*
 * VLAN voix, QoS et qualité (phase 13, tranche 4) sur voix-qos.nfg.json : TELIP1 (VLAN 20) et PC1 (VLAN 10) sur le site,
 * ligne VDSL2 de 1 km (6 Mbit/s montants) entre BOX1 et DSLAM1 ; IPBX1, TELIP2 (202) et SRV (172.16.0.100) chez l'opérateur.
 */
const fixture = fileURLToPath(new URL("./fixtures/voix-qos.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const phonePanel = (page: Page) => actions(page).getByRole("region", { name: "Téléphone", exact: true });
const generator = (page: Page) => actions(page).getByRole("form", { name: "Générateur de trafic" });
const views = (page: Page) => page.getByRole("tablist", { name: "Vues du projet" });

async function load(page: Page): Promise<void> {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
}

async function finish(page: Page): Promise<void> {
  const button = bar(page).getByRole("button", { name: "Terminer les échanges", exact: true });
  await expect(async () => {
    if (await button.isEnabled()) await button.click();
    await expect(button).toBeDisabled({ timeout: 2000 });
  }).toPass({ timeout: 60_000 });
}

async function simulate(page: Page): Promise<void> {
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
}

/** Appel TELIP1 → 202 ; pendant la sonnerie, générateur de 10 Mbit/s vers SRV ; réponse ; tout est calculé. */
async function callUnderLoad(page: Page): Promise<void> {
  await phonePanel(page).getByLabel("Poste", { exact: true }).selectOption({ label: "TELIP1" });
  await phonePanel(page).getByRole("button", { name: "Décrocher", exact: true }).click();
  await phonePanel(page).getByLabel("Numéro à composer").fill("202");
  await phonePanel(page).getByRole("button", { name: "Composer", exact: true }).click();
  await finish(page);
  await generator(page).getByLabel("Destination (adresse IPv4)").fill("172.16.0.100");
  await generator(page).getByRole("button", { name: "Lancer le générateur" }).click();
  await phonePanel(page).getByLabel("Poste", { exact: true }).selectOption({ label: "TELIP2" });
  await expect(phonePanel(page).getByRole("status", { name: "État du poste" })).toContainText("TELIP2 sonne : appel du 201");
  await phonePanel(page).getByRole("button", { name: "Décrocher", exact: true }).click();
  await finish(page);
}

test("congestion de la ligne sans priorité : voix perdue et retardée, score simulé dégradé, hypothèses affichées", async ({ page }) => {
  test.setTimeout(120_000);
  await load(page);
  await simulate(page);
  await callUnderLoad(page);
  const quality = phonePanel(page).getByRole("region", { name: "Qualité de la voix reçue (score simulé)" });
  await expect(quality).toContainText("MOS 1,00 : en dessous du dernier palier du guide (R < 50)");
  await quality.getByText("Hypothèses et sources du score").click();
  await expect(quality).toContainText("modèle E de l'UIT-T G.107 (06/2015, consultée le 2026-11-21), simplifié");
});

test("priorité à la voix activée sur le modem : même charge, voix intacte, score simulé préservé", async ({ page }) => {
  test.setTimeout(120_000);
  await load(page);
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner BOX1" }).click();
  await propertiesPanel(page).getByRole("tab", { name: "Interfaces" }).click();
  await propertiesPanel(page).getByLabel("Priorité à la voix (DSCP EF)").check();
  await simulate(page);
  await callUnderLoad(page);
  const quality = phonePanel(page).getByRole("region", { name: "Qualité de la voix reçue (score simulé)" });
  await expect(quality).toContainText("250 paquets sur 250 · pertes 0,0 %");
  await expect(quality).toContainText("R = 93,2 · MOS 4,41 : très satisfaits");
  await page.screenshot({ path: "test-results/qos-1440.png" });
});
