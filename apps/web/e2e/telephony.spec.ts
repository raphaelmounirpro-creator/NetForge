import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel } from "./helpers";

/*
 * Téléphonie analogique (phase 13, tranche 2) sur telephonie.nfg.json :
 * CENTRAL1 line1 (01 99 00 00 01) — FLT1 — ligne de 1 km — FLT2 — TEL1, avec DSLAM1 et BOX1 sur les prises modem des filtres ;
 * CENTRAL1 line2 (01 99 00 00 02) — TEL2 ; line3 (01 99 00 00 03) sans poste ; SRV (10.0.0.1) et PC1 (10.0.0.2) de part et d'autre du VDSL2.
 */
const fixture = fileURLToPath(new URL("./fixtures/telephonie.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const phonePanel = (page: Page) => actions(page).getByRole("region", { name: "Téléphone", exact: true });
const dock = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name, exact: true });
const views = (page: Page) => page.getByRole("tablist", { name: "Vues du projet" });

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

async function simulate(page: Page, reset: boolean): Promise<void> {
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  if (reset) await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
}

/** Action sur un poste depuis le panneau de simulation : « Décrocher », « Raccrocher », ou un numéro à composer. */
async function phone(page: Page, name: string, action: string): Promise<void> {
  await phonePanel(page).getByLabel("Poste", { exact: true }).selectOption({ label: name });
  if (action === "Décrocher" || action === "Raccrocher") {
    await phonePanel(page).getByRole("button", { name: action, exact: true }).click();
    return;
  }
  await phonePanel(page).getByLabel("Numéro à composer").fill(action);
  await phonePanel(page).getByRole("button", { name: "Composer", exact: true }).click();
}

async function line(page: Page, device: string, command: string): Promise<void> {
  await tab(page, "Console").click();
  await dock(page).getByLabel("Équipement", { exact: true }).selectOption({ label: device });
  await dock(page).getByRole("textbox").fill(command);
  await dock(page).getByRole("textbox").press("Enter");
}

const journal = async (page: Page) => {
  await tab(page, "Journal").click();
  return dock(page);
};

test("appel entre deux postes par le central : tonalité, sonnerie, conversation, raccroché ; voix et VDSL2 sur la même paire grâce aux filtres", async ({ page }) => {
  await load(page);
  await simulate(page, false);
  await expect(dock(page)).toContainText("La ligne DSLAM1 dsl1 ↔ BOX1 dsl0 se synchronise en VDSL2 (17a)");
  const status = phonePanel(page).getByRole("status", { name: "État du poste" });

  await phone(page, "TEL1", "Décrocher");
  await expect(status).toContainText("TEL1 : décroché, tonalité d'invitation à numéroter");
  await expect(status).toContainText("Ligne 01 99 00 00 01 de CENTRAL1 (line1)");
  await phone(page, "TEL1", "01 99 00 00 02");
  await expect(status).toContainText("TEL1 : décroché, retour d'appel");
  await expect(await journal(page)).toContainText("Le central fait sonner TEL2 (01 99 00 00 02) ; TEL1 entend la tonalité de retour d'appel.");

  await phonePanel(page).getByLabel("Poste", { exact: true }).selectOption({ label: "TEL2" });
  await expect(status).toContainText("TEL2 sonne : appel du 01 99 00 00 01");
  await phone(page, "TEL2", "Décrocher");
  await expect(status).toContainText("TEL2 : décroché, en conversation");
  await expect(dock(page)).toContainText("la conversation entre TEL1 (01 99 00 00 01) et TEL2 (01 99 00 00 02) commence");

  // Pendant la conversation, les données passent sur la même paire.
  await line(page, "SRV", "ping 10.0.0.2 -n 1");
  await finish(page);
  await expect(dock(page).getByRole("log")).toContainText("1 envoyé(s), 1 reçu(s)");
  await line(page, "CENTRAL1", "show lines");
  await expect(dock(page).getByRole("log")).toContainText("line1  01 99 00 00 01  TEL1  en conversation avec le 01 99 00 00 02");
  await line(page, "TEL2", "show phone");
  await expect(dock(page).getByRole("log")).toContainText("Appel : en conversation avec le 01 99 00 00 01 (TEL1)");

  await phone(page, "TEL1", "Raccrocher");
  await expect(await journal(page)).toContainText("TEL1 raccroche : le central libère la communication ; TEL2 entend la tonalité d'occupation jusqu'à ce qu'il raccroche.");
  await phonePanel(page).getByLabel("Poste", { exact: true }).selectOption({ label: "TEL2" });
  await expect(status).toContainText("TEL2 : décroché, tonalité d'occupation");
  await page.screenshot({ path: "test-results/telephony-1440.png" });
});

