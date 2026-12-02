import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * Cloud Manager, adoption (phase 11, tranche 1) : SW1 (switch géré SC-24P)
 * est revendiqué dans le site Lyon ; pendant la simulation il joint le
 * contrôleur CLOUD à travers FW1 (NAT), reçoit la configuration de ses ports
 * (ge4 en VLAN 20) et l'applique : PC3 devient injoignable depuis PC1.
 */
const fixture = fileURLToPath(new URL("./fixtures/cloud.nfg.json", import.meta.url));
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

test("Cloud Manager : inventaire, adoption pendant la simulation, configuration appliquée au plan de données", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const statuses = page.getByRole("list", { name: "États", exact: true });
  const monitoring = page.getByRole("region", { name: "Supervision des équipements gérés", exact: true });
  await expect(statuses).toContainText("simulation arrêtée");
  await expect(monitoring.getByRole("status")).toHaveText("En ligne 0 · Hors ligne 0 · État inconnu 1");
  await expect(page.getByRole("form", { name: "Organisation" }).getByLabel("Nom de l'organisation", { exact: true })).toHaveValue("Lycée Pasteur");
  const inventory = page.getByRole("list", { name: "Inventaire", exact: true });
  await expect(inventory).toContainText("NFS-0000-0001");
  await expect(inventory).toContainText("SW1 (SC-24P)");
  await expect(inventory).toContainText("état inconnu (simulation arrêtée)");
  await expect(page.getByRole("list", { name: "Ports configurés de SW1", exact: true })).toContainText("ge4 · accès VLAN 20");

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "SW1" });
  await expect(runtime(page).getByRole("region", { name: "Gestion Cloud Manager", exact: true })).toContainText("✓ NFS-0000-0001 · adopté · site Lyon");
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "CLOUD" });
  await expect(runtime(page).getByRole("region", { name: "Équipements vus par le contrôleur", exact: true })).toContainText("NFS-0000-0001 · en ligne · site Lyon");

  await consoleOf(page, "PC1");
  await line(page, "ping 192.168.10.13 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("1 envoyé(s), 0 reçu(s)");
  await consoleOf(page, "SW1");
  await line(page, "show cloud");
  await expect(log(page)).toContainText("NFS-0000-0001 · adopté · site Lyon");

  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  await expect(statuses).toContainText("contrôleur CLOUD · 1 équipement(s) en ligne sur 1");
  await expect(inventory).toContainText("en ligne · vu depuis 203.0.113.2");
  await monitoring.getByLabel("Filtrer par site", { exact: true }).selectOption("Lyon");
  await monitoring.getByLabel("Filtrer par équipement", { exact: true }).selectOption({ label: "SW1" });
  await expect(monitoring.getByRole("status")).toHaveText("En ligne 1 · Hors ligne 0 · État inconnu 0");
  await monitoring.getByLabel("Filtrer par type d’événement", { exact: true }).selectOption("online");
  const events = monitoring.getByRole("list", { name: "Événements du contrôleur", exact: true });
  await expect(events.getByRole("listitem")).toHaveCount(1);
  await expect(events).toContainText("SW1) · en ligne");
  await expect(monitoring.getByText("Événements dans le temps simulé", { exact: true })).toBeVisible();
  await expect(monitoring.getByRole("list", { name: "Nombre d’événements par type", exact: true }).getByText("1", { exact: true })).toBeVisible();
  await monitoring.screenshot({ path: "test-results/cloud-supervision-1440.png" });
  await monitoring.getByLabel("Filtrer par type d’événement", { exact: true }).selectOption("offline");
  await expect(monitoring.getByText("Aucun événement.", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/cloud-manager-1440.png" });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Masquer la palette", exact: true }).click();
  await page.getByRole("button", { name: "Masquer les propriétés", exact: true }).click();
  await monitoring.getByLabel("Période simulée", { exact: true }).selectOption("30");
  await monitoring.getByLabel("Filtrer par type d’événement", { exact: true }).selectOption("");
  await expect(monitoring.getByLabel("Filtrer par équipement", { exact: true })).toHaveValue("NFS-0000-0001");
  expect(await monitoring.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(
    await monitoring.evaluate((element) => element.clientWidth),
  );
  await monitoring.screenshot({ path: "test-results/cloud-supervision-360.png" });
});

