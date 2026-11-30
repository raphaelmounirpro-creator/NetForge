import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const fixture = fileURLToPath(new URL("./fixtures/vlan.nfg.json", import.meta.url));

test("le dossier et le métré téléchargés reflètent le projet et les prix saisis", async ({ page }, testInfo) => {
  await page.goto("/projets");
  await page.getByTestId("import-input").setInputFiles(fixture);
  await page.getByRole("tab", { name: "Configuration", exact: true }).click();
  const section = page.getByRole("region", { name: "Documentation et métré" });
  const price = section.getByRole("textbox", { name: "Prix pour Équipement PC", exact: true });
  await price.fill("x");
  await expect(section.getByRole("button", { name: "Métré en CSV" })).toBeDisabled();
  await price.fill("12,50");
  await expect(section.getByRole("row", { name: /Équipement PC 4/ })).toContainText(/50,00/);
  const outputs = [
    { button: "Plan en SVG", file: "plan.svg" },
    { button: "Plan en PNG", file: "plan.png" },
    { button: "Dossier technique en PDF", file: "dossier.pdf" },
    { button: "Métré en CSV", file: "metre.csv" },
    { button: "Métré pour Excel", file: "metre.xml" },
  ];
  for (const { button, file } of outputs) {
    const [download] = await Promise.all([page.waitForEvent("download"), section.getByRole("button", { name: button }).click()]);
    expect(download.suggestedFilename()).toMatch(new RegExp(`${file.replace(".", "\\.")}$`));
    await download.saveAs(testInfo.outputPath(file));
  }
  const svg = await readFile(testInfo.outputPath("plan.svg"), "utf8");
  expect(svg.match(/<line /g)).toHaveLength(6);
  expect(svg.match(/<g /g)).toHaveLength(7);
  const png = await readFile(testInfo.outputPath("plan.png"));
  expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const csv = await readFile(testInfo.outputPath("metre.csv"), "utf8");
  expect(csv).toContain("Équipement;PC;4;;12,50;50,00\r\n");
  expect(csv).toContain("Cuivre;6 U/UTP T568B/T568B;6;12,000;;\r\n");
  const xml = await readFile(testInfo.outputPath("metre.xml"), "utf8");
  expect(xml).toContain('<Data ss:Type="Number">12.5</Data>');
  expect(xml).toContain('<Data ss:Type="Number">50</Data>');
  const pdf = await readFile(testInfo.outputPath("dossier.pdf"), "latin1");
  expect(pdf).toContain("%PDF-1.4");
  expect(pdf).toContain("Plan d");
  expect(pdf).toContain("PC1 eth0");
  expect(pdf).toContain("Nomenclature");
});
