import {
  isForwarding,
  isConsoleCable,
  setDocsisLink,
  disconnect,
  editAnnotation,
  getModel,
  isOptical,
  ponTechnologyOf,
  removeAnnotation,
  removeDevice,
  renameDevice,
  renameProject,
  setDefaultGateway,
  setDeviceLocation,
  setOntSerial,
  switchportOf,
  configureIpv6Interface,
  supportsIpv6Port,
  validateDocument,
  type Device,
  type Issue,
  type NfgDocument,
  isManagedModel,
  MANAGEMENT_INTERFACE,
  formatVlanList,
  POE_CLASS_PSE_W,
  type NfgDocument as CloudDocument,
  isCopperMedium,
  isPassiveCopper,
  passThroughPort,
  setLinkLabel,
  setPortLabel,
  setMacLimit,
  setDhcpGuard,
  setArpBindings,
  effectiveMedium,
  devicePoeBudget,
  isCage,
  FILTER_PORTS,
  isLineFilter,
  isVoiceDevice,
  nextFreeNumber,
  setLineNumber,
  VOICE_PRIORITY_KINDS,
} from "@netforge/project";
import { useIsExercise } from "../../optics/hooks";
import { formatPhoneNumber } from "../../../i18n/telephony";
import { PbxExtensionsSection, SipAccountForm, VoicePriorityToggle } from "./SipForms";
import { ModuleForm } from "./ModuleForm";
import { CampusHardwareForm } from "./CampusHardwareForm";
import { LineForm } from "./LineForm";
import { useMemo, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { Notice } from "../../../components/ui/Notice";
import { Tabs } from "../../../components/ui/Tabs";
import { fill, formatIssue, messages } from "../../../i18n";
import { copperPortsText } from "../../../i18n/copper";
import { formatWatts } from "../../../i18n/simulation";
import { useLabStore, type OpenProject } from "../store";
import { ConnectForm } from "./ConnectForm";
import { CopperForm } from "./CopperForm";
import { FiberForm } from "./FiberForm";
import { Ipv4Form } from "./Ipv4Form";
import { DhcpMode, DhcpPools } from "./DhcpForms";
import { DnsServerForm, DnsServiceSection } from "./DnsForms";
import { FirewallPortForm, FirewallTab } from "./FirewallTab";
import { ListeningSection } from "./ListeningSection";
import { SubinterfacesSection } from "./SubinterfacesSection";
import { SwitchportForm } from "./SwitchportForm";
import { PonTab } from "./PonTab";
import { RoutesTab } from "./RoutesTab";
import { SingleFieldForm } from "./SingleFieldForm";
import { StpForm } from "./StpForm";
import { LocationForm } from "./LocationForm";

const t = messages.properties;
type DeviceTab = "general" | "interfaces" | "routes" | "pon" | "firewall";

function findLinkOnPort(doc: NfgDocument, deviceId: string, portId: string) {
  return doc.topology.links.find((link) => link.endpoints.some((end) => end.deviceId === deviceId && end.portId === portId));
}

function deviceName(doc: NfgDocument, deviceId: string): string {
  return doc.topology.devices.find((device) => device.id === deviceId)?.name ?? deviceId;
}

/** Avertissements concernant un équipement (ou dont il est l'autre partie). */
export function deviceIssues(issues: readonly Issue[], deviceId: string): Issue[] {
  return issues.filter((issue) => issue.params["deviceId"] === deviceId || issue.params["otherDeviceId"] === deviceId);
}

function IssueList({ issues }: { issues: readonly Issue[] }) {
  if (issues.length === 0) return null;
  return (
    <Notice tone="warning" title={t.warnings}>
      <ul className="list-disc space-y-1 pl-4">
        {issues.map((issue) => (
          <li key={`${issue.code}-${JSON.stringify(issue.params)}`}>{formatIssue(issue)}</li>
        ))}
      </ul>
    </Notice>
  );
}

function ProjectProperties({ projectId, project }: { projectId: string; project: OpenProject }) {
  const { document: doc } = project;
  return (
    <div className="flex flex-col gap-4 p-4">
      <h2 className="text-base font-semibold text-text">{t.projectTitle}</h2>
      <SingleFieldForm
        key={doc.metadata.name}
        label={t.projectName}
        initial={doc.metadata.name}
        disabled={project.access !== "editor"}
        onApply={(name) => useLabStore.getState().apply(projectId, (current) => renameProject(current, { name }))}
      />
      <p className="text-sm text-text-muted">
        {fill(t.summary, { devices: doc.topology.devices.length, links: doc.topology.links.length })}
      </p>
      <p className="text-sm text-text-muted">{t.hint}</p>
      <p className="text-xs text-text-muted">{messages.storage.guestNotice}</p>
    </div>
  );
}

function GeneralTab({ projectId, project, device }: { projectId: string; project: OpenProject; device: Device }) {
  const model = getModel(device.model);
  const editable = project.access === "editor";
  const technology = ponTechnologyOf(device.model);
  const serial = project.document.configurations[device.id]?.serialNumber ?? "";
  const trustedPorts = project.document.configurations[device.id]?.dhcpTrustedPorts;
  const arpBindings = project.document.configurations[device.id]?.arpBindings?.join(",") ?? "";
  const budget = devicePoeBudget(device);
  return (
    <div className="flex flex-col gap-4 p-4">
      <SingleFieldForm
        key={device.name}
        label={t.name}
        hint={t.nameHint}
        initial={device.name}
        disabled={!editable}
        onApply={(name) => useLabStore.getState().apply(projectId, (doc) => renameDevice(doc, { deviceId: device.id, name }))}
      />
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-text-muted">{t.model}</dt>
        <dd className="text-text">{device.model}</dd>
        <dt className="text-text-muted">{t.type}</dt>
        <dd className="text-text">{device.model === "CMTS-1" ? t.cmts : device.model === "MODEM-CABLE" ? t.cableModem : t.kind[model.kind]}</dd>
        <dt className="text-text-muted">{t.portsLabel}</dt>
        <dd className="text-text">
          {isOptical(model.kind)
            ? fill(t.portsFiber, { count: model.ports.length })
            : isPassiveCopper(model.kind)
              ? fill(t.portsPassive, { jacks: model.ports.filter((port) => port.medium === "rj45").length, rear: model.ports.filter((port) => port.medium === "idc").length })
              : model.dsl || isVoiceDevice(model.kind) || isLineFilter(model.kind)
                ? [fill(t.portsLine, { count: model.ports.filter((port) => port.medium === "rj11").length }), copperPortsText(model)].filter(Boolean).join(" ; ")
              : model.ports.every((port) => port.medium === "wifi")
                ? fill(t.portsWifi, { count: model.ports.length })
                : copperPortsText(model)}
        </dd>
        {budget !== undefined && (
          <>
            <dt className="text-text-muted">{device.model === "CAMPUS-CX-8PT-2G" ? t.poeAuxBudget : t.poeBudget}</dt>
            <dd className="text-text">{fill(t.poeBudgetValue, { watts: formatWatts(budget) })}</dd>
          </>
        )}
        {model.poeClass !== undefined && (
          <>
            <dt className="text-text-muted">{t.poeDemand}</dt>
            <dd className="text-text">{fill(t.poeDemandValue, { class: model.poeClass, watts: formatWatts(POE_CLASS_PSE_W[model.poeClass]) })}</dd>
          </>
        )}
        {technology && (
          <>
            <dt className="text-text-muted">{t.technology}</dt>
            <dd className="text-text">{t.technologies[technology]}</dd>
          </>
        )}
      </dl>
      {(model.bays || model.poeSupplies) && (
        <CampusHardwareForm key={JSON.stringify([device.id, device.bay, device.poeSupply])} projectId={projectId} device={device} disabled={!editable} />
      )}
      {isOptical(model.kind) && (
        <LocationForm
          key={JSON.stringify(device.location)}
          location={device.location}
          disabled={!editable}
          onApply={(location) => useLabStore.getState().apply(projectId, (doc) => setDeviceLocation(doc, { deviceId: device.id, location }))}
        />
      )}
      {isManagedModel(device.model) && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-text-muted">{t.managedSerial}</dt>
          <dd className="font-mono text-text">{serial}</dd>
          <dd className="col-span-2 text-xs text-text-muted">{t.managedSerialHint}</dd>
        </dl>
      )}
      {model.kind === "ont" && (
        <SingleFieldForm
          key={serial}
          label={t.ontSerial}
          hint={t.ontSerialHint}
          initial={serial}
          disabled={!editable}
          onApply={(value) => useLabStore.getState().apply(projectId, (doc) => setOntSerial(doc, { deviceId: device.id, serial: value }))}
        />
      )}
      {model.kind === "switch" && !isManagedModel(device.model) && (
        <SingleFieldForm
          key={`dhcp-guard-${JSON.stringify(trustedPorts)}`}
          label={t.dhcpGuard}
          hint={t.dhcpGuardHint}
          initial={trustedPorts === undefined ? "" : trustedPorts.join(",") || t.noTrustedPort}
          submitText={t.saveDhcpGuard}
          disabled={!editable}
          onApply={(value) => {
            const text = value.trim().toLowerCase();
            const ports = text === "" ? null : text === t.noTrustedPort ? [] : text.split(",").map((port) => port.trim());
            return useLabStore.getState().apply(projectId, (doc) => setDhcpGuard(doc, { deviceId: device.id, trustedPorts: ports }));
          }}
        />
      )}
      {model.kind === "switch" && !isManagedModel(device.model) && (
        <SingleFieldForm
          key={`arp-bindings-${arpBindings}`}
          label={t.arpBindings}
          hint={t.arpBindingsHint}
          initial={arpBindings}
          submitText={t.saveArpBindings}
          disabled={!editable}
          onApply={(value) => useLabStore.getState().apply(projectId, (doc) => setArpBindings(doc, {
            deviceId: device.id,
            bindings: value.trim() === "" ? [] : value.split(",").map((binding) => binding.trim()),
          }))}
        />
      )}
      {model.kind === "switch" && (
        <StpForm
          key={JSON.stringify([device.id, project.document.configurations[device.id]?.stp])}
          projectId={projectId}
          deviceId={device.id}
          current={project.document.configurations[device.id]?.stp ?? { enabled: false, priority: 32768 }}
          disabled={!editable}
        />
      )}
      <Button
        variant="danger"
        size="sm"
        disabled={!editable}
        className="self-start"
        onClick={() => {
          useLabStore.getState().apply(projectId, (doc) => removeDevice(doc, { deviceId: device.id }));
        }}
      >
        {t.deleteDevice}
      </Button>
    </div>
  );
}

