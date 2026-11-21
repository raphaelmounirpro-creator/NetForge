import { setPbxExtension, setSipAccount, setVoicePriority, type CommandResult } from "@netforge/project";
import { useId, useState, type SubmitEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { TextField } from "../../../components/ui/TextField";
import { fill, formatIssue, messages } from "../../../i18n";
import { useLabStore } from "../store";

const t = messages.properties;

const errorsOf = (result: CommandResult | null) => (result && !result.ok ? result.errors.map(formatIssue).join(" ") : null);

/** Compte SIP d'un téléphone IP (v41) : même commande que « sip server … extension … » et « sip clear ». */
export function SipAccountForm({
  projectId,
  deviceId,
  current,
  disabled,
}: {
  projectId: string;
  deviceId: string;
  current: { readonly server: string; readonly extension: string } | null;
  disabled: boolean;
}) {
  const headingId = useId();
  const [server, setServer] = useState(current?.server ?? "");
  const [extension, setExtension] = useState(current?.extension ?? "");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setSipAccount(doc, { deviceId, account: { server, extension } }))));
  };
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 border-t border-border pt-4">
      <h3 id={headingId} className="text-sm font-semibold text-text">
        {t.sipTitle}
      </h3>
      <p className="text-xs text-text-muted">{current ? t.sipHint : t.sipNone}</p>
      <form onSubmit={submit} noValidate aria-labelledby={headingId} className="flex flex-col gap-2">
        <TextField
          label={t.sipServer}
          value={server}
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          onChange={(event) => {
            setServer(event.target.value);
          }}
        />
        <TextField
          label={t.sipExtension}
          value={extension}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          error={error}
          onChange={(event) => {
            setExtension(event.target.value);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" variant="primary" disabled={disabled}>
            {t.sipApply}
          </Button>
          {current && (
            <Button
              size="sm"
              variant="ghost"
              disabled={disabled}
              onClick={() => {
                setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setSipAccount(doc, { deviceId, account: null }))));
              }}
            >
              {t.sipClear}
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}

/** Extensions d'un IPBX (v41) : mêmes commandes que « extension add » et « extension delete ». */
export function PbxExtensionsSection({ projectId, deviceId, extensions, disabled }: { projectId: string; deviceId: string; extensions: readonly string[]; disabled: boolean }) {
  const headingId = useId();
  const [extension, setExtension] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const message = errorsOf(useLabStore.getState().apply(projectId, (doc) => setPbxExtension(doc, { deviceId, extension, present: true })));
    setError(message);
    if (message === null) setExtension("");
  };
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 border-t border-border pt-4">
      <h3 id={headingId} className="text-sm font-semibold text-text">
        {t.pbxTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.pbxHint}</p>
      {extensions.length === 0 ? (
        <p className="text-sm text-text-muted">{t.pbxNone}</p>
      ) : (
        <ul aria-label={t.pbxTitle} className="flex flex-col gap-1">
          {extensions.map((item) => (
            <li key={item} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1.5">
              <span className="font-mono text-xs text-text">{item}</span>
              <Button
                size="sm"
                variant="ghost"
                disabled={disabled}
                aria-label={fill(t.pbxRemove, { extension: item })}
                onClick={() => {
                  setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setPbxExtension(doc, { deviceId, extension: item, present: false }))));
                }}
              >
                {t.remove}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate className="flex items-end gap-2">
        <TextField
          className="flex-1"
          label={t.pbxNew}
          value={extension}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          error={error}
          onChange={(event) => {
            setExtension(event.target.value);
          }}
        />
        <Button type="submit" size="sm" variant="primary" disabled={disabled} className={error ? "mb-5" : ""}>
          {t.pbxAdd}
        </Button>
      </form>
    </section>
  );
}

/** Priorité à la voix d'un équipement qui achemine des trames (v42) : même commande que « voice-priority enable|disable ». */
export function VoicePriorityToggle({ projectId, deviceId, enabled, disabled }: { projectId: string; deviceId: string; enabled: boolean; disabled: boolean }) {
  const checkboxId = useId();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <input
          id={checkboxId}
          type="checkbox"
          checked={enabled}
          disabled={disabled}
          onChange={(event) => {
            const checked = event.target.checked;
            setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setVoicePriority(doc, { deviceId, enabled: checked }))));
          }}
        />
        <label htmlFor={checkboxId} className="text-sm text-text">
          {t.voicePriority}
        </label>
      </div>
      <p className="text-xs text-text-muted">{t.voicePriorityHint}</p>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
