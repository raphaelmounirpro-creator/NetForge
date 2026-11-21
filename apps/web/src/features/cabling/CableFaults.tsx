import { addFault, COPPER_FAULT_KINDS, COPPER_FAULT_PARAMETERS, COPPER_PAIRS, isCopperFault, removeFault, type CopperFaultKind, type CopperPair, type Link, type NfgDocument } from "@netforge/project";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { SelectField } from "../../components/ui/SelectField";
import { TextField } from "../../components/ui/TextField";
import { fill, formatIssue, messages } from "../../i18n";
import { copperFaultText, endLabel, formatDistance } from "../../i18n/cabling";
import { newEntityId } from "../lab/actions";
import { useLabStore } from "../lab/store";

const t = messages.cabling;

/** Lecture d'une distance saisie à la française (virgule ou point). */
function parseMeters(value: string): number | null {
  const cleaned = value.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : null;
}

/** Formateur : défauts du câble sélectionné, ajout et retrait (mêmes commandes que l'import d'un projet). */
export function CableFaults({ projectId, doc, link, editable }: { projectId: string; doc: NfgDocument; link: Link; editable: boolean }) {
  const [kind, setKind] = useState<CopperFaultKind>("pair-open");
  const [pair, setPair] = useState<CopperPair>("brown");
  const [otherPair, setOtherPair] = useState<CopperPair | "">("");
  const [end, setEnd] = useState<0 | 1>(0);
  const [position, setPosition] = useState("");
  const [error, setError] = useState<string | null>(null);
  const spec = COPPER_FAULT_PARAMETERS[kind];
  const length = link.copper?.length ?? 0;
  const faults = doc.faults.filter((fault) => isCopperFault(fault.kind) && fault.target.kind === "link" && fault.target.linkId === link.id);
  const otherOptions = COPPER_PAIRS.filter((item) => item !== pair).map((item) => ({ value: item, label: t.pairs[item] }));
  const chosenOther = otherPair !== "" && otherPair !== pair ? otherPair : null;

  const submit = () => {
    const positionM = spec.position ? parseMeters(position) : null;
    if (spec.position && (positionM === null || positionM > length)) {
      setError(fill(t.faults.invalidPosition, { length: formatDistance(length) }));
      return;
    }
    const result = useLabStore.getState().apply(projectId, (current) =>
      addFault(current, {
        id: newEntityId(),
        kind,
        target: { kind: "link", linkId: link.id },
        extraLoss: null,
        positionM,
        pair: spec.pair ? pair : null,
        otherPair: spec.otherPair === "none" ? null : spec.otherPair === "required" ? (chosenOther ?? otherOptions[0]?.value ?? null) : chosenOther,
        end: spec.end ? end : null,
      }),
    );
    setError(!result ? t.faults.readonly : result.ok ? null : result.errors.map(formatIssue).join(" "));
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <h3 className="text-sm font-semibold text-text">{t.faults.title}</h3>
      <p className="text-xs text-text-muted">{t.faults.hint}</p>
      {faults.length === 0 ? (
        <p className="text-sm text-text-muted">{t.faults.none}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {faults.map((fault) => {
            const label = copperFaultText(doc, fault);
            return (
              <li key={fault.id} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1 text-sm">
                <span className="text-text">{label}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!editable}
                  aria-label={fill(t.faults.remove, { label })}
                  onClick={() => {
                    useLabStore.getState().apply(projectId, (current) => removeFault(current, { id: fault.id }));
                  }}
                >
                  {t.faults.removeShort}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <form
        noValidate
        aria-label={t.faults.form}
        className="flex flex-col gap-2 rounded-md border border-dashed border-border p-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <SelectField
          label={t.faults.kind}
          value={kind}
          disabled={!editable}
          options={COPPER_FAULT_KINDS.map((value) => ({ value, label: t.faultKinds[value] }))}
          onChange={(event) => {
            const next = COPPER_FAULT_KINDS.find((value) => value === event.target.value);
            if (next) setKind(next);
            setError(null);
          }}
        />
        {spec.pair && (
          <SelectField
            label={t.faults.pair}
            value={pair}
            disabled={!editable}
            options={COPPER_PAIRS.map((value) => ({ value, label: t.pairs[value] }))}
            onChange={(event) => {
              const next = COPPER_PAIRS.find((value) => value === event.target.value);
              if (next) setPair(next);
            }}
          />
        )}
        {spec.otherPair !== "none" && (
          <SelectField
            label={t.faults.otherPair}
            value={chosenOther ?? (spec.otherPair === "required" ? (otherOptions[0]?.value ?? "") : "")}
            disabled={!editable}
            options={[...(spec.otherPair === "optional" ? [{ value: "", label: t.faults.otherPairNone }] : []), ...otherOptions]}
            onChange={(event) => {
              setOtherPair(COPPER_PAIRS.find((value) => value === event.target.value) ?? "");
            }}
          />
        )}
        {spec.end && (
          <SelectField
            label={t.faults.end}
            value={String(end)}
            disabled={!editable}
            options={([0, 1] as const).map((value) => ({ value: String(value), label: endLabel(doc, link, value) }))}
            onChange={(event) => {
              setEnd(event.target.value === "1" ? 1 : 0);
            }}
          />
        )}
        {spec.position && (
          <TextField
            label={fill(t.faults.position, { device: endLabel(doc, link, 0) })}
            inputMode="decimal"
            value={position}
            disabled={!editable}
            error={error}
            onChange={(event) => {
              setPosition(event.target.value);
            }}
          />
        )}
        {error && !spec.position && <p className="text-xs text-danger">{error}</p>}
        <Button type="submit" size="sm" disabled={!editable}>
          {t.faults.add}
        </Button>
      </form>
    </div>
  );
}