function InterfacesTab({ projectId, project, device }: { projectId: string; project: OpenProject; device: Device }) {
  const { document: doc } = project;
  const model = getModel(device.model);
  const editable = project.access === "editor";
  const config = doc.configurations[device.id];
  return (
    <div className="flex flex-col gap-3 p-4">
      <ConnectForm key={`${device.id}-${String(doc.topology.links.length)}`} projectId={projectId} doc={doc} deviceId={device.id} disabled={!editable} />
      {(VOICE_PRIORITY_KINDS as readonly string[]).includes(model.kind) && (
        <VoicePriorityToggle projectId={projectId} deviceId={device.id} enabled={config?.voicePriority === true} disabled={!editable} />
      )}
      <p className="text-xs text-text-muted">
        {model.ipCapable
          ? t.maskHint
          : isOptical(model.kind)
            ? t.noIpOptical
            : isPassiveCopper(model.kind)
              ? t.noIpPassive
              : model.dsl
                ? t.noIpDsl
                : model.kind === "analog-phone"
                  ? t.noIpPhone
                  : model.kind === "dsl-filter"
                    ? t.noIpFilter
                    : model.kind === "exchange"
                      ? t.noIpExchange
                      : model.kind === "ap"
                        ? t.noIpAp
                        : t.noIp}
      </p>
      {isManagedModel(device.model) && (
        <section aria-label={t.managementTitle} className="flex flex-col gap-2 rounded-sm border border-border p-3">
          <h3 className="text-sm font-semibold text-text">{t.managementTitle}</h3>
          <p className="text-xs text-text-muted">{t.managementHint}</p>
          <DhcpMode projectId={projectId} deviceId={device.id} portId={MANAGEMENT_INTERFACE} automatic={config?.interfaces[MANAGEMENT_INTERFACE]?.dhcp ?? false} disabled={!editable} />
          {!config?.interfaces[MANAGEMENT_INTERFACE]?.dhcp && (
            <>
              <Ipv4Form
                key={`mgmt:${JSON.stringify(config?.interfaces[MANAGEMENT_INTERFACE]?.ipv4 ?? null)}`}
                projectId={projectId}
                deviceId={device.id}
                portId={MANAGEMENT_INTERFACE}
                current={config?.interfaces[MANAGEMENT_INTERFACE]?.ipv4 ?? null}
                disabled={!editable}
              />
              <SingleFieldForm
                key={config?.defaultGateway ?? "-"}
                label={t.gateway}
                hint={t.gatewayHint}
                initial={config?.defaultGateway ?? ""}
                disabled={!editable}
                onApply={(gateway) => useLabStore.getState().apply(projectId, (current) => setDefaultGateway(current, { deviceId: device.id, gateway }))}
              />
            </>
          )}
        </section>
      )}
      <ul className="flex flex-col gap-2">
        {model.ports.map((port) => {
          const link = findLinkOnPort(doc, device.id, port.id);
          const other = link?.endpoints.find((end) => !(end.deviceId === device.id && end.portId === port.id));
          const ipv4 = config?.interfaces[port.id]?.ipv4 ?? null;
          const ipv6 = config?.ipv6Interfaces?.[port.id]?.global;
          const ipv6Input = ipv6 ? `${ipv6.address}/${String(ipv6.prefixLength)}` : "";
          return (
            <li key={port.id} className="rounded-md border border-border p-3">
              <fieldset className="min-w-0">
                <legend className="sr-only">{fill(t.port, { port: port.id })}</legend>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-text">
                    {port.id}
                    {device.portLabels[port.id] !== undefined && <span className="ml-2 font-sans text-xs font-normal text-text">{fill(t.portLabelValue, { label: device.portLabels[port.id] ?? "" })}</span>}
                    {isPassiveCopper(model.kind) && (
                      <span className="ml-2 font-sans text-xs font-normal text-text-muted">
                        {port.medium === "idc" ? t.idcPort : t.jackPort} · {fill(t.passThrough, { port: passThroughPort(device.model, port.id) ?? "" })}
                      </span>
                    )}
                    {port.medium === "fiber" && (
                      <span className="ml-2 font-sans text-xs font-normal text-text-muted">
                        {port.connector ? fill(t.connector, { connector: port.connector }) : t.cableEntry}
                      </span>
                    )}
                    {isLineFilter(model.kind) && (port.id === FILTER_PORTS.line || port.id === FILTER_PORTS.phone || port.id === FILTER_PORTS.dsl) && (
                      <span className="ml-2 font-sans text-xs font-normal text-text-muted">{t.filterPorts[port.id]}</span>
                    )}
                  </span>
                  {link && other ? (
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-text">{fill(t.linkedTo, { device: deviceName(doc, other.deviceId), port: other.portId })}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!editable}
                        onClick={() => {
                          useLabStore.getState().apply(projectId, (current) => disconnect(current, { linkId: link.id }));
                        }}
                      >
                        {t.disconnect}
                      </Button>
                    </span>
                  ) : port.medium === "wifi" ? null : (
                    <span className="text-xs text-text-muted">{t.free}</span>
                  )}
                </div>
                {port.medium === "wifi" && <p className="mt-2 text-xs text-text-muted">{t.wirelessPort}</p>}
                {port.medium === "sfp" && (
                  <div className="mt-2 flex flex-col gap-1">
                    <span className="text-xs text-text-muted">{model.bays ? (device.bay && isCage(device, port.id) ? fill(t.bayPort, { bay: device.bay }) : t.bayPortUnavailable) : model.cages?.maxSpeedMbps === 25000 ? t.cagePort25G : model.cages?.maxSpeedMbps === 1000 ? t.cagePortGigabit : t.cagePort}</span>
                    {isCage(device, port.id) && <ModuleForm key={`${port.id}:${device.bay ?? "-"}:${device.modules[port.id] ?? "-"}`} projectId={projectId} device={device} portId={port.id} current={device.modules[port.id] ?? null} disabled={!editable} />}
                  </div>
                )}
                {isCopperMedium(effectiveMedium(device, port.id) ?? port.medium) && (
                  <div className="mt-2">
                    <SingleFieldForm
                      key={`${port.id}:label:${device.portLabels[port.id] ?? ""}`}
                      label={fill(t.portLabel, { port: port.id })}
                      submitText={t.labelApply}
                      initial={device.portLabels[port.id] ?? ""}
                      disabled={!editable}
                      onApply={(label) => useLabStore.getState().apply(projectId, (current) => setPortLabel(current, { deviceId: device.id, portId: port.id, label }))}
                    />
                  </div>
                )}
                {model.kind === "exchange" && port.medium === "rj11" && (
                  <div className="mt-2">
                    <SingleFieldForm
                      key={`${port.id}:number:${config?.lineNumbers[port.id] ?? ""}`}
                      label={fill(t.lineNumber, { port: port.id })}
                      hint={t.lineNumberHint}
                      submitText={t.lineNumberApply}
                      initial={formatPhoneNumber(config?.lineNumbers[port.id] ?? "")}
                      placeholder={formatPhoneNumber(nextFreeNumber(doc) ?? "")}
                      disabled={!editable}
                      onApply={(number) =>
                        useLabStore.getState().apply(projectId, (current) => setLineNumber(current, { deviceId: device.id, portId: port.id, number: number.trim() === "" ? null : number }))
                      }
                    />
                  </div>
                )}
                {isManagedModel(device.model) && <p className="mt-2 text-xs text-text-muted">{fill(t.cloudPort, { config: cloudPortText(project.document, config?.serialNumber ?? null, port.id, model.kind === "ap") })}</p>}
                {model.kind === "switch" && !isManagedModel(device.model) && (
                  <SwitchportForm
                    key={`${projectId}:${device.id}:${port.id}`}
                    projectId={projectId}
                    deviceId={device.id}
                    portId={port.id}
                    current={switchportOf(config?.switchports, port.id)}
                    disabled={!editable}
                  />
                )}
                {model.kind === "switch" && !isManagedModel(device.model) && (
                  <SingleFieldForm
                    key={`mac-limit-${port.id}-${String(config?.macLimits?.[port.id] ?? "")}`}
                    label={t.macLimit}
                    hint={t.macLimitHint}
                    initial={String(config?.macLimits?.[port.id] ?? "")}
                    submitText={t.applyMacLimit}
                    disabled={!editable}
                    onApply={(value) => {
                      const input = value.trim();
                      const limit = input === "" ? null : /^\d+$/.test(input) ? Number(input) : Number.NaN;
                      return useLabStore.getState().apply(projectId, (doc) => setMacLimit(doc, { deviceId: device.id, portId: port.id, limit }));
                    }}
                  />
                )}
                {supportsIpv6Port(device.model, port.id) && (
                  <SingleFieldForm
                    key={ipv6Input}
                    label={t.ipv6Address}
                    hint={t.ipv6AddressHint}
                    initial={ipv6Input}
                    submitText={t.applyIpv6Address}
                    disabled={!editable}
                    onApply={(input) => useLabStore.getState().apply(projectId, (current) =>
                      configureIpv6Interface(current, { deviceId: device.id, portId: port.id, input }))}
                  />
                )}
                {model.kind === "pc" && <DhcpMode projectId={projectId} deviceId={device.id} portId={port.id} automatic={config?.interfaces[port.id]?.dhcp ?? false} disabled={!editable} />}
                {model.ipCapable && !config?.interfaces[port.id]?.dhcp && (
                  <Ipv4Form
                    key={`${port.id}:${ipv4 ? `${ipv4.address}/${String(ipv4.prefixLength)}` : "-"}`}
                    projectId={projectId}
                    deviceId={device.id}
                    portId={port.id}
                    current={ipv4}
                    disabled={!editable}
                  />
                )}
                {model.kind === "firewall" && (
                  <FirewallPortForm
                    projectId={projectId}
                    deviceId={device.id}
                    portId={port.id}
                    zone={config?.firewall?.zones[port.id]}
                    adminPing={config?.firewall?.adminPing.includes(port.id) ?? false}
                    disabled={!editable}
                  />
                )}
              </fieldset>
            </li>
          );
        })}
      </ul>
      {model.kind === "router" && <SubinterfacesSection projectId={projectId} doc={doc} device={device} disabled={!editable} />}
      {model.kind === "router" && config && <DhcpPools projectId={projectId} deviceId={device.id} config={config} disabled={!editable} />}
      {model.kind === "router" && <DnsServiceSection projectId={projectId} deviceId={device.id} records={config?.dnsRecords ?? null} disabled={!editable} />}
      {(model.kind === "pc" || model.kind === "cloud" || model.kind === "ip-phone" || model.kind === "ipbx") && !Object.values(config?.interfaces ?? {}).some((value) => value.dhcp) && (
        <SingleFieldForm
          key={config?.defaultGateway ?? "-"}
          label={t.gateway}
          hint={t.gatewayHint}
          initial={config?.defaultGateway ?? ""}
          disabled={!editable}
          onApply={(gateway) => useLabStore.getState().apply(projectId, (current) => setDefaultGateway(current, { deviceId: device.id, gateway }))}
        />
      )}
      {model.kind === "pc" && <DnsServerForm projectId={projectId} deviceId={device.id} current={config?.dnsServer ?? null} disabled={!editable} />}
      {model.kind === "pc" && <ListeningSection projectId={projectId} deviceId={device.id} ports={config?.listeningPorts ?? []} disabled={!editable} />}
      {model.kind === "ip-phone" && (
        <SipAccountForm key={JSON.stringify(config?.sip ?? null)} projectId={projectId} deviceId={device.id} current={config?.sip ?? null} disabled={!editable} />
      )}
      {model.kind === "ipbx" && <PbxExtensionsSection projectId={projectId} deviceId={device.id} extensions={config?.pbxExtensions ?? []} disabled={!editable} />}
    </div>
  );
}

