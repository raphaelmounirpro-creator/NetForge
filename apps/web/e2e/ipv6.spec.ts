import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

async function openConsole(page: Page) {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fileURLToPath(new URL("./fixtures/routed.nfg.json", import.meta.url)));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  const dock = page.getByRole("region", { name: "Résultats de la simulation" });
  await dock.getByRole("tab", { name: "Console", exact: true }).click();
  const device = dock.getByLabel("Équipement", { exact: true });
  const prompt = dock.getByRole("textbox");
  const line = async (command: string) => {
    await prompt.fill(command);
    await prompt.press("Enter");
  };
  const finish = page.getByRole("toolbar", { name: "Commandes de la simulation" }).getByRole("button", { name: "Terminer les échanges", exact: true });
  return { dock, device, line, finish };
}

test("SLAAC active l’adresse après DAD et installe une route IPv6 utilisable", async ({ page }) => {
  const { dock, device, line, finish } = await openConsole(page);
  await device.selectOption({ label: "R1" });
  for (const command of [
    "configure", "ipv6 unicast-routing", "interface ge0", "ipv6 address 2001:db8:1::1/64", "ipv6 advertise enable",
    "exit", "interface ge1", "ipv6 address 2001:db8:2::1/64", "end",
  ]) await line(command);
  await device.selectOption({ label: "PC2" });
  for (const command of [
    "configure", "interface eth0", "ipv6 address 2001:db8:2::10/64", "exit", "ipv6 route ::/0 2001:db8:2::1", "end",
  ]) await line(command);
  await device.selectOption({ label: "PC1" });
  for (const command of ["configure", "interface eth0", "ipv6 slaac enable", "end"]) await line(command);
  await expect(dock.getByRole("log")).toContainText("Configuration appliquée au projet.");
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration", exact: true }).click();
  await finish.click();
  await line("show ipv6 route");
  await expect(dock.getByRole("log")).toContainText(/RA +::\/0 via fe80:/);
  await line("show ipv6 interface brief");
  await expect(dock.getByRole("log")).toContainText(/2001:db8:1:[0-9a-f:]+\/64/);
  await line("ping ipv6 2001:db8:2::10");
  await finish.click();
  await expect(dock.getByRole("log")).toContainText("4 envoyé(s), 4 reçu(s), 0 perdu(s)");
});

test("DHCPv6 attribue un bail au poste et l’affiche dans le journal", async ({ page }) => {
  const { dock, device, line, finish } = await openConsole(page);
  await device.selectOption({ label: "R1" });
  for (const command of [
    "configure", "interface ge0", "ipv6 address 2001:db8:1::1/64", "ipv6 address fe80::1 link-local",
    "ipv6 dhcp pool 2001:db8:1::100 2001:db8:1::110 120", "end",
  ]) await line(command);
  await device.selectOption({ label: "PC1" });
  for (const command of [
    "configure", "interface eth0", "ipv6 dhcp client enable", "exit", "ipv6 route ::/0 eth0 fe80::1", "end",
  ]) await line(command);
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration", exact: true }).click();
  await finish.click();
  await line("show ipv6 interface brief");
  await expect(dock.getByRole("log")).toContainText("2001:db8:1::100/128");
  await dock.getByRole("tab", { name: "Journal", exact: true }).click();
  await expect(dock.getByRole("list", { name: "Journal des décisions du moteur", exact: true }))
    .toContainText("PC1 utilise le bail DHCPv6 2001:db8:1::100 pendant 120 s.");
});
