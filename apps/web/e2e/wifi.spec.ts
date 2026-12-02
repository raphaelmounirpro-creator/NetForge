import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * Wi-Fi pédagogique (phase 11, tranche 2) sur le projet wifi.nfg.json : AP1
 * (point d'accès géré) reçoit du Cloud Manager les SSID du site Lyon : Eleves
 * (WPA2, VLAN 20), Invites (ouvert, VLAN 30, portail captif), Profs (802.1X,
 * VLAN 20, compte alice). LAP1 et LAP2 sont des portables en DHCP ; PC1
 * (192.168.20.10) est filaire, en VLAN 20.
 */
const fixture = fileURLToPath(new URL("./fixtures/wifi.nfg.json", import.meta.url));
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

test("PoE : SW1 alimente AP1 ; PoE coupé dans le Cloud Manager, AP1 reste éteint après réinitialisation", async ({ page }) => {
  await load(page);
  await selectDevice(page, "SW1");
  await propertiesPanel(page).getByRole("tab", { name: "Général", exact: true }).click();
  await expect(propertiesPanel(page)).toContainText("60 W sur l'ensemble des ports");
  await expect(propertiesPanel(page)).not.toContainText("est un port d'accès");
  await selectDevice(page, "AP1");
  await propertiesPanel(page).getByRole("tab", { name: "Général", exact: true }).click();
  await expect(propertiesPanel(page)).toContainText("PoE classe 4 (30 W réservés à la source)");

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "SW1" });
  const poe = runtime(page).getByRole("region", { name: "PoE", exact: true });
  await expect(poe).toContainText("Budget 60 W · 30 W réservés");
  await expect(poe).toContainText("ge2 · alimente");
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "AP1" });
  await expect(poe).toContainText("Alimenté par SW1 ge2 (30 W)");

  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const form = page.getByRole("form", { name: "État des ports", exact: true });
  await form.getByLabel("Port", { exact: true }).selectOption("ge2");
  await form.getByLabel("PoE activé", { exact: true }).uncheck();
  await form.getByRole("button", { name: "Appliquer l'état", exact: true }).click();
  await expect(page.getByRole("list", { name: "État des ports de SW1", exact: true })).toContainText("ge2 · PoE coupé");

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await consoleOf(page, "AP1");
  await line(page, "show poe");
  await expect(log(page)).toContainText("Éteint : PoE coupé sur SW1 ge2");
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "AP1" });
  await expect(runtime(page).getByRole("region", { name: "Point d'accès", exact: true })).toContainText("Aucun SSID diffusé");
  await page.screenshot({ path: "test-results/poe-1440.png" });
});