test("Cloud Manager : formulaires et console équivalents ; ports du switch géré non configurables localement", async ({ page }) => {
  await load(page);
  await selectDevice(page, "SW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Interfaces", exact: true }).click();
  await expect(panel).toContainText("Port géré par le Cloud Manager : accès VLAN 20.");
  await expect(panel.getByRole("region", { name: "Interface de gestion (mgmt)", exact: true })).toBeVisible();

  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const sites = page.getByRole("form", { name: "Sites" });
  await sites.getByLabel("Nom du site", { exact: true }).fill("Marseille centre");
  await sites.getByRole("button", { name: "Ajouter le site", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Nom de site « Marseille centre »");
  await sites.getByLabel("Nom du site", { exact: true }).fill("Marseille");
  await sites.getByRole("button", { name: "Ajouter le site", exact: true }).click();
  await expect(page.getByRole("list", { name: "Sites", exact: true })).toContainText("Marseille · 0 équipement(s)");
  const ports = page.getByRole("form", { name: "Ports", exact: true });
  await ports.getByLabel("Port", { exact: true }).selectOption("ge5");
  await ports.getByLabel("VLAN", { exact: true }).fill("30");
  await ports.getByRole("button", { name: "Appliquer au port", exact: true }).click();
  await expect(page.getByRole("list", { name: "Ports configurés de SW1", exact: true })).toContainText("ge5 · accès VLAN 30");
  await page.screenshot({ path: "test-results/cloud-manager-form-1440.png" });

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await consoleOf(page, "CLOUD");
  await line(page, "show config");
  await expect(log(page)).toContainText("cloud-port NFS-0000-0001 ge5 access 30");
  await expect(log(page)).toContainText("site Marseille");
  await line(page, "configure");
  await line(page, "release NFS-0000-0001");
  await line(page, "end");
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  await expect(page.getByRole("region", { name: "Inventaire", exact: true })).toContainText("Aucun équipement revendiqué.");
});

test("Plusieurs sites : VPN intersites établi automatiquement entre les pare-feux de Lyon et Paris, et traversé", async ({ page }) => {
  const multi = fileURLToPath(new URL("./fixtures/multi-site.nfg.json", import.meta.url));
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(multi);
  await expect(page).toHaveURL(/\/laboratoire$/);
  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  const members = page.getByRole("list", { name: "Sites du maillage VPN", exact: true });
  await expect(members).toContainText("Lyon · FW1 ge2 · 192.168.10.0/24");
  await expect(members).toContainText("Paris · FW2 ge2 · 192.168.20.0/24");
  await expect(page.getByRole("list", { name: "Tunnels du maillage", exact: true })).toContainText("Lyon ↔ Paris : état inconnu (simulation arrêtée)");

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await consoleOf(page, "PC1");
  await line(page, "ping 192.168.20.10 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("1 envoyé(s), 1 reçu(s)");
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW1" });
  await expect(runtime(page)).toContainText("AUTO-Paris");

  await views(page).getByRole("tab", { name: "Cloud Manager", exact: true }).click();
  await expect(page.getByRole("list", { name: "Tunnels du maillage", exact: true })).toContainText("Lyon ↔ Paris : établi");
  await expect(page.getByRole("img", { name: "Carte schématique des sites", exact: true })).toContainText("VPN établi");
  await page.getByRole("button", { name: "Retirer Paris du maillage", exact: true }).click();
  await expect(page.getByRole("list", { name: "Sites du maillage VPN", exact: true })).not.toContainText("Paris");
  await page.getByRole("region", { name: "Carte des sites", exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/cloud-vpn-1440.png" });
});
