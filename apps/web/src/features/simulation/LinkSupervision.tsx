import { useId, useMemo, useState } from "react";
import { encodePcap } from "@netforge/engine";
import { Button } from "../../components/ui/Button";
import { fill, messages } from "../../i18n";
import { formatDuration, formatSimTime, formatTrace } from "../../i18n/simulation";
import { downloadBlob, downloadText } from "../storage/files";
import { captureLink, LINK_CAPTURE_LIMIT, observedMbps } from "./linkCapture";
import type { SimulationSession } from "./store";

const t = messages.simulation.supervision;
const rateFormat = new Intl.NumberFormat("fr-FR", { maximumSignificantDigits: 3 });

export function LinkSupervision({ session }: { session: SimulationSession }) {
  const inputId = useId();
  const [selected, setSelected] = useState("");
  const links = Object.keys(session.links);
  const linkId = links.includes(selected) ? selected : links[0];
  const capture = useMemo(() => captureLink(session.journal, linkId ?? ""), [session.journal, linkId]);
  const pcap = useMemo(() => encodePcap(capture.frames), [capture.frames]);

  if (linkId === undefined) return <p className="p-3 text-sm text-text-muted">{t.empty}</p>;

  const description = session.cables[linkId] ?? linkId;
  const up = session.links[linkId];
  const phy = session.linkPhy[linkId];
  const fromNs = session.journal[0]?.entry.time ?? session.time;
  const observed = observedMbps(capture.bytes, fromNs, session.time);
  function exportCapture() {
    downloadText("capture-netforge.json", JSON.stringify({
      format: "netforge-link-capture",
      version: 1,
      timeUnit: "ns",
      linkId,
      description,
      up,
      journalHidden: session.journalHidden,
      observation: { fromNs, toNs: session.time, observedMbps: observed, phy },
      ...capture,
    }, null, 2));
  }

  return (
    <div className="h-full space-y-2 overflow-auto p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={inputId}>{t.link}</label>
        <select id={inputId} value={linkId} onChange={(event) => { setSelected(event.target.value); }} className="rounded border border-border bg-canvas px-2 py-1">
          {links.map((id) => <option key={id} value={id}>{session.cables[id] ?? id}</option>)}
        </select>
        <span>{up ? t.up : t.down}</span>
        <Button size="sm" disabled={capture.frames.length === 0} onClick={exportCapture}>{t.export}</Button>
        <Button size="sm" disabled={pcap.count === 0} onClick={() => {
          downloadBlob("capture-netforge.pcap", new Blob([pcap.bytes], { type: "application/vnd.tcpdump.pcap" }));
        }}>{t.exportPcap}</Button>
      </div>
      <p>{fill(t.counters, { frames: capture.frameCount, bytes: capture.bytes })}</p>
      {phy?.rates ? <p>{fill(t.asymmetricRate, { first: phy.rates.fromEnd0, second: phy.rates.fromEnd1 })}</p>
        : phy?.speedMbps != null && <p>{fill(t.negotiatedRate, { rate: phy.speedMbps })}</p>}
      <p>{observed === null ? t.unavailableRate : fill(t.observedRate, {
        rate: rateFormat.format(observed),
        duration: formatDuration(session.time - fromNs),
      })}</p>
      <p className="text-text-muted">{fill(t.window, { limit: LINK_CAPTURE_LIMIT })}</p>
      <p className="text-text-muted">{fill(t.omitted, { journal: session.journalHidden, frames: capture.frameCount - capture.frames.length })}</p>
      <p className="text-text-muted">{fill(t.pcapScope, { count: pcap.count, omitted: pcap.omitted })}</p>
      <details>
        <summary>{t.alerts} ({capture.alertCount})</summary>
        {capture.alerts.length === 0 ? <p>{t.noAlerts}</p> : (
          <>
            <p>{fill(t.alertLimit, { shown: capture.alerts.length, total: capture.alertCount })}</p>
            <ul aria-label={t.alerts}>
              {capture.alerts.map(({ key, entry }) => <li key={key}>{formatTrace(entry, session.names, "technical")}</li>)}
            </ul>
          </>
        )}
      </details>
      {capture.flows.length > 0 && (
        <details>
          <summary>{t.flows} ({capture.flowCount})</summary>
          <p>{fill(t.flowLimit, { shown: capture.flows.length, total: capture.flowCount })}</p>
          <ul aria-label={t.flows}>
            {capture.flows.map((flow) => <li key={flow.key}>{fill(t.flow, {
              ...flow,
              vlan: flow.vlan === undefined ? t.untagged : fill(t.tagged, { vlan: flow.vlan }),
            })}</li>)}
          </ul>
        </details>
      )}
      {capture.frames.length === 0 ? <p>{t.noFrames}</p> : (
        <ol aria-label={t.capture} className="space-y-1">
          {capture.frames.map((entry, index) => (
            <li key={`${String(entry.event)}-${String(index)}`}>
              <span className="font-mono text-text-muted">{formatSimTime(entry.time)}</span>{" "}
              {formatTrace(entry, session.names, "technical")}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
