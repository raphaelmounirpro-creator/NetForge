import { MODULE_IDS, setModule, supportsModule, type DeviceModelId, type ModuleId } from "@netforge/project";
import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { SelectField } from "../../../components/ui/SelectField";
import { fill, formatIssue, messages } from "../../../i18n";
import { useLabStore } from "../store";

const t = messages.properties;

/** Module d'un emplacement SFP, enregistré dans le projet (même commande que l'import). */
export function ModuleForm({ projectId, deviceId, model, portId, current, disabled }: { projectId: string; deviceId: string; model: DeviceModelId; portId: string; current: ModuleId | null; disabled: boolean }) {
  const [value, setValue] = useState<ModuleId | "">(current ?? "");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      className="flex flex-col gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        const result = useLabStore.getState().apply(projectId, (doc) => setModule(doc, { deviceId, portId, module: value === "" ? null : value }));
        setError(result && !result.ok ? result.errors.map(formatIssue).join(" ") : null);
      }}
    >
      <div className="flex items-end gap-2">
        <SelectField
          className="flex-1"
          label={fill(t.moduleLabel, { port: portId })}
          value={value}
          disabled={disabled}
          options={[{ value: "", label: t.moduleNone }, ...MODULE_IDS.filter((id) => supportsModule(model, id)).map((id) => ({ value: id, label: messages.modules[id] }))]}
          onChange={(event) => {
            setValue(MODULE_IDS.find((id) => id === event.target.value) ?? "");
          }}
        />
        <Button type="submit" size="sm" disabled={disabled}>
          {t.moduleApply}
        </Button>
      </div>
      <p className="text-xs text-text-muted">{t.moduleHint}</p>
      {error && <p className="text-xs text-danger">{error}</p>}
    </form>
  );
}
