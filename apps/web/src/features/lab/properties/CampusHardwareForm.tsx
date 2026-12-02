import { getModel, POE_SUPPLIES, setCampusHardware, type Device } from "@netforge/project";
import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { SelectField } from "../../../components/ui/SelectField";
import { formatIssue, messages } from "../../../i18n";
import { useLabStore } from "../store";

const t = messages.properties;

export function CampusHardwareForm({ projectId, device, disabled }: { projectId: string; device: Device; disabled: boolean }) {
  const { bays, poeSupplies } = getModel(device.model);
  const supplies = POE_SUPPLIES.filter((supply) => poeSupplies?.[supply] !== undefined);
  const [bay, setBay] = useState(device.bay);
  const [supply, setSupply] = useState(device.poeSupply);
  const [error, setError] = useState<string | null>(null);

  return (
    <form className="flex flex-col gap-2" onSubmit={(event) => {
      event.preventDefault();
      const result = useLabStore.getState().apply(projectId, (doc) => setCampusHardware(doc, { deviceId: device.id, bay, poeSupply: supply }));
      setError(result && !result.ok ? result.errors.map(formatIssue).join(" ") : null);
    }}>
      {bays && (
        <SelectField
          label={t.bayLabel}
          value={bay ?? ""}
          disabled={disabled}
          options={[{ value: "", label: t.bayEmpty }, ...bays.map((value) => ({ value, label: value }))]}
          onChange={(event) => { setBay(bays.find((value) => value === event.target.value)); setError(null); }}
        />
      )}
      {poeSupplies && (
        <SelectField
          label={t.powerSupply}
          value={supply ?? ""}
          disabled={disabled}
          options={[{ value: "", label: t.defaultSupply }, ...supplies.map((value) => ({ value, label: t.supplies[value] }))]}
          onChange={(event) => { setSupply(supplies.find((value) => value === event.target.value)); setError(null); }}
        />
      )}
      {bays && <p className="text-xs text-text-muted">{t.hardwareHint}</p>}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      <Button type="submit" size="sm" disabled={disabled} className="self-start">{t.hardwareApply}</Button>
    </form>
  );
}