function DeviceProperties({ projectId, project, device, issues }: { projectId: string; project: OpenProject; device: Device; issues: Issue[] }) {
  const [tab, setTab] = useState<DeviceTab>("interfaces");
  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex flex-col gap-2 px-4 pt-4 pb-3">
        <h2 className="text-base font-semibold text-text">
          {device.name} <span className="text-sm font-normal text-text-muted">· {device.model}</span>
        </h2>
        <IssueList issues={issues} />
      </div>
      <Tabs
        label={t.tabs}
        size="sm"
        tabs={[
          { id: "general", label: t.general },
          { id: "interfaces", label: isOptical(getModel(device.model).kind) ? t.portsTab : t.interfaces },
          ...(isForwarding(getModel(device.model).kind) ? [{ id: "routes" as const, label: t.routes }] : []),
          ...(getModel(device.model).kind === "olt" ? [{ id: "pon" as const, label: t.ponTab }] : []),
          ...(getModel(device.model).kind === "firewall" ? [{ id: "firewall" as const, label: messages.firewall.tab }] : []),
        ]}
        selected={tab}
        onSelect={setTab}
        className="min-h-0 flex-1"
      >
        {tab === "general" ? (
          <GeneralTab projectId={projectId} project={project} device={device} />
        ) : tab === "routes" ? (
          <RoutesTab projectId={projectId} project={project} device={device} />
        ) : tab === "pon" ? (
          <PonTab projectId={projectId} doc={project.document} device={device} disabled={project.access !== "editor"} />
        ) : tab === "firewall" ? (
          <FirewallTab projectId={projectId} doc={project.document} device={device} disabled={project.access !== "editor"} />
        ) : (
          <InterfacesTab projectId={projectId} project={project} device={device} />
        )}
      </Tabs>
    </div>
  );
}

