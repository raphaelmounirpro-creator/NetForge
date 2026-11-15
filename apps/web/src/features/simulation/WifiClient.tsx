import { useMemo, useState, type SubmitEvent } from "react";
import { Button } from "../../components/ui/Button";
import { SelectField } from "../../components/ui/SelectField";
import { TextField } from "../../components/ui/TextField";
import { compareNames, messages } from "../../i18n";
import { formatCommandError } from "../../i18n/simulation";
import { wifiClientLine } from "../../i18n/wifi";
import { simulation } from "./services";
import type { SimulationSession } from "./store";

const t = messages.wifi;

/** Association d'un portable à un SSID : l'interface exprime l'intention, le moteur associe (ou refuse). */
export function WifiClient({ session, disabled }: { session: SimulationSession; disabled: boolean }) {
  const laptops = useMemo(
    () =>
      Object.values(session.devices)
        .filter((device) => device.wifi !== null)
        .sort((a, b) => compareNames(a.name, b.name)),
    [session.devices],
  );
  const [source, setSource] = useState("");
  const [ssid, setSsid] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const selected = laptops.some((laptop) => laptop.deviceId === source) ? source : (laptops[0]?.deviceId ?? "");
  const view = session.devices[selected]?.wifi ?? null;
  if (laptops.length === 0) return null;

  const optional = (value: string) => (value === "" ? null : value);
  const connect = async (event: SubmitEvent) => {
    event.preventDefault();
    const reply = await simulation.wifiConnect(selected, ssid, optional(passphrase), optional(identity), optional(password));
    setError(reply.ok ? null : formatCommandError(reply.code, reply.params));
  };
  const run = async (action: "disconnect" | "accept") => {
    const reply = action === "disconnect" ? await simulation.wifiDisconnect(selected) : await simulation.wifiAccept(selected);
    setError(reply.ok ? null : formatCommandError(reply.code, reply.params));
  };
  const line = view && view.status !== "idle" ? wifiClientLine(view) : null;
  const connected = view?.status === "associated" || view?.status === "associating";
  return (
    <form onSubmit={(event) => void connect(event)} noValidate aria-label={t.formTitle} className="flex flex-col gap-2 border-t border-border pt-3">
      <h3 className="text-sm font-semibold text-text">{t.formTitle}</h3>
      <p className="text-xs text-text-muted">{t.formHint}</p>
      <SelectField
        label={t.formDevice}
        value={selected}
        disabled={disabled}
        options={laptops.map((laptop) => ({ value: laptop.deviceId, label: laptop.name }))}
        onChange={(event) => {
          setSource(event.target.value);
        }}
      />
      <TextField label={t.formSsid} value={ssid} autoComplete="off" spellCheck={false} disabled={disabled} onChange={(event) => { setSsid(event.target.value); }} />
      <TextField label={t.formPassphrase} type="password" value={passphrase} autoComplete="off" spellCheck={false} disabled={disabled} onChange={(event) => { setPassphrase(event.target.value); }} />
      <TextField label={t.formIdentity} value={identity} autoComplete="off" spellCheck={false} disabled={disabled} onChange={(event) => { setIdentity(event.target.value); }} />
      <TextField label={t.formPassword} type="password" value={password} autoComplete="off" spellCheck={false} disabled={disabled} error={error} onChange={(event) => { setPassword(event.target.value); }} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" size="sm" disabled={disabled}>
          {t.connect}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={disabled || !connected} onClick={() => void run("disconnect")}>
          {t.disconnect}
        </Button>
        {view?.portal === "pending" && (
          <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => void run("accept")}>
            {t.accept}
          </Button>
        )}
      </div>
      {line && (
        <p aria-live="polite" className={`text-xs break-words ${line.ok ? "text-text" : "font-semibold text-danger"}`}>
          {`${line.ok ? "✓" : "✕"} ${line.label}`}
          <span className="block font-normal text-text-muted">{line.detail}</span>
        </p>
      )}
    </form>
  );
}
