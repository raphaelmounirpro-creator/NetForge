import { useId, useMemo, useState, type SubmitEvent } from "react";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { compareNames, messages } from "../../i18n";
import { formatCommandError } from "../../i18n/simulation";
import { phoneStatusLines } from "../../i18n/telephony";
import { simulation } from "./services";
import type { SimulationSession } from "./store";

const p = messages.telephony;

/**
 * Poste analogique (v40) : l'interface exprime l'intention (décrocher, composer, raccrocher) ;
 * le central simulé par le moteur décide de la tonalité, de la sonnerie et de la conversation.
 */
export function PhonePanel({ session, disabled }: { session: SimulationSession; disabled: boolean }) {
  const titleId = useId();
  const selectId = useId();
  const phones = useMemo(
    () =>
      Object.values(session.devices)
        .filter((device) => device.phone !== null)
        .sort((a, b) => compareNames(a.name, b.name)),
    [session.devices],
  );
  const [chosen, setChosen] = useState("");
  const [number, setNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (phones.length === 0) return null;
  const device = phones.find((item) => item.deviceId === chosen) ?? phones[0];
  const view = device?.phone;
  if (!device || !view) return null;

  const run = async (action: "off-hook" | "on-hook" | "dial") => {
    const reply = await simulation.phone(device.deviceId, action, action === "dial" ? number : undefined);
    setError(reply.ok ? null : formatCommandError(reply.code, reply.params));
  };
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    void run("dial");
  };

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 id={titleId} className="text-sm font-semibold text-text">
        {p.panelTitle}
      </h2>
      <div className="flex flex-col gap-1">
        <label htmlFor={selectId} className="text-xs font-medium text-text">
          {p.phoneSelect}
        </label>
        <select
          id={selectId}
          value={device.deviceId}
          disabled={disabled}
          onChange={(event) => {
            setChosen(event.target.value);
            setError(null);
          }}
          className="min-h-9 rounded-sm border border-border-strong bg-canvas px-2 text-sm text-text"
        >
          {phones.map((item) => (
            <option key={item.deviceId} value={item.deviceId}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
      <div role="status" aria-label={p.statusLabel} className="flex flex-col gap-0.5 text-xs text-text">
        {phoneStatusLines(device.name, view, session.names).map((line, index) => (
          // Sonnerie : la première ligne, écrite en gras (le texte porte l'information, pas seulement le style).
          <span key={line} className={index === 0 && view.ringing ? "font-semibold" : ""}>
            {line}
          </span>
        ))}
      </div>
      <Button size="sm" variant={view.hook === "on" ? "primary" : "secondary"} disabled={disabled} className="self-start" onClick={() => void run(view.hook === "on" ? "off-hook" : "on-hook")}>
        {view.hook === "on" ? p.offHook : p.onHook}
      </Button>
      <form onSubmit={submit} noValidate className="flex items-end gap-2">
        <TextField
          className="flex-1"
          label={p.number}
          value={number}
          inputMode="tel"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          error={error}
          onChange={(event) => {
            setNumber(event.target.value);
          }}
        />
        <Button type="submit" size="sm" variant="primary" disabled={disabled || view.tone !== "dial"} className={error ? "mb-5" : ""}>
          {p.dial}
        </Button>
      </form>
    </section>
  );
}
