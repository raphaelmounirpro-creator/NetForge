import { Button } from "../../components/ui/Button";
import { fill, messages } from "../../i18n";
import { tracerouteLine, tracerouteSummary } from "../../i18n/simulation";
import { useObservationStore } from "./observation";
import type { SimulationSession } from "./store";

const t = messages.simulation;

export function TracerouteResults({ session }: { session: SimulationSession }) {
  const routes = [...session.pingOrder].reverse().flatMap((id) => {
    const view = session.pings[id];
    return view?.mode === "traceroute" ? [view] : [];
  });
  if (routes.length === 0) return <p className="p-3 text-sm text-text-muted">{t.traceroute.empty}</p>;
  return (
    <ul aria-label={t.traceroute.tab} className="h-full overflow-y-auto">
      {routes.map((view) => (
        <li key={view.id} className="border-b border-border px-3 py-2">
          <h3 className="font-mono text-sm font-semibold text-text">
            {fill(t.pingHeading, { source: session.devices[view.deviceId]?.name ?? view.deviceId, destination: view.destination })}
          </h3>
          <ol className="mt-1 space-y-0.5 font-mono text-xs">
            {view.attempts.map((attempt) => (
              <li key={attempt.sequence} className="flex flex-wrap items-center gap-x-2">
                <span>{tracerouteLine(attempt)}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={fill(t.traceroute.follow, { sequence: attempt.sequence })}
                  onClick={() => {
                    const observation = useObservationStore.getState();
                    observation.follow(`${view.id}#${String(attempt.sequence)}`);
                    observation.setDock("journal");
                  }}
                >
                  {t.journal}
                </Button>
              </li>
            ))}
          </ol>
          <p className="mt-1 text-xs font-semibold">{tracerouteSummary(view) ?? (view.attempts.length === 0 ? t.traceroute.queued : "")}</p>
        </li>
      ))}
    </ul>
  );
}
