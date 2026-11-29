import { applyConfigurationBatch, BATCH_MAX_CHANGES, BATCH_MAX_CHARS } from "@netforge/project";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { fill, formatIssue, messages } from "../../i18n";
import { useLabStore } from "./store";

const t = messages.configurationBatch;

export function ConfigurationBatch({ projectId, disabled }: { projectId: string; disabled: boolean }) {
  const [text, setText] = useState("");
  const [feedback, setFeedback] = useState<{ error: boolean; text: readonly string[] } | null>(null);

  function apply() {
    const state = useLabStore.getState();
    const current = state.projects[projectId];
    if (!current || current.access !== "editor") return;
    const result = applyConfigurationBatch(current.document, text);
    if (!result.ok) {
      const details = result.reason === "command"
        ? [fill(t.command, { operation: result.index }), ...result.errors.map(formatIssue)]
        : [t[result.reason]];
      setFeedback({ error: true, text: details });
      return;
    }
    if (state.apply(projectId, () => result)?.ok) {
      setFeedback({ error: false, text: [fill(t.done, { count: result.count })] });
    }
  }

  return (
    <section aria-labelledby="configuration-batch" className="mt-8 space-y-2">
      <h2 id="configuration-batch" className="text-base font-semibold text-text">{t.title}</h2>
      <p id="configuration-batch-help" className="text-sm text-text-muted">
        {fill(t.help, { max: BATCH_MAX_CHANGES, chars: BATCH_MAX_CHARS })}
      </p>
      <details className="text-sm">
        <summary>{t.example}</summary>
        <pre className="overflow-auto py-2 font-mono text-xs">{t.exampleJson}</pre>
      </details>
      <details className="text-sm">
        <summary>{t.policyTitle}</summary>
        <pre className="overflow-auto py-2 font-mono text-xs">{t.policyExample}</pre>
      </details>
      <label htmlFor="configuration-batch-input" className="block text-sm text-text">{t.input}</label>
      <textarea
        id="configuration-batch-input"
        aria-describedby="configuration-batch-help"
        className="block w-full rounded-sm border border-border bg-surface p-2 font-mono text-xs"
        rows={6}
        maxLength={BATCH_MAX_CHARS}
        value={text}
        disabled={disabled}
        onChange={(event) => { setText(event.target.value); setFeedback(null); }}
      />
      <Button size="sm" disabled={disabled || !text.trim()} onClick={apply}>{t.apply}</Button>
      {feedback && (
        <div role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-sm text-danger" : "text-sm text-text"}>
          {feedback.text.map((part, index) => <p key={index}>{part}</p>)}
        </div>
      )}
    </section>
  );
}
