import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * Cloud Manager, adoption (phase 11, tranche 1) : SW1 (switch géré SC-24P)
 * est revendiqué dans le site Lyon ; pendant la simulation il joint le
 * contrôleur CLOUD à travers FW1 (NAT), reçoit la configuration de ses ports
 * (ge4 en VLAN 20) et l'applique : PC3 devient injoignable depuis PC1.
 */
const fixture = new URL("./fixtures/cloud.nfg.json", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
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
  await expect(statuses).toContainText("simulation arrêtée");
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
  await page.screenshot({ path: "test-results/cloud-manager-1440.png" });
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