test("occupé, numéro non attribué, ligne sans poste ; numéro attribué au formulaire ; ligne coupée par le formateur : pas de tonalité", async ({ page }) => {
  await load(page);
  // Numéro d'une ligne : tranche réservée à la fiction seulement.
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner CENTRAL1" }).click();
  await propertiesPanel(page).getByRole("tab", { name: "Interfaces" }).click();
  const line4 = propertiesPanel(page).getByRole("group", { name: "Port line4", exact: true });
  await line4.getByLabel("Numéro de line4").fill("01 42 00 00 00");
  await line4.getByRole("button", { name: "Attribuer" }).click();
  await expect(line4).toContainText("n'appartient à aucune tranche réservée à la fiction");
  await line4.getByLabel("Numéro de line4").fill("01 99 00 00 04");
  await line4.getByRole("button", { name: "Attribuer" }).click();
  await expect(line4.getByLabel("Numéro de line4")).toHaveValue("01 99 00 00 04");

  await simulate(page, false);
  await line(page, "TEL2", "off-hook");
  await expect(dock(page).getByRole("log")).toContainText("Combiné décroché");
  await phone(page, "TEL1", "Décrocher");
  await phone(page, "TEL1", "0199000002");
  await expect(await journal(page)).toContainText("Le 01 99 00 00 02 est occupé : TEL1 entend la tonalité d'occupation.");
  // Une nouvelle numérotation exige de raccrocher puis de décrocher.
  await phonePanel(page).getByLabel("Numéro à composer").fill("0199000099");
  await expect(phonePanel(page).getByRole("button", { name: "Composer", exact: true })).toBeDisabled();
  await phone(page, "TEL1", "Raccrocher");
  await phone(page, "TEL1", "Décrocher");
  await phone(page, "TEL1", "0199000099");
  await expect(dock(page)).toContainText("Le 01 99 00 00 99 n'est attribué à aucune ligne de CENTRAL1");
  await phone(page, "TEL1", "Raccrocher");
  await phone(page, "TEL1", "Décrocher");
  await phone(page, "TEL1", "01 99 00 00 04");
  await expect(dock(page)).toContainText("Le central fait sonner la ligne du 01 99 00 00 04, mais aucun poste ne peut répondre (aucun poste n'est raccordé à cette ligne)");

  // Ligne de TEL2 coupée par le formateur.
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner le lien CENTRAL1 · line2 ↔ TEL2 · line" }).click();
  const faults = propertiesPanel(page).getByRole("region", { name: "Défaut de la ligne (formateur)" });
  await faults.getByLabel("Couper la ligne à (m depuis CENTRAL1)").fill("300");
  await faults.getByRole("button", { name: "Couper la ligne" }).click();
  await simulate(page, true);
  await phone(page, "TEL2", "Décrocher");
  await expect(await journal(page)).toContainText("TEL2 décroche, mais n'entend aucune tonalité : la ligne est coupée à 300 m de CENTRAL1.");
  await expect(phonePanel(page).getByRole("status", { name: "État du poste" })).toContainText("Pas de service : la ligne est coupée à 300 m de CENTRAL1.");
});
