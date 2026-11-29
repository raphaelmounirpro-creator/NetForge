import type { NfgDocument } from "@netforge/project";
import { useMemo, useState } from "react";
import { Button } from "../../components/ui/Button";
import { fill, messages } from "../../i18n";
import { downloadBlob } from "../storage/files";
import { dossierPdf, materialsCells, materialsCsv, materialsExcel, planPng, projectMaterials, projectPlan } from "./documentExports";

const t = messages.projectDocuments;
const euros = new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR" });

export function ProjectDocuments({ doc }: { doc: NfgDocument }) {
  const materials = useMemo(() => projectMaterials(doc), [doc]);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const parsed = Object.fromEntries(Object.entries(prices).flatMap(([key, value]) =>
    /^\d{1,7}(?:[.,]\d{1,2})?$/.test(value) ? [[key, Number(value.replace(",", "."))]] : [],
  ));
  const rows = materialsCells(materials, parsed);
  const priceInvalid = materials.some(({ key }) => Boolean(prices[key]) && parsed[key] === undefined);
  const prefix = doc.metadata.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "netforge";
  function download(ext: string, contents: BlobPart, type: string) {
    downloadBlob(`${prefix}-${ext}`, new Blob([contents], { type }));
  }

  return (
    <section aria-labelledby="project-documents" className="mt-8 space-y-3">
      <h2 id="project-documents" className="text-base font-semibold text-text">{t.title}</h2>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!doc.topology.devices.length} onClick={() => {
          download("plan.svg", projectPlan(doc).svg, "image/svg+xml;charset=utf-8");
        }}>{t.svg}</Button>
        <Button size="sm" busy={pending} disabled={!doc.topology.devices.length} onClick={() => {
          setPending(true);
          setError(false);
          void planPng(projectPlan(doc)).then((blob) => { downloadBlob(`${prefix}-plan.png`, blob); })
            .catch(() => { setError(true); }).finally(() => { setPending(false); });
        }}>{t.png}</Button>
        <Button size="sm" disabled={priceInvalid} onClick={() => {
          download("dossier.pdf", dossierPdf(doc, rows), "application/pdf");
        }}>{t.pdf}</Button>
        <Button size="sm" disabled={priceInvalid} onClick={() => {
          download("metre.csv", materialsCsv(rows), "text/csv;charset=utf-8");
        }}>{t.csv}</Button>
        <Button size="sm" disabled={priceInvalid} onClick={() => {
          download("metre.xml", materialsExcel(rows), "application/vnd.ms-excel");
        }}>{t.excel}</Button>
      </div>
      {error && <p role="alert" className="text-danger">{t.exportError}</p>}
      {materials.length === 0 ? <p className="text-sm text-text-muted">{t.empty}</p> : (
        <>
          <p id="project-prices" className="text-sm text-text-muted">{t.priceHint}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[38rem] text-left text-sm">
              <caption className="sr-only">{t.materials}</caption>
              <thead><tr>{t.columns.map((label) => <th key={label} scope="col" className="border-b border-border p-2">{label}</th>)}</tr></thead>
              <tbody>{materials.map(({ key, kind, reference, count, meters }) => {
                const price = parsed[key];
                return (
                  <tr key={key} className="border-b border-border">
                    <td className="p-2">{kind}</td><th scope="row" className="p-2 font-medium">{reference}</th>
                    <td className="p-2">{count}</td><td className="p-2">{meters === null ? "—" : meters.toLocaleString("fr-BE")}</td>
                    <td className="p-2">
                      <input
                        aria-label={fill(t.priceLabel, { kind, reference })}
                        aria-describedby="project-prices"
                        aria-invalid={Boolean(prices[key]) && price === undefined}
                        inputMode="decimal"
                        maxLength={10}
                        value={prices[key] ?? ""}
                        onChange={(event) => { setPrices({ ...prices, [key]: event.target.value }); }}
                        className="w-28 rounded-sm border border-border bg-surface p-1 text-text"
                      />
                    </td>
                    <td className="p-2">{price === undefined ? "—" : euros.format(price * (meters ?? count))}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
