import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

test("configure le WAN série depuis le terminal puis coupe le câble de console", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fileURLToPath(new URL("./fixtures/serial.nfg.json", import.meta.url)));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  const dock = page.getByRole("region", { name: "Résultats de la simulation" });
  await dock.getByRole("tab", { name: "Console", exact: true }).click();
  const status = dock.getByRole("tabpanel", { name: "Console", exact: true }).getByRole("status");
  const devices = dock.getByLabel("Équipement", { exact: true });
  const prompt = dock.getByRole("textbox");
  const line = async (command: string) => {
    await prompt.fill(command);
    await prompt.press("Enter");
  };
  await devices.selectOption({ label: "TERM1" });
  await expect(status).toContainText("Session de console de R1 par câble");
  for (const command of ["configure", "interface serial0", "clock rate 64000", "end"]) await line(command);
  await expect(dock.getByRole("log")).toContainText("Configuration appliquée au projet.");
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration", exact: true }).click();
  await line("show config");
  await expect(dock.getByRole("log")).toContainText("clock rate 64000");
  const actions = page.getByRole("complementary", { name: "Actions de simulation" });
  await expect(actions.getByRole("button", { name: "Lancer le ping", exact: true })).toBeEnabled();
  await devices.selectOption({ label: "PC1" });
  await line("ping 198.51.100.10 -n 1");
  await page.getByRole("toolbar", { name: "Commandes de la simulation" }).getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  await expect(dock.getByRole("log")).toContainText("1 envoyé(s), 1 reçu(s), 0 perdu(s)");
  await devices.selectOption({ label: "TERM1" });
  await actions.getByRole("button", { name: /^Couper le câble (R1 console ↔ TERM1 terminal|TERM1 terminal ↔ R1 console)$/ }).click();
  await expect(status).toContainText("Le câble de console est coupé.");
  await expect(prompt).toBeDisabled();
});
