import { expect, test, type Locator, type Page } from "@playwright/test";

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
  expect(urls.some((url) => /\/assets\/simulation\.worker-.+\.js$/.test(url))).toBe(true);
  expect(urls.every((url) => url === "/index.html" || /^(\/assets\/|\/parcours\/|\/favicon\.svg|\/icon-\d+\.png|\/manifest\.webmanifest)/.test(url))).toBe(true);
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