function LinkProperties({ projectId, project, linkId }: { projectId: string; project: OpenProject; linkId: string }) {
  const exercise = useIsExercise(projectId);
  const link = project.document.topology.links.find((item) => item.id === linkId);
  if (!link) return null;
  const serial = link.serial;
  const dce = serial ? link.endpoints[serial.dce] : null;
  return (
    <div className="flex flex-col gap-4 p-4">
      <h2 className="text-base font-semibold text-text">{t.linkTitle}</h2>
      <dl className="flex flex-col gap-1 text-sm">
        <dt className="text-text-muted">{t.linkEnds}</dt>
        {link.endpoints.map((end) => (
          <dd key={`${end.deviceId}-${end.portId}`} className="font-mono text-text">
            {deviceName(project.document, end.deviceId)} · {end.portId}
          </dd>
        ))}
        <dt className="mt-2 text-text-muted">{t.medium}</dt>
        <dd className="text-text">{link.docsis ? t.linkMediumDocsis : serial ? t.linkMediumSerial : isConsoleCable(link) ? t.linkMediumConsole : link.fiber ? t.linkMediumFiber : t.linkMedium}</dd>
        {serial && dce && (
          <>
            <dt className="mt-2 text-text-muted">{t.serialDce}</dt>
            <dd className="font-mono text-text">{deviceName(project.document, dce.deviceId)} · {dce.portId}</dd>
            <dt className="mt-2 text-text-muted">{t.serialClock}</dt>
            <dd className="text-text">{serial.clockBps ? fill(t.serialRate, { rate: serial.clockBps }) : t.serialNoClock}</dd>
          </>
        )}
      </dl>
      {link.docsis && !exercise && (
        <label className="flex items-center gap-2 text-sm text-text">
          <input
            type="checkbox"
            checked={link.docsis.allowed}
            disabled={project.access !== "editor"}
            onChange={(event) => {
              const allowed = event.target.checked;
              useLabStore.getState().apply(projectId, (doc) => setDocsisLink(doc, { linkId, allowed }));
            }}
          />
          {t.docsisAllow}
        </label>
      )}
      {link.docsis && !exercise && (
        <label className="flex items-center gap-2 text-sm text-text">
          <input
            type="checkbox"
            checked={link.docsis.initialCut}
            disabled={project.access !== "editor"}
            onChange={(event) => {
              const initialCut = event.target.checked;
              useLabStore.getState().apply(projectId, (doc) => setDocsisLink(doc, { linkId, initialCut }));
            }}
          />
          {t.docsisInitialCut}
        </label>
      )}
      {link.docsis && exercise && (
        <Button
          size="sm"
          disabled={project.access !== "editor"}
          className="self-start"
          onClick={() => {
            useLabStore.getState().apply(projectId, (doc) => setDocsisLink(doc, { linkId, initialCut: false }));
          }}
        >
          {t.docsisReconnect}
        </Button>
      )}
      {link.copper && (
        <SingleFieldForm
          key={`${link.id}:label:${link.label ?? ""}`}
          label={t.linkLabel}
          hint={t.labelHint}
          submitText={t.labelApply}
          initial={link.label ?? ""}
          disabled={project.access !== "editor"}
          onApply={(label) => useLabStore.getState().apply(projectId, (doc) => setLinkLabel(doc, { linkId: link.id, label }))}
        />
      )}
      {link.copper && (
        <CopperForm
          key={`${link.id}:${link.copper.category}:${link.copper.shielding}:${link.copper.ends.join("-")}:${String(link.copper.length)}`}
          projectId={projectId}
          linkId={link.id}
          copper={link.copper}
          ends={[
            { device: deviceName(project.document, link.endpoints[0].deviceId), port: link.endpoints[0].portId },
            { device: deviceName(project.document, link.endpoints[1].deviceId), port: link.endpoints[1].portId },
          ]}
          disabled={project.access !== "editor"}
        />
      )}
      {link.line && <LineForm key={`${link.id}:${String(link.line.length04)}:${String(link.line.length06)}`} projectId={projectId} doc={project.document} linkId={link.id} line={link.line} disabled={project.access !== "editor"} />}
      {link.fiber && (
        <FiberForm
          key={`${link.id}:${String(link.fiber.length)}:${link.fiber.type}:${link.fiber.cable}`}
          projectId={projectId}
          linkId={link.id}
          fiber={link.fiber}
          disabled={project.access !== "editor"}
        />
      )}
      <Button
        variant="danger"
        size="sm"
        disabled={project.access !== "editor"}
        className="self-start"
        onClick={() => {
          useLabStore.getState().apply(projectId, (doc) => disconnect(doc, { linkId }));
        }}
      >
        {t.deleteLink}
      </Button>
    </div>
  );
}

