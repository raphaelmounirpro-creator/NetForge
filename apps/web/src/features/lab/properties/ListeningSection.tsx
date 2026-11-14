import { APP_PROTOCOLS, parseAppPort, serviceName, setListeningPort, type AppProtocol, type CommandResult, type ListeningPort } from "@netforge/project";
import { useId, useState, type SubmitEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { SelectField } from "../../../components/ui/SelectField";
import { TextField } from "../../../components/ui/TextField";
import { fill, formatIssue, messages } from "../../../i18n";
import { useLabStore } from "../store";

const t = messages.properties;

const errorsOf = (result: CommandResult | null) => (result && !result.ok ? result.errors.map(formatIssue).join(" ") : null);

/** Libellé d'un port en écoute : « TCP 80 (http) », nom du registre de l'IANA quand il est connu. */
export function listeningLabel(item: ListeningPort): string {
  const name = serviceName(item.protocol, item.port);
  const values = { protocol: item.protocol.toUpperCase(), port: item.port };
  return name === null ? fill(t.listeningEntry, values) : fill(t.listeningEntryNamed, { ...values, name });
}

/** Ports en écoute d'un PC serveur : mêmes commandes que « server add|delete <tcp|udp> <port> ». */
export function ListeningSection({ projectId, deviceId, ports, disabled }: { projectId: string; deviceId: string; ports: readonly ListeningPort[]; disabled: boolean }) {
  const headingId = useId();
  const [protocol, setProtocol] = useState<AppProtocol>("tcp");
  const [port, setPort] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const value = parseAppPort(port);
    if (value === null) {
      setError(formatIssue({ code: "app.invalid-port", severity: "error", params: { value: port.trim() } }));
      return;
    }
    const message = errorsOf(useLabStore.getState().apply(projectId, (doc) => setListeningPort(doc, { deviceId, protocol, port: value, listening: true })));
    setError(message);
    if (message === null) setPort("");
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 border-t border-border pt-4">
      <h3 id={headingId} className="text-sm font-semibold text-text">
        {t.listeningTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.listeningHint}</p>
      {ports.length === 0 ? (
        <p className="text-sm text-text-muted">{t.listeningNone}</p>
      ) : (
        <ul aria-label={t.listeningLabel} className="flex flex-col gap-1">
          {ports.map((item) => (
            <li key={`${item.protocol}/${String(item.port)}`} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1.5">
              <span className="font-mono text-xs text-text">{listeningLabel(item)}</span>
              <Button
                size="sm"
                variant="ghost"
                disabled={disabled}
                aria-label={fill(t.listeningRemove, { protocol: item.protocol.toUpperCase(), port: item.port })}
                onClick={() => {
                  setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setListeningPort(doc, { deviceId, protocol: item.protocol, port: item.port, listening: false }))));
                }}
              >
                {t.remove}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-2">
        <SelectField
          label={t.listeningProtocol}
          value={protocol}
          className="w-28"
          disabled={disabled}
          options={APP_PROTOCOLS.map((value) => ({ value, label: value.toUpperCase() }))}
          onChange={(event) => {
            setProtocol(event.target.value === "udp" ? "udp" : "tcp");
          }}
        />
        <TextField
          label={t.listeningPort}
          value={port}
          inputMode="numeric"
          autoComplete="off"
          className="w-28"
          disabled={disabled}
          onChange={(event) => {
            setPort(event.target.value);
          }}
        />
        <Button type="submit" size="sm" variant="secondary" disabled={disabled}>
          {t.listeningAdd}
        </Button>
      </form>
      <p className="text-xs text-text-muted">{t.listeningPortHint}</p>
      {error && (
        <p role="alert" className="text-xs font-semibold text-danger">
          {`✕ ${error}`}
        </p>
      )}
    </section>
  );
}
