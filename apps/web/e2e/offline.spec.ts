import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { propertiesPanel, selectDevice } from "./helpers";

test("l’atelier génère un sujet et une variante hors ligne", async ({ context, page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/parcours");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  await page.getByRole("link", { name: "Ouvrir l’atelier", exact: true }).click();
  const subject = page.getByRole("region", { name: "Sujet · Dimensionnement VLSM", exact: true });
  await expect(subject).toContainText("Graine 4821");
  await subject.getByRole("button", { name: "Générer une variante", exact: true }).click();
  await expect(subject).not.toContainText("Graine 4821");
  await page.reload();
  await expect(subject).toBeVisible();
  await page.getByText("Correction et configurations", { exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("une leçon reste accessible hors ligne, même avant sa première ouverture", async ({ context, page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/parcours");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  await page.getByRole("link", { name: "RJ45 — contrôler une liaison cuivre", exact: true }).click();
  await expect(page.getByRole("heading", { name: "RJ45 — contrôler une liaison cuivre", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.reload();
  await expect(page.getByRole("region", { name: "Questions corrigées", exact: true })).toBeVisible();
  await expect(page.getByText("Un test de continuité suffit-il à certifier les performances du lien ?", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: /^Cas pratique ·/ }).getByText(/^Cas fictif/).first()).toBeVisible();

  await page.goto("/parcours/cours/stockage-das-nas-san");
  const documents = page.getByRole("region", { name: "Supports à télécharger", exact: true });
  await expect(documents.getByRole("link")).toHaveCount(2);
  for (const link of await documents.getByRole("link").all()) {
    const url = await link.getAttribute("href");
    if (!url) throw new Error("Document sans lien");
    const signature = await page.evaluate(async (path) => (await (await fetch(path)).blob()).slice(0, 5).text(), url);
    expect(signature).toBe("%PDF-");
  }
});

test("IPv6 hors ligne : corriger le préfixe et afficher le voisin depuis la console", async ({ context, page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/parcours");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("article", { name: "Le voisin IPv6 introuvable", exact: true })
    .getByRole("button", { name: "Commencer l'exercice", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);

  const guide = page.getByRole("region", { name: "Guide de l'exercice" });
  const actions = page.getByRole("complementary", { name: "Actions de simulation" });
  const tabs = page.getByRole("tablist", { name: "Résultats de la simulation" });
  const finish = page.getByRole("toolbar", { name: "Commandes de la simulation" })
    .getByRole("button", { name: "Terminer les échanges", exact: true });
  const destination = "2001:db8:1::20";
  await actions.getByLabel("Destination (adresse ou nom)").fill(destination);
  await actions.getByLabel("Nombre d'échos").fill("1");
  await actions.getByRole("button", { name: "Lancer le ping", exact: true }).click();
  await tabs.getByRole("tab", { name: "Pings", exact: true }).click();
  const pings = page.getByRole("list", { name: "Résultats des pings" });
  await expect(pings).toBeVisible();
  await finish.click();
  await expect(pings).toContainText("1 envoyé(s), 0 reçu(s), 1 perdu(s)");
  await guide.getByRole("button", { name: "Vérifier", exact: true }).click();
  await expect(guide).toContainText("Corriger l’adresse de PC2");

  await page.getByRole("tab", { name: "Topologie", exact: true }).click();
  await selectDevice(page, "PC2");
  const panel = propertiesPanel(page).getByRole("group", { name: "Port eth0" });
  await panel.getByLabel("Adresse IPv6 statique").fill(destination + "/64");
  await panel.getByRole("button", { name: "Configurer IPv6", exact: true }).click();
  await guide.getByRole("button", { name: "Vérifier la correction" }).click();
  await expect(guide).toContainText("Confirmer la découverte et le ping");

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await tabs.getByRole("tab", { name: "Console", exact: true }).click();
  const console = page.getByRole("tabpanel", { name: "Console", exact: true });
  await console.getByLabel("Équipement").selectOption({ label: "PC1" });
  const line = console.getByRole("textbox", { name: /Commande/ });
  await line.fill("ping ipv6 " + destination);
  await line.press("Enter");
  await finish.click();
  await line.fill("show ipv6 neighbors");
  await line.press("Enter");
  await expect(console).toContainText(/2001:db8:1::20\s+[\da-f:]{17}\s+eth0/i);
  await guide.getByRole("button", { name: "Vérifier", exact: true }).click();
  await guide.getByRole("button", { name: "Terminer l'exercice", exact: true }).click();
  await expect(guide).toContainText("Exercice terminé : 100 / 100 points.");
});

test("commandes Cisco IPv6 hors ligne : routes statiques, OSPFv3 et base d’états de liaison", async ({ context, page }) => {
  await page.goto("/projets");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  await page.getByTestId("import-input").setInputFiles(fileURLToPath(new URL("./fixtures/two-routers-no-return.nfg.json", import.meta.url)));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  const tabs = page.getByRole("tablist", { name: "Résultats de la simulation" });
  await tabs.getByRole("tab", { name: "Console", exact: true }).click();
  const console = page.getByRole("tabpanel", { name: "Console", exact: true });
  const line = console.getByRole("textbox", { name: /Commande/ });
  const command = async (text: string) => {
    await line.fill(text);
    await line.press("Enter");
  };
  for (const n of ["1", "2"]) {
    const routerId = `${n}.${n}.${n}.${n}`;
    await console.getByLabel("Équipement").selectOption({ label: "R" + n });
    for (const text of [
      "configure terminal", "ipv6 unicast-routing", "router ospfv3 1", "router-id " + routerId,
      "address-family ipv6 unicast", "exit-address-family", "exit", "interface ge0",
      `ipv6 address 2001:db8:${n}::1/64`, "ospfv3 1 ipv6 area 0", "interface ge1", "ipv6 enable",
      `ipv6 address 2001:db8:12::${n}/64`, `ipv6 address fe80::${n} link-local`, "ospfv3 1 ipv6 area 0", "end",
    ]) await command(text);
  }
  await command("configure terminal");
  await command("ipv6 route ::/0 2001:db8:12::1");
  await command("end");
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  const finish = page.getByRole("toolbar", { name: "Commandes de la simulation" })
    .getByRole("button", { name: "Terminer les échanges", exact: true });
  await finish.click();
  await command("show ipv6 route static");
  await expect(console).toContainText(/S\s+::\/0 via 2001:db8:12::1, ge1/);
  await command("show ipv6 route");
  await expect(console).toContainText(/O\s+2001:db8:1::\/64 via fe80::1, ge1/);
  await command("show ipv6 interface brief");
  await expect(console).toContainText("2001:db8:12::2/64");
  await command("show ospfv3 interface brief");
  await expect(console).toContainText(/ge1\s+Area 0\s+up/);
  await command("show ospfv3 neighbor");
  await expect(console).toContainText(/1\.1\.1\.1\s+ge1\s+fe80::1\s+0/);
  await command("show ospfv3 database");
  await expect(console).toContainText(/0\s+1\.1\.1\.1\s+2\.2\.2\.2\s+2001:db8:12::\/64, 2001:db8:1::\/64/);
  await command("ping ipv6 2001:db8:1::1");
  await finish.click();
  await tabs.getByRole("tab", { name: "Pings", exact: true }).click();
  await expect(page.getByRole("list", { name: "Résultats des pings" })).toContainText("4 envoyé(s), 4 reçu(s), 0 perdu(s)");
});

async function focusWithTab(page: Page, target: Locator): Promise<void> {
  for (let tab = 0; tab < 100; tab += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

test("le laboratoire et son moteur restent utilisables hors ligne sans cache des routes privées", async ({ context, page }) => {
  await page.goto("/parcours");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  const chromium = await context.newCDPSession(page);
  const installability = await chromium.send("Page.getInstallabilityErrors");
  // Le contexte Playwright éphémère interdit l’installation dans le navigateur.
  expect(installability.installabilityErrors.filter(({ errorId }) => errorId !== "in-incognito")).toEqual([]);
  await expect(page.getByRole("button", { name: "Commencer l'exercice", exact: true }).first()).toBeVisible();
  const tree = await chromium.send("Accessibility.getFullAXTree");
  expect(tree.nodes).toEqual(expect.arrayContaining([
    expect.objectContaining({ role: expect.objectContaining({ value: "main" }) }),
    expect.objectContaining({ role: expect.objectContaining({ value: "button" }), name: expect.objectContaining({ value: "Commencer l'exercice" }) }),
  ]));
  await chromium.detach();

  // Une réponse privée factice est servie au navigateur sur une route du compte.
  const endpoint = "/api/projects/00000000-0000-4000-8000-000000000001";
  await page.route(`**${endpoint}`, (route) => route.fulfill({
    json: { document: { metadata: { name: "Marqueur privé hors ligne" } } },
    headers: { "Cache-Control": "no-store" },
  }));
  await expect(page.evaluate(async (path) => (await fetch(path)).text(), endpoint)).resolves.toContain("Marqueur privé hors ligne");
  await page.unroute(`**${endpoint}`);

  const urls = await page.evaluate(async () => {
    const names = await caches.keys();
    const keys = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return keys.flat().map((request) => new URL(request.url).pathname);
  });
  expect(urls).toContain("/index.html");
  expect(urls.some((url) => /\/assets\/LabPage-.+\.js$/.test(url))).toBe(true);
  expect(urls.some((url) => /\/assets\/ParcoursPage-.+\.js$/.test(url))).toBe(true);
  expect(urls.some((url) => /\/assets\/(AccountSecurityPage|ClassroomsPage|EvaluationPage|ExercisesPage|SignInPage|TrainerCasesPage)-/.test(url))).toBe(false);
  expect(urls.some((url) => /\/assets\/simulation\.worker-.+\.js$/.test(url))).toBe(true);
  const storagePdfs = ["/docs/Serveurs_stockage_DAS_NAS_SAN.pdf", "/docs/Fiche_simplifiee_stockage_Canva.pdf"];
  expect(urls).toEqual(expect.arrayContaining(storagePdfs));
  expect(urls.every((url) => url === "/index.html" || storagePdfs.includes(url) || /^(\/assets\/|\/parcours\/|\/favicon\.svg|\/icon-\d+\.png|\/manifest\.webmanifest)/.test(url))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: /^Hors ligne/ })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Aller au contenu principal" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  const exercise = page.getByRole("article", { name: "Le VLAN absent du trunk", exact: true });
  const start = exercise.getByRole("button", { name: "Commencer l'exercice", exact: true });
  await focusWithTab(page, start);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/laboratoire$/);
  const actions = page.getByRole("complementary", { name: "Actions de simulation" });
  await focusWithTab(page, actions.getByLabel("Destination (adresse ou nom)"));
  await page.keyboard.type("192.168.10.13");
  await focusWithTab(page, actions.getByLabel("Nombre d'échos"));
  await page.keyboard.press("Control+a");
  await page.keyboard.type("1");
  await focusWithTab(page, actions.getByRole("button", { name: "Lancer le ping", exact: true }));
  await page.keyboard.press("Enter");
  await focusWithTab(page, page.getByRole("toolbar", { name: "Commandes de la simulation" })
    .getByRole("button", { name: "Terminer les échanges", exact: true }));
  await page.keyboard.press("Enter");
  const journal = page.getByRole("tab", { name: "Journal", exact: true });
  await focusWithTab(page, journal);
  await page.keyboard.press("ArrowRight");
  const pings = page.getByRole("tab", { name: "Pings", exact: true });
  await expect(pings).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("tabpanel", { name: "Pings", exact: true }).getByText(/1 envoyé.*0 reçu.*1 perdu/)).toBeVisible();
  const guide = page.getByRole("region", { name: "Guide de l'exercice", exact: true });
  await focusWithTab(page, guide.getByRole("button", { name: "Vérifier", exact: true }));
  await page.keyboard.press("Enter");
  await expect(guide).toContainText("Étape 2 sur 5");
  await expect(guide.getByRole("status").filter({ hasText: "Constaté" })).toContainText("Étape 2 sur 5 : Identifier le blocage");
  await expect(guide.getByRole("heading", { name: "Exercice : Le VLAN absent du trunk", exact: true })).toBeVisible();
  await expect(guide.getByRole("group", { name: /Que faut-il comparer à chaque extrémité du lien/ })
    .getByRole("radio", { name: "Les VLAN autorisés sur les ports trunk.", exact: true })).toBeVisible();
  expect(await page.evaluate(async (path) => {
    try {
      await fetch(path);
      return false;
    } catch {
      return true;
    }
  }, endpoint)).toBe(true);
});

test("traceroute hors ligne : diagnostiquer la route manquante et confirmer la réparation", async ({ context, page }) => {
  await page.goto("/parcours");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("article", { name: "Le trajet interrompu", exact: true })
    .getByRole("button", { name: "Commencer l'exercice", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);

  const actions = page.getByRole("complementary", { name: "Actions de simulation" });
  const bar = page.getByRole("toolbar", { name: "Commandes de la simulation" });
  const tabs = page.getByRole("tablist", { name: "Résultats de la simulation" });
  const guide = page.getByRole("region", { name: "Guide de l'exercice", exact: true });
  const destination = "10.0.3.10";
  await actions.getByLabel("Destination (adresse ou nom)").fill(destination);
  await actions.getByLabel("Nombre d'échos").fill("1");
  await actions.getByRole("button", { name: "Lancer le ping", exact: true }).click();
  await tabs.getByRole("tab", { name: "Pings", exact: true }).click();
  await expect(page.getByRole("list", { name: "Résultats des pings" })).toBeVisible();
  await bar.getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await expect(page.getByRole("list", { name: "Résultats des pings" })).toContainText("0 reçu(s)");

  await actions.getByRole("button", { name: "Lancer traceroute IPv4" }).click();
  const routes = page.getByRole("tabpanel", { name: "Traceroute", exact: true });
  await expect(routes).toContainText(/Traceroute en attente|sonde en cours/);
  await bar.getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await expect(routes).toContainText("Destination inaccessible.");
  await expect(routes).toContainText(/Saut 3 · 10\.0\.12\.2 · .*inaccessible/i);
  await routes.getByRole("button", { name: "Voir le saut 3 dans le journal" }).click();
  await expect(page.getByRole("tabpanel", { name: "Journal", exact: true })).toContainText("signale une destination inaccessible");
  await guide.getByRole("button", { name: "Vérifier", exact: true }).click();
  await expect(guide).toContainText("Identifier le routeur");
  await guide.getByRole("radio", { name: "R2 (10.0.12.2)", exact: true }).check();
  await guide.getByRole("button", { name: "Valider", exact: true }).click();
  await guide.getByLabel("Votre réponse").fill("10.0.3.0/24");
  await guide.getByRole("button", { name: "Valider", exact: true }).click();
  await expect(guide).toContainText("Rétablir la route");

  await page.getByRole("tab", { name: "Topologie", exact: true }).click();
  await selectDevice(page, "R2");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Routes", exact: true }).click();
  await panel.getByLabel("Réseau de destination").fill("10.0.3.0");
  await panel.getByLabel("Masque").fill("24");
  await panel.getByLabel("Prochain saut").fill("10.0.23.2");
  await panel.getByRole("button", { name: "Ajouter la route" }).click();
  await guide.getByRole("button", { name: "Vérifier la correction" }).click();
  await expect(guide).toContainText("Confirmer le rétablissement");

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await tabs.getByRole("tab", { name: "Console", exact: true }).click();
  const console = page.getByRole("tabpanel", { name: "Console", exact: true });
  await console.getByLabel("Équipement").selectOption({ label: "PC1" });
  const line = console.getByRole("textbox", { name: /Commande/ });
  await line.fill(`traceroute ${destination}`);
  await line.press("Enter");
  await expect(console).toContainText(`Traceroute IPv4 vers ${destination}`);
  await bar.getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await expect(console).toContainText("Saut 4 · 10.0.3.10 · destination atteinte");
  await tabs.getByRole("tab", { name: "Traceroute", exact: true }).click();
  await expect(routes).toContainText("Destination atteinte.");
  await actions.getByLabel("Destination (adresse ou nom)").fill(destination);
  await actions.getByLabel("Nombre d'échos").fill("1");
  await actions.getByRole("button", { name: "Lancer le ping", exact: true }).click();
  await tabs.getByRole("tab", { name: "Pings", exact: true }).click();
  const pings = page.getByRole("list", { name: "Résultats des pings" });
  await expect(pings).toBeVisible();
  await bar.getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await expect(pings).toContainText("1 envoyé(s), 1 reçu(s), 0 perdu(s)");
  await guide.getByRole("button", { name: "Vérifier", exact: true }).click();
  await guide.getByRole("button", { name: "Terminer l'exercice", exact: true }).click();
  await expect(guide).toContainText("Exercice terminé : 100 / 100 points.");
});

test("réparation cuivre hors ligne : mesurer, remplacer et confirmer le ping", async ({ context, page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/parcours");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("article", { name: "La paire ouverte", exact: true })
    .getByRole("button", { name: "Commencer l'exercice", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);

  const guide = page.getByRole("region", { name: "Guide de l'exercice" });
  const actions = page.getByRole("complementary", { name: "Actions de simulation" });
  const bar = page.getByRole("toolbar", { name: "Commandes de la simulation" });
  const tabs = page.getByRole("tablist", { name: "Résultats de la simulation" });
  const pings = page.getByRole("list", { name: "Résultats des pings" });
  const ping = async (received: 0 | 1) => {
    await actions.getByLabel("Destination (adresse ou nom)").fill("192.168.30.2");
    await actions.getByLabel("Nombre d'échos").fill("1");
    await actions.getByRole("button", { name: "Lancer le ping", exact: true }).click();
    await tabs.getByRole("tab", { name: "Pings", exact: true }).click();
    await expect(pings).toBeVisible();
    await bar.getByRole("button", { name: "Terminer les échanges", exact: true }).click();
    await expect(pings).toContainText(`1 envoyé(s), ${String(received)} reçu(s)`);
  };
  await ping(0);
  await guide.getByRole("button", { name: "Vérifier", exact: true }).click();

  await page.getByRole("tab", { name: "Câblage", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner le câble SW1 ge24 ↔ SW2 ge24", exact: true }).click();
  const tools = page.getByRole("complementary", { name: "Outils de câblage" });
  const results = tools.getByRole("region", { name: "Résultats du test" });
  await expect(tools.getByRole("tab", { name: "Défauts", exact: true })).toHaveCount(0);
  await tools.getByLabel("Profil de test").selectOption("1000BASE-T");
  await expect(results.getByRole("status")).toContainText("Échec");
  await expect(results).toContainText("Paire 4-5 ouverte à 30 m du testeur.");
  await tools.getByLabel("Testeur branché côté").selectOption({ label: "SW2 ge24" });
  await expect(results).toContainText("Paire 4-5 ouverte à 10 m du testeur.");
  await guide.getByRole("radio", { name: "La paire 4-5 est ouverte à 30 m." }).check();
  await guide.getByRole("button", { name: "Valider", exact: true }).click();

  await tools.getByRole("button", { name: "Remplacer le câble sélectionné" }).click();
  await expect(results.getByRole("status")).toContainText("Réussi");
  await guide.getByRole("button", { name: "Vérifier la correction" }).click();
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await ping(1);
  await guide.getByRole("button", { name: "Vérifier", exact: true }).click();
  await guide.getByRole("button", { name: "Terminer l'exercice" }).click();
  await expect(guide).toContainText("Exercice terminé : 100 / 100 points.");
});
