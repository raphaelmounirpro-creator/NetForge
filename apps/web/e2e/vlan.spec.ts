import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import vlanFixture from "./fixtures/vlan.nfg.json" with { type: "json" };
import { propertiesPanel, selectDevice } from "./helpers";

/*
 * VLAN (phase 7, tranche 1) : routage inter-VLAN par sous-interfaces,
 * étiquette 802.1Q dans l'inspecteur, port de switch reconfiguré par le
 * formulaire et vérifié à la console, effet sur la simulation.
 */
const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const actions = (page: Page) => page.getByRole("complementary", { name: "Actions de simulation" });
const bar = (page: Page) => page.getByRole("toolbar", { name: "Commandes de la simulation" });
const journal = (page: Page) => page.getByRole("list", { name: "Journal des décisions du moteur" });
const side = (page: Page) => page.getByRole("complementary", { name: "État d'exécution" });
const dockTab = (page: Page, name: string) => page.getByRole("tablist", { name: "Résultats de la simulation" }).getByRole("tab", { name });
const pings = (page: Page) => page.getByRole("region", { name: "Résultats de la simulation" });

test("une politique VLAN centralisée configure deux switches et refuse une cible inconnue sans effet", async ({ page }) => {
  const project = {
    ...vlanFixture,
    configurations: {
      ...vlanFixture.configurations,
      pc4: {
        ...vlanFixture.configurations.pc4,
        interfaces: { eth0: { ipv4: { address: "192.168.20.14", prefixLength: 24 }, dhcp: false } },
      },
    },
  };
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles({
    name: "politique-vlan.nfg.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await expect(page).toHaveURL(/\/laboratoire$/);
  const policy = {
    operation: "vlan-policy",
    targets: [{ deviceId: "sw1", portId: "ge24" }, { deviceId: "sw2", portId: "ge24" }],
    switchport: { mode: "trunk", nativeVlan: 1, allowedVlans: [20] },
  };
  const batch = page.getByRole("region", { name: "Configuration par lot", exact: true });
  async function apply(value: typeof policy) {
    await page.getByRole("tab", { name: "Configuration", exact: true }).click();
    await batch.getByLabel("Lot JSON", { exact: true }).fill(JSON.stringify({ version: 1, changes: [value] }));
    await batch.getByRole("button", { name: "Appliquer le lot", exact: true }).click();
  }

  await apply({ ...policy, targets: [{ deviceId: "sw1", portId: "ge24" }, { deviceId: "sw2", portId: "absent" }] });
  await expect(batch.getByRole("alert")).toContainText("Le changement 2 a été refusé");
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await dockTab(page, "Pings").click();
  await ping(page, "192.168.10.13");
  await expect(pings(page)).toContainText("1 reçu(s), 0 perdu(s)");
  await apply(policy);
  await expect(batch.getByRole("status")).toContainText("Changements traités : 2");

  await page.getByRole("tab", { name: "Topologie", exact: true }).click();
  const panel = propertiesPanel(page);
  for (const name of ["SW1", "SW2"]) {
    await selectDevice(page, name);
    await panel.getByRole("tab", { name: "Interfaces", exact: true }).click();
    await expect(panel.getByRole("group", { name: "Port ge24", exact: true }).getByLabel("VLAN autorisés", { exact: true })).toHaveValue("20");
  }
  await page.getByRole("tab", { name: "Simulation", exact: true }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration", exact: true }).click();
  await dockTab(page, "Pings").click();
  await actions(page).getByLabel("Depuis", { exact: true }).selectOption("pc1");
  await ping(page, "192.168.10.13");
  await expect(pings(page)).toContainText("0 reçu(s), 1 perdu(s)");
  await actions(page).getByLabel("Depuis", { exact: true }).selectOption("pc2");
  await ping(page, "192.168.20.14");
  await expect(pings(page)).toContainText("1 reçu(s), 0 perdu(s)");
});

test("la limite MAC réglée au formulaire peut être retirée à la console", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture("vlan.nfg.json"));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await selectDevice(page, "SW2");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Interfaces" }).click();
  const port = panel.getByRole("group", { name: "Port ge24", exact: true });
  const limit = port.getByRole("textbox", { name: "Limite d’adresses MAC" });
  await limit.fill("65");
  await port.getByRole("button", { name: "Fixer la limite MAC" }).click();
  await expect(port).toContainText("doit être un entier entre 1 et 64");
  await limit.fill("1");
  await port.getByRole("button", { name: "Fixer la limite MAC" }).click();
  await page.getByRole("tab", { name: "Simulation" }).click();
  await dockTab(page, "Console").click();
  const dock = pings(page);
  await dock.getByLabel("Équipement").selectOption({ label: "SW2" });
  const input = dock.getByRole("textbox");
  for (const command of ["configure", "interface ge24", "mac-limit off", "end"]) {
    await input.fill(command);
    await input.press("Enter");
  }
  await page.getByRole("tab", { name: "Topologie" }).click();
  await expect(limit).toHaveValue("");
});

test("les modèles Campus fixes et compacts sont disponibles dans la palette du laboratoire", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture("vlan.nfg.json"));
  await expect(page).toHaveURL(/\/laboratoire$/);
  for (const name of [
    "24T-4G 24 ports gigabit et 4 emplacements SFP à 1 Gb/s",
    "48T-4G 48 ports gigabit et 4 emplacements SFP à 1 Gb/s",
    "24P-4G 24 ports gigabit, 4 emplacements SFP à 1 Gb/s et budget PoE simulé de 370 W",
    "48P-4G 48 ports gigabit, 4 emplacements SFP à 1 Gb/s et budget PoE simulé de 740 W",
    "48PL-4G 48 ports gigabit, 4 emplacements SFP à 1 Gb/s et budget PoE simulé de 370 W",
    "48PL-4X 48 ports gigabit, 4 emplacements SFP/SFP+ et budget PoE simulé de 370 W",
    "24PXG-4X 16 ports gigabit, 8 ports multigigabit jusqu’à 10 Gb/s, 4 emplacements SFP/SFP+ et budget PoE simulé de 370 W",
    "48PXG-4X 36 ports gigabit, 12 ports multigigabit jusqu’à 10 Gb/s, 4 emplacements SFP/SFP+ et budget PoE simulé de 740 W",
    "24PXG-2Y 16 ports gigabit, 8 ports multigigabit, 2 emplacements SFP28 jusqu’à 25 Gb/s et budget PoE simulé de 370 W",
    "48PXG-2Y 40 ports gigabit, 8 ports multigigabit, 2 emplacements SFP28 jusqu’à 25 Gb/s et budget PoE simulé de 740 W",
    "24T-4X 24 ports gigabit et 4 emplacements SFP/SFP+",
    "48T-4X 48 ports gigabit et 4 emplacements SFP/SFP+",
    "24P-4X 24 ports gigabit, 4 emplacements SFP/SFP+ et budget PoE simulé de 370 W",
    "48P-4X 48 ports gigabit, 4 emplacements SFP/SFP+ et budget PoE simulé de 740 W",
  ]) {
    await expect(page.getByRole("button", { name: `Switch Campus fixe ${name}`, exact: true })).toBeVisible();
  }
  for (const name of [
    "8P-2X2G 8 ports gigabit PoE+, 2 liaisons montantes RJ45 gigabit, 2 emplacements SFP/SFP+ et budget PoE simulé de 240 W",
    "12P-2X2G 12 ports gigabit PoE+, 2 liaisons montantes RJ45 gigabit, 2 emplacements SFP/SFP+ et budget PoE simulé de 240 W",
    "8P-2XGH 8 ports gigabit PoE+, 2 liaisons montantes RJ45 gigabit, 2 emplacements SFP/SFP+ et budget PoE simulé de 240 W",
    "12P-2XGH 12 ports gigabit PoE+, 2 liaisons montantes RJ45 gigabit, 2 emplacements SFP/SFP+ et budget PoE simulé de 240 W",
    "12T-2X2G 12 ports et 3 liaisons montantes gigabit, 2 emplacements SFP/SFP+ et alimentation externe dans la simulation",
    "8UXG-2X 4 ports gigabit, 4 ports jusqu’à 10 Gb/s, 2 emplacements SFP/SFP+, 60 W PoE par port et 240 W partagés",
    "8UXG-2XH 4 ports gigabit, 4 ports jusqu’à 10 Gb/s, 2 emplacements SFP/SFP+, 60 W PoE par port et 240 W partagés",
    "8PT-2G 8 ports gigabit PoE+, 2 liaisons montantes à entrée PoE et adaptateur externe configurable",
  ]) {
    await expect(page.getByRole("button", { name: `Switch Campus compact ${name}`, exact: true })).toBeVisible();
  }
});

