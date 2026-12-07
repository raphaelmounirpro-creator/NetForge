import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("lire un cours, vérifier les réponses, retrouver sa progression et lancer le laboratoire", async ({ page }) => {
  await page.goto("/parcours");
  const courses = page.getByRole("region", { name: "Cours", exact: true });
  await expect(courses.getByRole("link")).toHaveCount(14);
  await courses.getByRole("link", { name: "1. Suivre le trajet d’un échange réseau", exact: true }).click();
  await expect(page).toHaveURL(/\/parcours\/cours\/reseau-bases$/);
  await expect(page.getByRole("heading", { name: "Théorie", exact: true })).toBeVisible();

  const questions = page.getByRole("region", { name: "Questions corrigées", exact: true });
  await questions.getByRole("radio", { name: "Changer le câble", exact: true }).check();
  await questions.getByRole("button", { name: "Vérifier la réponse", exact: true }).nth(0).click();
  await expect(questions.getByText("Réponse à revoir.", { exact: true })).toBeVisible();
  await expect(questions.getByText("La différence observée concerne la résolution du nom", { exact: false })).toBeVisible();
  await page.reload();
  await expect(questions.getByRole("radio", { name: "Changer le câble", exact: true })).toBeChecked();

  for (const [index, label] of ["Examiner la résolution DNS", "La connectivité ICMP fonctionne, HTTPS reste à vérifier", "Un routeur"].entries()) {
    await questions.getByRole("radio", { name: label, exact: true }).check();
    await questions.getByRole("button", { name: "Vérifier la réponse", exact: true }).nth(index).click();
  }
  await expect(questions.getByText("Bonne réponse.", { exact: true })).toHaveCount(3);

  await questions.getByRole("button", { name: "Essayer une variante", exact: true }).click();
  const variant = page.getByRole("heading", { name: /^Variante [1-4]$/ });
  await expect(variant).toBeVisible();
  const previous = await variant.innerText();
  await page.getByRole("button", { name: "Changer de variante", exact: true }).click();
  await expect(variant).not.toHaveText(previous);
  await page.getByRole("button", { name: "Revenir aux questions du cours", exact: true }).click();
  await expect(questions.getByText("Bonne réponse.", { exact: true })).toHaveCount(3);

  await page.getByRole("link", { name: "Retour aux parcours", exact: true }).click();
  await expect(courses.getByText("Terminé", { exact: true })).toBeVisible();
  await courses.getByRole("link", { name: "1. Suivre le trajet d’un échange réseau", exact: true }).click();
  await page.getByRole("button", { name: "Commencer l'exercice", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  await expect(page.getByRole("region", { name: "Guide de l'exercice" })).toBeVisible();
});

test("les cinq introductions présentent leurs énoncés et lancent les diagnostics RJ45 et FTTH", async ({ page }) => {
  for (const id of ["rj45", "poe", "fibre-ftth", "camera-ip", "alarme-acces"]) {
    await page.goto(`/parcours/cours/${id}`);
    const professionalCase = page.getByRole("region", { name: /^Cas pratique ·/ });
    await expect(professionalCase.getByText(/^Cas fictif/).first()).toBeVisible();
    await expect(professionalCase.getByRole("heading", { name: "Mesures et contrôles à effectuer", exact: true })).toBeVisible();
    await expect(professionalCase.getByText("Réponse attendue", { exact: true })).toHaveCount(0);
  }
  await page.goto("/parcours/cours/rj45");
  await page.getByRole("button", { name: "Ouvrir le cas au laboratoire", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  await expect(page.getByRole("tab", { name: "Configuration", exact: true })).toHaveAttribute("aria-selected", "true");

  await page.goto("/parcours/cours/fibre-ftth");
  await page.getByRole("button", { name: "Ouvrir le cas au laboratoire", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  await expect(page.getByRole("tab", { name: "Optique", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("region", { name: "Guide de l'exercice", exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Pannes", exact: true })).toHaveCount(0);
});

test("le cours sur le stockage fournit le cours PDF et la fiche synthèse", async ({ page }) => {
  await page.goto("/parcours/cours/stockage-das-nas-san");
  await expect(page.getByRole("heading", { name: "Serveurs de stockage · DAS, NAS et SAN", exact: true })).toBeVisible();
  for (const [label, name] of [
    ["Cours DAS, NAS et SAN (PDF)", "Serveurs_stockage_DAS_NAS_SAN.pdf"],
    ["Fiche synthèse DAS, NAS et SAN (PDF)", "Fiche_simplifiee_stockage_Canva.pdf"],
  ]) {
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: label, exact: true }).click()]);
    expect(download.suggestedFilename()).toBe(name);
    expect((await readFile(await download.path())).subarray(0, 5).toString()).toBe("%PDF-");
  }
});

test("ouvrir un projet modèle depuis le cours sur DHCP et DNS", async ({ page }) => {
  await page.goto("/parcours/cours/services-ip");
  await page.getByRole("button", { name: "Ouvrir le projet modèle", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  await expect(page.getByRole("tab", { name: "Simulation", exact: true })).toHaveAttribute("aria-selected", "true");
});
