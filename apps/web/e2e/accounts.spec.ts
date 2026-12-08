import { expect, test } from "@playwright/test";
import { PASSWORD, activateMfa, confirm, freshPage, lastLink, register, signIn, uniqueEmail } from "./accountHelpers";

/*
 * Parcours de compte sur une pile réelle isolée : interface, API, PostgreSQL,
 * boîte de courrier locale (aucun courrier réellement envoyé).
 */
const NEW_PASSWORD = "une toute nouvelle phrase de passe";

test("une classe est accessible à l’élève invité, puis disparaît après son retrait", async ({ page, browser }) => {
  const ownerEmail = uniqueEmail();
  const studentEmail = uniqueEmail();
  const student = await freshPage(browser);
  try {
    await register(page, ownerEmail);
    await confirm(page, ownerEmail);
    await signIn(page, ownerEmail);
    await register(student, studentEmail);
    await confirm(student, studentEmail);
    await signIn(student, studentEmail);

    await page.goto("/classes");
    await expect(page.getByText("Activez la double authentification pour créer ou gérer une classe.", { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Créer la classe" })).toHaveCount(0);
    const backupCode = await activateMfa(page);
    await page.getByRole("button", { name: `Compte ${ownerEmail}` }).click();
    await page.getByRole("button", { name: "Se déconnecter", exact: true }).click();
    await expect(page).toHaveURL(/\/connexion$/);
    await page.getByLabel("Adresse e-mail").fill(ownerEmail);
    await page.getByLabel("Mot de passe", { exact: true }).fill(PASSWORD);
    await page.getByRole("tabpanel").getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page).toHaveURL(/\/connexion$/);
    await page.getByLabel("Code de l’application ou code de secours", { exact: true }).fill(backupCode);
    await page.getByRole("button", { name: "Vérifier le code", exact: true }).click();
    await expect(page).toHaveURL(/\/projets$/);

    await page.getByRole("button", { name: `Compte ${ownerEmail}` }).click();
    await page.getByRole("link", { name: "Classes", exact: true }).click();
    await page.getByLabel("Nom de la classe").fill("Télécom");
    await page.getByRole("button", { name: "Créer la classe" }).click();
    const classroom = page.getByRole("region", { name: "Télécom" });
    await classroom.getByLabel("Adresse e-mail de l’élève").fill(studentEmail);
    await classroom.getByRole("button", { name: "Ajouter l’élève" }).click();
    await expect(classroom.getByText(studentEmail, { exact: true })).toBeVisible();

    await student.goto("/classes");
    const learner = student.getByRole("button", { name: "Télécom · Élève" });
    await learner.click();
    const studentClass = student.getByRole("region", { name: "Télécom" });
    await expect(studentClass.getByText("Aucune évaluation attribuée.")).toBeVisible();
    await expect(studentClass.getByRole("button", { name: "Ajouter l’élève" })).toHaveCount(0);

    await classroom.getByRole("button", { name: `Retirer ${studentEmail} de la classe` }).click();
    await expect(classroom.getByText(studentEmail, { exact: true })).toHaveCount(0);
    await student.reload();
    await expect(student.getByRole("link", { name: "Sécurité du compte", exact: true })).toBeVisible();
    await expect(learner).toHaveCount(0);
  } finally {
    await student.close();
  }
});

test("partage privé entre deux comptes, téléchargement et révocation", async ({ page, browser }) => {
  const ownerEmail = uniqueEmail();
  const recipientEmail = uniqueEmail();
  const recipient = await freshPage(browser);
  try {
    await register(page, ownerEmail);
    await confirm(page, ownerEmail);
    await signIn(page, ownerEmail);
    await register(recipient, recipientEmail);
    await confirm(recipient, recipientEmail);
    await signIn(recipient, recipientEmail);

    await page.getByRole("button", { name: "Nouveau projet" }).first().click();
    const create = page.getByRole("dialog", { name: "Nouveau projet" });
    await create.getByLabel("Nom du projet").fill("Atelier partagé");
    await create.getByRole("button", { name: "Créer" }).click();
    await page.getByRole("link", { name: "Projets", exact: true }).click();
    await page.getByRole("button", { name: "Enregistrer une copie de Atelier partagé dans mon compte" }).click();
    const owned = page.getByRole("region", { name: "Projets de mon compte" });
    await owned.getByRole("row", { name: /Atelier partagé/ }).getByRole("button", { name: "Partager", exact: true }).click();
    const sharing = page.getByRole("dialog", { name: "Partager « Atelier partagé »" });
    await expect(sharing).toContainText("Ce projet est privé.");
    await sharing.getByLabel("Titre public").fill("Fiche de l’atelier");
    await sharing.getByRole("button", { name: "Publier la fiche", exact: true }).click();
    await expect(sharing).toContainText("Fiche visible dans la galerie publique.");
    await recipient.goto("/galerie");
    await expect(recipient.getByRole("heading", { name: "Fiche de l’atelier" })).toBeVisible();
    await sharing.getByRole("button", { name: "Retirer la fiche", exact: true }).click();
    await expect(sharing.getByRole("button", { name: "Publier la fiche", exact: true })).toBeEnabled();
    await recipient.reload();
    await expect(recipient.getByText("Aucune fiche publique.")).toBeVisible();
    await sharing.getByLabel("Adresse du destinataire").fill(recipientEmail);
    await sharing.getByRole("button", { name: "Accorder l’accès" }).click();
    await expect(sharing.getByRole("list")).toContainText(recipientEmail);

    await recipient.goto("/projets");
    const received = recipient.getByRole("region", { name: "Projets partagés avec moi" });
    await expect(received).toContainText("Atelier partagé");
    const downloadButton = received.getByRole("button", { name: "Télécharger une copie" });
    const [copy] = await Promise.all([recipient.waitForEvent("download"), downloadButton.click()]);
    expect(copy.suggestedFilename()).toBe("atelier-partage.nfg.json");
    await expect(received.getByRole("button", { name: "Ouvrir pour modifier" })).toHaveCount(0);
    await sharing.getByLabel("Adresse du destinataire").fill(recipientEmail);
    await sharing.getByRole("checkbox", { name: "Autoriser aussi la modification" }).check();
    await sharing.getByRole("button", { name: "Accorder l’accès" }).click();
    await expect(sharing.getByRole("list")).toContainText("Édition");
    await recipient.reload();
    await received.getByRole("button", { name: "Ouvrir pour modifier" }).click();
    await expect(recipient).toHaveURL(/\/laboratoire$/);
    await recipient.getByRole("region", { name: "Ajouter un équipement" }).getByRole("button", { name: /^PC / }).click();
    await expect(recipient.getByRole("status").filter({ hasText: "Enregistré dans le compte" })).toBeVisible();
    await recipient.getByRole("link", { name: "Projets", exact: true }).click();
    await expect(downloadButton).toBeVisible();
    await sharing.getByRole("button", { name: `Révoquer l’accès de ${recipientEmail}`, exact: true }).click();
    await expect(sharing).toContainText("Ce projet est privé.");
    await downloadButton.click();
    await expect(received.getByRole("alert")).toContainText("Projet introuvable");
    await recipient.reload();
    await expect(received).toContainText("Aucun projet reçu.");
  } finally {
    await recipient.close();
  }
});

test("inscription, validation par courrier, connexion, projet du compte relu depuis un autre navigateur", async ({ page, browser }) => {
  const email = uniqueEmail();
  await register(page, email);
  await expect(page.getByText("Si vous ne voyez pas l’e-mail de confirmation, vérifiez votre dossier Spam (courriers indésirables).", { exact: true })).toBeVisible();
  // Avant validation : aucune session, message explicite.
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(PASSWORD);
  await page.getByRole("tabpanel").getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("alert")).toContainText("Adresse e-mail non validée");

  await confirm(page, email);
  await signIn(page, email);

  // Projet de l'appareil, puis copie volontaire dans le compte.
  await page.getByRole("button", { name: "Nouveau projet" }).first().click();
  await page.getByRole("dialog", { name: "Nouveau projet" }).getByLabel("Nom du projet").fill("Atelier du compte");
  await page.getByRole("dialog", { name: "Nouveau projet" }).getByRole("button", { name: "Créer" }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("link", { name: "Projets" }).click();
  await page.getByRole("button", { name: "Enregistrer une copie de Atelier du compte dans mon compte" }).click();
  await expect(page.getByText("Copie de « Atelier du compte » enregistrée dans votre compte.")).toBeVisible();
  const accountTable = page.getByRole("region", { name: "Projets de mon compte" });
  await expect(accountTable.getByRole("rowheader", { name: "Atelier du compte" })).toBeVisible();

  // Ouverture et modification : enregistrement dans le compte (révision suivante côté serveur).
  await accountTable.getByRole("button", { name: "Ouvrir" }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("region", { name: "Ajouter un équipement" }).getByRole("button", { name: /^PC / }).click();
  await expect(page.getByRole("status").filter({ hasText: "Enregistré dans le compte" })).toBeVisible();

  // Autre navigateur, aucun stockage local : la donnée vient du serveur.
  const other = await freshPage(browser);
  await signIn(other, email);
  const otherTable = other.getByRole("region", { name: "Projets de mon compte" });
  await expect(otherTable.getByRole("row", { name: /Atelier du compte 1 0/ })).toBeVisible();
  await expect(other.getByRole("region", { name: "Projets de cet appareil" })).toContainText("Aucun projet");
  await other.close();
});

test("mot de passe oublié : nouveau mot de passe, sessions fermées, ancien mot de passe refusé", async ({ page, browser }) => {
  const email = uniqueEmail();
  await register(page, email);
  await confirm(page, email);
  await signIn(page, email);

  const visitor = await freshPage(browser);
  await visitor.goto("/connexion");
  await visitor.getByRole("link", { name: "Mot de passe oublié ?" }).click();
  await visitor.getByLabel("Adresse e-mail").fill(email);
  await visitor.getByRole("button", { name: "Envoyer le lien" }).click();
  await expect(visitor.getByRole("status")).toContainText("Si cette adresse correspond à un compte");
  await visitor.goto(await lastLink(email, "/reinitialiser-mot-de-passe"));
  await visitor.getByLabel("Nouveau mot de passe").fill(NEW_PASSWORD);
  await visitor.getByLabel("Confirmer le mot de passe").fill(NEW_PASSWORD);
  await visitor.getByRole("button", { name: "Enregistrer le nouveau mot de passe" }).click();
  await expect(visitor.getByRole("status")).toContainText("Mot de passe modifié");

  // L'ancienne session est révoquée côté serveur : au rechargement, plus de compte.
  await page.reload();
  await expect(page.getByRole("banner").getByRole("link", { name: "Se connecter" })).toBeVisible();
  await visitor.goto("/connexion");
  await visitor.getByLabel("Adresse e-mail").fill(email);
  await visitor.getByLabel("Mot de passe", { exact: true }).fill(PASSWORD);
  await visitor.getByRole("tabpanel").getByRole("button", { name: "Se connecter" }).click();
  await expect(visitor.getByRole("alert")).toContainText("Adresse e-mail ou mot de passe incorrect.");
  await signIn(visitor, email, NEW_PASSWORD);
  await visitor.close();
});

test("connexion à 360 px, entièrement au clavier, erreurs annoncées, accès invité", async ({ browser }) => {
  const page = await (await browser.newContext({ locale: "fr-FR", viewport: { width: 360, height: 780 } })).newPage();
  await page.goto("/connexion");
  await expect(page.getByRole("tab", { name: "Connexion" })).toHaveAttribute("aria-selected", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

  await page.getByLabel("Adresse e-mail").focus();
  await page.keyboard.type("inconnu@exemple.test");
  await page.keyboard.press("Tab");
  await page.keyboard.type("une phrase de passe inconnue");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Afficher le mot de passe" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Mot de passe", { exact: true })).toHaveAttribute("type", "text");
  await page.getByLabel("Mot de passe", { exact: true }).press("Enter");
  await expect(page.getByRole("alert")).toContainText("Adresse e-mail ou mot de passe incorrect.");
  // La saisie est conservée après l'erreur.
  await expect(page.getByLabel("Adresse e-mail")).toHaveValue("inconnu@exemple.test");

  await page.getByRole("link", { name: "Explorer sans compte" }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.close();
});

test("déconnexion : les projets du compte se ferment, ceux de l'appareil restent", async ({ page }) => {
  const email = uniqueEmail();
  await register(page, email);
  await confirm(page, email);
  await signIn(page, email);
  await page.getByRole("button", { name: "Nouveau projet" }).first().click();
  await page.getByRole("dialog", { name: "Nouveau projet" }).getByLabel("Nom du projet").fill("Projet local");
  await page.getByRole("dialog", { name: "Nouveau projet" }).getByRole("button", { name: "Créer" }).click();
  await page.getByRole("link", { name: "Projets" }).click();
  await page.getByRole("button", { name: "Enregistrer une copie de Projet local dans mon compte" }).click();
  await page.getByRole("region", { name: "Projets de mon compte" }).getByRole("button", { name: "Ouvrir" }).click();
  await expect(page.getByRole("navigation", { name: "Projets ouverts" })).toContainText("Projet local");

  await page.getByRole("button", { name: `Compte ${email}` }).click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("status")).toContainText("Vous êtes déconnecté.");
  await page.getByRole("link", { name: "Laboratoire", exact: true }).click();
  // Il reste un seul onglet « Projet local » : celui de l'appareil (la copie du compte est fermée).
  await expect(page.getByRole("navigation", { name: "Projets ouverts" }).getByRole("button", { name: "Projet local", exact: true })).toHaveCount(1);
  await page.getByRole("link", { name: "Projets" }).click();
  await expect(page.getByRole("region", { name: "Projets de mon compte" })).toHaveCount(0);
  await expect(page.getByRole("rowheader", { name: "Projet local" })).toBeVisible();
});