async function ping(page: Page, destination: string): Promise<void> {
  await actions(page).getByLabel("Destination (adresse ou nom)").fill(destination);
  await actions(page).getByLabel("Nombre d'échos").fill("1");
  await actions(page).getByRole("button", { name: "Lancer le ping" }).click();
  await bar(page).getByRole("button", { name: "Terminer les échanges" }).click();
  await expect(bar(page)).toContainText("Tous les échanges en cours sont calculés");
}

test("Supervision : état du lien, trames du VLAN et exports JSON et PCAP", async ({ page }, testInfo) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture("vlan.nfg.json"));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation" }).click();
  await ping(page, "192.168.10.13");
  await dockTab(page, "Supervision").click();
  await pings(page).getByLabel("Lien à observer").selectOption("l5");
  await expect(pings(page).getByText("Lien actif", { exact: true })).toBeVisible();
  await expect(pings(page).getByText(/Débit établi :/)).toBeVisible();
  await expect(pings(page).getByText(/Débit moyen observé/)).toBeVisible();
  await pings(page).getByText(/^Flux Ethernet/).click();
  await expect(pings(page).getByRole("list", { name: "Flux Ethernet" })).toContainText("VLAN 10");
  await expect(pings(page).getByRole("list", { name: "Trames capturées" }).getByRole("listitem").first()).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await pings(page).getByRole("button", { name: "Exporter la capture JSON" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("capture-netforge.json");
  const json: unknown = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(json).toMatchObject({
    format: "netforge-link-capture",
    version: 1,
    timeUnit: "ns",
    linkId: "l5",
    up: true,
    frames: expect.arrayContaining([expect.objectContaining({ code: "eth.transmit", params: expect.objectContaining({ linkId: "l5", vlan: 10 }) })]),
  });
  const pcapPromise = page.waitForEvent("download");
  await pings(page).getByRole("button", { name: "Exporter la capture PCAP" }).click();
  const pcap = await pcapPromise;
  expect(pcap.suggestedFilename()).toBe("capture-netforge.pcap");
  const path = testInfo.outputPath("capture-netforge.pcap");
  await pcap.saveAs(path);
  const bytes = await readFile(path);
  expect(bytes.readUInt32LE(0)).toBe(0xa1b23c4d);
  expect(bytes.readUInt32LE(20)).toBe(1);
  const etherTypes = [];
  for (let cursor = 24; cursor < bytes.length;) {
    const size = bytes.readUInt32LE(cursor + 8);
    const frame = cursor + 16;
    expect(size).toBeGreaterThanOrEqual(60);
    expect(bytes.readUInt16BE(frame + 12)).toBe(0x8100);
    expect(bytes.readUInt16BE(frame + 14)).toBe(10);
    etherTypes.push(bytes.readUInt16BE(frame + 16));
    cursor = frame + size;
  }
  expect(etherTypes).toEqual([0x0806, 0x0806, 0x0800, 0x0800]);
});

