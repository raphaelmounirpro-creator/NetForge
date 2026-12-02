import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

test("la palette expose les nouvelles gammes Cisco, Meraki et Fortinet", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fileURLToPath(new URL("./fixtures/stp-triangle.nfg.json", import.meta.url)));
  await expect(page).toHaveURL(/\/laboratoire$/);
  for (const [family, item] of [
    ["Cisco · commutateurs d’accès", /^Switch Accès 48FP-4X /],
    ["Meraki · commutateurs et Wi-Fi", /^Switch Cloud 24P-4G /],
    ["Fortinet · commutateurs et pare-feu", /^Pare-feu Edge 10 ports /],
  ] as const) {
    const section = page.getByText(family, { exact: true });
    await section.click();
    await expect(page.getByRole("button", { name: item })).toBeVisible();
    await section.click();
  }
});

test("LLDP découvre un voisin direct sur deux switches configurés à la console", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fileURLToPath(new URL("./fixtures/stp-triangle.nfg.json", import.meta.url)));
  await expect(page).toHaveURL(/\/laboratoire$/);
  for (const name of [/^Switch Accès 16T-2G /, /^Switch géré Cloud 8P-2G /, /^Pare-feu Edge 5G /]) {
    await expect(page.getByRole("button", { name })).toBeVisible();
  }
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("tab", { name: "Console", exact: true }).click();

  const dock = page.getByRole("region", { name: "Résultats de la simulation" });
  const equipment = dock.getByLabel("Équipement", { exact: true });
  const input = dock.getByRole("textbox");
  for (const device of ["SW1", "SW2"]) {
    await equipment.selectOption({ label: device });
    for (const line of ["configure", "lldp run", "end"]) {
      await input.fill(line);
      await input.press("Enter");
    }
  }
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration", exact: true }).click();
  const finish = page.getByRole("toolbar", { name: "Commandes de la simulation" })
    .getByRole("button", { name: "Terminer les échanges", exact: true });
  await finish.click();
  await expect(finish).toBeDisabled();
  await page.getByRole("tab", { name: "Console", exact: true }).click();
  await equipment.selectOption({ label: "SW1" });
  await input.fill("show lldp neighbors");
  await input.press("Enter");
  await expect(dock.getByRole("log")).toContainText(/ge1\s+SW2\s+ge1/);
});
