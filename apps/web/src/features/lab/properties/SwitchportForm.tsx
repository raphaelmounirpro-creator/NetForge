import { formatVlanList, isVlanId, parseVlanList, setSwitchport, type Switchport } from "@netforge/project";
import { useLayoutEffect, useRef, useState, type SubmitEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { SelectField } from "../../../components/ui/SelectField";
import { TextField } from "../../../components/ui/TextField";
import { fill, formatIssue, messages } from "../../../i18n";
import { useLabStore } from "../store";

const t = messages.properties;

interface SwitchportFormProps {
  projectId: string;
  deviceId: string;
  portId: string;
  current: Switchport;
  disabled: boolean;
}

const vlanOf = (text: string): number | null => (/^[1-9]\d{0,3}$/.test(text.trim()) && isVlanId(Number(text)) ? Number(text) : null);

function draftFrom(current: Switchport) {
  return {
    applied: JSON.stringify(current),
    mode: current.mode,
    vlan: current.mode === "access" ? String(current.vlan) : "1",
    native: current.mode === "trunk" ? String(current.nativeVlan) : "1",
    allowed: current.mode === "trunk" ? formatVlanList(current.allowedVlans) : "all",
  };
}

type SwitchportErrors = Partial<Record<"vlan" | "native" | "allowed" | "form", string | undefined>>;

/** Port de switch : accès dans un VLAN ou trunk 802.1Q ; même commande que « access vlan » / « trunk » de la console. */
export function SwitchportForm({ projectId, deviceId, portId, current, disabled }: SwitchportFormProps) {
  const [draft, setDraft] = useState(() => draftFrom(current));
  const [errors, setErrors] = useState<SwitchportErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const focusError = useRef(false);
  const { mode, vlan, native, allowed } = draft;

  // Une modification par la console ou l’historique actualise le brouillon en gardant les contrôles montés.
  if (draft.applied !== JSON.stringify(current)) {
    setDraft(draftFrom(current));
    setErrors({});
  }

  useLayoutEffect(() => {
    if (focusError.current) {
      focusError.current = false;
      formRef.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus();
    }
  }, [errors]);

  const edit = (field: "vlan" | "native" | "allowed", value: string) => {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined, form: undefined }));
  };

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    let switchport: Switchport;
    if (mode === "access") {
      const id = vlanOf(vlan);
      if (id === null) {
        focusError.current = true;
        setErrors({ vlan: t.vlanInvalid });
        return;
      }
      switchport = { mode: "access", vlan: id };
    } else {
      const nativeId = vlanOf(native);
      const list = parseVlanList(allowed);
      if (nativeId === null || list === null) {
        focusError.current = true;
        setErrors({ ...(nativeId === null ? { native: t.vlanInvalid } : {}), ...(list === null ? { allowed: t.vlanListInvalid } : {}) });
        return;
      }
      switchport = { mode: "trunk", nativeVlan: nativeId, allowedVlans: list };
    }
    const result = useLabStore.getState().apply(projectId, (doc) => setSwitchport(doc, { deviceId, portId, switchport }));
    setErrors(result && !result.ok ? { form: result.errors.map(formatIssue).join(" ") } : {});
    if (result?.ok) setDraft(draftFrom(switchport));
  };

  const applied = current.mode === "access"
    ? fill(t.currentAccessVlan, { vlan: current.vlan })
    : fill(t.currentTrunkVlans, {
        native: current.nativeVlan,
        allowed: current.allowedVlans === "all" ? t.allVlans : formatVlanList(current.allowedVlans),
      });

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
      <p role="status" aria-atomic="true" className="flex flex-col gap-1 text-xs">
        <span className="font-semibold text-text">{t.currentVlanConfiguration}</span>
        <span className="wrap-anywhere text-text-muted">{applied}</span>
      </p>
      <SelectField
        label={fill(t.switchportMode, { port: portId })}
        value={mode}
        disabled={disabled}
        options={(["access", "trunk"] as const).map((value) => ({ value, label: t.switchportModes[value] }))}
        onChange={(event) => {
          const nextMode = event.target.value === "trunk" ? "trunk" : "access";
          setDraft((previous) => ({ ...previous, mode: nextMode }));
          setErrors({});
        }}
      />
      {mode === "access" ? (
        <TextField
          label={t.accessVlan}
          value={vlan}
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          error={errors.vlan ?? null}
          onChange={(event) => { edit("vlan", event.target.value); }}
        />
      ) : (
        <div className="flex flex-col gap-2">
          <TextField
            label={t.nativeVlan}
            value={native}
            inputMode="numeric"
            autoComplete="off"
            disabled={disabled}
            error={errors.native ?? null}
            onChange={(event) => { edit("native", event.target.value); }}
          />
          <TextField
            label={t.allowedVlans}
            hint={t.allowedHint}
            value={allowed}
            autoComplete="off"
            spellCheck={false}
            disabled={disabled}
            error={errors.allowed ?? null}
            onChange={(event) => { edit("allowed", event.target.value); }}
          />
        </div>
      )}
      {errors.form && (
        <p role="alert" className="text-xs text-danger">
          {errors.form}
        </p>
      )}
      <Button type="submit" size="sm" variant="primary" disabled={disabled} className="self-start">
        {t.apply}
      </Button>
    </form>
  );
}
