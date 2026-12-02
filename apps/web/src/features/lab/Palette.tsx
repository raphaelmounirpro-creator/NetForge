import { getModel, type DeviceModelId } from "@netforge/project";
import { Box, BrickWall, Building2, Cable, Cloud, CloudCog, EthernetPort, Funnel, GitFork, Laptop, Monitor, Network, PanelTop, Phone, PhoneCall, Plug, RadioTower, Router, Server, SquareStack, StickyNote, Wifi, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { fill, messages } from "../../i18n";
import { addDeviceAtViewCenter, addNoteAtViewCenter } from "./actions";
import { DRAG_TYPE } from "./topology/TopologyCanvas";
import { useLabStore, type OpenProject } from "./store";

const t = messages.palette;

interface Entry {
  model: DeviceModelId;
  label: string;
  hint: string;
  icon: LucideIcon;
}

const IP_ENTRIES: readonly Entry[] = [
  { model: "PC", label: t.pc, hint: t.pcHint, icon: Monitor },
  { model: "S-24", label: t.switch, hint: t.switchHint, icon: Network },
  { model: "S-24X", label: t.switch10g, hint: t.switch10gHint, icon: Network },
  { model: "S-8", label: t.switchFast, hint: t.switchFastHint, icon: Network },
  { model: "S-24S", label: t.switchSfp, hint: t.switchSfpHint, icon: Network },
  { model: "CAMPUS-24T-4G", label: t.campus24T4G, hint: t.campus24T4GHint, icon: Network },
  { model: "CAMPUS-24T-4X", label: t.campus24, hint: t.campus24Hint, icon: Network },
  { model: "CAMPUS-48T-4G", label: t.campus48T4G, hint: t.campus48T4GHint, icon: Network },
  { model: "CAMPUS-48T-4X", label: t.campus48, hint: t.campus48Hint, icon: Network },
  { model: "CAMPUS-24P-4G", label: t.campus24P4G, hint: t.campus24P4GHint, icon: Network },
  { model: "CAMPUS-24P-4X", label: t.campus24P, hint: t.campus24PHint, icon: Network },
  { model: "CAMPUS-48P-4G", label: t.campus48P4G, hint: t.campus48P4GHint, icon: Network },
  { model: "CAMPUS-48PL-4G", label: t.campus48PL4G, hint: t.campus48PL4GHint, icon: Network },
  { model: "CAMPUS-48PL-4X", label: t.campus48PL4X, hint: t.campus48PL4XHint, icon: Network },
  { model: "CAMPUS-24PXG-4X", label: t.campus24PXG4X, hint: t.campus24PXG4XHint, icon: Network },
  { model: "CAMPUS-48PXG-4X", label: t.campus48PXG4X, hint: t.campus48PXG4XHint, icon: Network },
  { model: "CAMPUS-24PXG-2Y", label: t.campus24PXG2Y, hint: t.campus24PXG2YHint, icon: Network },
  { model: "CAMPUS-48PXG-2Y", label: t.campus48PXG2Y, hint: t.campus48PXG2YHint, icon: Network },
  { model: "CAMPUS-CX-8P-2X2G", label: t.campusCx8P2X2G, hint: t.campusCx8P2X2GHint, icon: Network },
  { model: "CAMPUS-CX-12P-2X2G", label: t.campusCx12P2X2G, hint: t.campusCx12P2X2GHint, icon: Network },
  { model: "CAMPUS-CX-8P-2XGH", label: t.campusCx8P2XGH, hint: t.campusCx8P2XGHHint, icon: Network },
  { model: "CAMPUS-CX-12P-2XGH", label: t.campusCx12P2XGH, hint: t.campusCx12P2XGHHint, icon: Network },
  { model: "CAMPUS-CX-12T-2X2G", label: t.campusCx12T2X2G, hint: t.campusCx12T2X2GHint, icon: Network },
  { model: "CAMPUS-CX-8UXG-2X", label: t.campusCx8Uxg2X, hint: t.campusCx8UxgHint, icon: Network },
  { model: "CAMPUS-CX-8UXG-2XH", label: t.campusCx8Uxg2Xh, hint: t.campusCx8UxgHint, icon: Network },
  { model: "CAMPUS-CX-8PT-2G", label: t.campusCx8Pt, hint: t.campusCx8PtHint, icon: Network },
  ...(["24T", "24P", "24PB", "24PXG", "48T", "48P", "48PL", "48PB", "48PXG"] as const).map((profile) => ({
    model: `CAMPUS-M-${profile}` as const,
    label: fill(t.campusModular, { profile }),
    hint: t.campusModularHint,
    icon: Network,
  })),
  { model: "CAMPUS-48P-4X", label: t.campus48P, hint: t.campus48PHint, icon: Network },
  { model: "PC-100", label: t.pcFast, hint: t.pcFastHint, icon: Monitor },
  { model: "IOT-1", label: t.iotSensor, hint: t.iotSensorHint, icon: Monitor },
  { model: "SC-24P", label: t.managedSwitch, hint: t.managedSwitchHint, icon: CloudCog },
  { model: "CLOUD-8P-2G", label: t.cloud8P, hint: t.cloud8PHint, icon: CloudCog },
  { model: "ACCESS-16T-2G", label: t.access16T, hint: t.access16THint, icon: Network },
  { model: "R-200", label: t.router, hint: t.routerHint, icon: Router },
  { model: "R-SERIAL", label: t.serialRouter, hint: t.serialRouterHint, icon: Router },
  { model: "CONSOLE-1", label: t.consoleTerminal, hint: t.consoleTerminalHint, icon: Monitor },
  { model: "R-300", label: t.routerSfp, hint: t.routerSfpHint, icon: Router },
  { model: "NG-100", label: t.firewall, hint: t.firewallHint, icon: BrickWall },
  { model: "EDGE-FW-5G", label: t.edgeFw5G, hint: t.edgeFw5GHint, icon: BrickWall },
  { model: "CLOUD-1", label: t.cloudController, hint: t.cloudControllerHint, icon: Cloud },
  { model: "AP-1", label: t.accessPoint, hint: t.accessPointHint, icon: RadioTower },
  { model: "LAPTOP-1", label: t.laptop, hint: t.laptopHint, icon: Laptop },
];

const ACCESS_MODELS = [
  "ACCESS-8T-2G", "ACCESS-8P-2G", "ACCESS-8FP-2G", "ACCESS-16P-2G", "ACCESS-16FP-2G",
  "ACCESS-24T-4G", "ACCESS-24P-4G", "ACCESS-24FP-4G", "ACCESS-48T-4G", "ACCESS-48P-4G", "ACCESS-48FP-4G",
  "ACCESS-24T-4X", "ACCESS-24P-4X", "ACCESS-24FP-4X", "ACCESS-48T-4X", "ACCESS-48P-4X", "ACCESS-48FP-4X",
  "ACCESS-FE-24T-4G", "ACCESS-FE-24P-4G", "ACCESS-FE-48T-4G", "ACCESS-FE-48P-4G",
] as const satisfies readonly DeviceModelId[];
const MANAGED_MODELS = [
  "CLOUD-8T-2G", "CLOUD-8FP-2G", "CLOUD-24T-4G", "CLOUD-24P-4G", "CLOUD-48T-4G", "CLOUD-48P-4G", "CLOUD-48FP-4G",
] as const satisfies readonly DeviceModelId[];
const EDGE_MODELS = [
  "EDGE-SW-24T-4X", "EDGE-SW-24P-4X", "EDGE-SW-24FP-4X", "EDGE-SW-48T-4X", "EDGE-SW-48P-4X", "EDGE-SW-48FP-4X",
] as const satisfies readonly DeviceModelId[];

function vendorSwitchEntry(model: DeviceModelId, prefix: string, label: string): Entry {
  const hardware = getModel(model);
  const ports = hardware.ports.filter(({ medium }) => medium === "rj45");
  const cages = hardware.ports.filter(({ medium }) => medium === "sfp");
  return {
    model,
    label: fill(label, { reference: model.slice(prefix.length) }),
    hint: fill(t.vendorSwitchHint, {
      ports: ports.length, rate: ports[0]?.speedMbps === 100 ? t.vendorFast : t.vendorGigabit,
      uplinks: cages.length, module: hardware.cages?.maxSpeedMbps === 10000 ? "SFP+" : "SFP",
      poe: hardware.poeBudgetW === undefined ? "" : fill(t.vendorPoeHint, {
        ports: ports.filter(({ poeOut }) => poeOut !== false).length, budget: hardware.poeBudgetW,
      }),
    }),
    icon: Network,
  };
}

const VENDOR_ENTRIES: readonly { title: string; entries: readonly Entry[] }[] = [
  { title: t.vendorCisco, entries: ACCESS_MODELS.map((model) => vendorSwitchEntry(model, "ACCESS-", t.vendorAccess)) },
  { title: t.vendorMeraki, entries: [
    ...MANAGED_MODELS.map((model) => vendorSwitchEntry(model, "CLOUD-", t.vendorCloud)),
    { model: "CLOUD-AP-2G5", label: t.vendorAp, hint: t.vendorApHint, icon: RadioTower },
  ] },
  { title: t.vendorFortinet, entries: [
    ...EDGE_MODELS.map((model) => vendorSwitchEntry(model, "EDGE-SW-", t.vendorEdge)),
    { model: "EDGE-FW-10P", label: t.vendorFirewall, hint: t.vendorFirewallHint, icon: BrickWall },
  ] },
];

/** Accès xDSL : DSLAM côté central, modem côté abonné. */
const DSL_ENTRIES: readonly Entry[] = [
  { model: "DSLAM-A24", label: t.dslamAdsl, hint: t.dslamAdslHint, icon: Server },
  { model: "DSLAM-V24", label: t.dslamVdsl, hint: t.dslamVdslHint, icon: Server },
  { model: "BOX-DSL", label: t.boxDsl, hint: t.boxDslHint, icon: Router },
  { model: "CMTS-1", label: t.cmts, hint: t.cmtsHint, icon: Server },
  { model: "MODEM-CABLE", label: t.cableModem, hint: t.cableModemHint, icon: Router },
  { model: "FILTRE-ADSL", label: t.dslFilter, hint: t.dslFilterHint, icon: Funnel },
];

const POE_ENTRIES: readonly Entry[] = [
  { model: "PSE-4T-90W", label: t.poeSource, hint: t.poeSourceHint, icon: Plug },
  ...([["PD-5", 5], ["PD-6", 6], ["PD-7", 7], ["PD-8", 8]] as const).map(([model, poeClass]) => ({
    model,
    label: fill(t.poeDevice, { class: poeClass }),
    hint: t.poeDeviceHint,
    icon: Monitor,
  })),
];

/** Téléphonie : poste analogique et central simulé ; téléphone IP et IPBX (SIP). */
const PHONE_ENTRIES: readonly Entry[] = [
  { model: "TEL-A", label: t.analogPhone, hint: t.analogPhoneHint, icon: Phone },
  { model: "CENTRAL-24", label: t.exchange, hint: t.exchangeHint, icon: Building2 },
  { model: "TEL-IP", label: t.ipPhone, hint: t.ipPhoneHint, icon: PhoneCall },
  { model: "IPBX-1", label: t.ipbx, hint: t.ipbxHint, icon: Server },
];

/** Câblage cuivre passif : traversé par le lien Ethernet, jamais simulé lui-même. */
const CABLING_ENTRIES: readonly Entry[] = [
  { model: "PP-24", label: t.patchPanel, hint: t.patchPanelHint, icon: PanelTop },
  { model: "PM-2", label: t.outlet, hint: t.outletHint, icon: EthernetPort },
];

/** Ordre de la chaîne FTTH, du central à l'abonné ; le coupleur a son propre sélecteur de rapport. */
const FTTH_BEFORE: readonly Entry[] = [
  { model: "OLT-16", label: t.olt, hint: t.oltHint, icon: Server },
  { model: "OLT-XGS-8", label: t.oltXgs, hint: t.oltXgsHint, icon: Server },
  { model: "ODF-12", label: t.odf, hint: t.odfHint, icon: SquareStack },
];
const FTTH_AFTER: readonly Entry[] = [
  { model: "BPE-12", label: t.spliceBox, hint: t.spliceBoxHint, icon: Cable },
  { model: "PBO-8", label: t.pbo, hint: t.pboHint, icon: Box },
  { model: "PTO", label: t.pto, hint: t.ptoHint, icon: Plug },
  { model: "ONT-1G", label: t.ont, hint: t.ontHint, icon: Wifi },
  { model: "ONT-10G", label: t.ontXgs, hint: t.ontXgsHint, icon: Wifi },
];
const RATIOS = [2, 4, 8, 16, 32, 64] as const;
const splitterModel = (ratio: (typeof RATIOS)[number]): DeviceModelId => `SPL-${String(ratio)}` as DeviceModelId;

const entryClass =
  "flex w-full items-center gap-3 rounded-md border border-border bg-surface px-3 py-2 text-left transition-colors duration-(--duration-fast) hover:border-accent-text disabled:cursor-not-allowed disabled:opacity-50";

function EntryButton({ projectId, entry, editable }: { projectId: string; entry: Entry; editable: boolean }) {
  const { model, label, hint, icon: Icon } = entry;
  return (
    <button
      type="button"
      disabled={!editable}
      draggable={editable}
      onDragStart={(event) => {
        event.dataTransfer.setData(DRAG_TYPE, model);
        event.dataTransfer.effectAllowed = "copy";
      }}
      onClick={() => {
        addDeviceAtViewCenter(projectId, model);
      }}
      className={entryClass}
    >
      <Icon aria-hidden="true" size={20} className="shrink-0 text-text-muted" />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-text">{label}</span>
        <span className="block text-xs text-text-muted">{hint}</span>
      </span>
    </button>
  );
}

function SplitterEntry({ projectId, editable }: { projectId: string; editable: boolean }) {
  const id = useId();
  const [ratio, setRatio] = useState<(typeof RATIOS)[number]>(8);
  return (
    <div className="flex items-stretch gap-2">
      <div className="min-w-0 flex-1">
        <EntryButton
          projectId={projectId}
          editable={editable}
          entry={{ model: splitterModel(ratio), label: fill(t.splitter, { ratio }), hint: fill(t.splitterHint, { ratio }), icon: GitFork }}
        />
      </div>
      <label htmlFor={id} className="sr-only">
        {t.splitterRatio}
      </label>
      <select
        id={id}
        value={ratio}
        disabled={!editable}
        onChange={(event) => {
          setRatio(Number(event.target.value) as (typeof RATIOS)[number]);
        }}
        className="w-16 shrink-0 rounded-md border border-border-strong bg-canvas px-1 font-mono text-sm text-text disabled:opacity-50"
      >
        {RATIOS.map((value) => (
          <option key={value} value={value}>
            1:{value}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Palette d'équipements et liste structurée des équipements du projet (alternative au canevas). */
export function Palette({ projectId, project }: { projectId: string; project: OpenProject }) {
  const editable = project.access === "editor";
  const selectedId = project.selection?.kind === "device" ? project.selection.id : null;
  const selectedNote = project.selection?.kind === "annotation" ? project.selection.id : null;
  const notes = project.document.layout.annotations;
  return (
    <div className="flex h-full min-h-0 flex-col gap-5 overflow-y-auto p-4">
      <section aria-labelledby="palette-add" className="shrink-0">
        <h2 id="palette-add" className="text-xs font-semibold tracking-[0.12em] text-text-muted uppercase">
          {t.title}
        </h2>
        <p className="mt-1 text-xs text-text-muted">{t.dragHint}</p>
        <h3 className="mt-3 text-xs font-semibold text-text">{t.groupIp}</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {IP_ENTRIES.map((entry) => (
            <li key={entry.model}>
              <EntryButton projectId={projectId} entry={entry} editable={editable} />
            </li>
          ))}
        </ul>
        {VENDOR_ENTRIES.map(({ title, entries }) => (
          <details key={title} className="mt-3 rounded-md border border-border px-3 py-2">
            <summary className="cursor-pointer text-xs font-semibold text-text">{title}</summary>
            <ul className="mt-2 flex flex-col gap-2">
              {entries.map((entry) => (
                <li key={entry.model}>
                  <EntryButton projectId={projectId} entry={entry} editable={editable} />
                </li>
              ))}
            </ul>
          </details>
        ))}
        <h3 className="mt-4 text-xs font-semibold text-text">{t.groupCabling}</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {CABLING_ENTRIES.map((entry) => (
            <li key={entry.model}>
              <EntryButton projectId={projectId} entry={entry} editable={editable} />
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-xs font-semibold text-text">{t.groupDsl}</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {DSL_ENTRIES.map((entry) => (
            <li key={entry.model}>
              <EntryButton projectId={projectId} entry={entry} editable={editable} />
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-xs font-semibold text-text">{t.groupPoe}</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {POE_ENTRIES.map((entry) => (
            <li key={entry.model}>
              <EntryButton projectId={projectId} entry={entry} editable={editable} />
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-xs font-semibold text-text">{t.groupPhone}</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {PHONE_ENTRIES.map((entry) => (
            <li key={entry.model}>
              <EntryButton projectId={projectId} entry={entry} editable={editable} />
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-xs font-semibold text-text">{t.groupFtth}</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {FTTH_BEFORE.map((entry) => (
            <li key={entry.model}>
              <EntryButton projectId={projectId} entry={entry} editable={editable} />
            </li>
          ))}
          <li>
            <SplitterEntry projectId={projectId} editable={editable} />
          </li>
          {FTTH_AFTER.map((entry) => (
            <li key={entry.model}>
              <EntryButton projectId={projectId} entry={entry} editable={editable} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="palette-annotate" className="shrink-0">
        <h2 id="palette-annotate" className="text-xs font-semibold tracking-[0.12em] text-text-muted uppercase">
          {t.annotate}
        </h2>
        <button
          type="button"
          disabled={!editable}
          onClick={() => {
            addNoteAtViewCenter(projectId);
          }}
          className="mt-3 flex w-full items-center gap-3 rounded-md border border-border bg-surface px-3 py-2 text-left transition-colors duration-(--duration-fast) hover:border-accent-text disabled:cursor-not-allowed disabled:opacity-50"
        >
          <StickyNote aria-hidden="true" size={20} className="shrink-0 text-text-muted" />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-text">{t.addNote}</span>
            <span className="block text-xs text-text-muted">{t.addNoteHint}</span>
          </span>
        </button>
      </section>

      {/* shrink-0 : la palette défile en entier, aucune section ne s'écrase sous la suivante. */}
      <section aria-labelledby="palette-devices" className="shrink-0">
        <h2 id="palette-devices" className="text-xs font-semibold tracking-[0.12em] text-text-muted uppercase">
          {t.devicesTitle}
        </h2>
        {project.document.topology.devices.length === 0 ? (
          <p className="mt-3 text-sm text-text-muted">{t.noDevices}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1">
            {project.document.topology.devices.map((device) => {
              const selected = device.id === selectedId;
              return (
                <li key={device.id}>
                  <button
                    type="button"
                    aria-current={selected ? "true" : undefined}
                    onClick={() => {
                      useLabStore.getState().select(projectId, { kind: "device", id: device.id });
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-sm border px-2.5 py-1.5 text-left text-sm transition-colors duration-(--duration-fast) ${
                      selected ? "border-accent-text bg-surface-raised text-text" : "border-transparent text-text hover:border-border"
                    }`}
                  >
                    <span className="truncate font-medium">{device.name}</span>
                    <span className="shrink-0 text-xs text-text-muted">{getModel(device.model).kind === "pc" ? "PC" : device.model}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="palette-notes" className="shrink-0">
        <h2 id="palette-notes" className="text-xs font-semibold tracking-[0.12em] text-text-muted uppercase">
          {t.notesTitle}
        </h2>
        {notes.length === 0 ? (
          <p className="mt-3 text-sm text-text-muted">{t.noNotes}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1">
            {notes.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  aria-current={note.id === selectedNote ? "true" : undefined}
                  onClick={() => {
                    useLabStore.getState().select(projectId, { kind: "annotation", id: note.id });
                  }}
                  className={`w-full truncate rounded-sm border px-2.5 py-1.5 text-left text-sm transition-colors duration-(--duration-fast) ${
                    note.id === selectedNote ? "border-accent-text bg-surface-raised text-text" : "border-transparent text-text hover:border-border"
                  }`}
                >
                  {note.text}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
