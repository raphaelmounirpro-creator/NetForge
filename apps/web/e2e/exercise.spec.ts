import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

test("le parcours propose le PDF des réseaux d’accès", async ({ page }) => {
  await page.goto("/parcours");
  const section = page.getByRole("region", { name: "Schémas des réseaux d’accès" });
  const link = section.getByRole("link", { name: "Télécharger les trois schémas (PDF)" });
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  expect(download.suggestedFilename()).toBe("Schemas-NetForge-Raphaël-Mounir-2026-11-27.pdf");
  expect(await download.failure()).toBeNull();
  const actual = await readFile(await download.path());
  const expected = await readFile(new URL("../public/parcours/schemas-acces-hfc-xdsl-ftth.pdf", import.meta.url));
  expect(actual.equals(expected)).toBe(true);
});

const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });

async function openExercise(page: Page, title: string) {
  await page.goto("/parcours");
  await page.getByRole("article", { name: title, exact: true }).getByRole("button", { name: "Commencer l'exercice", exact: true }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);
  return page.getByRole("region", { name: "Guide de l'exercice", exact: true });
}

async function runConsole(page: Page, device: string, lines: string[]) {
  const dock = page.getByRole("region", { name: "Résultats de la simulation", exact: true });
  await dock.getByRole("tab", { name: "Console", exact: true }).click();
  await dock.getByLabel("Équipement", { exact: true }).selectOption({ label: device });
  const command = dock.getByRole("textbox");
  for (const line of lines) {
    await command.fill(line);
    await command.press("Enter");
  }
}

