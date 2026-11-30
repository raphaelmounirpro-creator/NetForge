import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

/*
 * Défauts de paires et testeur de câble (phase 12, tranche 2) sur cable-faults.nfg.json :
 * PC1 (PC, repli de débit) — l1 (20 m) — SW1 (S-24, sans repli) — l2 (40 m) — SW2 (S-24) — l3 (20 m) — PC2.
 * Défauts : paire marron ouverte à 12 m sur l1 (repli à 100 Mb/s), paire bleue ouverte à 30 m sur l2 (aucun lien).
 */
const fixture = fileURLToPath(new URL("./fixtures/cable-faults.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const dock = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name, exact: true });
const views = (page: Page) => page.getByRole("tablist", { name: "Vues du projet" });
const log = (page: Page) => dock(page).getByRole("log");
const cables = (page: Page) => page.getByRole("complementary", { name: "Câbles cuivre" });
const tools = (page: Page) => page.getByRole("complementary", { name: "Outils de câblage" });
const results = (page: Page) => tools(page).getByRole("region", { name: "Résultats du test" });

async function load(page: Page): Promise<void> {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
}

async function cabling(page: Page, cable: string): Promise<void> {
  await views(page).getByRole("tab", { name: "Câblage", exact: true }).click();
  await cables(page).getByRole("button", { name: `Sélectionner le câble ${cable}` }).click();
}

async function toolTab(page: Page, name: "Testeur" | "Défauts"): Promise<void> {
  await tools(page).getByRole("tablist", { name: "Outils de câblage" }).getByRole("tab", { name, exact: true }).click();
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

test("testeur : défaut localisé depuis chaque extrémité, verdict selon le profil, mention « pas une certification » ; effet sur le lien et diagnostic du port", async ({ page }) => {
  await load(page);
  await cabling(page, "PC1 eth0 ↔ SW1 ge1");
  await expect(tools(page)).toContainText("Ce verdict n'est pas une certification.");
  await expect(results(page).getByRole("status")).toHaveText(/✕ Échec/);
  await expect(results(page)).toContainText("Paire 7-8 ouverte à 12 m du testeur.");
  await tools(page).getByLabel("Testeur branché côté").selectOption({ label: "SW1 ge1" });
  await expect(results(page)).toContainText("Paire 7-8 ouverte à 8 m du testeur.");
  await expect(tools(page)).toContainText("Boîtier distant : PC1 eth0");
  // 100BASE-TX n'utilise que les paires 1-2 et 3-6 : le câble lui convient.
  await tools(page).getByLabel("Profil de test").selectOption("100BASE-TX");
  await expect(results(page).getByRole("status")).toHaveText(/✓ Réussi/);
  await expect(results(page)).toContainText("✕ ouverte à 8 m · non utilisée par ce profil");
  await results(page).getByText("Hypothèses du modèle NetForge").click();
  await expect(results(page)).toContainText("Limites du profil 100BASE-TX à 100 MHz : atténuation ≤ 20,5 dB, NEXT ≥ 32 dB");

  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await expect(actions(page)).toContainText("en service · lien limité à 100 Mb/s (ports jusqu'à 1 Gb/s)");
  await expect(actions(page)).toContainText("en service · aucun lien");
  await expect(dock(page)).toContainText("Aucun lien sur le câble SW1 ge24 ↔ SW2 ge24 : les paires 4-5 ou 7-8 ne permettent pas 1 Gb/s, et aucun des deux ports ne se replie sur un débit inférieur.");
  await consoleOf(page, "SW1");
  await line(page, "cable-test ge24");
  await expect(log(page)).toContainText("Paire 4-5 : ✕ ouverte à 30 m");
  await expect(log(page)).toContainText("Paire 1-2 : ✓ conforme, 40 m");

  // Le formateur retire le défaut de l2 : le ping traverse, PC1 reste à 100 Mb/s.
  await cabling(page, "SW1 ge24 ↔ SW2 ge24");
  await toolTab(page, "Défauts");
  await tools(page).getByRole("button", { name: "Retirer le défaut Paire bleue ouverte à 30 m de SW1 ge24" }).click();
  await expect(tools(page)).toContainText("Aucun défaut sur ce câble.");
  await toolTab(page, "Testeur");
  await expect(results(page).getByRole("status")).toHaveText(/✓ Réussi/);
  await views(page).getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await consoleOf(page, "PC1");
  await line(page, "ping 192.168.30.2 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("1 envoyé(s), 1 reçu(s)");
});

test("formateur : paire dédoublée aux deux connecteurs, schéma conforme mais NEXT en échec ; position hors du câble refusée", async ({ page }) => {
  await load(page);
  await cabling(page, "PC2 eth0 ↔ SW2 ge1");
  await expect(results(page).getByRole("status")).toHaveText(/✓ Réussi/);
  await toolTab(page, "Défauts");
  const form = tools(page).getByRole("form", { name: "Ajouter un défaut" });
  await form.getByLabel("Type de défaut").selectOption({ label: "Câble écrasé" });
  await form.getByLabel("Position depuis PC2 eth0 (m)").fill("50");
  await form.getByRole("button", { name: "Ajouter le défaut" }).click();
  await expect(form).toContainText("Indiquez une distance en mètres, de 0 à 20 m.");
  await form.getByLabel("Type de défaut").selectOption({ label: "Paire dédoublée" });
  await form.getByLabel("Connecteur").selectOption({ label: "PC2 eth0" });
  await form.getByRole("button", { name: "Ajouter le défaut" }).click();
  await form.getByLabel("Connecteur").selectOption({ label: "SW2 ge1" });
  await form.getByRole("button", { name: "Ajouter le défaut" }).click();
  await expect(tools(page)).toContainText("Paire dédoublée (broches 4 et 6 permutées) au connecteur de SW2 ge1");

  await toolTab(page, "Testeur");
  await expect(results(page).getByRole("status")).toHaveText(/✕ Échec/);
  await expect(results(page)).toContainText("Paire dédoublée sur les broches 3-6, 4-5 : continuité correcte broche à broche");
  await expect(results(page).getByRole("row", { name: /Schéma de câblage/ })).toContainText("✓ réussi");
  await expect(results(page).getByRole("row", { name: /NEXT/ })).toContainText("✕ échec");
  await page.screenshot({ path: "test-results/cabling-1440.png" });
});
