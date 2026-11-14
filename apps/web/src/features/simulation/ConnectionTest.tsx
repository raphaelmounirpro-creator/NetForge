import { parseAppPort } from "@netforge/project";
import { useId, useMemo, useState, type SubmitEvent } from "react";
import { Button } from "../../components/ui/Button";
import { SelectField } from "../../components/ui/SelectField";
import { TextField } from "../../components/ui/TextField";
import { compareNames, fill, messages } from "../../i18n";
import { connectionOutcome, formatCommandError } from "../../i18n/simulation";
import { simulation } from "./services";
import type { SimulationSession } from "./store";

const t = messages.simulation;
/** Tests affichés sous le formulaire : les plus récents d'abord. */
const SHOWN = 5;

/** Test de connexion TCP ou UDP : l'interface exprime l'intention, le moteur valide et exécute. */
export function ConnectionTest({ session, disabled }: { session: SimulationSession; disabled: boolean }) {
  const titleId = useId();
  const pcs = useMemo(
    () =>
      Object.values(session.devices)
        .filter((device) => device.kind === "pc")
        .sort((a, b) => compareNames(a.name, b.name)),
    [session.devices],
  );
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [port, setPort] = useState("80");
  const [protocol, setProtocol] = useState<"tcp" | "udp">("tcp");
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState("http://");
  const [webError, setWebError] = useState<string | null>(null);
  const [queuedId, setQueuedId] = useState<string | null>(null);
  const selected = pcs.some((pc) => pc.deviceId === source) ? source : (pcs[0]?.deviceId ?? "");
  const waiting = queuedId !== null && session.connections[queuedId]?.done === false;

  if (pcs.length === 0) return null;

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    const value = parseAppPort(port);
    if (value === null) {
      setError(messages.commandErrors["command.invalid-port"]);
      return;
    }
    const reply = await simulation.connect(selected, destination, value, protocol);
    if (reply.ok) {
      setError(null);
      setQueuedId(reply.sessionId);
    } else {
      setError(formatCommandError(reply.code, reply.params));
    }
  };

  const submitWeb = async (event: SubmitEvent) => {
    event.preventDefault();
    const reply = await simulation.web(selected, url);
    if (reply.ok) {
      setWebError(null);
      setQueuedId(reply.sessionId);
    } else {
      setWebError(formatCommandError(reply.code, reply.params));
    }
  };

  const recent = [...session.connectionOrder]
    .reverse()
    .slice(0, SHOWN)
    .flatMap((id) => {
      const view = session.connections[id];
      return view ? [view] : [];
    });

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 id={titleId} className="text-sm font-semibold text-text">
        {t.connectTitle}
      </h2>
      <p className="text-xs text-text-muted">{t.connectHint}</p>
      <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-3">
        <SelectField
          label={t.connectSource}
          value={selected}
          disabled={disabled}
          options={pcs.map((pc) => ({ value: pc.deviceId, label: pc.interfaces[0]?.ipv4 ? `${pc.name} (${pc.interfaces[0].ipv4})` : pc.name }))}
          onChange={(event) => {
            setSource(event.target.value);
          }}
        />
        <TextField
          label={t.connectDestination}
          value={destination}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          onChange={(event) => {
            setDestination(event.target.value);
          }}
        />
        <div className="flex gap-2">
          <SelectField
            label={t.connectProtocol}
            value={protocol}
            className="w-24"
            disabled={disabled}
            options={[
              { value: "tcp", label: "TCP" },
              { value: "udp", label: "UDP" },
            ]}
            onChange={(event) => {
              setProtocol(event.target.value === "udp" ? "udp" : "tcp");
            }}
          />
          <TextField
            label={t.connectPort}
            value={port}
            inputMode="numeric"
            autoComplete="off"
            className="w-24"
            disabled={disabled}
            onChange={(event) => {
              setPort(event.target.value);
            }}
          />
        </div>
        {error && (
          <p role="alert" className="text-xs font-semibold text-danger">
            {`✕ ${error}`}
          </p>
        )}
        <Button type="submit" variant="primary" size="sm" disabled={disabled} className="self-start">
          {t.connectSend}
        </Button>
        <p aria-live="polite" className="text-xs text-text-muted">
          {waiting && session.mode === "paused" ? t.connectQueued : ""}
        </p>
      </form>
      <form onSubmit={(event) => void submitWeb(event)} noValidate aria-label={t.webTitle} className="flex flex-col gap-2 border-t border-border pt-3">
        <h3 className="text-sm font-semibold text-text">{t.webTitle}</h3>
        <p className="text-xs text-text-muted">{t.webHint}</p>
        <TextField
          label={t.webUrl}
          value={url}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          error={webError}
          onChange={(event) => {
            setUrl(event.target.value);
          }}
        />
        <Button type="submit" variant="secondary" size="sm" disabled={disabled} className="self-start">
          {t.webSend}
        </Button>
      </form>
      {recent.length > 0 && (
        <ul aria-label={t.connectionsLabel} className="flex flex-col gap-1">
          {recent.map((view) => {
            const sourceName = session.devices[view.deviceId]?.name ?? view.deviceId;
            const values = { source: sourceName, destination: view.destination, address: view.address ?? "", protocol: view.protocol.toUpperCase(), port: view.port };
            const request = view.request;
            const scheme = request?.encrypted ? "https" : "http";
            const heading = request
              ? fill(t.webHeading, { source: sourceName, url: `${scheme}://${request.host}${view.port === (request.encrypted ? 443 : 80) ? "" : `:${String(view.port)}`}${request.path}` })
              : view.resolution !== null && view.address !== null
                ? fill(t.connectionHeadingResolved, values)
                : fill(t.connectionHeading, values);
            const outcome = connectionOutcome(view);
            const pending = view.resolution === "pending" ? fill(t.connectionResolving, { name: view.destination }) : fill(t.connectionPending, { attempts: view.attempts });
            return (
              <li key={view.id} data-status={view.status} className="rounded-sm border border-border px-2 py-1.5 text-xs">
                <p className="font-mono font-semibold break-all text-text">{heading}</p>
                <p aria-live="polite" className={outcome === null ? "text-text-muted" : outcome.failed ? "font-semibold text-danger" : "text-text"}>
                  {outcome === null ? `… ${pending}` : `${outcome.failed ? "✕" : "✓"} ${outcome.text}`}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
