import { expect, test } from "@playwright/test";
import { connectSelectedTo, createProject, propertiesPanel, selectDevice } from "./helpers";

test("PoE quatre paires : un port Campus de 60 W alimente une classe 6 et refuse une classe 8", async ({ page }) => {
  await createProject(page, "Classes PoE");
  await page.getByRole("button", { name: /^Switch Campus compact 8UXG-2X / }).click();
  await page.getByRole("button", { name: /^Poste de test PoE · classe 6 / }).click();
  await page.getByRole("button", { name: /^Poste de test PoE · classe 8 / }).click();
  await selectDevice(page, "PD1");
  await connectSelectedTo(page, "SW1 · ge1");
  await selectDevice(page, "PD2");
  await connectSelectedTo(page, "SW1 · ge2");
  await propertiesPanel(page).getByRole("tab", { name: "Général", exact: true }).click();
  await expect(propertiesPanel(page)).toContainText("PoE classe 8 (90 W réservés à la source)");

  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  const runtime = page.getByRole("complementary", { name: "État d'exécution" });
  const poe = runtime.getByRole("region", { name: "PoE", exact: true });
  await runtime.getByLabel("Équipement inspecté").selectOption({ label: "SW1" });
  await expect(poe).toContainText("Budget 240 W · 60 W réservés");
  await runtime.getByLabel("Équipement inspecté").selectOption({ label: "PD1" });
  await expect(poe).toContainText("Alimenté par SW1 ge1 (60 W)");
  await runtime.getByLabel("Équipement inspecté").selectOption({ label: "PD2" });
  await expect(poe).toContainText("le port ge2 de SW1 ne peut pas fournir les 90 W demandés");
});

test("PoE du compact 8PT : l’entrée montante augmente le budget qui retombe après coupure", async ({ page }) => {
  await createProject(page, "Entrée PoE du compact");
  await page.getByRole("button", { name: /^Switch Campus compact 8PT-2G / }).click();
  await page.getByRole("button", { name: /^Source de test PoE / }).click();
  await selectDevice(page, "PSE1");
  await connectSelectedTo(page, "SW1 · up1");
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  const runtime = page.getByRole("complementary", { name: "État d'exécution" });
  const poe = runtime.getByRole("region", { name: "PoE", exact: true });
  await runtime.getByLabel("Équipement inspecté").selectOption({ label: "SW1" });
  await expect(poe).toContainText("Budget 119 W · 0 W réservés");
  await expect(poe).toContainText("up1 · entrée PoE");
  await expect(poe).toContainText("PSE1 ge1 · 90 W réservés à la source");
  const link = page.getByRole("complementary", { name: "Actions de simulation" })
    .getByRole("button", { name: /^Couper le câble (SW1 up1 ↔ PSE1 ge1|PSE1 ge1 ↔ SW1 up1)$/ });
  await link.click();
  await expect(poe).toContainText("Budget 59,5 W · 0 W réservés");
});
