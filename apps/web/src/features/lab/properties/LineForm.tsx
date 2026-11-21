import { addFault, lineLength, removeFault, setLine, type Line, type NfgDocument } from "@netforge/project";
import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { TextField } from "../../../components/ui/TextField";
import { fill, formatIssue, messages } from "../../../i18n";
import { hypothesesLines, lineEstimateLines, meters } from "../../../i18n/dsl";
import { useIsExercise } from "../../optics/hooks";
import { newEntityId } from "../actions";
import { useLabStore } from "../store";

const t = messages.dsl;

/** Lecture d'une longueur saisie à la française (virgule ou point, espaces ignorés). */
function parseMeters(value: string): number | null {
  const cleaned = value.trim().replace(/\s+/g, "").replace(",", ".");
  return /^\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : null;
}

/**
 * Ligne téléphonique d'un lien : longueurs des tronçons en 4/10 et 6/10 mm,
 * débits estimés avec leurs hypothèses, et ligne coupée (formateur, masquée en
 * exercice). Le moteur établit la synchronisation ; ce formulaire ne la décide pas.
 */
export function LineForm({ projectId, doc, linkId, line, disabled }: { projectId: string; doc: NfgDocument; linkId: string; line: Line; disabled: boolean }) {
  const exercise = useIsExercise(projectId);
  const [length04, setLength04] = useState(String(line.length04));
  const [length06, setLength06] = useState(String(line.length06));
  const [error, setError] = useState<string | null>(null);
  const [cutAt, setCutAt] = useState("");
  const [cutError, setCutError] = useState<string | null>(null);
  const link = doc.topology.links.find((item) => item.id === linkId);
  const origin = doc.topology.devices.find((device) => device.id === link?.endpoints[0].deviceId)?.name ?? "";
  const cut = doc.faults.find((fault) => fault.kind === "line-cut" && fault.target.kind === "link" && fault.target.linkId === linkId);

  return (
    <div className="flex flex-col gap-3">
      <form
        noValidate
        aria-label={t.lineTitle}
        className="flex flex-col gap-2 rounded-md border border-border p-3"
        onSubmit={(event) => {
          event.preventDefault();
          const a = parseMeters(length04);
          const b = parseMeters(length06);
          if (a === null || b === null) {
            setError(t.lineInvalid);
            return;
          }
          const result = useLabStore.getState().apply(projectId, (current) => setLine(current, { linkId, line: { length04: a, length06: b } }));
          setError(result && !result.ok ? result.errors.map(formatIssue).join(" ") : null);
        }}
      >
        <p className="text-xs font-semibold text-text">{t.lineTitle}</p>
        <TextField label={t.length04} inputMode="decimal" value={length04} disabled={disabled} onChange={(event) => { setLength04(event.target.value); }} />
        <TextField label={t.length06} inputMode="decimal" value={length06} disabled={disabled} error={error} onChange={(event) => { setLength06(event.target.value); }} />
        <p className="text-xs text-text-muted">{t.lineHint}</p>
        <Button type="submit" size="sm" disabled={disabled} className="self-start">
          {t.apply}
        </Button>
      </form>
      <section aria-label={t.estimateTitle} className="flex flex-col gap-1 rounded-md border border-border p-3">
        <h3 className="text-xs font-semibold text-text">{t.estimateTitle}</h3>
        <ul className="flex flex-col gap-0.5 text-sm text-text">
          {lineEstimateLines(line).map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <p className="text-xs text-text-muted">{t.estimateNote}</p>
        <details className="text-xs text-text">
          <summary className="cursor-pointer font-semibold">{t.hypothesesTitle}</summary>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-4">
            {hypothesesLines().map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </details>
      </section>
      {!exercise && (
        <section aria-label={t.faultsTitle} className="flex flex-col gap-2 rounded-md border border-dashed border-border p-3">
          <h3 className="text-xs font-semibold text-text">{t.faultsTitle}</h3>
          <p className="text-xs text-text-muted">{t.faultsHint}</p>
          {cut ? (
            <div className="flex items-center justify-between gap-2 text-sm text-text">
              <span>{fill(t.cutLine, { position: meters(cut.positionM ?? 0), device: origin })}</span>
              <Button
                size="sm"
                variant="ghost"
                disabled={disabled}
                onClick={() => {
                  useLabStore.getState().apply(projectId, (current) => removeFault(current, { id: cut.id }));
                }}
              >
                {t.cutRemove}
              </Button>
            </div>
          ) : (
            <form
              noValidate
              className="flex items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const position = parseMeters(cutAt);
                if (position === null || position > lineLength(line)) {
                  setCutError(fill(t.cutInvalid, { length: meters(lineLength(line)) }));
                  return;
                }
                const result = useLabStore.getState().apply(projectId, (current) => addFault(current, { id: newEntityId(), kind: "line-cut", target: { kind: "link", linkId }, extraLoss: null, positionM: position }));
                setCutError(result && !result.ok ? result.errors.map(formatIssue).join(" ") : null);
              }}
            >
              <TextField className="flex-1" label={fill(t.cutAt, { device: origin })} inputMode="decimal" value={cutAt} disabled={disabled} error={cutError} onChange={(event) => { setCutAt(event.target.value); }} />
              <Button type="submit" size="sm" disabled={disabled} className={cutError ? "mb-5" : ""}>
                {t.cutAdd}
              </Button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
