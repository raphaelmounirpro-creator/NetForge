import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("l’atelier propose 14 thèmes, sépare les exports et retrouve un sujet dans la bibliothèque", async ({ page }) => {
  const duplicateKeys: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Encountered two children with the same key")) duplicateKeys.push(message.text());
  });
  await page.goto("/parcours");
  await page.getByRole("link", { name: "Ouvrir l’atelier", exact: true }).click();
  const theme = page.getByRole("combobox", { name: "Thème", exact: true });
  await expect(theme.getByRole("option")).toHaveCount(14);
  await theme.selectOption("dual");
  await page.getByRole("spinbutton", { name: "Graine", exact: true }).fill("42");
  await page.getByRole("button", { name: "Générer le sujet", exact: true }).click();
  await expect(page.getByRole("region", { name: "Sujet · Double pile IPv4 et IPv6", exact: true })).toContainText("Graine 42");
  const subject = page.getByRole("region", { name: "Sujet · Double pile IPv4 et IPv6", exact: true });
  await expect(subject.getByRole("img", { name: "Schéma de la topologie", exact: true })).toBeVisible();

  const [student] = await Promise.all([page.waitForEvent("download"), subject.getByRole("button", { name: "Sujet seul (PDF)", exact: true }).click()]);
  const [teacher] = await Promise.all([page.waitForEvent("download"), subject.getByRole("button", { name: "Version formateur (PDF)", exact: true }).click()]);
  expect(student.suggestedFilename()).toBe("netforge-dual-42-sujet.pdf");
  expect(teacher.suggestedFilename()).toBe("netforge-dual-42-corrige.pdf");
  const subjectText = await readFile(await student.path(), "latin1");
  const correctionText = await readFile(await teacher.path(), "latin1");
  expect(subjectText).toMatch(/^%PDF/);
  expect(subjectText).not.toContain("ipv6 unicast-routing");
  expect(correctionText).toContain("ipv6 unicast-routing");

  let library = page.getByRole("region", { name: "Bibliothèque locale", exact: true });
  await library.getByRole("button", { name: "Enregistrer le sujet", exact: true }).click();
  await expect(library.getByText("Sujet enregistré sur cet appareil.", { exact: true })).toBeVisible();
  await page.reload();
  library = page.getByRole("region", { name: "Bibliothèque locale", exact: true });
  await expect(library.getByText("Double pile IPv4 et IPv6 · Graine 42", { exact: true })).toBeVisible();
  await library.getByRole("button", { name: "Ouvrir", exact: true }).click();
  await expect(subject).toBeVisible();
  const [backup] = await Promise.all([page.waitForEvent("download"), library.getByRole("button", { name: "Exporter la bibliothèque (JSON)", exact: true }).click()]);
  await library.getByRole("button", { name: "Retirer de la bibliothèque", exact: true }).click();
  await expect(library.getByText("Aucun sujet enregistré.", { exact: true })).toBeVisible();
  await library.getByLabel("Importer une bibliothèque (JSON)", { exact: true }).setInputFiles(await backup.path());
  await expect(library.getByText("Double pile IPv4 et IPv6 · Graine 42", { exact: true })).toBeVisible();
  expect(duplicateKeys).toEqual([]);
});

test("un sujet VLSM ouvre un projet et un contrôle par le moteur", async ({ page }) => {
  await page.goto("/parcours/atelier");
  await page.evaluate(() => { localStorage.setItem("netforge.exercise.tried", "{}"); });
  await page.getByRole("button", { name: "Ouvrir et vérifier au laboratoire", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  const guide = page.getByRole("region", { name: "Guide de l'exercice", exact: true });
  await guide.getByRole("button", { name: "Vérifier la correction", exact: true }).click();
  await expect(guide).toContainText("Le moteur constate encore un problème");
  await page.reload();
  await expect(guide.getByRole("button", { name: "Vérifier la correction", exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("netforge.exercise.tried"))).toBe("{}");
});
