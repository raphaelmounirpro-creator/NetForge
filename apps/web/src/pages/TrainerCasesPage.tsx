import { trainerCasesSchema, type TrainerCases } from "@netforge/contracts";
import { useEffect, useState } from "react";
import { Link } from "../app/router";
import { Notice } from "../components/ui/Notice";
import { apiRequest, errorCode } from "../features/account/api";
import { useAccountStore } from "../features/account/store";
import { AccountRequired } from "../features/evaluations/AccountRequired";
import { fill, messages } from "../i18n";

const t = messages.trainerCases;

function CorrectedSheet({ sheet }: { sheet: TrainerCases["cases"][number]["initial"] }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-text-muted">{sheet.observations}</p>
      <h3 className="font-semibold text-text">{t.corrections} · {fill(t.total, { points: sheet.corrections.reduce((sum, item) => sum + item.points, 0) })}</h3>
      <ol className="list-decimal space-y-3 pl-5 text-sm text-text">
        {sheet.corrections.map(({ prompt, answer, explanation, points }) => (
          <li key={prompt}>
            <p className="font-medium">{prompt} · {fill(t.points, { points })}</p>
            <p className="mt-1 font-semibold">{answer}</p>
            <p>{explanation}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PrivateCases({ path }: { path: string }) {
  const [data, setData] = useState<TrainerCases | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void apiRequest("GET", path, trainerCasesSchema).then((response) => {
      if (active) setData(response);
    }, (failure: unknown) => {
      if (active) setError(messages.apiErrors[errorCode(failure)]);
    });
    return () => { active = false; };
  }, [path]);

  if (error) return <Notice tone="warning">{error}</Notice>;
  if (!data) return <p role="status" className="text-sm text-text-muted">{t.loading}</p>;
  return (
    <div className="space-y-5">
      {data.cases.map((item) => (
        <section key={item.id} aria-labelledby={`trainer-${item.id}`} className="space-y-4 rounded-md border border-border bg-surface p-4">
          <h2 id={`trainer-${item.id}`} className="text-lg font-semibold text-text">{item.title}</h2>
          <CorrectedSheet sheet={item.initial} />
          <div className="border-t border-border pt-3">
            <h3 className="font-semibold text-text">{t.mistakes}</h3>
            <ul className="list-disc pl-5 text-sm text-text">{item.commonMistakes.map((line) => <li key={line}>{line}</li>)}</ul>
          </div>
          <details className="border-t border-border pt-3">
            <summary className="cursor-pointer font-semibold text-text">{messages.lessons.variants}</summary>
            <div className="mt-3 space-y-3">
              {item.variants.map((sheet, index) => (
                <details key={index} className="rounded-md border border-border p-3">
                  <summary className="cursor-pointer text-text">{fill(messages.lessons.variant, { number: index + 1 })}</summary>
                  <div className="mt-3"><CorrectedSheet sheet={sheet} /></div>
                </details>
              ))}
            </div>
          </details>
        </section>
      ))}
    </div>
  );
}

export function TrainerCasesPage({ id }: { id: string }) {
  const status = useAccountStore((state) => state.status);
  const path = `/classes/${id}/fiches-formateur`;
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link to="/classes" className="text-sm font-medium text-accent-text underline underline-offset-4">{t.back}</Link>
      <h1 className="text-2xl font-semibold text-text">{t.title}</h1>
      {status === "signed-in" ? <PrivateCases key={id} path={path} /> : <AccountRequired path="/classes" />}
    </div>
  );
}
