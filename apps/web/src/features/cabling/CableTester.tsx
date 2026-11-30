import { defaultTestProfile, isChained, testCable, TEST_PROFILES, type TestProfileId } from "@netforge/engine";
import { replaceCopperCable, type Link, type NfgDocument } from "@netforge/project";
import { useMemo } from "react";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { SelectField } from "../../components/ui/SelectField";
import { fill, messages } from "../../i18n";
import { checkCells, findingText, formatDistance, hypothesesLines, portText, tdrText, wiremapStatus } from "../../i18n/cabling";
import { useLabStore } from "../lab/store";
import { useCablingSession, useCablingStore } from "./store";

const t = messages.cabling.tester;

/** Câbles mesurés d'un canal, avec leur étiquette s'ils en ont une. */
function segmentsText(doc: NfgDocument, segments: readonly string[]): string {
  return segments
    .map((id) => {
      const link = doc.topology.links.find((item) => item.id === id);
      const label = link?.label;
      return link ? `${portText(doc, link.endpoints[0])} ↔ ${portText(doc, link.endpoints[1])}${label ? ` [${label}]` : ""}` : id;
    })
    .join(" ; ");
}
const cell = "py-1 pr-2 align-top";
const head = "py-1 pr-2 text-left font-medium";

/**
 * Testeur de câble pédagogique : branché à une extrémité, boîtier distant à
 * l'autre. Le moteur calcule schéma de câblage, réflectométrie, mesures et
 * verdict du profil choisi ; l'écran n'affiche que des symptômes, jamais les
 * défauts injectés.
 */
