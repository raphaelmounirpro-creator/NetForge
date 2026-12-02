import {
  claimCloudDevice,
  formatVlanList,
  getModel,
  isManagedModel,
  parseVlanList,
  releaseCloudDevice,
  setCloudController,
  setCloudOrganization,
  setCloudPort,
  setCloudPortState,
  setCloudSite,
  setCloudSsid,
  setCloudUser,
  setCloudPolicy,
  setCloudFirmware,
  setCloudOperator,
  setCloudTemplate,
  setCloudSiteTemplate,
  setCloudSiteMap,
  setCloudSiteVpn,
  autoVpnTunnelName,
  SITE_MAP_MAX,
  cloudCanEdit,
  CLOUD_ROLES,
  isCloudRole,
  type CloudRole,
  firmwareOf,
  DEVICE_MODEL_IDS,
  WEB_CATEGORIES,
  type WebCategory,
  SSID_SECURITIES,
  isSsidSecurity,
  type SsidSecurity,
  type CommandResult,
  type NfgDocument,
  type Switchport,
} from "@netforge/project";
import { NANOSECONDS_PER_SECOND, type DeviceView } from "@netforge/engine";
import { useEffect, useId, useState, type SubmitEvent } from "react";
import { Button } from "../../components/ui/Button";
import { SelectField } from "../../components/ui/SelectField";
import { TextField } from "../../components/ui/TextField";
import { fill, formatIssue, messages } from "../../i18n";
import { useLabStore, type OpenProject } from "../lab/store";
import { useSimulationStore, type SimulationSession } from "../simulation/store";
import { formatTraffic } from "../../i18n/wifi";
import { simulation } from "../simulation/services";
import { formatCommandError, formatSimTime, pingSummary } from "../../i18n/simulation";

const t = messages.cloud;

const errorsOf = (result: CommandResult | null) => (result && !result.ok ? result.errors.map(formatIssue).join(" ") : null);

function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-xs font-semibold text-danger">
      {`✕ ${error}`}
    </p>
  ) : null;
}

/** Connexion du navigateur, suivie en direct (indépendante du réseau simulé). */
function useBrowserOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

/** Équipements gérés du projet, par numéro de série. */
function managedDevices(doc: NfgDocument): Array<{ id: string; name: string; model: string; serial: string }> {
  return doc.topology.devices.flatMap((device) => {
    const serial = doc.configurations[device.id]?.serialNumber;
    return isManagedModel(device.model) && serial ? [{ id: device.id, name: device.name, model: device.model, serial }] : [];
  });
}

function switchportText(switchport: Switchport | undefined, accessPoint = false): string {
  // Réglage d'usine : accès VLAN 1 (switch) ou trunk tous VLAN (uplink d'un point d'accès).
  if (!switchport) return accessPoint ? t.portFactoryAp : t.portFactory;
  return switchport.mode === "access" ? fill(t.portAccess, { vlan: switchport.vlan }) : fill(t.portTrunk, { native: switchport.nativeVlan, allowed: formatVlanList(switchport.allowedVlans) });
}

/**
 * Cloud Manager du projet (phase 11) : organisation, contrôleur, sites,
 * inventaire et configuration des ports. Les états viennent du moteur
 * (contrôleur et équipements simulés) ; la page distingue la connexion du
 * navigateur, l'application (locale) et la connectivité simulée.
 */
export function CloudManagerView({ projectId, project }: { projectId: string; project: OpenProject }) {
  const doc = project.document;
  const cloud = doc.cloud;
  const session = useSimulationStore((state) => (state.session?.projectId === projectId ? state.session : null));
  const controllerView = cloud?.controller ? (session?.devices[cloud.controller]?.controller ?? null) : null;
  // Opérateur actif : état de session (connexion simulée au Cloud Manager), par défaut le premier administrateur.
  const [operator, setOperator] = useState<string | null>(null);
  const operators = cloud?.operators ?? [];
  const active = operators.some((item) => item.name === operator) ? operator : (operators.find((item) => item.role === "admin")?.name ?? null);
  const editable = cloudCanEdit(cloud, active);
  const apply = (edit: (current: NfgDocument) => CommandResult) => (editable ? errorsOf(useLabStore.getState().apply(projectId, edit)) : t.readOnlyRefused);
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6">
        <header className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-text">{t.title}</h2>
          <p className="text-sm text-text-muted">{t.intro}</p>
          <StatusStrip doc={doc} session={session !== null} controllerView={controllerView} />
          {cloud && (
            <div className="flex flex-col gap-1">
              <SelectField
                label={t.operatorLabel}
                value={active ?? ""}
                className="max-w-80"
                options={
                  operators.length === 0
                    ? [{ value: "", label: t.operatorEveryone }]
                    : operators.map((item) => ({ value: item.name, label: fill(t.operatorOption, { name: item.name, role: t.roles[item.role] }) }))
                }
                onChange={(event) => {
                  setOperator(event.target.value);
                }}
              />
              <p className="text-xs text-text-muted">{t.operatorHint}</p>
              {!editable && (
                <p role="status" className="text-sm font-semibold text-text">
                  {`🔒 ${t.readOnly}`}
                </p>
              )}
            </div>
          )}
        </header>
        {cloud && (
          <>
            <AlertsSection doc={doc} controllerView={controllerView} running={session !== null} />
            <CloudMonitoringSection doc={doc} controllerView={controllerView} time={session?.time ?? 0} />
          </>
        )}
        <fieldset disabled={!editable} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
        <OrganizationSection doc={doc} apply={apply} />
        {cloud && (
          <>
            <SitesSection doc={doc} apply={apply} />
            <TemplatesSection doc={doc} apply={apply} />
            <MapSection doc={doc} apply={apply} controllerView={controllerView} devices={session?.devices ?? null} />
            <VpnSection doc={doc} apply={apply} devices={session?.devices ?? null} />
            <InventorySection doc={doc} apply={apply} controllerView={controllerView} devices={session?.devices ?? null} />
            <PortsSection doc={doc} apply={apply} />
            <PortStateSection doc={doc} apply={apply} />
            <PoliciesSection doc={doc} apply={apply} />
            <SsidsSection doc={doc} apply={apply} />
            <UsersSection doc={doc} apply={apply} />
            <ClientsSection doc={doc} controllerView={controllerView} running={session !== null} />
            <FirmwareSection doc={doc} apply={apply} />
            <OperatorsSection doc={doc} apply={apply} />
          </>
        )}
        </fieldset>
        {cloud && <SiteTopologySection doc={doc} controllerView={controllerView} />}
        {cloud && session && <DiagnosticSection doc={doc} controllerView={controllerView} session={session} />}
      </div>
    </div>
  );
}

function StatusStrip({ doc, session, controllerView }: { doc: NfgDocument; session: boolean; controllerView: DeviceView["controller"] }) {
  const online = useBrowserOnline();
  const controller = doc.cloud?.controller ? doc.topology.devices.find((device) => device.id === doc.cloud?.controller) : undefined;
  const known = controllerView?.devices ?? [];
  const simulated = !session
    ? t.simulatedStopped
    : !controller
      ? t.simulatedNoController
      : fill(t.simulatedStatus, { controller: controller.name, online: known.filter((device) => device.status === "online").length, total: managedDevices(doc).length });
  return (
    <ul aria-label={t.statusLabel} className="grid gap-2 text-sm sm:grid-cols-3">
      <li className="rounded-sm border border-border px-3 py-2">
        <span className="block text-xs text-text-muted">{t.browser}</span>
        <span className="text-text">{online ? `● ${t.browserOnline}` : `○ ${t.browserOffline}`}</span>
      </li>
      <li className="rounded-sm border border-border px-3 py-2">
        <span className="block text-xs text-text-muted">{t.application}</span>
        <span className="text-text">{`● ${t.applicationLocal}`}</span>
      </li>
      <li className="rounded-sm border border-border px-3 py-2">
        <span className="block text-xs text-text-muted">{t.simulated}</span>
        <span className="text-text">{simulated}</span>
      </li>
    </ul>
  );
}

