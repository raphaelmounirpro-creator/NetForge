import { mfaEnabledResponseSchema, mfaRecoveryResponseSchema, mfaSetupResponseSchema, type MfaSetupResponse } from "@netforge/contracts";
import { useState, type SubmitEvent } from "react";
import { Link } from "../app/router";
import { Button } from "../components/ui/Button";
import { Notice } from "../components/ui/Notice";
import { TextField } from "../components/ui/TextField";
import { apiRequest, errorCode } from "../features/account/api";
import { apiErrorText } from "../features/account/errors";
import { PasswordField } from "../features/account/fields";
import { useAccountStore } from "../features/account/store";
import { AccountRequired } from "../features/evaluations/AccountRequired";
import { messages } from "../i18n";

const t = messages.mfa;

function SecuritySettings({ enabled }: { enabled: boolean }) {
  const [setup, setSetup] = useState<MfaSetupResponse | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (setup) {
        const result = await apiRequest("POST", "/auth/mfa/enable", mfaEnabledResponseSchema, { setup: setup.setup, code });
        useAccountStore.getState().signedIn(result.account);
        setCodes(result.recoveryCodes);
        setSetup(null);
      } else if (enabled) {
        const result = await apiRequest("POST", "/auth/mfa/recovery", mfaRecoveryResponseSchema, { password, code });
        setCodes(result.recoveryCodes);
      } else {
        setSetup(await apiRequest("POST", "/auth/mfa/setup", mfaSetupResponseSchema, { password }));
      }
      setPassword("");
      setCode("");
    } catch (failure) {
      setCode("");
      if (errorCode(failure) === "auth.mfa-expired") setSetup(null);
      setError(apiErrorText(failure));
    } finally {
      setBusy(false);
    }
  }

  if (codes) return (
    <section aria-labelledby="recovery-title" className="space-y-3 rounded-md border border-border bg-surface p-4">
      <h2 id="recovery-title" className="text-lg font-semibold">{t.backupTitle}</h2>
      <p className="text-sm">{t.backupIntro}</p>
      <ul className="space-y-1 select-all font-mono text-sm">{codes.map((item) => <li key={item}>{item}</li>)}</ul>
      <Button type="button" onClick={() => { setCodes(null); }}>{t.closeCodes}</Button>
    </section>
  );

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4 rounded-md border border-border bg-surface p-4" aria-busy={busy}>
      {setup ? <>
        <p className="text-sm">{t.setupIntro}</p>
        <a href={setup.uri} className="text-sm text-accent-text underline">{t.openAuthenticator}</a>
        <TextField label={t.setupKey} name="setup-key" value={setup.secret} readOnly autoComplete="off" />
      </> : <>
        <p className="text-sm">{enabled ? t.activeIntro : t.inactiveIntro}</p>
        <PasswordField label={messages.account.password} name="password" required autoComplete="current-password" value={password} onChange={(event) => { setPassword(event.target.value); }} />
      </>}
      {(setup || enabled) && (
        <TextField label={setup ? t.totpCode : t.code} name="code" required maxLength={setup ? 6 : 64} inputMode={setup ? "numeric" : "text"} autoComplete="one-time-code" spellCheck={false} value={code} onChange={(event) => { setCode(event.target.value); }} />
      )}
      {error && <Notice tone="danger"><span role="alert">{error}</span></Notice>}
      <Button type="submit" variant="primary" busy={busy} className="self-start">{setup ? t.activate : enabled ? t.renewCodes : t.prepare}</Button>
    </form>
  );
}

export function AccountSecurityPage() {
  const account = useAccountStore((state) => state.account);
  const status = useAccountStore((state) => state.status);
  return (
    <div className="mx-auto max-w-lg space-y-4 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">{t.title}</h1>
      {status === "checking" ? <p role="status">{messages.account.checking}</p>
        : status === "signed-in" && account ? <SecuritySettings key={account.id} enabled={account.mfaEnabled} />
        : <AccountRequired path="/securite-compte" />}
      <Link to="/classes" className="inline-block text-sm text-accent-text underline">{messages.classrooms.title}</Link>
    </div>
  );
}
