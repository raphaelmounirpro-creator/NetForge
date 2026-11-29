import { checkDefensiveCase, DEFENSIVE_CASES, type DefensiveCase, type TraceCode } from "@netforge/engine";
import { useMemo, useState } from "react";
import { Button } from "../../components/ui/Button";
import { fill, messages } from "../../i18n";
import { formatDuration, formatTrace } from "../../i18n/simulation";
import { downloadText } from "../storage/files";
import type { SimulationSession } from "./store";

const t = messages.defensiveReport;
const limit = 40;
const blocked = new Set<TraceCode>([
  "fw.local-denied", "fw.no-session", "fw.deny", "fw.reject", "fw.blocked",
  "fw.domain-isolated", "vlan.tagged-dropped", "vlan.not-allowed", "vpn.esp-dropped", "switch.mac-limit", "switch.dhcp-untrusted",
  "switch.arp-binding",
]);

export function DefensiveReport({ session }: { session: SimulationSession }) {
  const [scenario, setScenario] = useState<DefensiveCase>("dhcp-trust");
  const [anomaly, setAnomaly] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const decision = checkDefensiveCase(scenario, anomaly, enabled);
  const report = useMemo(() => {
    const items = session.journal.filter(({ entry }) => blocked.has(entry.code));
    return { total: items.length, items: items.slice(-limit).reverse() };
  }, [session.journal]);

  return (
    <section aria-label={t.tab} className="h-full space-y-3 overflow-auto p-3 text-sm">
      <p>{fill(t.scope, { shown: report.items.length, detected: report.total, hidden: session.journalHidden })}</p>
      <Button size="sm" disabled={report.items.length === 0} onClick={() => {
        downloadText("diagnostic-defensif-netforge.json", JSON.stringify({
          format: "netforge-defensive-report",
          version: 1,
          endNs: session.time,
          observed: report.total,
          journalOmissions: session.journalHidden,
          events: report.items.map(({ entry }) => ({
            timeNs: entry.time, code: entry.code, deviceId: entry.deviceId,
            explanation: formatTrace(entry, session.names, "technical"),
          })),
        }, null, 2));
      }}>{t.export}</Button>
      {report.items.length === 0 ? <p className="text-text-muted">{t.empty}</p> : (
        <ol className="space-y-2">
          {report.items.map(({ key, entry }) => (
            <li key={key} className="border-b border-border py-1">
              <span className="font-mono text-text-muted">{formatDuration(entry.time)}</span>{" "}
              {formatTrace(entry, session.names, "technical")}
            </li>
          ))}
        </ol>
      )}
      <details className="border-t border-border pt-2">
        <summary>{t.preset}</summary>
        <p className="my-2 text-text-muted">{t.presetHint}</p>
        <label className="grid max-w-sm gap-1">
          {t.caseLabel}
          <select className="rounded-sm border border-border bg-surface p-2" value={scenario} onChange={(event) => {
            const chosen = DEFENSIVE_CASES.find((value) => value === event.target.value);
            if (chosen) setScenario(chosen);
          }}>
            {DEFENSIVE_CASES.map((value) => <option key={value} value={value}>{t.cases[value]}</option>)}
          </select>
        </label>
        <div className="mt-2 flex flex-wrap gap-4">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={anomaly} onChange={(event) => { setAnomaly(event.target.checked); }} />
            {t.anomaly}
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={enabled} onChange={(event) => { setEnabled(event.target.checked); }} />
            {t.enabled}
          </label>
        </div>
        <p role="status" className="mt-2">{t.outcomes[decision.outcome]} · {t.reasons[decision.reason]}</p>
      </details>
    </section>
  );
}