test("Calculateurs : préfixes IPv4 et IPv6, VLSM, bases, inventaire et bilan optique", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture("vlan.nfg.json"));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation" }).click();
  await dockTab(page, "Calculateurs").click();
  const dock = pings(page);
  const tool = dock.getByLabel("Calculateur", { exact: true });
  const calculate = dock.getByRole("button", { name: "Calculer", exact: true });
  await calculate.click();
  await expect(dock.getByText("192.168.10.0/24", { exact: true })).toBeVisible();
  await tool.selectOption("ipv6");
  await calculate.click();
  await expect(dock.getByText("2001:db8:1::/64", { exact: true })).toBeVisible();
  await tool.selectOption("vlsm");
  await calculate.click();
  await expect(dock.getByRole("cell", { name: "192.168.10.192/27", exact: true })).toBeVisible();
  await tool.selectOption("integer");
  await calculate.click();
  await expect(dock.getByText("0b11111111", { exact: true })).toBeVisible();
  await tool.selectOption("ipam");
  await dock.getByRole("searchbox").fill("PC3");
  await expect(dock.getByRole("cell", { name: "192.168.10.13/24", exact: true })).toBeVisible();
  await expect(dock.getByRole("cell", { name: "PC2", exact: true })).toHaveCount(0);
  await tool.selectOption("optics");
  await calculate.click();
  await expect(dock.getByText("23,3", { exact: true })).toBeVisible();
  await expect(dock.getByText("1,7", { exact: true })).toBeVisible();
});

