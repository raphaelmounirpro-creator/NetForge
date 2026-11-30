import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * Haute disponibilité actif/passif (phase 10, tranche 6a) : FW1 (priorité 200)
 * actif, FW2 (100) passif ; coupure de l'interface surveillée ge0 de FW1 :
 * FW2 devient actif et PC1 joint toujours EXT par la passerelle virtuelle.
 */
const fixture = fileURLToPath(new URL("./fixtures/ha.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const runtime = (page: Page) => page.getByRole("complementary", { name: "État d'exécution" });
const dock = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name, exact: true });
const log = (page: Page) => dock(page).getByRole("log");
const haRegion = (page: Page) => runtime(page).getByRole("region", { name: "Haute disponibilité", exact: true });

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

test("haute disponibilité : élection, adresses virtuelles, bascule après la perte d'une interface surveillée", async ({ page }) => {
  await load(page);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW1" });
  await expect(haRegion(page)).toContainText("● Groupe 1 · actif · priorité 200 (configurée 200)");
  await expect(haRegion(page)).toContainText("Adresse virtuelle 192.168.1.1 sur ge0 · MAC 02:4e:46:01:01:01");
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW2" });
  await expect(haRegion(page)).toContainText("○ Groupe 1 · passif · priorité 100 (configurée 100)");

  await consoleOf(page, "PC1");
  await line(page, "ping 198.51.100.10 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("Réponse de 198.51.100.10");

  // Interface surveillée de FW1 coupée : priorité 0, FW2 prend la main.
  await actions(page).getByRole("button", { name: /^Couper le câble (FW1 ge0 ↔ SW1 ge3|SW1 ge3 ↔ FW1 ge0)$/ }).click();
  await bar(page).getByLabel("Vitesse d'observation").selectOption({ label: "Accéléré (×10)" });
  await bar(page).getByRole("button", { name: "Lecture", exact: true }).click();
  await expect(haRegion(page)).toContainText("● Groupe 1 · actif · priorité 100", { timeout: 15_000 });
  await bar(page).getByRole("button", { name: "Pause", exact: true }).click();
  // Session du premier ping, transmise par le dernier battement de FW1.
  await expect(haRegion(page)).toContainText("Sessions recopiées : 1");
  await page.screenshot({ path: "test-results/ha-failover-1440.png" });

  await consoleOf(page, "PC1");
  await line(page, "ping 198.51.100.10 -n 1");
  await finish(page);
  await expect(log(page).getByText("Réponse de 198.51.100.10")).toHaveCount(2);
  await consoleOf(page, "FW1");
  await line(page, "show ha");
  await expect(log(page)).toContainText("Groupe 1 · passif · priorité 0 (configurée 200)");
});

test("haute disponibilité : formulaire et console équivalents", async ({ page }) => {
  await load(page);
  await selectDevice(page, "FW2");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  const section = panel.getByRole("region", { name: "Haute disponibilité (actif/passif)", exact: true });
  await expect(section).toContainText("groupe 1 · priorité 100 · battements ge5 · surveillées ge0, ge2");
  const form = section.getByRole("form", { name: "Haute disponibilité (actif/passif)" });
  await form.getByLabel("Priorité (1 à 255)", { exact: true }).fill("0");
  await form.getByRole("button", { name: "Enregistrer la haute disponibilité", exact: true }).click();
  await expect(section.getByRole("alert")).toContainText("Haute disponibilité : groupe et priorité de 1 à 255");
  await form.getByLabel("Priorité (1 à 255)", { exact: true }).fill("250");
  await form.getByRole("button", { name: "Enregistrer la haute disponibilité", exact: true }).click();
  await expect(section).toContainText("groupe 1 · priorité 250 · battements ge5 · surveillées ge0, ge2");
  await expect(section.getByRole("list", { name: "Adresses virtuelles", exact: true })).toContainText("ge0 · 192.168.1.1");
  await page.screenshot({ path: "test-results/ha-form-1440.png" });

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await consoleOf(page, "FW2");
  await line(page, "show config");
  await expect(log(page)).toContainText("ha group 1 priority 250 heartbeat ge5 monitor ge0,ge2");
  await line(page, "configure");
  await line(page, "ha virtual-address ge0 delete");
  await line(page, "end");
  await page.getByRole("tab", { name: "Topologie", exact: true }).click();
  await selectDevice(page, "FW2");
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  await expect(section.getByRole("list", { name: "Adresses virtuelles", exact: true })).not.toContainText("192.168.1.1");
});
