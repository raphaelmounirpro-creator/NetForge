import { expect, test } from "@playwright/test";

test("lire un cours, vérifier les réponses, retrouver sa progression et lancer le laboratoire", async ({ page }) => {
  await page.goto("/parcours");
  const courses = page.getByRole("region", { name: "Cours", exact: true });
  await expect(courses.getByRole("link")).toHaveCount(13);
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

test("ouvrir un projet modèle depuis le cours sur DHCP et DNS", async ({ page }) => {
  await page.goto("/parcours/cours/services-ip");
  await page.getByRole("button", { name: "Ouvrir le projet modèle", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  await expect(page.getByRole("tab", { name: "Simulation", exact: true })).toHaveAttribute("aria-selected", "true");
});