test("les trois leçons Cisco s’ouvrent et la passerelle se répare dans la console", async ({ page }) => {
  for (const title of ["Relier un VLAN au routeur", "Router entre deux réseaux"]) {
    const guide = await openExercise(page, title);
    await expect(guide).toContainText("Étape 1 sur 6 : Observer la panne");
  }
  const guide = await openExercise(page, "Activer une passerelle");
  const ping = async () => {
    await actions(page).getByLabel("Destination (adresse ou nom)").fill("192.168.10.1");
    await actions(page).getByLabel("Nombre d'échos").fill("1");
    await actions(page).getByRole("button", { name: "Lancer le ping", exact: true }).click();
    await bar(page).getByRole("button", { name: "Terminer les échanges", exact: true }).click();
  };
  const verify = guide.getByRole("button", { name: "Vérifier", exact: true });
  await ping();
  await verify.click();
  await guide.getByLabel("L’adresse du port relié au switch.", { exact: true }).check();
  await guide.getByRole("button", { name: "Valider", exact: true }).click();
  await guide.getByLabel("Votre réponse").fill("192.168.10.0/24");
  await guide.getByRole("button", { name: "Valider", exact: true }).click();
  await runConsole(page, "R1", ["configure terminal", "interface ge0", "address 192.168.10.1/24", "end"]);
  await guide.getByRole("button", { name: "Vérifier la correction", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration", exact: true }).click();
  await ping();
  await verify.click();
  await guide.getByRole("button", { name: "Terminer l'exercice", exact: true }).click();
  await expect(guide).toContainText("Exercice terminé : 100 / 100 points.");
});

test("le TP invités vérifie le pare-feu et le chemin IPv6 et décompte les indices", async ({ page }) => {
  const guide = await openExercise(page, "TP commun · Wi-Fi invités isolé du LAN");
  const check = guide.getByRole("button", { name: "Vérifier la correction", exact: true });
  const hint = guide.getByRole("button", { name: "Afficher un indice (−5 points)", exact: true });
  await expect(guide.getByText(/^Indice [12] :/)).toHaveCount(0);
  await hint.click();
  await expect(guide).toContainText("Indice 1 :");
  await expect(guide.getByText(/^Indice 2 :/)).toHaveCount(0);
  await hint.click();
  await expect(guide).toContainText("Indice 2 :");
  await check.click();
  await expect(guide).toContainText("Le moteur constate encore un problème");
  await runConsole(page, "INVITE", ["configure terminal", "ipv6 route ::/0 2001:db8:30::1", "end"]);
  await check.click();
  await expect(guide).toContainText("Le moteur constate encore un problème");
  await runConsole(page, "MX1", ["configure terminal", "policy 10 from guest to lan src all dst all service ALL action deny log", "end"]);
  await check.click();
  await guide.getByRole("button", { name: "Terminer l'exercice", exact: true }).click();
  await expect(guide).toContainText("Exercice terminé : 90 / 100 points.");
});

test("la variante invités demande les trois corrections du SSID, du trunk et de la politique", async ({ page }) => {
  const guide = await openExercise(page, "TP commun · Trois pannes sur le réseau invités");
  const check = guide.getByRole("button", { name: "Vérifier la correction", exact: true });
  await check.click();
  await expect(guide).toContainText("Le moteur constate encore un problème");
  await runConsole(page, "CLOUD", ["configure", "ssid Atelier Invites wpa2 atelier-invites vlan 30", "end"]);
  await check.click();
  await expect(guide).toContainText("Le moteur constate encore un problème");
  await runConsole(page, "CLOUD", ["configure", "cloud-port NFS-0000-0002 ge24 trunk allowed 10,30", "end"]);
  await check.click();
  await expect(guide).toContainText("Le moteur constate encore un problème");
  await runConsole(page, "MX1", ["configure", "policy 10 from guest to lan src all dst all service ALL action deny log", "end"]);
  await check.click();
  await guide.getByRole("button", { name: "Terminer l'exercice", exact: true }).click();
  await expect(guide).toContainText("Exercice terminé : 100 / 100 points.");
});

async function pingPc2(page: Page): Promise<void> {
  await actions(page).getByLabel("Destination (adresse ou nom)").fill("10.0.2.10");
  await actions(page).getByLabel("Nombre d'échos").fill("1");
  await actions(page).getByRole("button", { name: "Lancer le ping" }).click();
  await bar(page).getByRole("button", { name: "Terminer les échanges" }).click();
  await expect(bar(page)).toContainText("Tous les échanges en cours sont calculés");
}

test("exercice guidé « Le retour manquant » : du symptôme à l'explication", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/parcours");
  await expect(page.getByRole("heading", { name: "Le retour manquant" })).toBeVisible();
  await page.getByRole("article", { name: "Le retour manquant" }).getByRole("button", { name: "Commencer l'exercice" }).click();
  await expect(page).toHaveURL(/\/laboratoire$/);

  const guide = page.getByRole("region", { name: "Guide de l'exercice" });
  const verify = guide.getByRole("button", { name: "Vérifier", exact: true });
  const validate = guide.getByRole("button", { name: "Valider" });
  await expect(guide).toContainText("Étape 1 sur 6 : Observer le symptôme");
  await expect(guide).toContainText("Score : 0 / 100");

  // 1. Observer : la vérification exige un ping réellement calculé par le moteur.
  await verify.click();
  await expect(guide).toContainText("Pas encore constaté");
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();
  await pingPc2(page);
  await verify.click();
  await expect(guide).toContainText("Étape 2 sur 6 : Formuler une hypothèse");

  // 2. Hypothèse : une mauvaise réponse est expliquée, la bonne rapporte moins après un essai.
  await guide.getByLabel("Le câble entre R1 et R2 est coupé.").check();
  await validate.click();
  await expect(guide).toContainText("Pas tout à fait : La demande d'écho a traversé R1 puis R2");
  await guide.getByLabel("R2 ne sait pas joindre le réseau de PC1 : la réponse ne peut pas revenir.").check();
  await validate.click();
  await expect(guide).toContainText("Bonne réponse (+15 points)");
  await expect(guide).toContainText("Étape 3 sur 6 : Mesurer");

  // 3. Mesurer : toute notation du bon réseau est acceptée.
  await guide.getByLabel("Votre réponse").fill("10.0.2.0/24");
  await validate.click();
  await expect(guide).toContainText("Pas tout à fait");
  await guide.getByLabel("Votre réponse").fill("10.0.1.0 255.255.255.0");
  await validate.click();
  await expect(guide).toContainText("Étape 4 sur 6 : Corriger");

  // 4. Corriger : vérification comportementale par le moteur, correction faite à la console.
  await guide.getByRole("button", { name: "Vérifier la correction" }).click();
  await expect(guide).toContainText("Le moteur constate encore un problème");
  await expect(guide).toContainText("ping de PC1 vers 10.0.2.10 : 0/2 réponse(s)");
  await page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name: "Console" }).click();
  const dock = page.getByRole("region", { name: "Résultats de la simulation" });
  await dock.getByLabel("Équipement").selectOption({ label: "R2" });
  for (const line of ["configure", "route add 0.0.0.0/0 via 10.0.12.1", "end"]) {
    await dock.getByRole("textbox").fill(line);
    await dock.getByRole("textbox").press("Enter");
  }
  await guide.getByRole("button", { name: "Vérifier la correction" }).click();
  await expect(guide).toContainText("Correction validée par le moteur (+30 points)");

  // 5. Retester : il faut réinitialiser la simulation pour qu'elle tienne compte de la correction.
  await verify.click();
  await expect(guide).toContainText("réinitialisez la simulation après la correction");
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await pingPc2(page);
  await guide.getByRole("button", { name: "Afficher un indice (−5 points)" }).click();
  await expect(guide).toContainText("Indice 1 :");
  await verify.click();
  await expect(guide).toContainText("Étape 6 sur 6 : À retenir");

  // 6. Explication, score final : 10 + 15 + 20 + 30 + 10 − 5 (indice).
  await guide.getByRole("button", { name: "Terminer l'exercice" }).click();
  await expect(guide).toContainText("Exercice terminé : 80 / 100 points.");

  // La progression est conservée après rechargement.
  await page.reload();
  await expect(page.getByRole("region", { name: "Guide de l'exercice" })).toContainText("Score : 80 / 100");
});
