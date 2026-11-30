import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

/*
 * Vue physique (phase 12, tranche 4) sur patching.nfg.json (SW1, PP1, PM1, PC1 à PC3) :
 * lieux créés au formulaire, équipements placés en baie et dans le local, brassage de la baie.
 */
const fixture = fileURLToPath(new URL("./fixtures/patching.nfg.json", import.meta.url));
const views = (page: Page) => page.getByRole("tablist", { name: "Vues du projet" });
const places = (page: Page) => page.getByRole("complementary", { name: "Emplacements" });
const placement = (page: Page) => page.getByRole("complementary", { name: "Placement des équipements" });

async function load(page: Page): Promise<void> {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await expect(page).toHaveURL(/\/laboratoire$/);
}

async function addPlace(page: Page, name: string, button: string): Promise<void> {
  const form = places(page).getByRole("form", { name: "Ajouter un lieu" });
  await form.getByLabel("Nom", { exact: true }).fill(name);
  await form.getByRole("button", { name: button }).click();
}

async function place(page: Page, device: string, target: string, unit?: string): Promise<void> {
  const form = placement(page).getByRole("form", { name: "Placer un équipement" });
  await form.getByLabel("Équipement", { exact: true }).selectOption({ label: device });
  await form.getByLabel("Emplacement", { exact: true }).selectOption({ label: target });
  if (unit !== undefined) await form.getByLabel("Unité basse (U)").fill(unit);
  await form.getByRole("button", { name: "Placer" }).click();
}

test("lieux, baie et placement ; élévation et brassage de la baie ; longueur d'un câble inchangée quand on déplace son symbole", async ({ page }) => {
  await load(page);
  await views(page).getByRole("tab", { name: "Physique", exact: true }).click();
  await addPlace(page, "Lyon", "Ajouter une ville");
  await addPlace(page, "Siège", "Ajouter un bâtiment");
  await addPlace(page, "Étage 1", "Ajouter un étage");
  await addPlace(page, "Local technique", "Ajouter un local");
  const rackForm = places(page).getByRole("form", { name: "Ajouter une baie" });
  await rackForm.getByLabel("Nom de la baie").fill("B1");
  await rackForm.getByRole("button", { name: "Ajouter la baie" }).click();
  await expect(places(page).getByRole("button", { name: "Sélectionner baie B1" })).toHaveAttribute("aria-pressed", "true");

  const rack = "Baie Lyon › Siège › Étage 1 › Local technique › B1";
  await place(page, "SW1 · S-24", rack, "1");
  // Sans unité saisie : la plus basse unité libre.
  await place(page, "PP1 · PP-24", rack);
  await place(page, "PC1 · PC", "Local Lyon › Siège › Étage 1 › Local technique (hors baie)");
  await expect(placement(page)).toContainText("Actuellement : local Lyon › Siège › Étage 1 › Local technique");
  // Un poste ne se monte pas en baie : seules les destinations « local » lui sont proposées.
  await placement(page).getByLabel("Équipement", { exact: true }).selectOption({ label: "PC2 · PC" });
  await expect(placement(page)).toContainText("Ne se monte pas en baie : placez-le dans un local.");
  await expect(placement(page).getByLabel("Emplacement", { exact: true }).getByRole("option", { name: rack })).toHaveCount(0);

  const main = page.getByRole("main");
  await expect(main.getByRole("table", { name: "Élévation de la baie B1" }).getByRole("row", { name: /^U1 / })).toContainText("SW1 · S-24");
  await expect(main.getByRole("table", { name: "Élévation de la baie B1" }).getByRole("row", { name: /^U2 / })).toContainText("PP1 · PP-24");
  const cord = main.getByRole("row", { name: /SW1 ge1 ↔ PP1 p1 \(B1-12\)/ });
  await expect(cord).toContainText("2 m");
  await expect(main.getByRole("row", { name: /PP1 r1 ↔ PM1 r1/ })).toContainText("B1-12");
  await expect(main.getByRole("row", { name: /PP1 r1 ↔ PM1 r1/ })).toContainText("85 m");

  // Déplacer le symbole de PP1 en vue logique ne change pas la longueur de ses câbles.
  await views(page).getByRole("tab", { name: "Configuration", exact: true }).click();
  await page.getByRole("button", { name: "Sélectionner PP1" }).click();
  await views(page).getByRole("tab", { name: "Topologie", exact: true }).click();
  const canvas = page.getByRole("region", { name: "Topologie" });
  await canvas.focus();
  for (let step = 0; step < 6; step += 1) await canvas.press("Shift+ArrowDown");
  await views(page).getByRole("tab", { name: "Physique", exact: true }).click();
  await places(page).getByRole("button", { name: "Sélectionner baie B1" }).click();
  await expect(main.getByRole("row", { name: /SW1 ge1 ↔ PP1 p1 \(B1-12\)/ })).toContainText("2 m");
  await expect(main.getByRole("row", { name: /PP1 r1 ↔ PM1 r1/ })).toContainText("85 m");
  await page.screenshot({ path: "test-results/physical-1440.png" });
});
