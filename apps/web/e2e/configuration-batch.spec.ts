import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const fixture = fileURLToPath(new URL("./fixtures/vlan.nfg.json", import.meta.url));

test("un lot invalide laisse le projet intact et un lot valide change le plan IPv4", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await page.getByRole("tab", { name: "Configuration", exact: true }).click();
  const batch = page.getByRole("region", { name: "Configuration par lot" });
  const row = page.getByRole("row", { name: /PC1 PC/ });
  const ipv4 = { operation: "ipv4", deviceId: "pc1", portId: "eth0", ipv4: { address: "192.168.10.42", prefixLength: 24 } };
  await batch.getByLabel("Lot JSON").fill(JSON.stringify({ version: 1, changes: [ipv4, { ...ipv4, deviceId: "absent" }] }));
  await batch.getByRole("button", { name: "Appliquer le lot" }).click();
  await expect(batch.getByRole("alert")).toContainText("Le changement 2 a été refusé");
  await expect(row).toContainText("192.168.10.11/24");
  await batch.getByLabel("Lot JSON").fill(JSON.stringify({ version: 1, changes: [ipv4] }));
  await batch.getByRole("button", { name: "Appliquer le lot" }).click();
  await expect(batch.getByRole("status")).toContainText("Changements traités : 1");
  await expect(row).toContainText("192.168.10.42/24");
});