type Apply = (edit: (current: NfgDocument) => CommandResult) => string | null;

function OrganizationSection({ doc, apply }: { doc: NfgDocument; apply: Apply }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const [name, setName] = useState(cloud?.organization ?? "");
  const [error, setError] = useState<string | null>(null);
  const controllers = doc.topology.devices.filter((device) => getModel(device.model).kind === "cloud");
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    setError(apply((current) => setCloudOrganization(current, { name })));
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.organizationTitle}
      </h3>
      {!cloud && <p className="text-sm text-text-muted">{t.organizationNone}</p>}
      <form onSubmit={submit} noValidate aria-label={t.organizationTitle} className="flex flex-wrap items-end gap-2">
        <TextField label={t.organizationName} value={name} mono={false} className="min-w-60 flex-1" onChange={(event) => { setName(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary">
          {cloud ? t.organizationRename : t.organizationCreate}
        </Button>
      </form>
      {cloud && (
        <SelectField
          label={t.controller}
          value={cloud.controller ?? ""}
          className="max-w-72"
          options={[{ value: "", label: t.controllerNone }, ...controllers.map((device) => ({ value: device.id, label: device.name }))]}
          onChange={(event) => {
            const value = event.target.value;
            setError(apply((current) => setCloudController(current, { deviceId: value === "" ? null : value })));
          }}
        />
      )}
      {cloud && controllers.length === 0 && <p className="text-xs text-text-muted">{t.controllerMissing}</p>}
      <ErrorLine error={error} />
    </section>
  );
}

function SitesSection({ doc, apply }: { doc: NfgDocument; apply: Apply }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!cloud) return null;
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const message = apply((current) => setCloudSite(current, { name: name.trim(), present: true }));
    setError(message);
    if (message === null) setName("");
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.sitesTitle}
      </h3>
      {cloud.sites.length === 0 ? (
        <p className="text-sm text-text-muted">{t.sitesNone}</p>
      ) : (
        <ul aria-label={t.sitesTitle} className="flex flex-col gap-1">
          {cloud.sites.map((site) => (
            <li key={site.name} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1 text-sm">
              <span className="text-text">{fill(t.siteLine, { name: site.name, count: cloud.inventory.filter((entry) => entry.site === site.name).length })}</span>
              <SelectField
                label={fill(t.siteTemplate, { name: site.name })}
                value={site.template ?? ""}
                className="ml-auto w-44"
                options={[{ value: "", label: t.siteTemplateNone }, ...cloud.templates.map((item) => ({ value: item.name, label: item.name }))]}
                onChange={(event) => {
                  const value = event.target.value;
                  setError(apply((current) => setCloudSiteTemplate(current, { site: site.name, template: value === "" ? null : value })));
                }}
              />
              <Button
                size="sm"
                variant="ghost"
                aria-label={fill(t.siteRemove, { name: site.name })}
                onClick={() => {
                  setError(apply((current) => setCloudSite(current, { name: site.name, present: false })));
                }}
              >
                {t.remove}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate aria-label={t.sitesTitle} className="flex flex-wrap items-end gap-2">
        <TextField label={t.siteName} hint={t.siteNameHint} value={name} spellCheck={false} className="w-56" onChange={(event) => { setName(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary">
          {t.siteAdd}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

function InventorySection({ doc, apply, controllerView, devices }: { doc: NfgDocument; apply: Apply; controllerView: DeviceView["controller"]; devices: Readonly<Record<string, DeviceView>> | null }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const [serial, setSerial] = useState("");
  const [site, setSite] = useState(cloud?.sites[0]?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  if (!cloud) return null;
  const projectDevices = managedDevices(doc);
  const unclaimed = projectDevices.filter((device) => !cloud.inventory.some((entry) => entry.serial === device.serial));
  const selectedSite = cloud.sites.some((item) => item.name === site) ? site : (cloud.sites[0]?.name ?? "");
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const message = apply((current) => claimCloudDevice(current, { serial, site: selectedSite }));
    setError(message);
    if (message === null) setSerial("");
  };
  const statusOf = (value: string): string => {
    if (!devices) return t.statusUnknown;
    const seen = controllerView?.devices.find((item) => item.serial === value);
    if (!seen) return t.statusNeverSeen;
    return fill(seen.status === "online" ? t.statusOnline : t.statusOffline, { public: seen.publicAddress, seen: formatSimTime(seen.lastSeen) });
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.inventoryTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.inventoryHint}</p>
      {cloud.inventory.length === 0 ? (
        <p className="text-sm text-text-muted">{t.inventoryNone}</p>
      ) : (
        <ul aria-label={t.inventoryTitle} className="flex flex-col gap-2">
          {cloud.inventory.map((entry) => {
            const device = projectDevices.find((item) => item.serial === entry.serial);
            const managed = device && devices ? (devices[device.id]?.managed ?? null) : null;
            return (
              <li key={entry.serial} className="flex flex-col gap-2 rounded-sm border border-border px-3 py-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-text">{entry.serial}</span>
                  <span className="text-text">{device ? fill(t.inventoryDevice, { name: device.name, model: device.model }) : t.inventoryAbsent}</span>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <SelectField
                    label={fill(t.inventorySite, { serial: entry.serial })}
                    value={entry.site}
                    className="w-48"
                    options={cloud.sites.map((item) => ({ value: item.name, label: item.name }))}
                    onChange={(event) => {
                      const target = event.target.value;
                      setError(apply((current) => claimCloudDevice(current, { serial: entry.serial, site: target })));
                    }}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={fill(t.inventoryRelease, { serial: entry.serial })}
                    onClick={() => {
                      setError(apply((current) => releaseCloudDevice(current, { serial: entry.serial })));
                    }}
                  >
                    {t.remove}
                  </Button>
                </div>
                <p aria-live="polite" className="text-xs text-text-muted">
                  {statusOf(entry.serial)}
                  {managed ? ` · ${fill(t.deviceSide, { status: messages.firewall.runtime.managedStatuses[managed.status], version: managed.appliedVersion ?? t.none })}` : ""}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {cloud.sites.length === 0 ? (
        <p className="text-sm text-text-muted">{t.claimNeedsSite}</p>
      ) : (
        <form onSubmit={submit} noValidate aria-label={t.claimTitle} className="flex flex-wrap items-end gap-2">
          <TextField
            label={t.claimSerial}
            hint={unclaimed.length === 0 ? t.claimHintNone : fill(t.claimHint, { serials: unclaimed.map((item) => `${item.serial} (${item.name})`).join(", ") })}
            value={serial}
            spellCheck={false}
            className="w-64"
            onChange={(event) => {
              setSerial(event.target.value);
            }}
          />
          <SelectField label={t.claimSite} value={selectedSite} className="w-48" options={cloud.sites.map((item) => ({ value: item.name, label: item.name }))} onChange={(event) => { setSite(event.target.value); }} />
          <Button type="submit" size="sm" variant="secondary">
            {t.claim}
          </Button>
        </form>
      )}
      <ErrorLine error={error} />
    </section>
  );
}

function PortsSection({ doc, apply }: { doc: NfgDocument; apply: Apply }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const claimed = managedDevices(doc).filter((device) => cloud?.inventory.some((entry) => entry.serial === device.serial));
  const [serial, setSerial] = useState(claimed[0]?.serial ?? "");
  const current = claimed.find((device) => device.serial === serial) ?? claimed[0];
  const ports = current ? getModel(current.model as Parameters<typeof getModel>[0]).ports.map((port) => port.id) : [];
  const [portId, setPortId] = useState(ports[0] ?? "");
  const [mode, setMode] = useState<"factory" | "access" | "trunk">("access");
  const [vlan, setVlan] = useState("10");
  const [native, setNative] = useState("1");
  const [allowed, setAllowed] = useState("all");
  const [error, setError] = useState<string | null>(null);
  if (!cloud || !current) return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">{t.portsTitle}</h3>
      <p className="text-sm text-text-muted">{t.portsNone}</p>
    </section>
  );
  const entry = cloud.inventory.find((item) => item.serial === current.serial);
  const selectedPort = ports.includes(portId) ? portId : (ports[0] ?? "");
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const allowedVlans = allowed.trim().toLowerCase() === "all" ? ("all" as const) : parseVlanList(allowed.trim());
    const switchport: Switchport | null =
      mode === "factory" ? null : mode === "access" ? { mode: "access", vlan: Number(vlan) } : { mode: "trunk", nativeVlan: Number(native), allowedVlans: allowedVlans ?? [] };
    setError(apply((doc) => setCloudPort(doc, { serial: current.serial, portId: selectedPort, switchport })));
  };
  const configured = Object.entries(entry?.ports ?? {});
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.portsTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.portsHint}</p>
      <SelectField
        label={t.portsDevice}
        value={current.serial}
        className="max-w-72"
        options={claimed.map((device) => ({ value: device.serial, label: `${device.name} · ${device.serial}` }))}
        onChange={(event) => {
          setSerial(event.target.value);
        }}
      />
      <ul aria-label={fill(t.portsList, { name: current.name })} className="flex flex-col gap-1">
        {configured.length === 0 ? (
          <li className="text-sm text-text-muted">{getModel(current.model as Parameters<typeof getModel>[0]).kind === "ap" ? switchportText(undefined, true) : t.portsAllFactory}</li>
        ) : (
          configured.map(([id, value]) => (
            <li key={id} className="rounded-sm border border-border px-2 py-1 font-mono text-xs text-text">
              {`${id} · ${switchportText(value, getModel(current.model as Parameters<typeof getModel>[0]).kind === "ap")}`}
            </li>
          ))
        )}
      </ul>
      <form onSubmit={submit} noValidate aria-label={t.portsTitle} className="flex flex-wrap items-end gap-2">
        <SelectField label={t.port} value={selectedPort} className="w-28" options={ports.map((id) => ({ value: id, label: id }))} onChange={(event) => { setPortId(event.target.value); }} />
        <SelectField
          label={t.mode}
          value={mode}
          className="w-44"
          options={[
            { value: "access", label: t.modeAccess },
            { value: "trunk", label: t.modeTrunk },
            { value: "factory", label: t.modeFactory },
          ]}
          onChange={(event) => {
            const value = event.target.value;
            if (value === "access" || value === "trunk" || value === "factory") setMode(value);
          }}
        />
        {mode === "access" && <TextField label={t.vlan} value={vlan} inputMode="numeric" className="w-28" onChange={(event) => { setVlan(event.target.value); }} />}
        {mode === "trunk" && (
          <>
            <TextField label={t.nativeVlan} value={native} inputMode="numeric" className="w-28" onChange={(event) => { setNative(event.target.value); }} />
            <TextField label={t.allowedVlans} hint={t.allowedHint} value={allowed} spellCheck={false} className="w-40" onChange={(event) => { setAllowed(event.target.value); }} />
          </>
        )}
        <Button type="submit" size="sm" variant="secondary">
          {t.portApply}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

const SECURITY_OPTIONS = SSID_SECURITIES.map((value) => ({ value, label: messages.wifi.securities[value] }));

function SsidsSection({ doc, apply }: { doc: NfgDocument; apply: Apply }) {
  const titleId = useId();
  const portalId = useId();
  const cloud = doc.cloud;
  const [site, setSite] = useState(cloud?.sites[0]?.name ?? "");
  const [name, setName] = useState("");
  const [security, setSecurity] = useState<SsidSecurity>("wpa2-psk");
  const [passphrase, setPassphrase] = useState("");
  const [vlan, setVlan] = useState("10");
  const [portal, setPortal] = useState(false);
  const [policy, setPolicy] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!cloud) return null;
  // Conteneur des SSID : un site ou un modèle de configuration.
  const containers = [...cloud.sites, ...cloud.templates];
  const current = containers.find((item) => item.name === site) ?? containers[0];
  const boundTo = cloud.sites.find((item) => item.name === current?.name)?.template ?? null;
  const selectedPolicy = cloud.policies.some((item) => item.name === policy) ? policy : "";
  const personal = security === "wpa2-psk" || security === "wpa3-sae";
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!current) return;
    const message = apply((doc) =>
      setCloudSsid(doc, { site: current.name, name: name.trim(), value: { security, passphrase: personal ? passphrase : null, vlan: Number(vlan), captivePortal: portal, policy: selectedPolicy === "" ? null : selectedPolicy } }),
    );
    setError(message);
    if (message === null) {
      setName("");
      setPassphrase("");
    }
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.ssidsTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.ssidsHint}</p>
      {!current ? (
        <p className="text-sm text-text-muted">{t.ssidNeedsSite}</p>
      ) : (
        <>
          <SelectField
            label={t.ssidsContainer}
            value={current.name}
            className="max-w-72"
            options={[...cloud.sites.map((item) => ({ value: item.name, label: item.name })), ...cloud.templates.map((item) => ({ value: item.name, label: fill(t.ssidsTemplateOption, { name: item.name }) }))]}
            onChange={(event) => {
              setSite(event.target.value);
            }}
          />
          {boundTo !== null && <p className="text-xs font-semibold text-text">{fill(t.ssidsBoundNote, { template: boundTo })}</p>}
          {current.ssids.length === 0 ? (
            <p className="text-sm text-text-muted">{t.ssidsNone}</p>
          ) : (
            <ul aria-label={fill(t.ssidsList, { site: current.name })} className="flex flex-col gap-1">
              {current.ssids.map((ssid) => (
                <li key={ssid.name} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1 text-sm">
                  <span className="text-text">
                    {fill(t.ssidLine, { name: ssid.name, security: messages.wifi.securities[ssid.security], vlan: ssid.vlan, portal: ssid.captivePortal ? t.ssidPortal : "", policy: ssid.policy === null ? "" : fill(t.ssidPolicyText, { policy: ssid.policy }) })}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={fill(t.ssidRemove, { name: ssid.name })}
                    onClick={() => {
                      setError(apply((doc) => setCloudSsid(doc, { site: current.name, name: ssid.name, value: null })));
                    }}
                  >
                    {t.remove}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={submit} noValidate aria-label={t.ssidsTitle} className="flex flex-wrap items-end gap-2">
            <TextField label={t.ssidName} hint={t.ssidNameHint} value={name} spellCheck={false} className="w-48" onChange={(event) => { setName(event.target.value); }} />
            <SelectField
              label={t.ssidSecurity}
              value={security}
              className="w-44"
              options={SECURITY_OPTIONS}
              onChange={(event) => {
                const value = event.target.value;
                if (isSsidSecurity(value)) setSecurity(value);
              }}
            />
            {personal && (
              <TextField label={t.ssidPassphrase} hint={t.ssidPassphraseHint} value={passphrase} autoComplete="off" spellCheck={false} className="w-56" onChange={(event) => { setPassphrase(event.target.value); }} />
            )}
            <TextField label={t.ssidVlan} value={vlan} inputMode="numeric" className="w-24" onChange={(event) => { setVlan(event.target.value); }} />
            <SelectField
              label={t.ssidPolicy}
              value={selectedPolicy}
              className="w-44"
              options={[{ value: "", label: t.ssidPolicyNone }, ...cloud.policies.map((item) => ({ value: item.name, label: item.name }))]}
              onChange={(event) => {
                setPolicy(event.target.value);
              }}
            />
            <div className="flex items-center gap-2 pb-2">
              <input id={portalId} type="checkbox" checked={portal} onChange={(event) => { setPortal(event.target.checked); }} />
              <label htmlFor={portalId} className="text-sm text-text">
                {t.ssidCaptivePortal}
              </label>
            </div>
            <Button type="submit" size="sm" variant="secondary">
              {t.ssidApply}
            </Button>
          </form>
        </>
      )}
      <ErrorLine error={error} />
    </section>
  );
}

function UsersSection({ doc, apply }: { doc: NfgDocument; apply: Apply }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!cloud) return null;
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const message = apply((doc) => setCloudUser(doc, { identity: identity.trim(), password }));
    setError(message);
    if (message === null) {
      setIdentity("");
      setPassword("");
    }
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.usersTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.usersHint}</p>
      {cloud.users.length === 0 ? (
        <p className="text-sm text-text-muted">{t.usersNone}</p>
      ) : (
        <ul aria-label={t.usersList} className="flex flex-col gap-1">
          {cloud.users.map((user) => (
            <li key={user.identity} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1 text-sm">
              <span className="font-mono text-text">{user.identity}</span>
              <Button
                size="sm"
                variant="ghost"
                aria-label={fill(t.userRemove, { identity: user.identity })}
                onClick={() => {
                  setError(apply((doc) => setCloudUser(doc, { identity: user.identity, password: null })));
                }}
              >
                {t.remove}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate aria-label={t.usersTitle} className="flex flex-wrap items-end gap-2">
        <TextField label={t.userIdentity} value={identity} autoComplete="off" spellCheck={false} className="w-48" onChange={(event) => { setIdentity(event.target.value); }} />
        <TextField label={t.userPassword} type="password" value={password} autoComplete="new-password" spellCheck={false} className="w-48" onChange={(event) => { setPassword(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary">
          {t.userApply}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

function ClientsSection({ doc, controllerView, running }: { doc: NfgDocument; controllerView: DeviceView["controller"]; running: boolean }) {
  const titleId = useId();
  const nameOf = (serial: string) => managedDevices(doc).find((device) => device.serial === serial)?.name ?? serial;
  const clients = controllerView?.clients ?? [];
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.clientsTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.clientsHint}</p>
      {!running ? (
        <p className="text-sm text-text-muted">{t.clientsStopped}</p>
      ) : clients.length === 0 ? (
        <p className="text-sm text-text-muted">{t.clientsNone}</p>
      ) : (
        <ul aria-label={t.clientsList} className="flex flex-col gap-1">
          {clients.map((client) => (
            <li key={`${client.serial}/${client.mac}`} className="rounded-sm border border-border px-2 py-1 text-xs">
              <span className="block font-mono text-text">{fill(t.clientLine, { mac: client.mac, ssid: client.ssid, address: client.address ?? t.none })}</span>
              <span className="block text-text-muted">
                {fill(t.clientDetail, {
                  ap: nameOf(client.serial),
                  identity: client.identity === null ? "" : fill(messages.wifi.clientIdentity, { identity: client.identity }),
                  portal: messages.wifi.portals[client.portal],
                })}
              </span>
              <span className="block text-text-muted">{fill(t.clientTraffic, { traffic: formatTraffic(client.traffic) })}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Activation et PoE des ports d'un équipement revendiqué, appliqués par lui une fois adopté. */
function PortStateSection({ doc, apply }: { doc: NfgDocument; apply: Apply }) {
  const titleId = useId();
  const enabledId = useId();
  const poeId = useId();
  const cloud = doc.cloud;
  const claimed = managedDevices(doc).filter((device) => cloud?.inventory.some((entry) => entry.serial === device.serial));
  const [serial, setSerial] = useState(claimed[0]?.serial ?? "");
  const current = claimed.find((device) => device.serial === serial) ?? claimed[0];
  const model = current ? getModel(current.model as Parameters<typeof getModel>[0]) : null;
  const ports = model ? model.ports.map((port) => port.id) : [];
  const [portId, setPortId] = useState(ports[0] ?? "");
  const [enabled, setEnabled] = useState(true);
  const [poe, setPoe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  if (!cloud || !current || !model) return null;
  const entry = cloud.inventory.find((item) => item.serial === current.serial);
  const selectedPort = ports.includes(portId) ? portId : (ports[0] ?? "");
  const pse = model.poeBudgetW !== undefined;
  const states = ports.flatMap((id) => {
    const words = [...(entry?.disabledPorts.includes(id) ? [t.portDisabledText] : []), ...(entry?.poeOff.includes(id) ? [t.portPoeOffText] : [])];
    return words.length === 0 ? [] : [{ id, text: fill(t.portStateLine, { port: id, state: words.join(", ") }) }];
  });
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    setError(apply((doc) => setCloudPortState(doc, { serial: current.serial, portId: selectedPort, enabled, ...(pse ? { poe } : {}) })));
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.portStateTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.portStateHint}</p>
      <SelectField
        label={t.portsDevice}
        value={current.serial}
        className="max-w-72"
        options={claimed.map((device) => ({ value: device.serial, label: `${device.name} · ${device.serial}` }))}
        onChange={(event) => {
          setSerial(event.target.value);
        }}
      />
      <ul aria-label={fill(t.portStateList, { name: current.name })} className="flex flex-col gap-1">
        {states.length === 0 ? (
          <li className="text-sm text-text-muted">{t.portStateNone}</li>
        ) : (
          states.map((item) => (
            <li key={item.id} className="rounded-sm border border-border px-2 py-1 font-mono text-xs text-text">
              {item.text}
            </li>
          ))
        )}
      </ul>
      <form onSubmit={submit} noValidate aria-label={t.portStateTitle} className="flex flex-wrap items-end gap-3">
        <SelectField label={t.port} value={selectedPort} className="w-28" options={ports.map((id) => ({ value: id, label: id }))} onChange={(event) => { setPortId(event.target.value); }} />
        <div className="flex items-center gap-2 pb-2">
          <input id={enabledId} type="checkbox" checked={enabled} onChange={(event) => { setEnabled(event.target.checked); }} />
          <label htmlFor={enabledId} className="text-sm text-text">
            {t.portEnabled}
          </label>
        </div>
        {pse && (
          <div className="flex items-center gap-2 pb-2">
            <input id={poeId} type="checkbox" checked={poe} onChange={(event) => { setPoe(event.target.checked); }} />
            <label htmlFor={poeId} className="text-sm text-text">
              {t.portPoe}
            </label>
          </div>
        )}
        <Button type="submit" size="sm" variant="secondary">
          {t.portStateApply}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Politiques de groupe : catégories web bloquées et limite de débit par client. */
function PoliciesSection({ doc, apply }: { doc: NfgDocument; apply: Apply }) {
  const titleId = useId();
  const categoriesId = useId();
  const cloud = doc.cloud;
  const [name, setName] = useState("");
  const [blocked, setBlocked] = useState<readonly WebCategory[]>([]);
  const [rate, setRate] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!cloud) return null;
  const categories = messages.firewall.categories;
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const text = rate.trim();
    const message = apply((doc) => setCloudPolicy(doc, { name: name.trim(), value: { blockedCategories: blocked, rateLimitMbps: text === "" ? null : Number(text) } }));
    setError(message);
    if (message === null) {
      setName("");
      setBlocked([]);
      setRate("");
    }
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.policiesTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.policiesHint}</p>
      {cloud.policies.length === 0 ? (
        <p className="text-sm text-text-muted">{t.policiesNone}</p>
      ) : (
        <ul aria-label={t.policiesList} className="flex flex-col gap-1">
          {cloud.policies.map((policy) => (
            <li key={policy.name} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1 text-sm">
              <span className="text-text">
                {fill(t.policyLine, {
                  name: policy.name,
                  blocked: policy.blockedCategories.length === 0 ? t.policyBlockedNone : fill(t.policyBlocked, { list: policy.blockedCategories.map((item) => categories[item]).join(", ") }),
                  limit: policy.rateLimitMbps === null ? t.policyNoLimit : fill(t.policyLimit, { limit: policy.rateLimitMbps }),
                })}
              </span>
              <Button
                size="sm"
                variant="ghost"
                aria-label={fill(t.policyRemove, { name: policy.name })}
                onClick={() => {
                  setError(apply((doc) => setCloudPolicy(doc, { name: policy.name, value: null })));
                }}
              >
                {t.remove}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate aria-label={t.policiesTitle} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <TextField label={t.policyName} value={name} spellCheck={false} className="w-48" onChange={(event) => { setName(event.target.value); }} />
          <TextField label={t.policyRate} hint={t.policyRateHint} value={rate} inputMode="numeric" className="w-48" onChange={(event) => { setRate(event.target.value); }} />
        </div>
        <fieldset aria-describedby={categoriesId} className="flex flex-wrap gap-x-4 gap-y-1">
          <legend id={categoriesId} className="mb-1 text-sm font-semibold text-text">
            {t.policyCategories}
          </legend>
          {WEB_CATEGORIES.map((category) => (
            <label key={category} className="flex items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                checked={blocked.includes(category)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setBlocked((current) => (checked ? [...current, category] : current.filter((item) => item !== category)));
                }}
              />
              {categories[category]}
            </label>
          ))}
        </fieldset>
        <Button type="submit" size="sm" variant="secondary" className="self-start">
          {t.policyApply}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Nom de l'équipement du projet qui porte un numéro de série (sinon le numéro lui-même). */
function deviceNameOf(doc: NfgDocument, serial: string): string {
  return managedDevices(doc).find((device) => device.serial === serial)?.name ?? serial;
}

/** Alertes actives du contrôleur : équipements hors ligne. */
function AlertsSection({ doc, controllerView, running }: { doc: NfgDocument; controllerView: DeviceView["controller"]; running: boolean }) {
  const titleId = useId();
  const alerts = controllerView?.alerts ?? [];
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.alertsTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.alertsHint}</p>
      {!running ? (
        <p className="text-sm text-text-muted">{t.statusUnknown}</p>
      ) : alerts.length === 0 ? (
        <p className="text-sm text-text-muted">{t.alertsNone}</p>
      ) : (
        <ul aria-label={t.alertsList} aria-live="polite" className="flex flex-col gap-1">
          {alerts.map((alert) => (
            <li key={alert.serial} className="rounded-sm border border-danger px-2 py-1 text-sm font-semibold text-danger">
              {`⚠ ${fill(t.alertLine, { serial: alert.serial, name: deviceNameOf(doc, alert.serial), since: formatSimTime(alert.since) })}`}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EventTimeline({ events, start, end }: {
  events: ReadonlyArray<{ readonly time: number }>;
  start: number;
  end: number;
}) {
  const duration = end - start + 1;
  const step = Math.max(NANOSECONDS_PER_SECOND, Math.ceil(duration / 8));
  const buckets = Array.from({ length: Math.ceil(duration / step) }, () => 0);
  for (const event of events) {
    const bucket = Math.floor((event.time - start) / step);
    buckets[bucket] = (buckets[bucket] ?? 0) + 1;
  }
  const peak = Math.max(1, ...buckets);
  return (
    <figure className="flex flex-col gap-2 border-y border-border py-3">
      <figcaption className="text-sm font-medium text-text">{t.monitoringTimeline}</figcaption>
      <ol className="flex h-16 items-end gap-1">
        {buckets.map((count, index) => {
          const from = start + step * index;
          const label = fill(t.monitoringTimeBucket, { from: formatSimTime(from), to: formatSimTime(Math.min(end, from + step - 1)), count });
          return (
            <li key={from} title={label} className="flex h-full flex-1 flex-col justify-end">
              <span className="sr-only">{label}</span>
              <div aria-hidden="true" className="rounded-t-sm bg-accent" style={{ height: `${String(100 * count / peak)}%` }} />
            </li>
          );
        })}
      </ol>
      <div aria-hidden="true" className="flex justify-between gap-2 font-mono text-xs text-text-muted">
        <span>{formatSimTime(start)}</span>
        <span>{formatSimTime(end)}</span>
      </div>
    </figure>
  );
}

function CloudMonitoringSection({ doc, controllerView, time }: { doc: NfgDocument; controllerView: DeviceView["controller"]; time: number }) {
  const titleId = useId();
  const [site, setSite] = useState("");
  const [serial, setSerial] = useState("");
  const [kind, setKind] = useState("");
  const [period, setPeriod] = useState("");
  const sites = doc.cloud?.sites ?? [];
  const selectedSite = sites.some((item) => item.name === site) ? site : "";
  const inventory = (doc.cloud?.inventory ?? []).filter((entry) => !selectedSite || entry.site === selectedSite);
  const names = new Map(managedDevices(doc).map((device) => [device.serial, device.name]));
  const observed = new Map(controllerView?.devices.map((device) => [device.serial, device]));
  const selectedSerial = inventory.some((entry) => entry.serial === serial) ? serial : "";
  const devices = inventory.filter((entry) => !selectedSerial || entry.serial === selectedSerial);
  const online = devices.filter((entry) => observed.get(entry.serial)?.status === "online").length;
  const offline = devices.filter((entry) => observed.get(entry.serial)?.status === "offline").length;
  const serials = new Set(devices.map((entry) => entry.serial));
  const since = period ? Math.max(0, time - Number(period) * NANOSECONDS_PER_SECOND) : 0;
  const events = (controllerView?.events ?? []).filter((event) =>
    event.time >= since && ((!selectedSite && !selectedSerial) || serials.has(event.serial)) && (!kind || event.kind === kind),
  ).reverse();
  const counts = new Map<string, number>();
  for (const event of events) counts.set(event.kind, (counts.get(event.kind) ?? 0) + 1);
  const eventKinds = Object.entries(t.eventKinds);
  const maxCount = Math.max(1, ...counts.values());
  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-4 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.monitoringTitle}
      </h3>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField
          label={t.monitoringSite}
          value={selectedSite}
          options={[{ value: "", label: t.monitoringAllSites }, ...sites.map(({ name }) => ({ value: name, label: name }))]}
          onChange={(event) => {
            setSite(event.target.value);
            setSerial("");
          }}
        />
        <SelectField
          label={t.monitoringDevice}
          value={selectedSerial}
          options={[{ value: "", label: t.monitoringAllDevices }, ...inventory.map((entry) => ({ value: entry.serial, label: names.get(entry.serial) ?? entry.serial }))]}
          onChange={(event) => { setSerial(event.target.value); }}
        />
        <SelectField
          label={t.monitoringEvent}
          value={kind}
          options={[{ value: "", label: t.monitoringAllEvents }, ...eventKinds.map(([value, label]) => ({ value, label }))]}
          onChange={(event) => { setKind(event.target.value); }}
        />
        <SelectField
          label={t.monitoringPeriod}
          value={period}
          options={t.monitoringPeriods}
          onChange={(event) => { setPeriod(event.target.value); }}
        />
      </div>
      {!controllerView && <p className="text-sm text-text-muted">{t.monitoringWaiting}</p>}
      {devices.length === 0 ? <p className="text-sm text-text-muted">{t.inventoryNone}</p> : (
        <div className="flex flex-col gap-2">
          <p role="status" className="text-sm font-medium text-text">{fill(t.monitoringStatus, { online, offline, unknown: devices.length - online - offline })}</p>
          <ul aria-label={t.monitoringDeviceList} className="divide-y divide-border border-y border-border text-sm">
            {devices.map((entry) => {
              const device = observed.get(entry.serial);
              return (
                <li key={entry.serial} className="grid min-w-0 gap-1 py-2 sm:grid-cols-3 sm:gap-3">
                  <span className="min-w-0 break-words font-medium text-text">{names.get(entry.serial) ?? entry.serial}</span>
                  <span className="min-w-0 break-words text-text-muted">{entry.site}</span>
                  <span className={device?.status === "offline" ? "text-danger" : "text-text"}>
                    {device ? t.eventKinds[device.status] : t.monitoringUnknown}
                    {device?.managementAddress && <span className="block font-mono text-xs text-text-muted">{device.managementAddress}</span>}
                    {device?.portsUp && <span className="block text-xs text-text-muted">{fill(t.monitoringPorts, { count: device.portsUp.length })}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <h4 className="text-sm font-semibold text-text">{t.eventsTitle}</h4>
        <p className="text-xs text-text-muted">{t.eventsHint}</p>
        {controllerView && (events.length === 0 ? (
          <p className="text-sm text-text-muted">{t.eventsNone}</p>
        ) : (
          <>
            <EventTimeline events={events} start={period ? since : (events.at(-1)?.time ?? 0)} end={time} />
            <ul aria-label={t.monitoringEventCounts} className="grid gap-2 text-sm sm:grid-cols-2 sm:gap-x-5">
              {eventKinds.filter(([value]) => counts.has(value)).map(([value, label]) => {
                const count = counts.get(value) ?? 0;
                return (
                  <li key={value} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
                    <span className="text-text-muted">{label}</span>
                    <span className="tabular-nums text-text">{count}</span>
                    <div aria-hidden="true" className="col-span-2 h-1 w-full overflow-hidden rounded-full bg-border">
                      <div className="h-full bg-accent" style={{ width: `${String(100 * count / maxCount)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <ol aria-label={t.eventsList} tabIndex={0} className="flex max-h-72 flex-col gap-1 overflow-y-auto">
              {events.map((event, index) => (
                <li key={`${String(event.time)}-${event.serial}-${event.kind}-${String(index)}`} className="break-words rounded-sm border border-border px-2 py-1 font-mono text-xs text-text">
                  {fill(t.eventLine, {
                    time: formatSimTime(event.time),
                    serial: event.serial,
                    name: names.get(event.serial) ?? event.serial,
                    kind: t.eventKinds[event.kind],
                    detail: event.detail === null ? "" : fill(t.eventDetail, { detail: event.detail }),
                  })}
                </li>
              ))}
            </ol>
          </>
        ))}
      </div>
    </section>
  );
}

/** Version cible des micrologiciels, par modèle géré. */
function FirmwareSection({ doc, apply }: { doc: NfgDocument; apply: Apply }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const models = DEVICE_MODEL_IDS.filter((id) => firmwareOf(id) !== null);
  const [model, setModel] = useState<string>(models[0] ?? "");
  const [version, setVersion] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!cloud) return null;
  const selected = models.find((id) => id === model) ?? models[0];
  const firmware = selected ? firmwareOf(selected) : null;
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!selected) return;
    setError(apply((doc) => setCloudFirmware(doc, { model: selected, version: version === "" ? null : version })));
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.firmwareTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.firmwareHint}</p>
      <ul aria-label={t.firmwareList} className="flex flex-col gap-1">
        {models.map((id) => {
          const target = cloud.firmware[id];
          return (
            <li key={id} className="rounded-sm border border-border px-2 py-1 font-mono text-xs text-text">
              {fill(t.firmwareLine, { model: id, factory: firmwareOf(id)?.factory ?? "", target: target === undefined ? t.firmwareNoTarget : fill(t.firmwareTarget, { version: target }) })}
            </li>
          );
        })}
      </ul>
      <form onSubmit={submit} noValidate aria-label={t.firmwareTitle} className="flex flex-wrap items-end gap-2">
        <SelectField label={t.firmwareModel} value={selected ?? ""} className="w-36" options={models.map((id) => ({ value: id, label: id }))} onChange={(event) => { setModel(event.target.value); }} />
        <SelectField
          label={t.firmwareVersion}
          value={version}
          className="w-52"
          options={[{ value: "", label: t.firmwareFactory }, ...(firmware?.available ?? []).map((item) => ({ value: item, label: item }))]}
          onChange={(event) => {
            setVersion(event.target.value);
          }}
        />
        <Button type="submit" size="sm" variant="secondary">
          {t.firmwareApply}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Opérateurs du Cloud Manager du projet et leur rôle. */
function OperatorsSection({ doc, apply }: { doc: NfgDocument; apply: Apply }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const [name, setName] = useState("");
  const [role, setRole] = useState<CloudRole>("admin");
  const [error, setError] = useState<string | null>(null);
  if (!cloud) return null;
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const message = apply((doc) => setCloudOperator(doc, { name: name.trim(), role }));
    setError(message);
    if (message === null) setName("");
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.operatorsTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.operatorsHint}</p>
      {cloud.operators.length === 0 ? (
        <p className="text-sm text-text-muted">{t.operatorsNone}</p>
      ) : (
        <ul aria-label={t.operatorsList} className="flex flex-col gap-1">
          {cloud.operators.map((item) => (
            <li key={item.name} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1 text-sm">
              <span className="text-text">{fill(t.operatorOption, { name: item.name, role: t.roles[item.role] })}</span>
              <Button
                size="sm"
                variant="ghost"
                aria-label={fill(t.operatorRemove, { name: item.name })}
                onClick={() => {
                  setError(apply((doc) => setCloudOperator(doc, { name: item.name, role: null })));
                }}
              >
                {t.remove}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate aria-label={t.operatorsTitle} className="flex flex-wrap items-end gap-2">
        <TextField label={t.operatorName} value={name} spellCheck={false} autoComplete="off" className="w-56" onChange={(event) => { setName(event.target.value); }} />
        <SelectField
          label={t.operatorRole}
          value={role}
          className="w-44"
          options={CLOUD_ROLES.map((item) => ({ value: item, label: t.roles[item] }))}
          onChange={(event) => {
            const value = event.target.value;
            if (isCloudRole(value)) setRole(value);
          }}
        />
        <Button type="submit" size="sm" variant="secondary">
          {t.operatorApply}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Diagnostic à distance : ping depuis un équipement en ligne, ports rapportés à son dernier rendez-vous. */
function DiagnosticSection({ doc, controllerView, session }: { doc: NfgDocument; controllerView: DeviceView["controller"]; session: SimulationSession }) {
  const titleId = useId();
  const claimed = managedDevices(doc).filter((device) => doc.cloud?.inventory.some((entry) => entry.serial === device.serial));
  const [serial, setSerial] = useState(claimed[0]?.serial ?? "");
  const [target, setTarget] = useState("");
  const [error, setError] = useState<string | null>(null);
  const current = claimed.find((device) => device.serial === serial) ?? claimed[0];
  if (!current) return null;
  const seen = controllerView?.devices.find((device) => device.serial === current.serial);
  const online = seen?.status === "online";
  // Dernier ping lancé depuis l'équipement : lu dans la session, il survit au changement de vue.
  const lastId = [...session.pingOrder].reverse().find((id) => session.pings[id]?.deviceId === current.id);
  const result = lastId === undefined ? undefined : session.pings[lastId];
  const summary = result ? pingSummary(result) : null;
  const run = async (event: SubmitEvent) => {
    event.preventDefault();
    const reply = await simulation.ping(current.id, target.trim(), 2);
    setError(reply.ok ? null : formatCommandError(reply.code, reply.params));
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.diagnosticTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.diagnosticHint}</p>
      <form onSubmit={(event) => void run(event)} noValidate aria-label={t.diagnosticTitle} className="flex flex-wrap items-end gap-2">
        <SelectField
          label={t.diagnosticDevice}
          value={current.serial}
          className="max-w-72"
          options={claimed.map((device) => ({ value: device.serial, label: `${device.name} · ${device.serial}` }))}
          onChange={(event) => {
            setSerial(event.target.value);
          }}
        />
        <TextField label={t.diagnosticTarget} value={target} inputMode="decimal" spellCheck={false} className="w-48" onChange={(event) => { setTarget(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary" disabled={!online}>
          {t.diagnosticPing}
        </Button>
      </form>
      {!online && <p className="text-xs font-semibold text-text">{fill(t.diagnosticOffline, { name: current.name })}</p>}
      <ErrorLine error={error} />
      {result && (
        <p aria-live="polite" className="text-sm text-text">
          {`${t.diagnosticResult} : ${summary ? summary.summary : t.diagnosticPending}`}
        </p>
      )}
      <p className="text-xs text-text-muted">
        {seen?.portsUp ? fill(t.diagnosticPorts, { ports: seen.portsUp.length === 0 ? t.diagnosticPortsNone : seen.portsUp.join(", ") }) : t.diagnosticPortsUnknown}
      </p>
    </section>
  );
}

/** Modèles de configuration : SSID partagés par les sites liés. */
function TemplatesSection({ doc, apply }: { doc: NfgDocument; apply: Apply }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!cloud) return null;
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const message = apply((current) => setCloudTemplate(current, { name: name.trim(), present: true }));
    setError(message);
    if (message === null) setName("");
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.templatesTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.templatesHint}</p>
      {cloud.templates.length === 0 ? (
        <p className="text-sm text-text-muted">{t.templatesNone}</p>
      ) : (
        <ul aria-label={t.templatesList} className="flex flex-col gap-1">
          {cloud.templates.map((template) => {
            const sites = cloud.sites.filter((site) => site.template === template.name).map((site) => site.name);
            return (
              <li key={template.name} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1 text-sm">
                <span className="text-text">
                  {fill(t.templateLine, { name: template.name, count: template.ssids.length, sites: sites.length === 0 ? t.templateSitesNone : fill(t.templateSites, { list: sites.join(", ") }) })}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={fill(t.templateRemove, { name: template.name })}
                  onClick={() => {
                    setError(apply((current) => setCloudTemplate(current, { name: template.name, present: false })));
                  }}
                >
                  {t.remove}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={submit} noValidate aria-label={t.templatesTitle} className="flex flex-wrap items-end gap-2">
        <TextField label={t.templateName} value={name} spellCheck={false} className="w-56" onChange={(event) => { setName(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary">
          {t.templateAdd}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** État d'un site vu par le contrôleur : équipements revendiqués en ligne sur le total (null : simulation arrêtée). */
function siteStatus(doc: NfgDocument, controllerView: DeviceView["controller"], site: string): { online: number; total: number } | null {
  const serials = (doc.cloud?.inventory ?? []).filter((entry) => entry.site === site).map((entry) => entry.serial);
  if (!controllerView) return null;
  return { online: serials.filter((serial) => controllerView.devices.some((device) => device.serial === serial && device.status === "online")).length, total: serials.length };
}

/** Carte schématique des sites : positions de 0 à 100, dessinée localement, état vu par le contrôleur. */
function MapSection({ doc, apply, controllerView, devices }: { doc: NfgDocument; apply: Apply; controllerView: DeviceView["controller"]; devices: Readonly<Record<string, DeviceView>> | null }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const [site, setSite] = useState(cloud?.sites[0]?.name ?? "");
  const [x, setX] = useState("50");
  const [y, setY] = useState("50");
  const [error, setError] = useState<string | null>(null);
  if (!cloud) return null;
  const selected = cloud.sites.some((item) => item.name === site) ? site : (cloud.sites[0]?.name ?? "");
  const placed = cloud.sites.flatMap((item) => (item.map ? [{ name: item.name, map: item.map }] : []));
  const unplaced = cloud.sites.filter((item) => item.map === null).map((item) => item.name);
  const label = (name: string) => {
    const total = cloud.inventory.filter((entry) => entry.site === name).length;
    const status = siteStatus(doc, controllerView, name);
    return status ? fill(t.mapSite, { name, online: status.online, total: status.total }) : fill(t.mapSiteUnknown, { name, total });
  };
  const coordinate = (value: string) => (/^\d{1,3}$/.test(value.trim()) ? Number(value.trim()) : Number.NaN);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    setError(apply((current) => setCloudSiteMap(current, { site: selected, position: { x: coordinate(x), y: coordinate(y) } })));
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.mapTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.mapHint}</p>
      {placed.length === 0 ? (
        <p className="text-sm text-text-muted">{t.mapNone}</p>
      ) : (
        <svg role="img" aria-label={t.mapLabel} viewBox={`-15 -15 ${String(SITE_MAP_MAX + 30)} ${String(SITE_MAP_MAX + 30)}`} className="h-96 w-full rounded-sm border border-border text-text">
          <rect x={0} y={0} width={SITE_MAP_MAX} height={SITE_MAP_MAX} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeDasharray="2 2" />
          {vpnPairs(doc, devices).flatMap((pair) => {
            const a = placed.find((item) => item.name === pair.a)?.map;
            const b = placed.find((item) => item.name === pair.b)?.map;
            if (!a || !b) return [];
            const up = pair.status === "up";
            return [
              <g key={`${pair.a}-${pair.b}`}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="currentColor" strokeWidth={0.8} strokeDasharray={up ? undefined : "3 2"} className={up ? "text-accent-text" : "text-text-muted"} />
                <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 + 6} textAnchor="middle" fontSize={4.5} fill="currentColor">
                  {fill(t.mapVpn, { status: t.vpnStatuses[pair.status] })}
                </text>
              </g>,
            ];
          })}
          {placed.map((item) => {
            const status = siteStatus(doc, controllerView, item.name);
            const down = status !== null && status.online < status.total;
            return (
              <g key={item.name}>
                <circle cx={item.map.x} cy={item.map.y} r={3} fill="currentColor" className={down ? "text-danger" : "text-accent-text"} />
                <text x={item.map.x} y={item.map.y - 5} textAnchor="middle" fontSize={5.5} fill="currentColor">
                  {label(item.name)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      {unplaced.length > 0 && <p className="text-xs text-text-muted">{fill(t.mapUnplaced, { list: unplaced.join(", ") })}</p>}
      {cloud.sites.length > 0 && (
        <form onSubmit={submit} noValidate aria-label={t.mapTitle} className="flex flex-wrap items-end gap-2">
          <SelectField label={t.mapFormSite} value={selected} className="w-44" options={cloud.sites.map((item) => ({ value: item.name, label: item.name }))} onChange={(event) => { setSite(event.target.value); }} />
          <TextField label={t.mapX} value={x} inputMode="numeric" className="w-32" onChange={(event) => { setX(event.target.value); }} />
          <TextField label={t.mapY} value={y} inputMode="numeric" className="w-32" onChange={(event) => { setY(event.target.value); }} />
          <Button type="submit" size="sm" variant="secondary">
            {t.mapApply}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setError(apply((current) => setCloudSiteMap(current, { site: selected, position: null })));
            }}
          >
            {t.mapRemove}
          </Button>
        </form>
      )}
      <ErrorLine error={error} />
    </section>
  );
}

/** Topologie d'un site : équipements revendiqués et leurs voisins directs, disposés comme sur le canevas. */
function SiteTopologySection({ doc, controllerView }: { doc: NfgDocument; controllerView: DeviceView["controller"] }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const [site, setSite] = useState(cloud?.sites[0]?.name ?? "");
  if (!cloud || cloud.sites.length === 0) return null;
  const selected = cloud.sites.some((item) => item.name === site) ? site : (cloud.sites[0]?.name ?? "");
  const members = managedDevices(doc).filter((device) => cloud.inventory.some((entry) => entry.serial === device.serial && entry.site === selected));
  const memberIds = new Set(members.map((device) => device.id));
  const links = doc.topology.links.filter((link) => link.endpoints.some((end) => memberIds.has(end.deviceId)));
  const shownIds = new Set([...memberIds, ...links.flatMap((link) => link.endpoints.map((end) => end.deviceId))]);
  const shown = doc.topology.devices.filter((device) => shownIds.has(device.id));
  const positions = shown.map((device) => doc.layout.devices[device.id] ?? { x: 0, y: 0 });
  const minX = Math.min(...positions.map((p) => p.x));
  const minY = Math.min(...positions.map((p) => p.y));
  const width = Math.max(1, Math.max(...positions.map((p) => p.x)) - minX);
  const height = Math.max(1, Math.max(...positions.map((p) => p.y)) - minY);
  const scale = 100 / Math.max(width, height);
  const at = (id: string) => {
    const p = doc.layout.devices[id] ?? { x: 0, y: 0 };
    return { x: (p.x - minX) * scale, y: (p.y - minY) * scale };
  };
  const stateOf = (id: string): string => {
    const member = members.find((device) => device.id === id);
    if (!member) return t.topologyNeighbor;
    const seen = controllerView?.devices.find((device) => device.serial === member.serial);
    return !controllerView ? t.topologyUnknown : seen?.status === "online" ? t.topologyOnline : t.topologyOffline;
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.topologyTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.topologyHint}</p>
      <SelectField label={t.topologySite} value={selected} className="max-w-60" options={cloud.sites.map((item) => ({ value: item.name, label: item.name }))} onChange={(event) => { setSite(event.target.value); }} />
      {members.length === 0 ? (
        <p className="text-sm text-text-muted">{t.topologyEmpty}</p>
      ) : (
        <svg role="img" aria-label={fill(t.topologyLabel, { name: selected })} viewBox="-20 -15 140 135" className="h-96 w-full rounded-sm border border-border text-text">
          {links.map((link) => {
            const [a, b] = link.endpoints.map((end) => at(end.deviceId));
            return a && b ? <line key={link.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="currentColor" strokeOpacity={0.5} strokeWidth={0.6} /> : null;
          })}
          {shown.map((device) => {
            const p = at(device.id);
            const state = stateOf(device.id);
            return (
              <g key={device.id}>
                <circle cx={p.x} cy={p.y} r={3} fill="currentColor" className={state === t.topologyOffline ? "text-danger" : memberIds.has(device.id) ? "text-accent-text" : "text-text-muted"} />
                <text x={p.x} y={p.y - 5} textAnchor="middle" fontSize={5} fill="currentColor">
                  {`${device.name} · ${state}`}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </section>
  );
}

/** Paires de sites du maillage VPN et état du tunnel, vu par le pare-feu du premier site (simulation lancée). */
function vpnPairs(doc: NfgDocument, devices: Readonly<Record<string, DeviceView>> | null): Array<{ a: string; b: string; status: "up" | "connecting" | "down" | "failed" | "unknown" }> {
  const members = (doc.cloud?.sites ?? []).flatMap((site) => (site.vpn ? [{ name: site.name, firewall: site.vpn.firewall }] : []));
  return members.flatMap((a, index) =>
    members.slice(index + 1).map((b) => {
      const tunnel = devices?.[a.firewall]?.firewall?.tunnels.find((item) => item.name === autoVpnTunnelName(b.name));
      return { a: a.name, b: b.name, status: devices === null || !tunnel ? ("unknown" as const) : tunnel.status };
    }),
  );
}

/** VPN intersites automatique : sites du maillage (pare-feu, WAN, réseaux) et état des tunnels. */
function VpnSection({ doc, apply, devices }: { doc: NfgDocument; apply: Apply; devices: Readonly<Record<string, DeviceView>> | null }) {
  const titleId = useId();
  const cloud = doc.cloud;
  const firewalls = doc.topology.devices.filter((device) => getModel(device.model).kind === "firewall");
  const [site, setSite] = useState(cloud?.sites[0]?.name ?? "");
  const [firewall, setFirewall] = useState(firewalls[0]?.id ?? "");
  const [wan, setWan] = useState("");
  const [networks, setNetworks] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!cloud) return null;
  const selectedSite = cloud.sites.some((item) => item.name === site) ? site : (cloud.sites[0]?.name ?? "");
  const selectedFirewall = firewalls.some((item) => item.id === firewall) ? firewall : (firewalls[0]?.id ?? "");
  const wans = Object.entries(doc.configurations[selectedFirewall]?.interfaces ?? {}).flatMap(([id, value]) => (value.ipv4 ? [id] : []));
  const selectedWan = wans.includes(wan) ? wan : (wans[0] ?? "");
  const members = cloud.sites.flatMap((item) => (item.vpn ? [{ site: item.name, vpn: item.vpn }] : []));
  const nameOf = (id: string) => doc.topology.devices.find((device) => device.id === id)?.name ?? id;
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const list = networks
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item !== "")
      .map((item) => {
        const [address = "", prefix = ""] = item.split("/");
        return { address, prefixLength: /^\d{1,2}$/.test(prefix) ? Number(prefix) : Number.NaN };
      });
    setError(apply((current) => setCloudSiteVpn(current, { site: selectedSite, vpn: { firewall: selectedFirewall, wan: selectedWan, networks: list } })));
  };
  const pairs = vpnPairs(doc, devices);
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <h3 id={titleId} className="text-sm font-semibold text-text">
        {t.vpnTitle}
      </h3>
      <p className="text-xs text-text-muted">{t.vpnHint}</p>
      {members.length === 0 ? (
        <p className="text-sm text-text-muted">{t.vpnNone}</p>
      ) : (
        <ul aria-label={t.vpnList} className="flex flex-col gap-1">
          {members.map((member) => (
            <li key={member.site} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1 text-sm">
              <span className="text-text">
                {fill(t.vpnLine, { site: member.site, firewall: nameOf(member.vpn.firewall), wan: member.vpn.wan, networks: member.vpn.networks.map((item) => `${item.address}/${String(item.prefixLength)}`).join(", ") })}
              </span>
              <Button
                size="sm"
                variant="ghost"
                aria-label={fill(t.vpnRemove, { site: member.site })}
                onClick={() => {
                  setError(apply((current) => setCloudSiteVpn(current, { site: member.site, vpn: null })));
                }}
              >
                {t.remove}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {pairs.length > 0 && (
        <ul aria-label={t.vpnPairs} aria-live="polite" className="flex flex-col gap-1">
          {pairs.map((pair) => (
            <li key={`${pair.a}-${pair.b}`} className={`text-sm ${pair.status === "up" || pair.status === "unknown" ? "text-text" : "font-semibold text-danger"}`}>
              {`${pair.status === "up" ? "●" : "○"} ${fill(t.vpnPair, { a: pair.a, b: pair.b, status: t.vpnStatuses[pair.status] })}`}
            </li>
          ))}
        </ul>
      )}
      {cloud.sites.length > 0 && (
        <form onSubmit={submit} noValidate aria-label={t.vpnTitle} className="flex flex-wrap items-end gap-2">
          <SelectField label={t.vpnSite} value={selectedSite} className="w-40" options={cloud.sites.map((item) => ({ value: item.name, label: item.name }))} onChange={(event) => { setSite(event.target.value); }} />
          <SelectField
            label={t.vpnFirewall}
            value={selectedFirewall}
            className="w-40"
            options={firewalls.length === 0 ? [{ value: "", label: t.vpnFirewallNone }] : firewalls.map((item) => ({ value: item.id, label: item.name }))}
            onChange={(event) => {
              setFirewall(event.target.value);
            }}
          />
          <SelectField label={t.vpnWan} value={selectedWan} className="w-32" options={wans.map((id) => ({ value: id, label: id }))} onChange={(event) => { setWan(event.target.value); }} />
          <TextField label={t.vpnNetworks} hint={t.vpnNetworksHint} value={networks} spellCheck={false} className="w-64" onChange={(event) => { setNetworks(event.target.value); }} />
          <Button type="submit" size="sm" variant="secondary">
            {t.vpnApply}
          </Button>
        </form>
      )}
      <ErrorLine error={error} />
    </section>
  );
}