test("Campus : retrait d’un VLAN sur le trunk, diagnostic et rétablissement à la console", async ({ page }) => {
  const project = {
    ...vlanFixture,
    configurations: {
      ...vlanFixture.configurations,
      pc4: {
        ...vlanFixture.configurations.pc4,
        interfaces: { eth0: { ipv4: { address: "192.168.20.14", prefixLength: 24 }, dhcp: false } },
      },
    },
    topology: {
      ...vlanFixture.topology,
      devices: vlanFixture.topology.devices.map((device) => {
        if (device.id === "sw1") return { ...device, model: "CAMPUS-24T-4X" };
        if (device.id === "sw2") return { ...device, model: "CAMPUS-48P-4X" };
        return device;
      }),
    },
  };
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles({
    name: "campus-vlan.nfg.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation" }).click();
  await dockTab(page, "Pings").click();
  await ping(page, "192.168.10.13");
  await expect(pings(page).getByText("✓ 1 envoyé(s), 1 reçu(s), 0 perdu(s) (0 % de perte)")).toBeVisible();

  await page.getByRole("tab", { name: "Topologie" }).click();
  await selectDevice(page, "SW2");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Interfaces" }).click();
  const port = panel.getByRole("group", { name: "Port ge24", exact: true });
  const allowed = port.getByLabel("VLAN autorisés", { exact: true });
  await expect(allowed).toHaveValue("10,20");
  await allowed.fill("20");
  await port.getByRole("button", { name: "Appliquer" }).click();

  await page.getByRole("tab", { name: "Simulation" }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await dockTab(page, "Console").click();
  const dock = pings(page);
  await dock.getByLabel("Équipement").selectOption({ label: "SW2" });
  const consoleInput = dock.getByRole("textbox");
  await consoleInput.fill("show vlans");
  await consoleInput.press("Enter");
  await expect(dock.getByRole("log")).toContainText(/ge24\s+1\s+20\b/);

  await ping(page, "192.168.10.13");
  await dockTab(page, "Pings").click();
  await expect(pings(page).getByText("✕ 1 envoyé(s), 0 reçu(s), 1 perdu(s) (100 % de perte)")).toBeVisible();
  await dockTab(page, "Journal").click();
  await expect(journal(page).getByRole("button", {
    name: /SW2 refuse sur ge24 une trame du VLAN 10 : ce VLAN n'est pas autorisé sur ce trunk/,
  }).first()).toBeVisible();
  await dockTab(page, "Supervision").click();
  await pings(page).getByLabel("Lien à observer").selectOption("l5");
  await pings(page).getByText(/^Alertes du lien/).click();
  await expect(pings(page).getByRole("list", { name: "Alertes du lien" })).toContainText(/le VID 10.*du port ge24.*Trame refusée/);
  await dockTab(page, "Diagnostic défensif").click();
  const report = page.getByRole("region", { name: "Diagnostic défensif", exact: true });
  await expect(report.getByRole("list")).toContainText(/le VID 10.*du port ge24.*Trame refusée/);
  const [diagnostic] = await Promise.all([
    page.waitForEvent("download"),
    report.getByRole("button", { name: "Exporter le diagnostic en JSON" }).click(),
  ]);
  const diagnosticPath = await diagnostic.path();
  expect(await readFile(diagnosticPath, "utf8")).toContain('"code": "vlan.not-allowed"');
  await report.getByText("Comparer les protections sur des états prédéfinis", { exact: true }).click();
  await expect(report.getByRole("status")).toContainText("Bloqué");
  await report.getByRole("checkbox", { name: "Protection activée" }).uncheck();
  await expect(report.getByRole("status")).toContainText("Observé");

  await actions(page).getByLabel("Depuis", { exact: true }).selectOption("pc2");
  await ping(page, "192.168.20.14");
  await dockTab(page, "Pings").click();
  await expect(pings(page).getByText("✓ 1 envoyé(s), 1 reçu(s), 0 perdu(s) (0 % de perte)")).toBeVisible();

  await dockTab(page, "Console").click();
  for (const command of ["configure", "interface ge24", "trunk native 1 allowed 10,20", "end", "show vlans"]) {
    await consoleInput.fill(command);
    await consoleInput.press("Enter");
  }
  await expect(dock.getByRole("log")).toContainText(/ge24\s+1\s+10,20/);
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await actions(page).getByLabel("Depuis", { exact: true }).selectOption("pc1");
  await ping(page, "192.168.10.13");
  await dockTab(page, "Pings").click();
  await expect(pings(page).getByText("✓ 1 envoyé(s), 1 reçu(s), 0 perdu(s) (0 % de perte)")).toBeVisible();
});

test("VLAN : le formulaire mobile garde la configuration actuelle visible pendant la correction au clavier", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture("vlan.nfg.json"));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("button", { name: "Afficher la palette" }).click();
  await selectDevice(page, "SW1");
  await page.getByRole("button", { name: "Masquer la palette" }).click();
  const panel = propertiesPanel(page);
  if (!(await panel.isVisible())) await page.getByRole("button", { name: "Afficher les propriétés" }).click();
  await panel.getByRole("tab", { name: "Interfaces" }).click();

  const port = panel.getByRole("group", { name: "Port ge1", exact: true });
  const current = port.getByRole("status");
  await expect(current).toContainText("Accès sur le VLAN 10");
  await port.getByLabel("Mode du port ge1", { exact: true }).selectOption("trunk");
  const native = port.getByRole("textbox", { name: "VLAN natif", exact: true });
  const allowed = port.getByRole("textbox", { name: "VLAN autorisés", exact: true });
  await native.fill("4095");
  await allowed.fill("10,foo");
  await allowed.press("Enter");
  await expect(native).toBeFocused();
  await expect(native).toHaveAttribute("aria-invalid", "true");
  await expect(native).toHaveAccessibleDescription("Saisissez un numéro de VLAN de 1 à 4094.");
  await expect(allowed).toHaveAttribute("aria-invalid", "true");
  await expect(current).toContainText("Accès sur le VLAN 10");

  await native.fill("1");
  await expect(native).not.toHaveAttribute("aria-invalid");
  await expect(allowed).toHaveAttribute("aria-invalid", "true");
  await native.press("Tab");
  await expect(allowed).toBeFocused();
  await allowed.fill("10,20");
  await allowed.press("Tab");
  const apply = port.getByRole("button", { name: "Appliquer", exact: true });
  await expect(apply).toBeFocused();
  await apply.press("Enter");
  await expect(current).toContainText("Trunk 802.1Q, VLAN natif 1, VLAN autorisés : 10,20");
  await expect(apply).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("VLAN : routage inter-VLAN, étiquette 802.1Q, port reconfiguré par formulaire et vérifié à la console", async ({ page }) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture("vlan.nfg.json"));
  await expect(page).toHaveURL(/\/laboratoire$/);
  await page.getByRole("tab", { name: "Simulation" }).click();
  await expect(actions(page).getByRole("button", { name: "Lancer le ping" })).toBeEnabled();

  // PC1 (VLAN 10) joint PC2 (VLAN 20) par les sous-interfaces de R1.
  await ping(page, "192.168.20.12");
  await dockTab(page, "Pings").click();
  await expect(pings(page).getByText("✓ 1 envoyé(s), 1 reçu(s), 0 perdu(s) (0 % de perte)")).toBeVisible();

  // Trame étiquetée sur le trunk vers le routeur : l'inspecteur montre l'étiquette.
  await dockTab(page, "Journal").click();
  await journal(page).getByRole("button", { name: /SW1 ge23 émet une trame étiquetée VLAN 10/ }).first().click();
  await expect(side(page).getByRole("region", { name: "Trame Ethernet" })).toContainText("TPID 0x8100, VID 10");

  // PC1 passe dans le VLAN 20 par le formulaire du port ge1 de SW1.
  await page.getByRole("tab", { name: "Topologie" }).click();
  await selectDevice(page, "SW1");
  const panel = propertiesPanel(page);
  await panel.getByRole("tab", { name: "Interfaces" }).click();
  const port = panel.getByRole("group", { name: "Port ge1", exact: true });
  await expect(port.getByLabel("Mode du port ge1", { exact: true })).toHaveValue("access");
  await expect(port.getByRole("status")).toContainText("Accès sur le VLAN 10");
  await port.getByLabel("VLAN", { exact: true }).fill("20");
  await port.getByRole("button", { name: "Appliquer" }).click();
  await expect(port.getByRole("status")).toContainText("Accès sur le VLAN 20");

  // La console décrit la nouvelle répartition.
  await page.getByRole("tab", { name: "Simulation" }).click();
  await page.getByRole("button", { name: "Réinitialiser avec la nouvelle configuration" }).click();
  await dockTab(page, "Console").click();
  const dock = page.getByRole("region", { name: "Résultats de la simulation" });
  await dock.getByLabel("Équipement").selectOption({ label: "SW1" });
  await dock.getByRole("textbox").fill("show vlans");
  await dock.getByRole("textbox").press("Enter");
  await expect(dock.getByRole("log")).toContainText(/20\s+ge1, ge2/);
  await expect(dock.getByRole("log")).toContainText(/ge24\s+1\s+10,20/);

  // Adressé dans le réseau du VLAN 10 mais placé dans le VLAN 20 : PC1 ne joint plus sa passerelle.
  await ping(page, "192.168.20.12");
  await dockTab(page, "Pings").click();
  await expect(pings(page).getByText("✕ 1 envoyé(s), 0 reçu(s), 1 perdu(s) (100 % de perte)")).toBeVisible();
});