function AnnotationProperties({ projectId, project, annotationId }: { projectId: string; project: OpenProject; annotationId: string }) {
  const note = project.document.layout.annotations.find((item) => item.id === annotationId);
  if (!note) return null;
  const editable = project.access === "editor";
  return (
    <div className="flex flex-col gap-4 p-4">
      <h2 className="text-base font-semibold text-text">{t.noteTitle}</h2>
      <SingleFieldForm
        key={note.text}
        label={t.noteText}
        hint={t.noteHint}
        initial={note.text}
        disabled={!editable}
        onApply={(text) => useLabStore.getState().apply(projectId, (doc) => editAnnotation(doc, { id: note.id, text }))}
      />
      <Button
        variant="danger"
        size="sm"
        disabled={!editable}
        className="self-start"
        onClick={() => {
          useLabStore.getState().apply(projectId, (doc) => removeAnnotation(doc, { id: note.id }));
        }}
      >
        {t.deleteNote}
      </Button>
    </div>
  );
}

/** Panneau de droite : propriétés de la sélection, partagé par les deux vues. */
/** Configuration d'un port de switch géré, telle que définie dans l'inventaire du Cloud Manager. */
function cloudPortText(doc: CloudDocument, serial: string | null, portId: string, accessPoint: boolean): string {
  const switchport = serial === null ? undefined : doc.cloud?.inventory.find((entry) => entry.serial === serial)?.ports[portId];
  // Réglage d'usine : accès VLAN 1 pour un switch, trunk tous VLAN pour l'uplink d'un point d'accès.
  if (!switchport) return accessPoint ? t.cloudPortFactoryAp : t.cloudPortFactory;
  return switchport.mode === "access" ? fill(t.cloudPortAccess, { vlan: switchport.vlan }) : fill(t.cloudPortTrunk, { native: switchport.nativeVlan, allowed: formatVlanList(switchport.allowedVlans) });
}

export function PropertiesPanel({ projectId, project }: { projectId: string; project: OpenProject }) {
  const { selection, document: doc } = project;
  const warnings = useMemo(() => validateDocument(doc).filter((issue) => issue.severity === "warning"), [doc]);
  const device = selection?.kind === "device" ? doc.topology.devices.find((item) => item.id === selection.id) : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      {device ? (
        <DeviceProperties key={device.id} projectId={projectId} project={project} device={device} issues={deviceIssues(warnings, device.id)} />
      ) : selection?.kind === "link" ? (
        <LinkProperties projectId={projectId} project={project} linkId={selection.id} />
      ) : selection?.kind === "annotation" ? (
        <AnnotationProperties projectId={projectId} project={project} annotationId={selection.id} />
      ) : (
        <ProjectProperties projectId={projectId} project={project} />
      )}
    </div>
  );
}