test("Politique de groupe : jeux bloqués sur Eleves par AP1, trafic par catégorie ; politique créée au formulaire", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  await expect(page.getByRole("list", { name: "Politiques de groupe", exact: true })).toContainText("Lycee · bloque : Jeux, Réseaux sociaux · 10 Mb/s par client");
  await expect(page.getByRole("list", { name: "SSID du site Lyon", exact: true })).toContainText("Eleves · WPA2 personnel · VLAN 20 · politique Lycee");

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await consoleOf(page, "LAP1");
  await line(page, "wifi connect Eleves key phrase-eleves");
  await finish(page);
  await line(page, "web http://jeu.example/");
  await finish(page);
  await expect(log(page)).toContainText("Bloquée par AP1");
  await line(page, "web http://actu.example/");
  await finish(page);
  await expect(log(page)).toContainText("200");
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "AP1" });
  const clients = runtime(page).getByRole("region", { name: "Clients associés", exact: true });
  await expect(clients).toContainText("politique Lycee (10 Mb/s)");
  await expect(clients).toContainText("Actualités");
  await expect(clients).toContainText("Jeux");

  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const form = page.getByRole("form", { name: "Politiques de groupe", exact: true });
  await form.getByLabel("Nom de la politique", { exact: true }).fill("Invites");
  await form.getByLabel("Limite par client (Mb/s)", { exact: true }).fill("2000");
  await form.getByRole("button", { name: "Enregistrer la politique", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("limite entière de 1 à 1000 Mb/s");
  await form.getByLabel("Limite par client (Mb/s)", { exact: true }).fill("2");
  await form.getByLabel("Sites malveillants", { exact: true }).check();
  await form.getByRole("button", { name: "Enregistrer la politique", exact: true }).click();
  await expect(page.getByRole("list", { name: "Politiques de groupe", exact: true })).toContainText("Invites · bloque : Sites malveillants · 2 Mb/s par client");
  await page.getByRole("button", { name: "Retirer la politique Lycee", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("utilisée par le SSID Eleves");
  await page.screenshot({ path: "test-results/wifi-policies-1440.png" });
});

test("Exploitation : micrologiciel d'AP1 mis à jour (journal du contrôleur), alerte à la perte d'AP1", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const firmware = page.getByRole("form", { name: "Micrologiciels", exact: true });
  await firmware.getByLabel("Modèle", { exact: true }).selectOption("AP-1");
  await firmware.getByLabel("Version cible", { exact: true }).selectOption("1.1.0");
  await firmware.getByRole("button", { name: "Appliquer", exact: true }).click();
  await expect(page.getByRole("list", { name: "Micrologiciels par modèle", exact: true })).toContainText("AP-1 · usine 1.0.0 · cible 1.1.0");

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  const reset = page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" });
  const pingButton = actions(page).getByRole("button", { name: "Lancer le ping" });
  await expect(reset.or(pingButton)).toBeVisible();
  if (await reset.isVisible()) await reset.click();
  await expect(pingButton).toBeEnabled();
  await finish(page);
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const events = page.getByRole("list", { name: "Événements du contrôleur", exact: true });
  await expect(events).toContainText("NFS-0000-0002 (AP1) · mise à jour ordonnée · 1.1.0");
  await expect(events).toContainText("NFS-0000-0002 (AP1) · hors ligne");
  await expect(events).toContainText("NFS-0000-0002 (AP1) · micrologiciel installé · 1.1.0");
  await expect(page.getByRole("region", { name: "Alertes", exact: true })).toContainText("Aucune alerte.");

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await actions(page).getByRole("button", { name: /^Couper le câble (SW1 ge2 ↔ AP1 eth0|AP1 eth0 ↔ SW1 ge2)$/ }).click();
  await bar(page).getByLabel("Vitesse d'observation").selectOption({ label: "Rapide (×100)" });
  await bar(page).getByRole("button", { name: "Lecture", exact: true }).click();
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  await expect(page.getByRole("list", { name: "Alertes actives", exact: true })).toContainText("NFS-0000-0002 (AP1) · hors ligne depuis", { timeout: 15_000 });
  const monitoring = page.getByRole("region", { name: "Supervision des équipements gérés", exact: true });
  await monitoring.getByLabel("Filtrer par équipement", { exact: true }).selectOption({ label: "AP1" });
  await expect(monitoring.getByRole("status")).toHaveText("En ligne 0 · Hors ligne 1 · État inconnu 0");
  await monitoring.getByLabel("Filtrer par type d’événement", { exact: true }).selectOption("offline");
  await expect(events).toContainText("AP1) · hors ligne");
  await expect(events).not.toContainText("micrologiciel installé");
  await page.screenshot({ path: "test-results/cloud-operations-1440.png" });
});

test("Rôles : un opérateur en lecture seule ne peut rien modifier ; diagnostic : ping depuis SW1 et ports rapportés", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const operators = page.getByRole("form", { name: "Opérateurs", exact: true });
  await operators.getByLabel("Nom de l'opérateur", { exact: true }).fill("stagiaire");
  await operators.getByLabel("Rôle", { exact: true }).selectOption({ label: "lecture seule" });
  await operators.getByRole("button", { name: "Enregistrer l'opérateur", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("au moins un administrateur");
  await operators.getByLabel("Nom de l'opérateur", { exact: true }).fill("mme.martin");
  await operators.getByLabel("Rôle", { exact: true }).selectOption({ label: "administration" });
  await operators.getByRole("button", { name: "Enregistrer l'opérateur", exact: true }).click();
  await operators.getByLabel("Nom de l'opérateur", { exact: true }).fill("stagiaire");
  await operators.getByLabel("Rôle", { exact: true }).selectOption({ label: "lecture seule" });
  await operators.getByRole("button", { name: "Enregistrer l'opérateur", exact: true }).click();
  await expect(page.getByRole("list", { name: "Opérateurs du Cloud Manager", exact: true })).toContainText("stagiaire · lecture seule");

  await page.getByLabel("Opérateur actif", { exact: true }).selectOption({ label: "stagiaire · lecture seule" });
  await expect(page.getByRole("status").filter({ hasText: "Lecture seule" })).toBeVisible();
  await expect(page.getByRole("form", { name: "Réseaux Wi-Fi (SSID)", exact: true }).getByRole("button", { name: "Enregistrer le SSID", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Retirer le site Lyon", exact: true })).toBeDisabled();
  await expect(page.getByLabel("Période simulée", { exact: true })).toBeEnabled();
  await page.getByLabel("Opérateur actif", { exact: true }).selectOption({ label: "mme.martin · administration" });
  await expect(page.getByRole("button", { name: "Retirer le site Lyon", exact: true })).toBeEnabled();

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  const reset = page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" });
  const pingButton = actions(page).getByRole("button", { name: "Lancer le ping" });
  await expect(reset.or(pingButton)).toBeVisible();
  if (await reset.isVisible()) await reset.click();
  await expect(pingButton).toBeEnabled();
  await finish(page);
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const diagnostic = page.getByRole("region", { name: "Diagnostic", exact: true });
  await diagnostic.getByLabel("Adresse à joindre", { exact: true }).fill("192.168.20.10");
  await diagnostic.getByRole("button", { name: "Ping depuis l'équipement", exact: true }).click();
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await finish(page);
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  await expect(diagnostic).toContainText("2 envoyé(s), 2 reçu(s)");
  await expect(diagnostic).toContainText("Ports actifs au dernier rendez-vous : ge1, ge2, ge3");
  await page.screenshot({ path: "test-results/cloud-roles-1440.png" });
});

test("Plusieurs sites : modèle de configuration appliqué à Lyon, carte schématique et topologie du site", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const templates = page.getByRole("form", { name: "Modèles de configuration", exact: true });
  await templates.getByLabel("Nom du modèle", { exact: true }).fill("Commun");
  await templates.getByRole("button", { name: "Créer le modèle", exact: true }).click();
  const ssids = page.getByRole("form", { name: "Réseaux Wi-Fi (SSID)", exact: true });
  await page.getByLabel("Site ou modèle", { exact: true }).selectOption({ label: "modèle : Commun" });
  await ssids.getByLabel("Nom du SSID", { exact: true }).fill("Campus");
  await ssids.getByLabel("Sécurité", { exact: true }).selectOption({ label: "ouvert" });
  await ssids.getByLabel("VLAN", { exact: true }).fill("20");
  await ssids.getByRole("button", { name: "Enregistrer le SSID", exact: true }).click();
  await page.getByLabel("Modèle de Lyon", { exact: true }).selectOption("Commun");
  await expect(page.getByRole("list", { name: "Modèles de configuration", exact: true })).toContainText("Commun · 1 SSID · sites liés : Lyon");
  await page.getByLabel("Site ou modèle", { exact: true }).selectOption({ label: "Lyon" });
  await expect(page.getByText("Ce site est lié au modèle Commun")).toBeVisible();

  const map = page.getByRole("form", { name: "Carte des sites", exact: true });
  await map.getByLabel("Abscisse (0 à 100)", { exact: true }).fill("30");
  await map.getByLabel("Ordonnée (0 à 100)", { exact: true }).fill("40");
  await map.getByRole("button", { name: "Placer sur la carte", exact: true }).click();
  await expect(page.getByRole("img", { name: "Carte schématique des sites", exact: true })).toContainText("Lyon · 2 équipement(s)");
  await expect(page.getByRole("img", { name: "Topologie du site Lyon", exact: true })).toContainText("SW1 · état inconnu");

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  const reset = page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" });
  const pingButton = actions(page).getByRole("button", { name: "Lancer le ping" });
  await expect(reset.or(pingButton)).toBeVisible();
  if (await reset.isVisible()) await reset.click();
  await expect(pingButton).toBeEnabled();
  await finish(page);
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "AP1" });
  await expect(runtime(page).getByRole("region", { name: "Point d'accès", exact: true })).toContainText("Campus · ouvert · VLAN 20");
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  await expect(page.getByRole("img", { name: "Carte schématique des sites", exact: true })).toContainText("Lyon · 2 / 2 en ligne");
  await expect(page.getByRole("img", { name: "Topologie du site Lyon", exact: true })).toContainText("AP1 · en ligne");
  await page.getByRole("region", { name: "Carte des sites", exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/cloud-sites-1440.png" });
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
