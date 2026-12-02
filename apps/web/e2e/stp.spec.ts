import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * Spanning Tree (phase 7, tranche 2) : triangle de switches, port bloqué
 * observable, coupure du lien racine de SW3 puis reconvergence (écoute,
 * apprentissage, transmission), état consulté à la console.
 */
const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const runtime = (page: Page) => page.getByRole("complementary", { name: "État d'exécution" });
const dockTab = (page: Page, name: string) => page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name });
const dock = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });

test("EtherChannel répartit les liens et conserve le ping après une coupure", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture("aggregation.nfg.json"));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await dockTab(page, "Console").click();
  const devices = dock(page).getByLabel("Équipement", { exact: true });
  const prompt = dock(page).getByRole("textbox");
  const line = async (command: string) => {
    await prompt.fill(command);
    await prompt.press("Enter");
  };
  for (const device of ["SW1", "SW2"]) {
    await devices.selectOption({ label: device });
    for (const command of ["configure", "interface ge23", "channel-group 1 mode on", "exit", "interface ge24", "channel-group 1 mode on", "end"]) await line(command);
  }
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration", exact: true }).click();
  await line("show etherchannel summary");
  const output = dock(page).getByRole("log");
  await expect(output).toContainText("Groupe 1 · 2000 Mbit/s actifs");
  await actions(page).getByRole("button", { name: /^Couper le câble (SW1 ge23 ↔ SW2 ge23|SW2 ge23 ↔ SW1 ge23)$/ }).click();
  await line("show etherchannel summary");
  await expect(output).toContainText("Groupe 1 · 1000 Mbit/s actifs");
  await expect(output).toContainText("ge23 · coupé ou débranché");
  await devices.selectOption({ label: "PC1" });
  await line("ping 192.0.2.13 -n 1");
  await bar(page).getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await expect(dock(page).getByRole("log")).toContainText("1 envoyé(s), 1 reçu(s), 0 perdu(s)");
});

test("RSTP : le port alternatif bascule sans attendre et le ping réussit", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture("stp-triangle.nfg.json"));
  await expect(page).toHaveURL(/\/laboratoire$/);
  for (const device of ["SW2", "SW3"]) {
    await selectDevice(page, device);
    const panel = propertiesPanel(page);
    await panel.getByRole("tab", { name: "Général", exact: true }).click();
    const form = panel.locator("form").filter({ has: page.getByLabel("Mode de convergence") });
    await form.getByLabel("Mode de convergence").selectOption("rapid");
    await form.getByRole("button", { name: "Appliquer", exact: true }).click();
  }
  await page.getByRole("tab", { name: "Simulation" }).click();
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "SW3" });
  const stp = runtime(page).getByRole("region", { name: "Spanning Tree" });
  await expect(stp.getByText("⊘ alternatif · bloqué · coût 4")).toBeVisible();
  await actions(page).getByRole("button", { name: /^Couper le câble (SW3 ge1 ↔ SW1 ge2|SW1 ge2 ↔ SW3 ge1)$/ }).click();
  await expect(stp).toContainText("par le port racine ge2");
  await expect(stp.getByText("● racine · transmission · coût 4")).toBeVisible();
  await ping(page);
  await dockTab(page, "Pings").click();
  await expect(dock(page).getByText("✓ 1 envoyé(s), 1 reçu(s), 0 perdu(s) (0 % de perte)")).toBeVisible();
  await dockTab(page, "Console").click();
  await dock(page).getByLabel("Équipement").selectOption({ label: "SW3" });
  await dock(page).getByRole("textbox").fill("show spanning-tree");
  await dock(page).getByRole("textbox").press("Enter");
  await expect(dock(page).getByRole("log")).toContainText("RSTP (802.1w)");
});

async function ping(page: Page): Promise<void> {
  await actions(page).getByLabel("Destination (adresse ou nom)").fill("192.168.1.11");
  await actions(page).getByLabel("Nombre d'échos").fill("1");
  await actions(page).getByRole("button", { name: "Lancer le ping" }).click();
  await bar(page).getByRole("button", { name: "Terminer les échanges" }).click();
  await expect(bar(page)).toContainText("Tous les échanges en cours sont calculés");
}

test("Spanning Tree : port bloqué, coupure du lien racine, reconvergence en 30 s, état à la console", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture("stp-triangle.nfg.json"));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation" }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();

  // Réseau convergé : SW3 bloque son port ge2 (segment SW2–SW3) ; le ping passe par la racine SW1.
  await runtime(page).getByLabel("Équipement inspecté").selectOption({ label: "SW3" });
  const stp = runtime(page).getByRole("region", { name: "Spanning Tree" });
  await expect(stp).toContainText("Racine : SW1");
  await expect(stp).toContainText("par le port racine ge1");
  await expect(stp.getByText("⊘ alternatif · bloqué · coût 4")).toBeVisible();
  await ping(page);
  await dockTab(page, "Pings").click();
  await expect(dock(page).getByText("✓ 1 envoyé(s), 1 reçu(s), 0 perdu(s) (0 % de perte)")).toBeVisible();

  // Coupure du lien racine de SW3 : ge2 devient port racine et passe en écoute.
  await actions(page).getByRole("button", { name: /^Couper le câble (SW3 ge1 ↔ SW1 ge2|SW1 ge2 ↔ SW3 ge1)$/ }).click();
  await expect(stp).toContainText("par le port racine ge2");
  await expect(stp.getByText("⊘ racine · écoute · coût 4")).toBeVisible();

  // Le ping lancé pendant l'écoute échoue ; une fois la convergence calculée, le suivant réussit.
  await ping(page);
  await expect(dock(page).getByText("✕ 1 envoyé(s), 0 reçu(s), 1 perdu(s) (100 % de perte)")).toBeVisible();
  await expect(stp.getByText("● racine · transmission · coût 4")).toBeVisible();
  await ping(page);
  await expect(dock(page).getByText("✓ 1 envoyé(s), 1 reçu(s), 0 perdu(s) (0 % de perte)").last()).toBeVisible();

  await dockTab(page, "Console").click();
  await dock(page).getByLabel("Équipement").selectOption({ label: "SW3" });
  await dock(page).getByRole("textbox").fill("show spanning-tree");
  await dock(page).getByRole("textbox").press("Enter");
  await expect(dock(page).getByRole("log")).toContainText("Racine : SW1");
  await expect(dock(page).getByRole("log")).toContainText(/ge2\s+racine\s+transmission\s+4/);
});
