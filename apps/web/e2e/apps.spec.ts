import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * Applications de test (phase 10, tranche 1) : PC1 → R1 → SRV (10.0.0.10),
 * qui écoute TCP 80 et 443 et UDP 123 ; R1 publie www.lab. Formulaire et
 * console écrivent les mêmes ports ; le moteur établit, refuse ou laisse sans
 * réponse les tests de connexion.
 */
const fixture = fileURLToPath(new URL("./fixtures/apps.nfg.json", import.meta.url));
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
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

async function consoleOf(page: Page, device: string): Promise<void> {
  await tab(page, "Console").click();
  await dock(page).getByLabel("Équipement", { exact: true }).selectOption({ label: device });
}

async function load(page: Page): Promise<void> {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
}

test("applications : ports en écoute au formulaire, console équivalente", async ({ page }) => {
  await load(page);
  await selectDevice(page, "SRV");
  const section = propertiesPanel(page).getByRole("region", { name: "Services en écoute", exact: true });
  await section.scrollIntoViewIfNeeded();
  const ports = section.getByRole("list", { name: "Ports en écoute" });
  await expect(ports).toContainText("TCP 80 (http)");
  await expect(ports).toContainText("TCP 443 (https)");
  await expect(ports).toContainText("UDP 123 (ntp)");
  await section.getByLabel("Port", { exact: true }).fill("22");
  await section.getByRole("button", { name: "Ouvrir le port", exact: true }).click();
  await expect(ports).toContainText("TCP 22 (ssh)");
  // Champ vidé après l'ouverture : ressaisi pour tenter un doublon.
  await expect(section.getByLabel("Port", { exact: true })).toHaveValue("");
  await section.getByLabel("Port", { exact: true }).fill("22");
  await section.getByRole("button", { name: "Ouvrir le port", exact: true }).click();
  await expect(section.getByRole("alert")).toContainText("SRV écoute déjà ce port (tcp 22).");
  await page.screenshot({ path: "test-results/apps-services-1440.png" });

  // La console modifie les mêmes ports par les mêmes commandes ; le formulaire les relit.
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await consoleOf(page, "SRV");
  await line(page, "server delete tcp 22");
  await expect(log(page)).toContainText("Configuration appliquée au projet.");
  await line(page, "server add udp 514");
  await line(page, "server add tcp 99999");
  await expect(log(page)).toContainText("« 99999 » n'est pas un numéro de port (entier de 1 à 65535).");
  await page.getByRole("tab", { name: "Topologie", exact: true }).click();
  await selectDevice(page, "SRV");
  await expect(ports).not.toContainText("TCP 22");
  await expect(ports).toContainText("UDP 514 (syslog)");
});

test("applications : tests de connexion établis, refusés, UDP, par nom ; netstat du serveur", async ({ page }) => {
  await load(page);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  const form = actions(page).getByRole("region", { name: "Test de connexion", exact: true });
  await expect(form.getByRole("button", { name: "Tester la connexion", exact: true })).toBeEnabled();
  await form.getByLabel("Serveur (adresse ou nom)", { exact: true }).fill("10.0.0.10");
  await form.getByLabel("Port", { exact: true }).fill("80");
  await form.getByRole("button", { name: "Tester la connexion", exact: true }).click();
  await finish(page);
  const results = form.getByRole("list", { name: "Résultats des tests de connexion" });
  await expect(results).toContainText("PC1 → 10.0.0.10 · TCP 80");
  await expect(results).toContainText("✓ Connexion établie avec 10.0.0.10, port 80");

  await form.getByLabel("Port", { exact: true }).fill("22");
  await form.getByRole("button", { name: "Tester la connexion", exact: true }).click();
  await finish(page);
  await expect(results).toContainText("✕ Connexion refusée par 10.0.0.10 : aucun service sur le port TCP 22 (RST).");

  await form.getByLabel("Protocole", { exact: true }).selectOption("udp");
  await form.getByLabel("Port", { exact: true }).fill("123");
  await form.getByRole("button", { name: "Tester la connexion", exact: true }).click();
  await finish(page);
  await expect(results).toContainText("✓ Réponse UDP de 10.0.0.10, port 123");
  await page.screenshot({ path: "test-results/apps-connect-1440.png" });

  // Console du client : test par nom, puis port UDP fermé.
  await consoleOf(page, "PC1");
  await line(page, "connect www.lab 443");
  await finish(page);
  await expect(log(page)).toContainText("Test de connexion TCP vers www.lab, port 443…");
  await expect(log(page)).toContainText("Connexion établie avec 10.0.0.10, port 443");
  await line(page, "connect 10.0.0.10 9 udp");
  await finish(page);
  await expect(log(page)).toContainText("Port UDP 9 fermé sur 10.0.0.10 (ICMP « port inaccessible »).");

  // Serveur : ports en écoute, aucune connexion restée ouverte.
  await consoleOf(page, "SRV");
  await line(page, "netstat");
  await expect(log(page)).toContainText("à l'écoute");
  await expect(log(page)).not.toContainText("établie");

  // Journal : décision classée dans « TCP et applications », expliquée en clair.
  await tab(page, "Journal").click();
  const journal = page.getByRole("list", { name: "Journal des décisions du moteur", exact: true });
  await journal.getByRole("button", { name: "Afficher 100 décisions de plus", exact: true }).click();
  await expect(journal).toContainText("PC1 mesure l’horloge de 10.0.0.10");
  await expect(journal).toContainText("PC1 : 10.0.0.10 signale que le port UDP 9 est fermé (ICMP « port inaccessible »).");
});

test("SNMP : lire la durée de fonctionnement d’un agent UDP configuré", async ({ page }) => {
  await load(page);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await consoleOf(page, "SRV");
  await line(page, "server add udp 161");
  await expect(log(page)).toContainText("Configuration appliquée au projet.");
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration", exact: true }).click();
  await expect(actions(page).getByRole("button", { name: "Tester la connexion", exact: true })).toBeEnabled();
  await consoleOf(page, "PC1");
  await line(page, "connect 10.0.0.10 161 udp");
  await finish(page);
  await tab(page, "Journal").click();
  const journal = page.getByRole("list", { name: "Journal des décisions du moteur", exact: true });
  await expect(journal).toContainText("PC1 lit la durée de fonctionnement de 10.0.0.10");
  await expect(journal).toContainText("sysUpTime.0, OID 1.3.6.1.2.1.1.3.0");
});
