import { useMemo, useState, type SubmitEvent } from "react";
import { Button } from "../../components/ui/Button";
import { SelectField } from "../../components/ui/SelectField";
import { TextField } from "../../components/ui/TextField";
import { compareNames, messages } from "../../i18n";
import { vpnClientLine } from "../../i18n/firewall";
import { formatCommandError } from "../../i18n/simulation";
import { simulation } from "./services";
import type { SimulationSession } from "./store";

const t = messages.simulation;

/** Client VPN d'accès distant d'un PC : l'interface exprime l'intention, le moteur négocie. */
export function VpnClient({ session, disabled }: { session: SimulationSession; disabled: boolean }) {
  const pcs = useMemo(
    () =>
      Object.values(session.devices)
        .filter((device) => device.kind === "pc")
        .sort((a, b) => compareNames(a.name, b.name)),
    [session.devices],
  );
  const [source, setSource] = useState("");
  const [gateway, setGateway] = useState("");
  const [keyId, setKeyId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const selected = pcs.some((pc) => pc.deviceId === source) ? source : (pcs[0]?.deviceId ?? "");
  const client = session.devices[selected]?.vpnClient ?? null;
  if (pcs.length === 0) return null;

  const connect = async (event: SubmitEvent) => {
    event.preventDefault();
    const reply = await simulation.vpnConnect(selected, gateway, keyId);
    setError(reply.ok ? null : formatCommandError(reply.code, reply.params));
  };
  const disconnect = async () => {
    const reply = await simulation.vpnDisconnect(selected);
    setError(reply.ok ? null : formatCommandError(reply.code, reply.params));
  };
  const line = client ? vpnClientLine(client) : null;
  return (
    <form onSubmit={(event) => void connect(event)} noValidate aria-label={t.clientVpnTitle} className="flex flex-col gap-2 border-t border-border pt-3">
      <h3 className="text-sm font-semibold text-text">{t.clientVpnTitle}</h3>
      <p className="text-xs text-text-muted">{t.clientVpnHint}</p>
      <SelectField
        label={t.clientVpnDevice}
        value={selected}
        disabled={disabled}
        options={pcs.map((pc) => ({ value: pc.deviceId, label: pc.name }))}
        onChange={(event) => {
          setSource(event.target.value);
        }}
      />
      <TextField label={t.clientVpnGateway} value={gateway} inputMode="decimal" autoComplete="off" spellCheck={false} disabled={disabled} onChange={(event) => { setGateway(event.target.value); }} />
      <TextField label={t.clientVpnKey} value={keyId} autoComplete="off" spellCheck={false} disabled={disabled} error={error} onChange={(event) => { setKeyId(event.target.value); }} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" size="sm" disabled={disabled}>
          {t.clientVpnConnect}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={disabled || client === null || client.status === "down"} onClick={() => void disconnect()}>
          {t.clientVpnDisconnect}
        </Button>
      </div>
      {line && (
        <p aria-live="polite" className={`text-xs break-words ${line.up ? "text-text" : "font-semibold text-danger"}`}>
          {`${line.up ? "✓" : "✕"} ${line.label}`}
          <span className="block font-normal text-text-muted">{line.detail}</span>
        </p>
      )}
    </form>
  );
}
