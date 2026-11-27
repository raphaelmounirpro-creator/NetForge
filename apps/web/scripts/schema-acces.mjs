import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const author = process.argv[2] ?? "Raphaël Mounir";
const date = process.argv[3] ?? "2026-11-27";
if (!/^[\p{L}\p{M} .'-]+$/u.test(author) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  throw new Error("Indiquer un nom et une date au format AAAA-MM-JJ.");
}

// Les tronçons simulés sont contrôlés contre les projets de référence NetForge.
async function checkPath(fixture, ids, medium) {
  const path = new URL(`../e2e/fixtures/${fixture}.nfg.json`, import.meta.url);
  const { topology } = JSON.parse(await readFile(path, "utf8"));
  for (const [index, id] of ids.slice(1).entries()) {
    if (!topology.links.some((link) => link[medium] &&
      [ids[index], id].every((device) => link.endpoints.some((end) => end.deviceId === device)))) {
      throw new Error(`Tronçon absent du projet ${fixture} : ${ids[index]} / ${id}.`);
    }
  }
}

await checkPath("telephonie", ["dslam1", "flt1", "flt2", "box1"], "line");
await checkPath("ftth", ["olt1", "odf1", "cpl1", "cpl2", "pbo1", "pto1", "ont1"], "fiber");

// Chaque câble est décrit sur le trait qui arrive à l’équipement suivant.
const diagrams = [
  {
    title: "HFC", subtitle: "Réseau hybride fibre et coaxial · exemple belge Wyre / Telenet",
    note: "Le tap dérive le signal vers le logement. Dans l’installation Wyre illustrée, le modem se raccorde au port F « CM » du NIU. Le câble de raccordement doit répondre au cahier des charges de l’opérateur.",
    sources: [
      ["CableLabs · Réseau HFC", "https://www.cablelabs.com/technologies/hfc-networks"],
      ["Wyre · Interface DOCSIS et connecteur F (IEC 61169-24)", "https://www2.telenet.be/content/dam/www-telenet-touch/nl/klantenservice/downloads-%28pdf%29/Free-modem-specifications-internet-DOCSIS-Wyre.pdf"],
    ],
    rows: [
      ["Central opérateur", "Actif", "CMTS + émetteur-récepteur optique", "Tête de réseau DOCSIS"],
      ["Réseau extérieur", "Actif", "Nœud optique", "Conversion optique ↔ RF coaxiale", "Fibre optique monomode", "fiber"],
      ["Réseau extérieur", "Actif", "Amplificateur RF", "Compense les pertes sur le coaxial", "Coaxial de distribution 75 Ω (hardline)", "coax"],
      ["Réseau extérieur", "Passif", "Dérivateur (tap)", "Sortie de branchement vers l’abonné", "Coaxial de distribution 75 Ω (hardline)", "coax"],
      ["Chez l’abonné", "Actif", "Répartiteur intérieur (NIU)", "Prise coaxiale F · port CM pour le modem", "Coaxial de branchement 75 Ω · type selon Wyre", "coax"],
      ["Chez l’abonné", "Actif", "Box câble", "Modem DOCSIS et routeur · entrée F", "Cordon coaxial 75 Ω · F vers F", "coax"],
    ],
  },
  {
    title: "xDSL", subtitle: "Boucle locale sur cuivre · exemple Proximus VDSL2 (UIT-T G.993.2)",
    note: "En VDSL2 avec téléphonie analogique, le filtre enfichable sépare la voix du DSL. Pour un accès VDSL seul avec VoIP, Proximus prévoit une fiche VoIP à la place du filtre.",
    sources: [["Proximus · Raccordement VDSL", "https://www.proximus.be/dam/jcr:d144f592-3eed-49de-80f7-24464f323261/cdn/sites/support/documents/fr/device/modem/own-device/PXS_VDSLNTPspecs_v1-FRA.pdf"]],
    rows: [
      ["Central opérateur", "Actif", "DSLAM VDSL2", "Équipement d’accès de l’opérateur"],
      ["Central opérateur", "Passif", "Séparateur voix/DSL et répartiteur cuivre", "Raccordement à la boucle locale", "Jarretière cuivre · une paire", "pair"],
      ["Réseau extérieur", "Passif", "Boîtier de distribution cuivre", "Raccordement de la paire d’abonné", "Câble téléphonique multipaire · une paire utilisée", "pair"],
      ["Chez l’abonné", "Passif", "Prise d’arrivée TF2007 (NTP) + filtre", "DSL sur RJ11 du filtre · téléphone sur RJ11 du NTP", "Câble de branchement téléphonique · paire torsadée", "pair"],
      ["Chez l’abonné", "Actif", "Box xDSL", "Modem VDSL2 et routeur · entrée DSL RJ11", "Cordon DSL cuivre · RJ11 vers RJ11", "pair"],
    ],
  },
  {
    title: "FTTH", subtitle: "Fibre jusqu’au logement · exemple GPON (UIT-T G.984) avec ONT externe",
    note: "Le raccordement chez l’abonné suit l’exemple Proximus. Les deux étages de coupleurs illustrent le scénario pédagogique NetForge. Le cordon Cat 6 est un exemple de liaison Ethernet.",
    sources: [["Proximus · Spécification ONT, interfaces SC/APC et RJ45", "https://www.proximus.be/dam/jcr%3A27625deb-964f-4503-8ffe-173f7fb035be/cdn/sites/support/documents/fr/device/modem/own-device/PXSEndUser_ONTspecs_v04-FRA.pdf"]],
    rows: [
      ["Central opérateur", "Actif", "OLT GPON", "Équipement d’accès optique"],
      ["Central opérateur", "Passif", "Répartiteur optique (ODF)", "Brassage vers le réseau extérieur", "Jarretière optique monomode", "fiber"],
      ["Réseau extérieur", "Passif", "Coupleur optique 1:8", "Premier étage de partage", "Câble optique de transport · monomode", "fiber"],
      ["Réseau extérieur", "Passif", "Coupleur optique 1:4", "Deuxième étage du scénario NetForge", "Câble optique de distribution · monomode", "fiber"],
      ["Réseau extérieur", "Passif", "Boîtier de raccordement optique", "Départ du câble vers le logement", "Câble optique de distribution · monomode", "fiber"],
      ["Chez l’abonné", "Passif", "Prise optique murale (ONTP)", "Connecteur optique SC/APC", "Câble optique de branchement · monomode", "fiber"],
      ["Chez l’abonné", "Actif", "ONT externe", "Entrée optique · sortie Ethernet RJ45", "Jarretière optique monomode · SC/APC", "fiber"],
      ["Chez l’abonné", "Actif", "Box Internet", "Routeur · entrée WAN Ethernet RJ45", "Cordon Ethernet Cat 6 · RJ45 vers RJ45", "ethernet"],
    ],
  },
];

const css = `
  @page { size: A4; margin: 0 }
  * { box-sizing: border-box }
  body { margin: 0; font: 12px "Segoe UI", sans-serif; color: #152b3b; background: #fff }
  article { width: 210mm; height: 296.8mm; padding: 12mm 15mm; break-inside: avoid; display: flex; flex-direction: column }
  article + article { break-before: page }
  header { border-top: 5px solid #005b60; padding-top: 14px; margin-bottom: 18px }
  .kicker { color: #005b60; font-weight: 700; letter-spacing: 1.2px }
  h1 { font-size: 44px; margin: 4px 0 0; line-height: 1.1 }
  header p { font-size: 17px; margin: 6px 0 0 }
  ol { list-style: none; margin: 0; padding: 0 }
  .stage, .link { display: grid; grid-template-columns: 122px 1fr; column-gap: 12px; align-items: center }
  .zone { color: #395464; font-weight: 600 }
  .device { border: 1px solid #9cb4bb; border-left: 4px solid #6f8790; background: #f3f7f8; padding: 6px 11px; min-height: 47px }
  .Actif { border-left-color: #005b60; background: #e9f5f3 }
  .device strong { font-size: 14px }
  .device span { float: right; margin-left: 10px; font-weight: 700; font-size: 11px }
  .link { min-height: 30px; color: #294553 }
  .link div { min-height: 30px; margin-left: 24px; border-left: 3px solid #425f76; display: flex; align-items: center; padding-left: 13px }
  .link .fiber { border-color: #007668 }
  .link .coax { border-color: #744082 }
  .link .pair { border-color: #a34a14 }
  .link .ethernet { border-color: #1361a5 }
  aside { border-top: 1px solid #9cb4bb; margin-top: 19px; padding-top: 9px; line-height: 1.5 }
  aside p { margin: 0 0 7px }
  a { color: #005b60 }
  footer { margin-top: auto; display: flex; justify-content: space-between; border-top: 1px solid #9cb4bb; padding-top: 8px; color: #395464 }
  @page { size: A4 landscape; margin: 0 }
  body { color: #edf3f7; background: #111c27 }
  article { width: 297mm; height: 209.8mm; padding: 13mm 14mm;
    background: radial-gradient(circle, #364f63 0.8px, transparent 1px) 0 0 / 22px 22px #111c27 }
  header { border-color: #efb86d }
  .kicker, .Actif .role { color: #f3c47f }
  header p, aside, footer { color: #c2d2e0 }
  ol { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); margin-top: 24px }
  li { position: relative; min-width: 0; text-align: center; padding: 140px 6px 0 }
  .stage { display: block }
  .zone { position: absolute; top: 0; left: 0; right: 0; padding: 6px 1px; border-bottom: 1px solid #62798c; background: #192735; color: #c2d2e0 }
  .device, .device.Actif { border: 0; padding: 0; background: transparent }
  .device strong { display: block; margin: 10px 0 4px; line-height: 1.2 }
  .device .role { float: none; margin: 0; font: 12px Consolas, monospace; color: #c2d2e0 }
  .Actif .role { color: #f3c47f }
  .device .detail { display: block; float: none; margin: 6px auto 0; max-width: 175px; font: 12px/1.35 "Segoe UI", sans-serif; color: #c2d2e0 }
  .glyph { width: 56px; height: 56px; margin: auto; border: 1.5px solid #8499ac; border-radius: 11px; display: grid; place-items: center; background: #1b2a39 }
  .glyph svg { width: 32px; height: 32px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round }
  .Actif .glyph { color: #f3c47f }
  .link { position: absolute; display: block; top: 167px; right: calc(50% + 28px); width: calc(100% - 56px); min-height: 0; height: 2px; background: #a5bfd1; color: #edf3f7 }
  .link.fiber { background: #65cbb7 }
  .link.coax { background: #c1a3e9 }
  .link.pair { background: #f3ac72 }
  .link.ethernet { background: #8abefa }
  .link::before { content: ""; position: absolute; left: 50%; bottom: 2px; border-left: 1px dashed #8298a9; height: 33px }
  .link span { position: absolute; left: 50%; bottom: 35px; width: 143px; transform: translateX(-50%); padding: 3px 5px; border-radius: 4px; background: #192938; font-size: 12px; line-height: 1.2 }
  li:nth-child(even) .link::before { height: 68px }
  li:nth-child(even) .link span { bottom: 70px }
  aside { margin-top: 35px; padding-top: 12px }
  a { color: #a1ded4 }
`;

const icons = {
  rack: '<rect x="3" y="5" width="26" height="22" rx="3"/><path d="M3 13h26m-21 7h2m5 0h2m5 0h2"/>',
  split: '<path d="M3 16h10m0 0 15-10M13 16l15-3m-15 3 15 3m-15-3 15 10"/><circle cx="12" cy="16" r="2"/>',
  socket: '<rect x="5" y="5" width="22" height="22" rx="4"/><rect x="11" y="10" width="10" height="12" rx="2"/><path d="M16 14v4"/>',
  amp: '<path d="M2 16h6m0-9 17 9-17 9zm17 9h5"/>',
  box: '<rect x="3" y="8" width="26" height="16" rx="4"/><path d="M8 16h1m5 0h1"/><circle cx="23" cy="16" r="2.5"/>',
};
const glyphs = [
  ["rack", "box", "amp", "split", "socket", "box"],
  ["rack", "split", "rack", "socket", "box"],
  ["rack", "rack", "split", "split", "rack", "socket", "box", "box"],
];

const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Schémas de câblage NetForge</title><style>${css}</style>
${diagrams.map(({ title, subtitle, note, sources, rows }, index) => `<article>
  <header><div class="kicker">NETFORGE / ACCÈS OPÉRATEUR</div><h1>${title}</h1><p>${subtitle}</p></header>
  <ol>${rows.map(([zone, role, name, detail, cable, medium], position) => `<li>
    ${cable ? `<div class="link ${medium}"><span>${cable}</span></div>` : ""}
    <div class="stage"><div class="zone">${zone}</div><div class="device ${role}">
      <div class="glyph"><svg viewBox="0 0 32 32" aria-hidden="true">${icons[glyphs[index][position]]}</svg></div>
      <strong>${name}</strong><span class="role">${role}</span><span class="detail">${detail}</span>
    </div></div>
  </li>`).join("")}</ol>
  <aside><p>${note}</p>${sources.map(([label, url]) => `<a href="${url}">${label}</a>`).join(" ")}</aside>
  <footer><span>${author} · ${date.split("-").reverse().join("/")}</span><span>${index + 1} / ${diagrams.length}</span></footer>
</article>`).join("")}</html>`;

const output = new URL("../../../output/pdf/", import.meta.url);
await mkdir(output, { recursive: true });
const filename = `Schemas-NetForge-${author.replaceAll(" ", "-")}-${date}.pdf`;
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? "msedge" });
try {
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await page.setContent(html);
  await page.emulateMedia({ media: "print" });
  await page.locator("footer").last().waitFor();
  await page.pdf({ path: fileURLToPath(new URL(filename, output)), preferCSSPageSize: true, printBackground: true });
  console.log(fileURLToPath(new URL(filename, output)));
} finally {
  await browser.close();
}
