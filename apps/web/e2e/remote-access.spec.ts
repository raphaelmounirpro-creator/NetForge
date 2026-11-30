import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * VPN d'accès distant (phase 10, tranche 5c) : NOM1, poste nomade sur
 * « Internet », se connecte à FW1 (203.0.113.2), reçoit 10.8.0.10 et joint
 * PC1 (192.168.1.10) par le tunnel ; formulaire du pare-feu et console.
 */
const fixture = fileURLToPath(new URL("./fixtures/remote-access.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const runtime = (page: Page) => page.getByRole("complementary", { name: "État d'exécution" });
const dock = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name, exact: true });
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

test("accès distant : connexion du poste nomade au formulaire, ping par le tunnel, état des deux côtés, déconnexion à la console", async ({ page }) => {
  await load(page);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  const form = actions(page).getByRole("form", { name: "Client VPN" });
  await expect(form.getByRole("button", { name: "Se connecter", exact: true })).toBeEnabled();
  await form.getByLabel("Poste", { exact: true }).selectOption({ label: "NOM1" });
  await form.getByLabel("Passerelle VPN", { exact: true }).fill("203.0.113.2");
  await form.getByLabel("Identifiant de clé (simulé)", { exact: true }).fill("NOMADE");
  await form.getByRole("button", { name: "Se connecter", exact: true }).click();
  await finish(page);
  await expect(form).toContainText("✓ Passerelle 203.0.113.2 · établi");
  await expect(form).toContainText("adresse 10.8.0.10 · réseaux 192.168.1.0/24");

  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW1" });
  await expect(runtime(page).getByRole("region", { name: "Postes connectés (accès distant)", exact: true })).toContainText("10.8.0.10 · poste 192.0.2.10");
  await page.screenshot({ path: "test-results/remote-access-1440.png" });

  await consoleOf(page, "NOM1");
  await line(page, "ping 192.168.1.10 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("Réponse de 192.168.1.10");
  await line(page, "show vpn");
  await expect(log(page)).toContainText("Passerelle 203.0.113.2 · établi · adresse 10.8.0.10");
  await line(page, "vpn disconnect");
  await expect(log(page)).toContainText("Déconnexion VPN demandée.");
  await finish(page);
  await expect(form).toContainText("✕ Passerelle 203.0.113.2 · hors service (déconnecté)");
  await tab(page, "Journal").click();
  await expect(page.getByRole("list", { name: "Journal des décisions du moteur", exact: true })).toContainText("FW1 libère l'adresse 10.8.0.10 du poste distant 192.0.2.10 : le poste s'est déconnecté.");
});

test("accès distant : formulaire du pare-feu et console équivalents, identifiant refusé", async ({ page }) => {
  await load(page);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  const section = panel.getByRole("region", { name: "VPN d'accès distant", exact: true });
  await expect(section).toContainText("ge2 · plage 10.8.0.10-10.8.0.11 · réseaux 192.168.1.0/24 · clé NOMADE");
  await section.getByRole("button", { name: "Retirer l'accès distant", exact: true }).click();
  await expect(section).toContainText("Aucun accès distant.");
  const form = section.getByRole("form", { name: "VPN d'accès distant" });
  await form.getByLabel("Interface d'écoute", { exact: true }).selectOption("ge2");
  await form.getByLabel("Plage d'adresses (début-fin)", { exact: true }).fill("10.8.0.20-10.8.0.10");
  await form.getByLabel("Réseaux accessibles", { exact: true }).fill("192.168.1.0/24");
  await form.getByLabel("Identifiant de clé (simulé)", { exact: true }).fill("NOMADE");
  await form.getByRole("button", { name: "Enregistrer l'accès distant", exact: true }).click();
  await expect(section.getByRole("alert")).toContainText("Accès distant : plage d'adresses croissante de 256 adresses au plus");
  await form.getByLabel("Plage d'adresses (début-fin)", { exact: true }).fill("10.8.0.10-10.8.0.20");
  await form.getByRole("button", { name: "Enregistrer l'accès distant", exact: true }).click();
  await expect(section).toContainText("ge2 · plage 10.8.0.10-10.8.0.20 · réseaux 192.168.1.0/24 · clé NOMADE");
  await page.screenshot({ path: "test-results/remote-access-form-1440.png" });

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await consoleOf(page, "FW1");
  await line(page, "show config");
  await expect(log(page)).toContainText("vpn remote-access interface ge2 pool 10.8.0.10-10.8.0.20 networks 192.168.1.0/24 key NOMADE");
  await consoleOf(page, "NOM2");
  await line(page, "vpn connect 203.0.113.2 key AUTRE");
  await expect(log(page)).toContainText("Connexion VPN à 203.0.113.2 demandée.");
  await finish(page);
  await line(page, "show vpn");
  await expect(log(page)).toContainText("Passerelle 203.0.113.2 · refusé par le pair (identifiant de clé différent)");
});
