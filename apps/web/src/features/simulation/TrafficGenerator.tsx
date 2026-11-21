import { useId, useMemo, useState, type SubmitEvent } from "react";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { compareNames, messages } from "../../i18n";
import { formatCommandError } from "../../i18n/simulation";
import { simulation } from "./services";
import type { SimulationSession } from "./store";

const q = messages.quality;

/** Générateur de trafic (v42) : l'interface exprime l'intention, le moteur émet les datagrammes et explique la congestion. */
export function TrafficGenerator({ session, disabled }: { session: SimulationSession; disabled: boolean }) {
  const titleId = useId();
  const sourceId = useId();
  const pcs = useMemo(
    () =>
      Object.values(session.devices)
        .filter((device) => device.kind === "pc")
        .sort((a, b) => compareNames(a.name, b.name)),
    [session.devices],
  );
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [rate, setRate] = useState("10");
  const [seconds, setSeconds] = useState("8");
  const [error, setError] = useState<string | null>(null);
  if (pcs.length === 0) return null;
  const selected = pcs.some((pc) => pc.deviceId === source) ? source : (pcs[0]?.deviceId ?? "");

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    const reply = await simulation.traffic(selected, destination, Number(rate.replace(",", ".")), Number(seconds.replace(",", ".")));
    setError(reply.ok ? null : formatCommandError(reply.code, reply.params));
  };

  return (
    <form onSubmit={(event) => void submit(event)} noValidate aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 id={titleId} className="text-sm font-semibold text-text">
        {q.generatorTitle}
      </h2>
      <p className="text-xs text-text-muted">{q.generatorHint}</p>
      <div className="flex flex-col gap-1">
        <label htmlFor={sourceId} className="text-xs font-medium text-text">
          {q.generatorSource}
        </label>
        <select
          id={sourceId}
          value={selected}
          disabled={disabled}
          onChange={(event) => {
            setSource(event.target.value);
          }}
          className="min-h-9 rounded-sm border border-border-strong bg-canvas px-2 text-sm text-text"
        >
          {pcs.map((pc) => (
            <option key={pc.deviceId} value={pc.deviceId}>
              {pc.name}
            </option>
          ))}
        </select>
      </div>
      <TextField
        label={q.generatorDestination}
        value={destination}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        error={error}
        onChange={(event) => {
          setDestination(event.target.value);
        }}
      />
      <div className="flex gap-2">
        <TextField
          className="flex-1"
          label={q.generatorRate}
          value={rate}
          inputMode="decimal"
          disabled={disabled}
          onChange={(event) => {
            setRate(event.target.value);
          }}
        />
        <TextField
          className="flex-1"
          label={q.generatorSeconds}
          value={seconds}
          inputMode="decimal"
          disabled={disabled}
          onChange={(event) => {
            setSeconds(event.target.value);
          }}
        />
      </div>
      <Button type="submit" variant="primary" size="sm" disabled={disabled} className="self-start">
        {q.generatorStart}
      </Button>
    </form>
  );
}
