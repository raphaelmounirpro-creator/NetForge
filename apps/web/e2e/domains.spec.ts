import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * Pare-feux logiques (phase 10, tranche 6b) : FW1 héberge CLIENT-A (PCA) et
 * CLIENT-B (PCB) ; même la politique « LAN → LAN, tout accepter » ne laisse
 * rien passer de l'un à l'autre. Journal du trafic exporté en CSV.
 */
const fixture = fileURLToPath(new URL("./fixtures/domains.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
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

test("pare-feux logiques : clients isolés malgré une politique permissive, sorties distinctes, journal exporté en CSV", async ({ page }, testInfo) => {
  await load(page);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  const list = panel.getByRole("list", { name: "Pare-feux logiques", exact: true });
  await expect(list).toContainText("CLIENT-A · ge0, ge2");
  await expect(list).toContainText("CLIENT-B · ge1, ge3");

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "Actions de simulation" }).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await consoleOf(page, "PCA");
  await line(page, "ping 10.2.0.10 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("1 envoyé(s), 0 reçu(s)");
  await line(page, "ping 198.51.100.10 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("Réponse de 198.51.100.10");

  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW1" });
  const domains = runtime(page).getByRole("region", { name: "Pare-feux logiques", exact: true });
  await expect(domains).toContainText("CLIENT-A · interfaces ge0, ge2 · 1 session(s)");
  await expect(domains).toContainText("CLIENT-B · interfaces ge1, ge3 · 0 session(s)");
  const journal = runtime(page).getByRole("region", { name: "Journal du trafic", exact: true });
  await expect(journal).toContainText("isolement vers le pare-feu logique : CLIENT-B · pare-feu logique CLIENT-A");
  await page.screenshot({ path: "test-results/domains-1440.png" });

  const [download] = await Promise.all([page.waitForEvent("download"), runtime(page).getByRole("button", { name: "Exporter le journal (CSV)", exact: true }).click()]);
  expect(download.suggestedFilename()).toBe("fw1-journal.csv");
  const path = testInfo.outputPath("journal.csv");
  await download.saveAs(path);
  const csv = await readFile(path, "utf8");
  expect(csv.startsWith("﻿Temps (s);Action;Politique;Protocole;Source;Destination;Port;Zone d'entrée;Zone de sortie;Pare-feu logique;Événement;Détail\r\n")).toBe(true);
  expect(csv).toMatch(/;Refuser;refus implicite;ICMP;10\.1\.0\.10;10\.2\.0\.10;;;;CLIENT-A;isolement vers le pare-feu logique;CLIENT-B\r\n/);
  expect(csv).toMatch(/;Accepter;10;ICMP;10\.1\.0\.10;198\.51\.100\.10;;LAN;WAN;CLIENT-A;trafic;\r\n/);
});

test("pare-feux logiques : formulaire et console équivalents, interface déjà attribuée refusée", async ({ page }) => {
  await load(page);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  const list = panel.getByRole("list", { name: "Pare-feux logiques", exact: true });
  await list.getByRole("button", { name: "Retirer CLIENT-B", exact: true }).click();
  await expect(list).not.toContainText("CLIENT-B");
  const form = panel.getByRole("form", { name: "Pare-feux logiques" });
  await form.getByLabel("Nom", { exact: true }).fill("CLIENT-B");
  await form.getByLabel("Interfaces", { exact: true }).fill("ge1, ge2");
  await form.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(panel.getByRole("alert")).toContainText("L'interface ge2 appartient déjà au pare-feu logique CLIENT-A.");
  await form.getByLabel("Interfaces", { exact: true }).fill("ge1, ge3");
  await form.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(list).toContainText("CLIENT-B · ge1, ge3");

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await consoleOf(page, "FW1");
  await line(page, "show config");
  await expect(log(page)).toContainText("domain CLIENT-B interfaces ge1,ge3");
  await line(page, "show firewall objects");
  await expect(log(page)).toContainText("CLIENT-A  ge0, ge2");
});
