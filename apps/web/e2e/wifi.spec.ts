import { expect, test, type Page } from "@playwright/test";

/*
 * Wi-Fi pédagogique (phase 11, tranche 2) sur le projet wifi.nfg.json : AP1
 * (point d'accès géré) reçoit du Cloud Manager les SSID du site Lyon : Eleves
 * (WPA2, VLAN 20), Invites (ouvert, VLAN 30, portail captif), Profs (802.1X,
 * VLAN 20, compte alice). LAP1 et LAP2 sont des portables en DHCP ; PC1
 * (192.168.20.10) est filaire, en VLAN 20.
 */
const fixture = new URL("./fixtures/wifi.nfg.json", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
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

test("Wi-Fi : SSID du Cloud Manager, association WPA2 par le formulaire, client rapporté au contrôleur", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const ssids = page.getByRole("list", { name: "SSID du site Lyon", exact: true });
  await expect(ssids).toContainText("Eleves · WPA2 personnel · VLAN 20");
  await expect(ssids).toContainText("Invites · ouvert · VLAN 30 · portail captif");
  await expect(ssids).toContainText("Profs · 802.1X · VLAN 20");
  await expect(page.getByRole("list", { name: "Comptes 802.1X", exact: true })).toContainText("alice");
  await expect(page.getByRole("region", { name: "Clients Wi-Fi", exact: true })).toContainText("Lancez la simulation pour voir les clients.");

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  const wifi = actions(page).getByRole("form", { name: "Wi-Fi", exact: true });
  await wifi.getByLabel("Portable", { exact: true }).selectOption({ label: "LAP1" });
  await wifi.getByLabel("SSID", { exact: true }).fill("Eleves");
  await wifi.getByLabel("Phrase (SSID personnel)", { exact: true }).fill("phrase-eleves");
  await wifi.getByRole("button", { name: "Se connecter", exact: true }).click();
  await finish(page);
  await expect(wifi).toContainText("✓ Eleves · associé");
  await expect(wifi).toContainText("point d'accès AP1");

  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "AP1" });
  await expect(runtime(page).getByRole("region", { name: "Point d'accès", exact: true })).toContainText("Eleves · WPA2 personnel · VLAN 20 · 1 client(s)");
  await expect(runtime(page).getByRole("region", { name: "Clients associés", exact: true })).toContainText("adresse 192.168.20.100");

  await consoleOf(page, "LAP1");
  await line(page, "ping 192.168.20.10 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("1 envoyé(s), 1 reçu(s)");

  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const clients = page.getByRole("list", { name: "Clients Wi-Fi rapportés", exact: true });
  await expect(clients).toContainText("Eleves · 192.168.20.100");
  await expect(clients).toContainText("point d'accès AP1");
  await page.screenshot({ path: "test-results/wifi-cloud-manager-1440.png" });
});

test("Wi-Fi : console du portable, 802.1X refusé, portail captif ; SSID ajouté par le formulaire et la console", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await consoleOf(page, "LAP2");
  await line(page, "wifi connect Profs user alice password faux");
  await finish(page);
  await line(page, "show wifi");
  await expect(log(page)).toContainText("Profs · échec (identifiants refusés)");
  await line(page, "wifi connect Invites");
  await finish(page);
  await line(page, "show wifi");
  await expect(log(page)).toContainText("portail captif : conditions à accepter");
  await line(page, "ping 192.168.30.1 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("1 envoyé(s), 0 reçu(s)");
  await line(page, "wifi accept");
  await finish(page);
  await line(page, "ping 192.168.30.1 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("1 envoyé(s), 1 reçu(s)");
  await consoleOf(page, "AP1");
  await line(page, "show wifi");
  await expect(log(page)).toContainText("LAP2 ·");
  await expect(log(page)).toContainText("portail captif : conditions acceptées");

  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const form = page.getByRole("form", { name: "Réseaux Wi-Fi (SSID)", exact: true });
  await form.getByLabel("Nom du SSID", { exact: true }).fill("Labo");
  await form.getByLabel("Sécurité", { exact: true }).selectOption({ label: "WPA3 personnel" });
  await form.getByLabel("Phrase (WPA2 ou WPA3)", { exact: true }).fill("court");
  await form.getByRole("button", { name: "Enregistrer le SSID", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("phrase de 8 à 63 caractères");
  await form.getByLabel("Phrase (WPA2 ou WPA3)", { exact: true }).fill("phrase-labo");
  await form.getByLabel("VLAN", { exact: true }).fill("40");
  await form.getByRole("button", { name: "Enregistrer le SSID", exact: true }).click();
  await expect(page.getByRole("list", { name: "SSID du site Lyon", exact: true })).toContainText("Labo · WPA3 personnel · VLAN 40");
  await page.screenshot({ path: "test-results/wifi-ssid-form-1440.png" });

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(page.getByText("Configuration modifiée", { exact: true })).toBeVisible();
  await consoleOf(page, "CLOUD");
  await line(page, "show config");
  await expect(log(page)).toContainText("ssid Lyon Labo wpa3 phrase-labo vlan 40");
  await line(page, "configure");
  await line(page, "ssid Lyon Labo delete");
  await line(page, "end");
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  await expect(page.getByRole("list", { name: "SSID du site Lyon", exact: true })).not.toContainText("Labo");
});
