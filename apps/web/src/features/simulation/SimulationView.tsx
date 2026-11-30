import { useEffect, useMemo } from "react";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { Tabs } from "../../components/ui/Tabs";
import { fill, formatIssue, messages } from "../../i18n";
import { diagnosticText } from "../../i18n/simulation";
import type { OpenProject } from "../lab/store";
import { TopologyCanvas } from "../lab/topology/TopologyCanvas";
import { ConsolePanel } from "./ConsolePanel";
import { PingResults } from "./PingResults";
import { TracerouteResults } from "./TracerouteResults";
import { simulation, useIsStale } from "./services";
import { SimulationBar } from "./SimulationBar";
import { LinkSupervision } from "./LinkSupervision";
import { NetworkCalculators } from "./NetworkCalculators";
import { useSimulationStore, type SimulationSession } from "./store";
import { TraceJournal } from "./TraceJournal";
import { WaitingHint } from "./WaitingHint";
import { useObservationStore, type DockTab } from "./observation";
import { DefensiveReport } from "./DefensiveReport";
import { HOST_TIMING } from "@netforge/engine";

const t = messages.simulation;

function Banners({ session, stale }: { session: SimulationSession; stale: boolean }) {
  const reset = (
    <Button size="sm" onClick={() => void simulation.reset()}>
      {t.reset}
    </Button>
  );
  return (
    <>
      {session.phase === "loading" && <Notice tone="info">{t.loading}</Notice>}
      {session.phase === "failed" && (
        <Notice tone="danger" title={t.loadFailed}>
          <ul className="list-disc pl-4">
            {session.loadIssues.map((issue) => (
              <li key={`${issue.code}-${JSON.stringify(issue.params)}`}>{formatIssue(issue)}</li>
            ))}
          </ul>
        </Notice>
      )}
      {session.workerError && (
        <Notice tone="danger" actions={reset}>
          {t.workerError}
        </Notice>
      )}
      {stale && (
        <Notice
          tone="warning"
          title={t.staleTitle}
          actions={
            <Button size="sm" variant="primary" onClick={() => void simulation.reset()}>
              {t.staleAction}
            </Button>
          }
        >
          {t.stale}
        </Notice>
      )}
      {session.diagnostic && (
        <Notice tone="danger" title={t.interruptedTitle} actions={reset}>
          {diagnosticText(session.diagnostic)}. {fill(t.interruptedRest, { pending: session.diagnostic.pendingEvents.toLocaleString("fr-FR") })}
        </Notice>
      )}
      {session.notice === "compute-budget" && session.mode === "paused" && (
        <Notice tone="warning">{fill(t.computeBudget, { seconds: HOST_TIMING.finishBudgetMs / 1000 })}</Notice>
      )}
      {session.lagging && session.mode === "playing" && <Notice tone="info">{t.lagging}</Notice>}
    </>
  );
}

/**
 * Vue Simulation : la topologie (déplacements autorisés), la barre de
 * simulation et les résultats du moteur. Un seul moteur est actif : la
 * simulation d'un autre projet reste en pause tant qu'on ne la remplace pas.
 */
export function SimulationView({ projectId, project }: { projectId: string; project: OpenProject }) {
  const session = useSimulationStore((state) => state.session);
  const stale = useIsStale(projectId);
  const dock = useObservationStore((state) => state.dock);
  const exchange = useObservationStore((state) => state.exchange);

  // Premier passage sur la vue : chargement automatique si aucune simulation n'existe.
  useEffect(() => {
    if (!useSimulationStore.getState().session) void simulation.start(projectId);
  }, [projectId]);

  const own = session?.projectId === projectId ? session : null;
  // Échange suivi : câbles empruntés par ses trames, mis en évidence sur le canevas.
  const journal = own?.journal;
  const highlighted = useMemo(() => {
    if (!journal || exchange === null) return undefined;
    const links = new Set<string>();
    for (const item of journal) {
      if (item.entry.exchange === exchange && item.entry.code === "eth.transmit" && typeof item.entry.params["linkId"] === "string") {
        links.add(item.entry.params["linkId"]);
      }
    }
    return links;
  }, [journal, exchange]);

  // Ports que le Spanning Tree empêche de transmettre (état calculé par le moteur).
  const devices = own?.devices;
  const blockedPorts = useMemo(() => {
    const blocked = new Map<string, string>();
    for (const device of Object.values(devices ?? {})) {
      for (const port of device.stp?.enabled ? device.stp.ports : []) {
        if (port.state !== "forwarding" && port.state !== "disabled") blocked.set(`${device.deviceId}/${port.portId}`, messages.simulation.stpStates[port.state]);
      }
    }
    return blocked;
  }, [devices]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-col gap-2 empty:hidden [&:not(:empty)]:p-2">
        {session && !own && (
          <Notice
            tone="info"
            actions={
              <Button size="sm" variant="primary" onClick={() => void simulation.start(projectId)}>
                {fill(t.startHere, { name: project.document.metadata.name })}
              </Button>
            }
          >
            {fill(t.otherProject, { name: session.projectName })}
          </Notice>
        )}
        {own && <Banners session={own} stale={stale} />}
      </div>
      <div className="relative min-h-0 flex-1">
        <TopologyCanvas projectId={projectId} project={project} mode="simulate" linkStates={own?.links} linkPhy={own?.linkPhy} highlightLinks={highlighted} blockedPorts={blockedPorts} />
      </div>
      {own && (
        <>
          <SimulationBar session={own} stale={stale} />
          <section aria-label={t.dock} className="h-64 shrink-0 border-t border-border bg-surface">
            <Tabs<DockTab>
              label={t.dock}
              size="sm"
              tabs={[
                { id: "journal", label: t.journal },
                { id: "pings", label: t.pings },
                { id: "traceroute", label: t.traceroute.tab },
                { id: "console", label: messages.console.tab },
                { id: "supervision", label: t.supervision.tab },
                { id: "calculators", label: t.calculators.tab },
                { id: "defense", label: messages.defensiveReport.tab },
              ]}
              selected={dock}
              onSelect={(tab) => {
                useObservationStore.getState().setDock(tab);
              }}
              className="h-full"
            >
              <div className="flex h-full min-h-0 flex-col">
                <WaitingHint session={own} />
                <div className="min-h-0 flex-1">
                  {dock === "journal" ? (
                    <TraceJournal session={own} />
                  ) : dock === "pings" ? (
                    <PingResults session={own} />
                  ) : dock === "traceroute" ? (
                    <TracerouteResults session={own} />
                  ) : dock === "supervision" ? (
                    <LinkSupervision session={own} />
                  ) : dock === "calculators" ? (
                    <NetworkCalculators document={project.document} />
                  ) : dock === "defense" ? (
                    <DefensiveReport session={own} />
                  ) : (
                    <ConsolePanel projectId={projectId} project={project} />
                  )}
                </div>
              </div>
            </Tabs>
          </section>
        </>
      )}
    </div>
  );
}
