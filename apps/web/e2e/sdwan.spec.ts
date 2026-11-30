import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * SD-WAN (phase 10, tranche 5) : FW1 a deux liens WAN, ge2 vers R1 (priorité 1)
 * et ge3 vers R2 (priorité 2), sondés vers EXT. Une coupure R1–R3, invisible
 * depuis FW1, fait perdre les sondes de ge2 : bascule vers ge3.
 */
const fixture = fileURLToPath(new URL("./fixtures/sdwan.nfg.json", import.meta.url));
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

test("SD-WAN : membres au formulaire, bascule après une panne au-delà du premier routeur, état à la console", async ({ page }) => {
  await load(page);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  const members = panel.getByRole("list", { name: "Membres SD-WAN", exact: true });
  await expect(members).toContainText("ge2 · passerelle 203.0.113.1 · priorité 1");
  await expect(members).toContainText("ge3 · passerelle 192.0.2.1 · priorité 2");
  await expect(panel.getByRole("form", { name: "Sondes SD-WAN" }).getByLabel("Cible des sondes", { exact: true })).toHaveValue("198.51.100.10");

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW1" });
  const sdwan = runtime(page).getByRole("region", { name: "SD-WAN", exact: true });
  await expect(sdwan).toContainText("Membre actif : ge2");
  await expect(sdwan).toContainText("✓ ge2 · passerelle 203.0.113.1 · priorité 1 · en service · pertes de suite 0 · réponses de suite 1");

  // Panne entre R1 et R3 : le câble de FW1 reste branché, seules les sondes la révèlent.
  await actions(page).getByRole("button", { name: /^Couper le câble (R1 ge1 ↔ R3 ge0|R3 ge0 ↔ R1 ge1)$/ }).click();
  await bar(page).getByLabel("Vitesse d'observation").selectOption({ label: "Accéléré (×10)" });
  await bar(page).getByRole("button", { name: "Lecture", exact: true }).click();
  await expect(sdwan).toContainText("Membre actif : ge3", { timeout: 15_000 });
  await bar(page).getByRole("button", { name: "Pause", exact: true }).click();
  await expect(sdwan).toContainText("✕ ge2 · passerelle 203.0.113.1 · priorité 1 · hors service");
  await page.screenshot({ path: "test-results/sdwan-failover-1440.png" });

  await consoleOf(page, "FW1");
  await line(page, "show sdwan");
  await expect(log(page)).toContainText("Membre actif : ge3");
  await expect(log(page)).toContainText("ge2 · passerelle 203.0.113.1 · priorité 1 · hors service");
  await consoleOf(page, "PC1");
  await line(page, "ping 198.51.100.10 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("Réponse de 198.51.100.10");
  await tab(page, "Journal").click();
  await expect(page.getByRole("list", { name: "Journal des décisions du moteur", exact: true })).toContainText("FW1 traduit la source 192.168.1.10 en 192.0.2.2");
});

test("SD-WAN : formulaire et console équivalents", async ({ page }) => {
  await load(page);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  const members = panel.getByRole("list", { name: "Membres SD-WAN", exact: true });
  await members.getByRole("button", { name: "Retirer ge3", exact: true }).click();
  await expect(members).not.toContainText("ge3");
  const form = panel.getByRole("form", { name: "Membres SD-WAN" });
  await form.getByLabel("Interface du membre", { exact: true }).selectOption("ge3");
  await form.getByLabel("Passerelle du membre", { exact: true }).fill("192.0.2.1");
  await form.getByLabel("Priorité du membre", { exact: true }).fill("0");
  await form.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(panel.getByRole("alert")).toContainText("Membre SD-WAN ge3 : passerelle IPv4 valide et priorité de 1 à 100 attendues.");
  await form.getByLabel("Priorité du membre", { exact: true }).fill("5");
  await form.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(members).toContainText("ge3 · passerelle 192.0.2.1 · priorité 5");
  const probes = panel.getByRole("form", { name: "Sondes SD-WAN" });
  await probes.getByLabel("Cible des sondes", { exact: true }).fill("");
  await probes.getByLabel("Pertes avant panne", { exact: true }).fill("2");
  await probes.getByRole("button", { name: "Régler les sondes", exact: true }).click();
  await page.screenshot({ path: "test-results/sdwan-form-1440.png" });

  // La configuration rejouable montre les mêmes commandes que la console.
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await consoleOf(page, "FW1");
  await line(page, "show config");
  await expect(log(page)).toContainText("sdwan member ge3 192.0.2.1 priority 5");
  await expect(log(page)).toContainText("sdwan probe gateway interval 2 failures 2 recoveries 2");
  await line(page, "configure");
  await line(page, "sdwan member ge3 delete");
  await line(page, "end");
  await page.getByRole("tab", { name: "Topologie", exact: true }).click();
  await selectDevice(page, "FW1");
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  await expect(panel.getByRole("list", { name: "Membres SD-WAN", exact: true })).not.toContainText("ge3");
});
