import { practiceRubric, type PracticeExercise } from "@netforge/engine";
import { messages } from "../../i18n";
import { ipv4Explanation, practiceSettingTitle } from "./presentation";

const t = messages.practice;

function Grid({ headings, rows }: { headings: readonly string[]; rows: readonly (readonly string[])[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm text-text">
        <thead className="border-b border-border"><tr>{headings.map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">
          {rows.map(([first, ...values]) => <tr key={first}><th scope="row" className="p-2 font-medium">{first}</th>{values.map((value, index) => <td key={headings[index + 1]} className="p-2 font-mono">{value}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function PracticeCorrectionView({ exercise }: { exercise: PracticeExercise }) {
  const { ipv4, ipv6, transits4, transit6, settings } = exercise.correction;
  return (
    <details className="space-y-3 rounded-md border border-border bg-surface p-4">
      <summary className="cursor-pointer text-lg font-semibold text-text">{t.correction}</summary>
      {ipv4.length > 0 && <Grid headings={[t.segment, t.network, t.mask, t.first, t.last, t.broadcast, t.gateway, t.client, t.capacity]} rows={ipv4.map((row, index) => [
        String(index + 1), `${row.network}/${String(row.prefix)}`, row.mask, row.first, row.last, row.broadcast, row.gateway, row.client ?? t.dynamic, String(row.capacity),
      ])} />}
      {ipv6.length > 0 && <Grid headings={[t.segment, t.prefix, t.gateway, t.client]} rows={ipv6.map((row, index) => [String(index + 1), row.prefix, row.gateway, row.client])} />}
      {transits4.map((row) => <p key={row.network} className="text-sm text-text">{t.transit} · {row.network}/{row.prefix} · {row.first} – {row.last}</p>)}
      {transit6 && <p className="text-sm text-text">{t.transit} · {transit6.prefix} · {transit6.first} – {transit6.last}</p>}
      <ul className="space-y-1 text-sm text-text-muted">
        {[...new Set(ipv4.map(({ prefix }) => prefix))].map((prefix) => <li key={prefix}>{ipv4Explanation(prefix)}</li>)}
        {ipv6.length > 0 && <li>{t.details6}</li>}
      </ul>
      {settings.length > 0 && <Grid headings={[t.settings, t.details]} rows={settings.map((setting) => [practiceSettingTitle(setting), setting.values.join(" · ")])} />}
      {exercise.commands.length > 0 && <p className="text-sm text-text-muted">{t.commandHelp}</p>}
      {exercise.commands.map(({ device, lines }) => (
        <section key={device} aria-label={device}>
          <h3 className="mb-1 font-semibold text-text">{device}</h3>
          <pre className="overflow-x-auto rounded-md border border-border bg-canvas p-3 text-xs text-text">{lines.join("\n")}</pre>
        </section>
      ))}
      <section aria-label={t.rubric} className="space-y-1 text-sm text-text">
        <h3 className="font-semibold">{t.rubric}</h3>
        <ul>{practiceRubric(exercise.subject.request.theme).map(({ key, points }) => <li key={key}>{t.rubricLabels[key]} · {points}</li>)}</ul>
      </section>
    </details>
  );
}
