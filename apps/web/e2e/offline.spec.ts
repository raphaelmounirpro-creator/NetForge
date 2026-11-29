import { expect, test } from "@playwright/test";

test("le laboratoire et son moteur restent utilisables hors ligne sans cache des routes privées", async ({ context, page }) => {
  await page.goto("/parcours");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  const chromium = await context.newCDPSession(page);
  const installability = await chromium.send("Page.getInstallabilityErrors");
  // Le contexte Playwright éphémère interdit l’installation dans le navigateur.
  expect(installability.installabilityErrors.filter(({ errorId }) => errorId !== "in-incognito")).toEqual([]);
  await chromium.detach();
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
  await exercise.getByRole("button").click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  const actions = page.getByRole("complementary", { name: "Actions de simulation" });
  await actions.getByLabel("Destination (adresse ou nom)").fill("192.168.10.13");
  await actions.getByLabel("Nombre d'échos").fill("1");
  await actions.getByRole("button", { name: "Lancer le ping", exact: true }).click();
  await page.getByRole("toolbar", { name: "Commandes de la simulation" })
    .getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await page.getByRole("tab", { name: "Pings", exact: true }).click();
  await expect(page.getByText(/1 envoyé.*0 reçu.*1 perdu/)).toBeVisible();
  expect(await page.evaluate(async () => {
    try {
      await fetch("/api/auth/session");
      return false;
    } catch {
      return true;
    }
  })).toBe(true);
});
