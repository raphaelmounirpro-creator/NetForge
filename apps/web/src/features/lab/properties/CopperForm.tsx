import { COPPER_CATEGORIES, COPPER_SHIELDINGS, COPPER_WIRINGS, setCopper, shieldingAllowed, type Copper, type CopperCategory, type CopperShielding, type CopperWiring } from "@netforge/project";
import { useId, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { TextField } from "../../../components/ui/TextField";
import { fill, formatIssue, messages } from "../../../i18n";
import { useLabStore } from "../store";

const t = messages.properties;
const selectClass = "min-h-9 w-full rounded-sm border border-border-strong bg-canvas px-2 text-sm text-text disabled:opacity-60";

/**
 * Câble cuivre d'un lien : catégorie, blindage, brochage de chaque extrémité
 * (droit ou croisé, rappelé en clair) et longueur réelle (virgule acceptée).
 * Le formulaire décrit le câble ; le lien et son débit sont établis par le moteur.
 */
export function CopperForm({
  projectId,
  linkId,
  copper,
  ends,
  disabled,
}: {
  projectId: string;
  linkId: string;
  copper: Copper;
  ends: readonly [{ device: string; port: string }, { device: string; port: string }];
  disabled: boolean;
}) {
  const id = useId();
  const [category, setCategory] = useState<CopperCategory>(copper.category);
  const [shielding, setShielding] = useState<CopperShielding>(copper.shielding);
  const [wiring, setWiring] = useState<[CopperWiring, CopperWiring]>([copper.ends[0], copper.ends[1]]);
  const [length, setLength] = useState(String(copper.length).replace(".", ","));
  const [error, setError] = useState<string | null>(null);
  const crossed = wiring[0] !== wiring[1];

  return (
    <form
      noValidate
      aria-label={t.copperTitle}
      className="flex flex-col gap-2 rounded-md border border-border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const cleaned = length.trim().replace(/\s+/g, "").replace(",", ".");
        if (!/^\d+(\.\d+)?$/.test(cleaned)) {
          setError(t.copperInvalid);
          return;
        }
        const result = useLabStore.getState().apply(projectId, (doc) => setCopper(doc, { linkId, copper: { category, shielding, ends: wiring, length: Number(cleaned) } }));
        setError(result && !result.ok ? result.errors.map(formatIssue).join(" ") : null);
      }}
    >
      <p className="text-xs font-semibold text-text">{t.copperTitle}</p>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-category`} className="text-xs font-medium text-text">
          {t.copperCategory}
        </label>
        <select
          id={`${id}-category`}
          className={selectClass}
          value={category}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value as CopperCategory;
            setCategory(next);
            // Catégories 7 et 7A : seul le blindage S/FTP existe.
            if (!shieldingAllowed(next, shielding)) setShielding("S/FTP");
          }}
        >
          {COPPER_CATEGORIES.map((value) => (
            <option key={value} value={value}>
              {t.copperCategories[value]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-shielding`} className="text-xs font-medium text-text">
          {t.copperShielding}
        </label>
        <select
          id={`${id}-shielding`}
          className={selectClass}
          value={shielding}
          disabled={disabled}
          aria-describedby={`${id}-shielding-hint`}
          onChange={(event) => {
            setShielding(event.target.value as CopperShielding);
          }}
        >
          {COPPER_SHIELDINGS.filter((value) => shieldingAllowed(category, value)).map((value) => (
            <option key={value} value={value}>
              {t.copperShieldings[value]}
            </option>
          ))}
        </select>
        <p id={`${id}-shielding-hint`} className="text-xs text-text-muted">
          {t.copperShieldingHint}
        </p>
      </div>
      {ends.map((end, index) => (
        <div key={`${end.device}-${end.port}`} className="flex flex-col gap-1">
          <label htmlFor={`${id}-end-${String(index)}`} className="text-xs font-medium text-text">
            {fill(t.copperEnd, { device: end.device, port: end.port })}
          </label>
          <select
            id={`${id}-end-${String(index)}`}
            className={selectClass}
            value={wiring[index]}
            disabled={disabled}
            onChange={(event) => {
              const value = event.target.value as CopperWiring;
              setWiring((current) => (index === 0 ? [value, current[1]] : [current[0], value]));
            }}
          >
            {COPPER_WIRINGS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
      ))}
      <p className="text-xs text-text-muted" aria-live="polite">
        {crossed ? t.copperKind.crossover : t.copperKind.straight}
      </p>
      <TextField
        label={t.copperLength}
        hint={t.copperLengthHint}
        value={length}
        inputMode="decimal"
        autoComplete="off"
        error={error}
        disabled={disabled}
        onChange={(event) => {
          setLength(event.target.value);
        }}
      />
      <Button type="submit" size="sm" variant="primary" className="self-start" disabled={disabled}>
        {t.apply}
      </Button>
    </form>
  );
}