export function CableTester({ projectId, doc, link, editable }: { projectId: string; doc: NfgDocument; link: Link; editable: boolean }) {
  const session = useCablingSession(projectId);
  const end = session.ends[link.id] ?? 0;
  const profile = session.profiles[link.id] ?? defaultTestProfile(doc, link.id);
  const chained = isChained(doc, link.id);
  const measure = chained ? (session.measures[link.id] ?? "cable") : "cable";
  const report = useMemo(() => testCable(doc, link.id, end, profile, measure), [doc, link.id, end, profile, measure]);
  // Le testeur et le boîtier distant se branchent aux extrémités de ce qui est mesuré (câble ou canal).
  const ends = report?.ends ?? link.endpoints;
  const required = new Set(report?.profile.pairs ?? []);

  return (
    <div className="flex flex-col gap-3 p-4">
      <h3 className="text-sm font-semibold text-text">{t.title}</h3>
      <Notice tone="info">{t.disclaimer}</Notice>
      {chained && (
        <SelectField
          label={t.measure}
          value={measure}
          options={(["cable", "channel"] as const).map((value) => ({ value, label: t.scopes[value] }))}
          onChange={(event) => {
            useCablingStore.getState().setMeasure(projectId, link.id, event.target.value === "channel" ? "channel" : "cable");
          }}
        />
      )}
      <SelectField
        label={t.from}
        value={String(end)}
        options={([0, 1] as const).map((value) => ({ value: String(value), label: portText(doc, ends[value]) }))}
        onChange={(event) => {
          useCablingStore.getState().setEnd(projectId, link.id, event.target.value === "1" ? 1 : 0);
        }}
      />
      <p className="text-xs text-text-muted">{fill(t.remote, { device: portText(doc, ends[end === 0 ? 1 : 0]) })}</p>
      <SelectField
        label={t.profile}
        value={profile}
        options={TEST_PROFILES.map((item) => ({ value: item.id, label: t.profiles[item.id] }))}
        onChange={(event) => {
          const next = TEST_PROFILES.find((item) => item.id === event.target.value);
          if (next) useCablingStore.getState().setProfile(projectId, link.id, next.id satisfies TestProfileId);
        }}
      />
      {report && (
        <section aria-label={t.results} className="flex flex-col gap-3">
          <div role="status" className={`rounded-md border-2 px-3 py-2 ${report.verdict === "pass" ? "border-success" : "border-danger"}`}>
            <p className={`text-base font-semibold ${report.verdict === "pass" ? "text-success" : "text-danger"}`}>{t.verdict[report.verdict]}</p>
            <p className="text-xs text-text-muted">
              {fill(t.verdictDetail, { profile: report.profile.id, scope: t.scopeNames[report.scope], category: report.category, length: formatDistance(report.lengthM) })}
            </p>
            {report.segments.length > 1 && <p className="text-xs text-text-muted">{fill(t.segments, { segments: segmentsText(doc, report.segments) })}</p>}
          </div>

          <Button
            size="sm"
            variant="secondary"
            className="self-start"
            disabled={!editable}
            onClick={() => {
              const store = useLabStore.getState();
              const result = store.apply(projectId, (current) => replaceCopperCable(current, { linkId: link.id }));
              if (result?.ok) store.setNotice(projectId, t.cableReplaced);
            }}
          >
            {t.replaceCable}
          </Button>

          <div className="flex flex-col gap-1">
            <h4 className="text-xs font-semibold text-text">{t.findingsTitle}</h4>
            {report.findings.length === 0 ? (
              <p className="text-sm text-text-muted">{t.noFindings}</p>
            ) : (
              <ul className="flex list-disc flex-col gap-1 pl-4 text-sm text-text">
                {report.findings.map((finding) => (
                  <li key={findingText(finding)}>{findingText(finding)}</li>
                ))}
              </ul>
            )}
          </div>

          <table className="w-full border-collapse text-xs">
            <caption className="mb-1 text-left font-semibold text-text">{fill(t.measuresTitle, { frequency: report.profile.frequencyMHz })}</caption>
            <thead>
              <tr className="border-b border-border text-text-muted">
                <th scope="col" className={head}>
                  {t.columns.check}
                </th>
                <th scope="col" className={head}>
                  {t.columns.measured}
                </th>
                <th scope="col" className={head}>
                  {t.columns.limit}
                </th>
                <th scope="col" className={head}>
                  {t.columns.verdict}
                </th>
              </tr>
            </thead>
            <tbody>
              {report.checks.map((check) => {
                const cells = checkCells(check, report);
                return (
                  <tr key={check.id} className="border-b border-border">
                    <th scope="row" className={`${cell} text-left font-normal text-text`}>
                      {t.checks[check.id]}
                    </th>
                    <td className={`${cell} font-mono whitespace-nowrap text-text`}>{cells.measured}</td>
                    <td className={`${cell} font-mono whitespace-nowrap text-text`}>{cells.limit}</td>
                    <td className={`${cell} whitespace-nowrap ${check.result === "fail" || check.result === "not-measured" ? "font-semibold text-danger" : "text-text"}`}>{cells.result}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <table className="w-full border-collapse text-xs">
            <caption className="mb-1 text-left font-semibold text-text">
              {t.wiremapTitle}
              <span className="block font-normal text-text-muted">{t.wiremapCaption}</span>
            </caption>
            <thead>
              <tr className="border-b border-border text-text-muted">
                <th scope="col" className={head}>
                  {t.columns.pin}
                </th>
                <th scope="col" className={head}>
                  {t.columns.far}
                </th>
                <th scope="col" className={head}>
                  {t.columns.expected}
                </th>
                <th scope="col" className={head}>
                  {t.columns.status}
                </th>
              </tr>
            </thead>
            <tbody>
              {report.wiremap.map((entry) => (
                <tr key={entry.pin} className="border-b border-border">
                  <th scope="row" className={`${cell} text-left font-mono font-normal text-text`}>
                    {entry.pin}
                  </th>
                  <td className={`${cell} font-mono text-text`}>{entry.farPin ?? t.noPin}</td>
                  <td className={`${cell} font-mono text-text-muted`}>{entry.expectedFarPin}</td>
                  <td className={`${cell} ${entry.status !== "ok" || entry.farPin !== entry.expectedFarPin ? "font-semibold text-danger" : "text-text"}`}>{wiremapStatus(entry)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="w-full border-collapse text-xs">
            <caption className="mb-1 text-left font-semibold text-text">
              {t.tdrTitle}
              <span className="block font-normal text-text-muted">{t.tdrCaption}</span>
            </caption>
            <thead>
              <tr className="border-b border-border text-text-muted">
                <th scope="col" className={head}>
                  {t.columns.pair}
                </th>
                <th scope="col" className={head}>
                  {t.columns.result}
                </th>
              </tr>
            </thead>
            <tbody>
              {report.tdr.map((pair) => (
                <tr key={pair.pair} className="border-b border-border">
                  <th scope="row" className={`${cell} text-left font-mono font-normal text-text`}>
                    {pair.pair}
                  </th>
                  <td className={`${cell} ${pair.status === "ok" ? "text-text" : "font-semibold text-danger"}`}>
                    {tdrText(pair)}
                    {!required.has(pair.pair) && <span className="font-normal text-text-muted">{t.notUsed}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <details className="rounded-md border border-border p-2 text-xs text-text">
            <summary className="cursor-pointer font-semibold">{t.hypothesesTitle}</summary>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-4">
              {hypothesesLines(report).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
        </section>
      )}
    </div>
  );
}
