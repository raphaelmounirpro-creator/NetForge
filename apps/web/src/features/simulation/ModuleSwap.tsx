import type { DeviceView } from "@netforge/engine";
import { getModel, isCage, MODULE_IDS, supportsPortModule, type ModuleId } from "@netforge/project";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { SelectField } from "../../components/ui/SelectField";
import { fill, messages } from "../../i18n";
import { formatCommandError } from "../../i18n/simulation";
import { useLabStore } from "../lab/store";
import { simulation } from "./services";

const t = messages.simulation.runtime;

/**
 * Remplacement à chaud des modules d'un équipement pendant la simulation
 * (v38) : proposé seulement si ses emplacements l'admettent ; sinon, la marche
 * à suivre (modifier le projet, réinitialiser) est expliquée.
 */
export function ModuleSwap({ projectId, device, disabled }: { projectId: string; device: DeviceView; disabled: boolean }) {
  const model = useLabStore((state) => state.projects[projectId]?.document.topology.devices.find((item) => item.id === device.deviceId)?.model);
  const [choice, setChoice] = useState<Record<string, ModuleId | "">>({});
  const [error, setError] = useState<string | null>(null);
  if (!model) return null;
  const spec = getModel(model);
  const hardware = { model, bay: device.bay };
  const cages = spec.ports.filter((port) => isCage(hardware, port.id));
  if (cages.length === 0) return null;
  const hotSwap = spec.cages?.hotSwap === true;
  return (
    <section aria-label={t.modulesTitle} className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-text">{t.modulesTitle}</h3>
      {!hotSwap && <p className="text-xs text-text-muted">{t.notHotSwap}</p>}
      <ul className="flex flex-col gap-2">
        {cages.map((cage) => {
          const current = device.modules[cage.id];
          const selected = choice[cage.id] ?? current ?? "";
          return (
            <li key={cage.id} className="flex flex-col gap-1 rounded-sm border border-border p-2">
              <span className="text-sm text-text">{fill(t.moduleCurrent, { port: cage.id, module: current === undefined ? t.moduleEmpty : messages.modules[current] })}</span>
              {hotSwap && (
                <div className="flex items-end gap-2">
                  <SelectField
                    className="flex-1"
                    label={fill(t.moduleSelect, { port: cage.id })}
                    value={selected}
                    disabled={disabled}
                    options={[{ value: "", label: t.moduleEmpty }, ...MODULE_IDS.filter((id) => supportsPortModule(hardware, cage.id, id)).map((id) => ({ value: id, label: messages.modules[id] }))]}
                    onChange={(event) => {
                      const value = MODULE_IDS.find((id) => id === event.target.value) ?? "";
                      setChoice((previous) => ({ ...previous, [cage.id]: value }));
                    }}
                  />
                  <Button
                    size="sm"
                    disabled={disabled || selected === (current ?? "")}
                    onClick={() => {
                      void simulation.setModule(device.deviceId, cage.id, selected === "" ? null : selected).then((reply) => {
                        setError(reply.ok ? null : formatCommandError(reply.code, reply.params));
                      });
                    }}
                  >
                    {fill(t.moduleSwap, { port: cage.id })}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
