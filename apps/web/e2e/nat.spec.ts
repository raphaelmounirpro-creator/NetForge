import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * NAT et horaires du pare-feu (phase 10, tranche 3) : PC1 (LAN) sort sur
 * Internet traduit par l'adresse WAN de FW1 ; EXT atteint SRV (DMZ) par
 * l'adresse virtuelle WEB ; la politique HTTPS ne vaut qu'aux heures de bureau.
 */
const fixture = fileURLToPath(new URL("./fixtures/nat.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const runtime = (page: Page) => page.getByRole("complementary", { name: "État d'exécution" });

async function finish(page: Page): Promise<void> {
  await bar(page).getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await expect(bar(page)).toContainText("Tous les échanges en cours sont calculés");
}

async function load(page: Page): Promise<void> {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
}

async function connect(page: Page, client: string, server: string, port: string): Promise<void> {
  const form = actions(page).getByRole("region", { name: "Test de connexion", exact: true });
  await form.getByLabel("Client", { exact: true }).selectOption({ label: client });
  await form.getByLabel("Serveur (adresse ou nom)", { exact: true }).fill(server);
  await form.getByLabel("Port", { exact: true }).fill(port);
  await form.getByRole("button", { name: "Tester la connexion", exact: true }).click();
  await finish(page);
}

const results = (page: Page) => actions(page).getByRole("list", { name: "Résultats des tests de connexion" });

test("NAT : sortie traduite, publication d'un serveur, sessions traduites et horloge du pare-feu", async ({ page }) => {
  await load(page);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  await expect(panel.getByRole("list", { name: "Politiques (dans l'ordre d'évaluation)" })).toContainText("NAT source : Adresse de l'interface de sortie");
  await expect(panel.getByRole("list", { name: "Plages du NAT source" })).toContainText("PUBLIC · 203.0.113.5-203.0.113.6");
  await expect(panel.getByRole("list", { name: "Adresses virtuelles (publication)" })).toContainText("WEB · ge2 · 203.0.113.2 TCP 80 → 10.0.0.10 TCP 80");
  await expect(panel.getByRole("list", { name: "Horaires" })).toContainText("BUREAU · lundi, mardi, mercredi, jeudi, vendredi · 08:00-18:00");

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Tester la connexion", exact: true })).toBeEnabled();
  await connect(page, "PC1 (192.168.1.10/24)", "198.51.100.10", "80");
  await expect(results(page)).toContainText("✓ Connexion établie avec 198.51.100.10, port 80");
  await connect(page, "EXT (198.51.100.10/24)", "203.0.113.2", "80");
  await expect(results(page)).toContainText("✓ Connexion établie avec 203.0.113.2, port 80");

  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW1" });
  await expect(runtime(page).getByRole("region", { name: "Politiques et compteurs", exact: true })).toContainText("Horloge du pare-feu : lundi 09:00");
  const sessions = runtime(page).getByRole("region", { name: "Sessions suivies (2)", exact: true });
  await expect(sessions).toContainText("(traduit : 203.0.113.2:");
  await expect(sessions).toContainText("→ 10.0.0.10:80)");
  await page.screenshot({ path: "test-results/nat-runtime-1440.png" });
});

test("horaires : le samedi, la publication HTTPS est refusée et le journal explique pourquoi", async ({ page }) => {
  await load(page);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  const clock = panel.getByRole("form", { name: "Horloge du pare-feu" });
  await clock.getByLabel("Jour", { exact: true }).selectOption("sat");
  await clock.getByLabel("Heure (hh:mm)", { exact: true }).fill("10:00");
  await clock.getByRole("button", { name: "Régler l'horloge", exact: true }).click();
  await expect(clock.getByLabel("Jour", { exact: true })).toHaveValue("sat");

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Tester la connexion", exact: true })).toBeEnabled();
  await connect(page, "EXT (198.51.100.10/24)", "203.0.113.4", "443");
  await expect(results(page)).toContainText("✕ Aucune réponse de 203.0.113.4, port 443, après 3 émission(s)");
  const journal = page.getByRole("list", { name: "Journal des décisions du moteur", exact: true });
  await expect(journal).toContainText("la politique 30 correspondait, mais hors de son horaire");
});
