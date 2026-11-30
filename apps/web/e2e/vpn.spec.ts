import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * VPN IPsec site à site (phase 10, tranche 5b) : PC1 (site A, derrière FW1)
 * joint PC2 (site B, derrière FW2) par le tunnel ; R1 ne connaît aucun
 * réseau privé. Coupure R1–FW2 : tunnel déclaré hors service après trois
 * contrôles de vivacité sans réponse.
 */
const fixture = fileURLToPath(new URL("./fixtures/vpn.nfg.json", import.meta.url));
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

test("VPN : tunnel établi, ping entre sites par le tunnel, en-tête ESP inspecté, tunnel tombé après une coupure", async ({ page }) => {
  await load(page);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  await expect(panel.getByRole("list", { name: "Tunnels", exact: true })).toContainText("SITE-B · ge2 → 198.51.100.2 · 192.168.1.0/24 ⇄ 192.168.2.0/24 · clé CLE-AB");

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await finish(page);
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW1" });
  const tunnels = runtime(page).getByRole("region", { name: "Tunnels VPN", exact: true });
  await expect(tunnels).toContainText("✓ SITE-B · ge2 → 198.51.100.2 · établi");
  await expect(tunnels).toContainText("192.168.1.0/24 ⇄ 192.168.2.0/24 · répondeur");

  await consoleOf(page, "PC1");
  await line(page, "ping 192.168.2.10 -n 1");
  await finish(page);
  await expect(log(page)).toContainText("Réponse de 192.168.2.10");
  await tab(page, "Journal").click();
  const journal = page.getByRole("list", { name: "Journal des décisions du moteur", exact: true });
  await journal.getByRole("button", { name: /FW1 encapsule le paquet 192\.168\.1\.10 → 192\.168\.2\.10 dans le tunnel SITE-B, vers 198\.51\.100\.2\./ }).first().click();
  const esp = runtime(page).getByRole("region", { name: "En-tête ESP", exact: true });
  await expect(esp).toContainText("chiffrement et intégrité non modélisés");
  await expect(esp).toContainText("192.168.1.10 → 192.168.2.10 (paquet protégé, détaillé ci-dessous)");
  await page.screenshot({ path: "test-results/vpn-inspector-1440.png" });

  // Coupure entre R1 et FW2 : trois contrôles de vivacité sans réponse (5 s chacun), puis tunnel hors service.
  await runtime(page).getByRole("tab", { name: "État d'exécution", exact: true }).click();
  await actions(page).getByRole("button", { name: /^Couper le câble (R1 ge1 ↔ FW2 ge2|FW2 ge2 ↔ R1 ge1)$/ }).click();
  await bar(page).getByLabel("Vitesse d'observation").selectOption({ label: "Rapide (×100)" });
  await bar(page).getByRole("button", { name: "Lecture", exact: true }).click();
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "FW1" });
  await expect(tunnels).toContainText("✕ SITE-B · ge2 → 198.51.100.2 · hors service (pair muet)", { timeout: 20_000 });
  await bar(page).getByRole("button", { name: "Pause", exact: true }).click();
  await page.screenshot({ path: "test-results/vpn-down-1440.png" });

  await consoleOf(page, "FW1");
  await line(page, "show vpn");
  await expect(log(page)).toContainText("SITE-B · ge2 → 198.51.100.2 · hors service (pair muet)");
});

test("VPN : formulaire et console équivalents, identifiant de clé refusé", async ({ page }) => {
  await load(page);
  await selectDevice(page, "FW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  const list = panel.getByRole("list", { name: "Tunnels", exact: true });
  await list.getByRole("button", { name: "Retirer SITE-B", exact: true }).click();
  await expect(panel.getByText("SITE-B ·")).toHaveCount(0);
  const form = panel.getByRole("form", { name: "Tunnels" });
  await form.getByLabel("Nom", { exact: true }).fill("SITE-B");
  await form.getByLabel("Interface du tunnel", { exact: true }).selectOption("ge2");
  await form.getByLabel("Adresse du pair", { exact: true }).fill("198.51.100.2");
  await form.getByLabel("Réseaux locaux", { exact: true }).fill("192.168.1.0/24");
  await form.getByLabel("Réseaux distants", { exact: true }).fill("192.168.2.0/24, 10.20.0.0/16");
  await form.getByLabel("Identifiant de clé (simulé)", { exact: true }).fill("clé secrète");
  await form.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(panel.getByRole("alert")).toContainText("Tunnel « SITE-B » : nom d'objet, 1 à 4 réseaux de chaque côté et identifiant de clé");
  await form.getByLabel("Identifiant de clé (simulé)", { exact: true }).fill("CLE-AB");
  await form.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(panel.getByRole("list", { name: "Tunnels", exact: true })).toContainText("SITE-B · ge2 → 198.51.100.2 · 192.168.1.0/24 ⇄ 192.168.2.0/24, 10.20.0.0/16 · clé CLE-AB");
  await page.screenshot({ path: "test-results/vpn-form-1440.png" });

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await consoleOf(page, "FW1");
  await line(page, "show config");
  await expect(log(page)).toContainText("vpn tunnel SITE-B interface ge2 peer 198.51.100.2 local 192.168.1.0/24 remote 192.168.2.0/24,10.20.0.0/16 key CLE-AB");
  await line(page, "configure");
  await line(page, "vpn tunnel SITE-B delete");
  await line(page, "end");
  await page.getByRole("tab", { name: "Topologie", exact: true }).click();
  await selectDevice(page, "FW1");
  await panel.getByRole("tab", { name: "Pare-feu", exact: true }).click();
  await expect(panel.getByText("SITE-B ·")).toHaveCount(0);
});
