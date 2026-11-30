import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel } from "./helpers";

/*
 * SIP simplifié (phase 13, tranche 3) sur sip.nfg.json : SW1 (SC-24P, PoE) ; IPBX1 10.0.10.1 (extensions 201, 202, 203) ;
 * TELIP1 10.0.10.21 (201) et TELIP2 10.0.10.22 (202).
 */
const fixture = fileURLToPath(new URL("./fixtures/sip.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const phonePanel = (page: Page) => actions(page).getByRole("region", { name: "Téléphone", exact: true });
const status = (page: Page) => phonePanel(page).getByRole("status", { name: "État du poste" });
const dock = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name, exact: true });
const views = (page: Page) => page.getByRole("tablist", { name: "Vues du projet" });
const journal = (page: Page) => page.getByRole("list", { name: "Journal des décisions du moteur" });
const side = (page: Page) => page.getByRole("complementary", { name: "État d'exécution" });

async function load(page: Page): Promise<void> {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
}

async function finish(page: Page): Promise<void> {
  const button = bar(page).getByRole("button", { name: "Terminer les échanges", exact: true });
  await expect(async () => {
    if (await button.isEnabled()) await button.click();
    await expect(button).toBeDisabled({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

async function simulate(page: Page, reset: boolean): Promise<void> {
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  if (reset) await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  // Aucun PC dans ce projet : le panneau du téléphone signale une simulation chargée.
  await expect(phonePanel(page).getByRole("button", { name: "Décrocher", exact: true })).toBeEnabled();
  await finish(page);
}

/** Action sur un téléphone : « Décrocher », « Raccrocher », ou extension à composer ; les échanges SIP sont ensuite calculés. */
async function phone(page: Page, name: string, action: string): Promise<void> {
  await phonePanel(page).getByLabel("Poste", { exact: true }).selectOption({ label: name });
  if (action === "Décrocher" || action === "Raccrocher") {
    await phonePanel(page).getByRole("button", { name: action, exact: true }).click();
  } else {
    await phonePanel(page).getByLabel("Numéro à composer").fill(action);
    await phonePanel(page).getByRole("button", { name: "Composer", exact: true }).click();
  }
  await finish(page);
}

async function line(page: Page, device: string, command: string): Promise<void> {
  await tab(page, "Console").click();
  await dock(page).getByLabel("Équipement", { exact: true }).selectOption({ label: device });
  await dock(page).getByRole("textbox").fill(command);
  await dock(page).getByRole("textbox").press("Enter");
}

test("téléphones IP alimentés en PoE et enregistrés ; appel entre deux extensions par l'IPBX, messages SIP dans la trace et l'inspecteur", async ({ page }) => {
  await load(page);
  await simulate(page, false);
  await expect(dock(page)).toContainText("TELIP1 est enregistré sur l'IPBX 10.0.10.1 sous l'extension 201.");
  await expect(dock(page)).toContainText("TELIP2 est enregistré sur l'IPBX 10.0.10.1 sous l'extension 202.");

  await phone(page, "TELIP1", "Décrocher");
  await expect(status(page)).toContainText("Extension 201 sur l'IPBX 10.0.10.1 : enregistré");
  await phone(page, "TELIP1", "202");
  await expect(status(page)).toContainText("TELIP1 : décroché, retour d'appel");
  // Message SIP inspecté dès son émission (le journal n'affiche que les 100 dernières décisions) : en-têtes et corps SDP.
  await tab(page, "Journal").click();
  await journal(page).getByRole("button", { name: /^Téléphonie TELIP1 envoie INVITE à 10\.0\.10\.1/ }).click();
  const sip = side(page).getByRole("region", { name: "Message SIP" });
  await expect(sip).toContainText("INVITE sip:202@10.0.10.1 SIP/2.0");
  await expect(sip).toContainText("audio vers 10.0.10.21, port RTP 49170");
  await page.screenshot({ path: "test-results/sip-1440.png" });
  await phonePanel(page).getByLabel("Poste", { exact: true }).selectOption({ label: "TELIP2" });
  await expect(status(page)).toContainText("TELIP2 sonne : appel du 201");
  await phone(page, "TELIP2", "Décrocher");
  await expect(status(page)).toContainText("TELIP2 : décroché, en conversation");
  // Appel établi : les 5 s de voix (RTP, tranche 4) suivent ; leurs rapports sont les dernières décisions du journal.
  await tab(page, "Journal").click();
  await expect(dock(page)).toContainText("Voix reçue par TELIP2 depuis TELIP1 : 250 paquets sur 250");

  await line(page, "IPBX1", "show sip");
  await expect(dock(page).getByRole("log")).toContainText("201  10.0.10.21  en conversation avec le 202");
  await line(page, "TELIP1", "show sip");
  await expect(dock(page).getByRole("log")).toContainText("Appel : en conversation avec le 202");

  await phone(page, "TELIP2", "Raccrocher");
  await tab(page, "Journal").click();
  await expect(dock(page)).toContainText("TELIP1 reçoit BYE : le 202 a raccroché, la communication est terminée.");
});

test("extension inconnue (404), extension sans téléphone (480) ; téléphone non enregistré expliqué ; compte SIP au formulaire", async ({ page }) => {
  await load(page);
  await simulate(page, false);
  await phone(page, "TELIP1", "Décrocher");
  await phone(page, "TELIP1", "299");
  await tab(page, "Journal").click();
  await expect(dock(page)).toContainText("IPBX1 ne connaît pas l'extension 299 : il répond 404 Not Found au 201.");
  await phone(page, "TELIP1", "Raccrocher");
  await phone(page, "TELIP1", "Décrocher");
  await phone(page, "TELIP1", "203");
  await expect(dock(page)).toContainText("L'extension 203 existe, mais aucun téléphone n'y est enregistré : IPBX1 répond 480 Temporarily Unavailable au 201.");

  // Compte de TELIP2 changé pour une extension non déclarée : refus de l'IPBX, pas de tonalité.
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner TELIP2" }).click();
  await propertiesPanel(page).getByRole("tab", { name: "Interfaces" }).click();
  const account = propertiesPanel(page).getByRole("region", { name: "Compte SIP" });
  await account.getByLabel("Extension").fill("0209");
  await account.getByRole("button", { name: "Enregistrer le compte" }).click();
  await expect(account).toContainText("« 0209 » n'est pas une extension");
  await account.getByLabel("Extension").fill("209");
  await account.getByRole("button", { name: "Enregistrer le compte" }).click();
  await simulate(page, true);
  await tab(page, "Journal").click();
  await expect(dock(page)).toContainText("IPBX1 refuse d'enregistrer l'extension 209 : elle n'est pas déclarée (404 Not Found).");
  await phone(page, "TELIP2", "Décrocher");
  await expect(status(page)).toContainText("Pas de service : il n'est pas enregistré sur son IPBX (extension inconnue de l'IPBX (404 Not Found)).");
});
