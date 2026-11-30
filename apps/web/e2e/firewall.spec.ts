import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * Pare-feu NG-100 (phase 10, tranche 2) : LAN (PC1), DMZ (SRV), WAN (EXT
 * derrière R1). Politiques : 10 LAN→WAN, 20 LAN→DMZ web, 30 WAN→DMZ HTTP,
 * 40 LAN→DMZ rejet, 50 masquée par 10. Formulaires et console écrivent les
 * mêmes politiques ; le moteur accepte, rejette ou refuse, et l'état
 * d'exécution montre compteurs, sessions et journal.
 */
const fixture = fileURLToPath(new URL("./fixtures/firewall.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const runtime = (page: Page) => page.getByRole("complementary", { name: "État d'exécution" });
const dock = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name, exact: true });
const log = (page: Page) => dock(page).getByRole("log");

async function line(page: Page, command: string): Promise<void> {
  await dock(page).getByRole("textbox").fill(command);
  await dock(page).getByRole("textbox").press("Enter");
}

async function finish(page: Page): Promise<void> {
  await bar(page).getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await expect(bar(page)).toContainText("Tous les échanges en cours sont calculés");
}

async function load(page: Page): Promise<void> {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
}

test("pare-feu : zones par interface, politiques ordonnées, règle masquée, politique créée puis déplacée", async ({ page }) => {
  await load(page);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Interfaces", exact: true }).click();
  const ge0 = panel.getByRole("group", { name: /ge0/ });
  await expect(ge0.getByLabel("Zone", { exact: true })).toHaveValue("lan");
  await expect(ge0.getByLabel("Répondre au ping reçu sur cette interface", { exact: true })).toBeChecked();

  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  const policies = panel.getByRole("list", { name: "Politiques (dans l'ordre d'évaluation)" });
  await expect(policies.getByRole("listitem")).toHaveCount(5);
  await expect(policies.getByRole("listitem").nth(4)).toContainText("⚠ Masquée par la politique 10 : elle ne s'appliquera jamais.");
  await page.screenshot({ path: "test-results/firewall-policies-1440.png" });

  // Nouvelle politique (identifiant proposé : 51) : NTP du LAN vers SRV, puis remontée avant le rejet 40.
  const form = panel.getByRole("form", { name: "Nouvelle politique" });
  await expect(form.getByLabel("Identifiant", { exact: true })).toHaveValue("51");
  const to = form.getByRole("group", { name: "Zones de sortie" });
  await to.getByRole("checkbox", { name: "WAN", exact: true }).uncheck();
  await to.getByRole("checkbox", { name: "DMZ", exact: true }).check();
  await form.getByLabel("Sources", { exact: true }).fill("LAN_NET");
  await form.getByLabel("Destinations", { exact: true }).fill("SRV");
  await form.getByLabel("Services", { exact: true }).fill("NTP");
  await form.getByRole("button", { name: "Enregistrer la politique", exact: true }).click();
  await expect(policies.getByRole("listitem")).toHaveCount(6);
  await panel.getByRole("button", { name: "Monter la politique 51", exact: true }).click();
  await panel.getByRole("button", { name: "Monter la politique 51", exact: true }).click();
  await expect(policies.getByRole("listitem").nth(3)).toContainText("Politique 51");
  await expect(policies.getByRole("listitem").nth(4)).toContainText("Politique 40");
});

test("pare-feu : rejet, acceptation et refus implicite observés ; compteurs, sessions et journal ; console équivalente", async ({ page }) => {
  await load(page);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  const form = actions(page).getByRole("region", { name: "Test de connexion", exact: true });
  await expect(form.getByRole("button", { name: "Tester la connexion", exact: true })).toBeEnabled();
  const results = form.getByRole("list", { name: "Résultats des tests de connexion" });
  await form.getByLabel("Client", { exact: true }).selectOption({ label: "PC1 (192.168.1.10/24)" });
  await form.getByLabel("Serveur (adresse ou nom)", { exact: true }).fill("10.0.0.10");
  await form.getByLabel("Port", { exact: true }).fill("22");
  await form.getByRole("button", { name: "Tester la connexion", exact: true }).click();
  await finish(page);
  await expect(results).toContainText("✕ Connexion impossible : communication interdite par un filtre (signalé par 192.168.1.1).");
  await form.getByLabel("Port", { exact: true }).fill("80");
  await form.getByRole("button", { name: "Tester la connexion", exact: true }).click();
  await finish(page);
  await expect(results).toContainText("✓ Connexion établie avec 10.0.0.10, port 80");

  // État d'exécution du pare-feu : compteurs, session fermée en TIME_WAIT, journal du rejet.
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW1" });
  const counters = runtime(page).getByRole("region", { name: "Politiques et compteurs", exact: true });
  await expect(counters).toContainText("Politique 20");
  await expect(counters).toContainText("Accepter · 1 flux");
  await expect(counters).toContainText("Rejeter (ICMP) · 1 flux");
  await expect(runtime(page).getByRole("region", { name: "Sessions suivies (1)", exact: true })).toContainText("TIME_WAIT");
  await expect(runtime(page).getByRole("region", { name: "Journal du trafic", exact: true })).toContainText("Rejeter (ICMP) · politique 40 · TCP 192.168.1.10 → 10.0.0.10, port 22 · LAN → DMZ");
  await page.screenshot({ path: "test-results/firewall-runtime-1440.png" });

  // Console du pare-feu : mêmes compteurs, puis une politique écrite à la console apparaît au formulaire.
  await tab(page, "Console").click();
  await dock(page).getByLabel("Équipement", { exact: true }).selectOption({ label: "FW1" });
  await line(page, "show firewall policies");
  await expect(log(page)).toContainText("Refus implicite · 0 flux");
  await line(page, "configure");
  await line(page, "policy 60 from wan to dmz src all dst SRV service HTTPS action accept name Publication HTTPS");
  await expect(log(page)).toContainText("Configuration appliquée au projet.");
  await page.getByRole("tab", { name: "Topologie", exact: true }).click();
  await selectDevice(page, "FW1");
  await propertiesPanel(page).getByRole("tab", { name: "Pare-feu", exact: true }).click();
  await expect(propertiesPanel(page).getByRole("list", { name: "Politiques (dans l'ordre d'évaluation)" })).toContainText("Politique 60 · Publication HTTPS");
});
