import {
  deleteFirewallPolicy,
  emptyFirewall,
  FIREWALL_ACTIONS,
  FIREWALL_ZONES,
  INTERFACE_ZONES,
  setVpnTunnel,
  setVpnRemoteAccess,
  setFirewallHa,
  setFirewallDomain,
  setHaVirtualAddress,
  formatClockTime,
  getModel,
  moveFirewallPolicy,
  NAT_INTERFACE,
  nextPolicyId,
  parseAppPort,
  parseClockTime,
  parsePortRange,
  setFirewallClock,
  setFirewallPool,
  setFirewallSchedule,
  setFirewallVirtualIp,
  setSdwanMember,
  setSdwanProbe,
  WEEK_DAYS,
  WEB_CATEGORIES,
  APPLICATIONS,
  setFirewallProfile,
  type Application,
  type WebCategory,
  type WeekDay,
  PREDEFINED_ADDRESSES,
  PREDEFINED_SERVICES,
  setFirewallAddress,
  setFirewallAddressGroup,
  setFirewallAdminPing,
  setFirewallPolicy,
  setFirewallService,
  setFirewallServiceGroup,
  setFirewallZone,
  shadowedPolicies,
  type CommandResult,
  type Device,
  type FirewallAction,
  type FirewallConfig,
  type FirewallPolicy,
  type FirewallZone,
  type NfgDocument,
} from "@netforge/project";
import { useId, useState, type SubmitEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { SelectField } from "../../../components/ui/SelectField";
import { TextField } from "../../../components/ui/TextField";
import { fill, formatIssue, messages } from "../../../i18n";
import { profileText, scheduleText, vipText } from "../../../i18n/firewall";
import { useLabStore } from "../store";

const t = messages.firewall;

const errorsOf = (result: CommandResult | null) => (result && !result.ok ? result.errors.map(formatIssue).join(" ") : null);
const splitNames = (text: string) =>
  text
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");
const zoneList = (zones: readonly FirewallZone[]) => zones.map((zone) => t.zones[zone]).join(", ");

function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-xs font-semibold text-danger">
      {`✕ ${error}`}
    </p>
  ) : null;
}

/** Zone et accès d'administration d'une interface : mêmes commandes que « zone » et « admin-ping » à la console. */
export function FirewallPortForm({ projectId, deviceId, portId, zone, adminPing, disabled }: { projectId: string; deviceId: string; portId: string; zone: FirewallZone | undefined; adminPing: boolean; disabled: boolean }) {
  const checkboxId = useId();
  return (
    <div className="flex flex-wrap items-end gap-3">
      <SelectField
        label={t.zone}
        value={zone ?? ""}
        className="w-48"
        disabled={disabled}
        options={[{ value: "", label: t.zoneUnset }, ...INTERFACE_ZONES.map((value) => ({ value, label: t.zones[value] }))]}
        onChange={(event) => {
          const value = event.target.value;
          useLabStore.getState().apply(projectId, (doc) => setFirewallZone(doc, { deviceId, portId, zone: value === "" ? null : value }));
        }}
      />
      <span className="flex min-h-9 items-center gap-2">
        <input
          id={checkboxId}
          type="checkbox"
          checked={adminPing}
          disabled={disabled}
          onChange={(event) => {
            const enabled = event.target.checked;
            useLabStore.getState().apply(projectId, (doc) => setFirewallAdminPing(doc, { deviceId, portId, enabled }));
          }}
        />
        <label htmlFor={checkboxId} className="text-sm text-text">
          {t.adminPing}
        </label>
      </span>
    </div>
  );
}

function ZoneChecks({ legend, selected, disabled, onChange }: { legend: string; selected: readonly FirewallZone[]; disabled: boolean; onChange: (zones: FirewallZone[]) => void }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-xs font-medium text-text">{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {FIREWALL_ZONES.map((zone) => (
          <label key={zone} className="flex items-center gap-1.5 text-sm text-text">
            <input
              type="checkbox"
              checked={selected.includes(zone)}
              disabled={disabled}
              onChange={(event) => {
                onChange(event.target.checked ? FIREWALL_ZONES.filter((item) => item === zone || selected.includes(item)) : selected.filter((item) => item !== zone));
              }}
            />
            {t.zones[zone]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Création ou modification d'une politique : même commande que « policy <id> … » à la console. */
function PolicyForm({ projectId, deviceId, firewall, editing, disabled, onDone }: { projectId: string; deviceId: string; firewall: FirewallConfig; editing: FirewallPolicy | null; disabled: boolean; onDone: () => void }) {
  const titleId = useId();
  const [id, setId] = useState(String(editing?.id ?? nextPolicyId(firewall)));
  const [name, setName] = useState(editing?.name ?? "");
  const [from, setFrom] = useState<FirewallZone[]>([...(editing?.from ?? ["lan"])]);
  const [to, setTo] = useState<FirewallZone[]>([...(editing?.to ?? ["wan"])]);
  const [sources, setSources] = useState((editing?.sources ?? ["all"]).join(", "));
  const [destinations, setDestinations] = useState((editing?.destinations ?? ["all"]).join(", "));
  const [services, setServices] = useState((editing?.services ?? ["ALL"]).join(", "));
  const [action, setAction] = useState<FirewallAction>(editing?.action ?? "accept");
  const [log, setLog] = useState(editing?.log ?? false);
  const [enabled, setEnabled] = useState(editing?.enabled ?? true);
  const [sourceNat, setSourceNat] = useState(editing?.sourceNat ?? "");
  const [schedule, setSchedule] = useState(editing?.schedule ?? "");
  const [profile, setProfile] = useState(editing?.profile ?? "");
  const [error, setError] = useState<string | null>(null);
  const addressNames = [...Object.keys(PREDEFINED_ADDRESSES), ...firewall.addresses.map((item) => item.name), ...firewall.addressGroups.map((item) => item.name)].join(", ");
  const serviceNames = [...Object.keys(PREDEFINED_SERVICES), ...firewall.services.map((item) => item.name), ...firewall.serviceGroups.map((item) => item.name)].join(", ");

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!/^[1-9]\d{0,3}$/.test(id.trim())) {
      setError(t.invalidId);
      return;
    }
    const policy: FirewallPolicy = {
      id: Number(id.trim()),
      name,
      enabled,
      from,
      to,
      sources: splitNames(sources),
      destinations: splitNames(destinations),
      services: splitNames(services),
      action,
      log,
      sourceNat: sourceNat === "" ? null : sourceNat,
      schedule: schedule === "" ? null : schedule,
      profile: profile === "" ? null : profile,
    };
    const message = errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallPolicy(doc, { deviceId, policy })));
    setError(message);
    if (message === null) onDone();
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby={titleId} className="flex flex-col gap-2 rounded-sm border border-border p-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {editing ? fill(t.formEdit, { id: editing.id }) : t.formNew}
      </h4>
      <div className="flex flex-wrap gap-2">
        <TextField label={t.policyId} value={id} inputMode="numeric" className="w-28" disabled={disabled || editing !== null} onChange={(event) => { setId(event.target.value); }} />
        <TextField label={t.policyName} value={name} mono={false} maxLength={40} className="min-w-40 flex-1" disabled={disabled} onChange={(event) => { setName(event.target.value); }} />
      </div>
      <ZoneChecks legend={t.from} selected={from} disabled={disabled} onChange={setFrom} />
      <ZoneChecks legend={t.to} selected={to} disabled={disabled} onChange={setTo} />
      <TextField label={t.sources} value={sources} spellCheck={false} disabled={disabled} hint={fill(t.listHint, { names: addressNames })} onChange={(event) => { setSources(event.target.value); }} />
      <TextField label={t.destinations} value={destinations} spellCheck={false} disabled={disabled} onChange={(event) => { setDestinations(event.target.value); }} />
      <TextField label={t.services} value={services} spellCheck={false} disabled={disabled} hint={fill(t.listHint, { names: serviceNames })} onChange={(event) => { setServices(event.target.value); }} />
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label={t.action}
          value={action}
          className="w-44"
          disabled={disabled}
          options={FIREWALL_ACTIONS.map((value) => ({ value, label: t.actions[value] }))}
          onChange={(event) => {
            const value = FIREWALL_ACTIONS.find((item) => item === event.target.value);
            if (value) setAction(value);
          }}
        />
        <SelectField
          label={t.nat}
          value={sourceNat}
          className="w-52"
          disabled={disabled}
          options={[{ value: "", label: t.natNone }, { value: NAT_INTERFACE, label: t.natInterface }, ...firewall.pools.map((pool) => ({ value: pool.name, label: fill(t.natPool, { name: pool.name }) }))]}
          onChange={(event) => {
            setSourceNat(event.target.value);
          }}
        />
        <SelectField
          label={t.schedule}
          value={schedule}
          className="w-40"
          disabled={disabled}
          options={[{ value: "", label: t.scheduleAlways }, ...firewall.schedules.map((item) => ({ value: item.name, label: item.name }))]}
          onChange={(event) => {
            setSchedule(event.target.value);
          }}
        />
        <SelectField
          label={t.profile}
          value={profile}
          className="w-40"
          disabled={disabled}
          options={[{ value: "", label: t.profileNone }, ...firewall.profiles.map((item) => ({ value: item.name, label: item.name }))]}
          onChange={(event) => {
            setProfile(event.target.value);
          }}
        />
        <label className="flex min-h-9 items-center gap-1.5 text-sm text-text">
          <input type="checkbox" checked={log} disabled={disabled} onChange={(event) => { setLog(event.target.checked); }} />
          {t.log}
        </label>
        <label className="flex min-h-9 items-center gap-1.5 text-sm text-text">
          <input type="checkbox" checked={enabled} disabled={disabled} onChange={(event) => { setEnabled(event.target.checked); }} />
          {t.enabled}
        </label>
      </div>
      <ErrorLine error={error} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary" disabled={disabled}>
          {t.save}
        </Button>
        {editing && (
          <Button size="sm" variant="ghost" onClick={onDone}>
            {t.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}

function PolicyList({ projectId, deviceId, firewall, disabled, onEdit }: { projectId: string; deviceId: string; firewall: FirewallConfig; disabled: boolean; onEdit: (policy: FirewallPolicy) => void }) {
  const [error, setError] = useState<string | null>(null);
  const shadows = new Map(shadowedPolicies(firewall).map((item) => [item.policyId, item.by]));
  const apply = (edit: (doc: NfgDocument) => CommandResult) => {
    setError(errorsOf(useLabStore.getState().apply(projectId, edit)));
  };
  const policies = firewall.policies;
  if (policies.length === 0) return <p className="text-sm text-text-muted">{t.policiesNone}</p>;
  return (
    <>
      <ol aria-label={t.policiesTitle} className="flex flex-col gap-1.5">
        {policies.map((policy, index) => {
          const by = shadows.get(policy.id);
          const next = policies[index + 1];
          return (
            <li key={policy.id} className={`flex flex-col gap-1 rounded-sm border px-2 py-1.5 ${policy.enabled ? "border-border" : "border-dashed border-border text-text-muted"}`}>
              <p className="text-sm font-semibold text-text">
                {policy.name === "" ? fill(t.policyUnnamed, { id: policy.id }) : fill(t.policyNamed, { id: policy.id, name: policy.name })}
                <span className="ml-2 text-xs font-normal">
                  {[
                    t.actions[policy.action],
                    policy.sourceNat === null ? "" : fill(t.flagNat, { nat: policy.sourceNat === NAT_INTERFACE ? t.natInterface : fill(t.natPool, { name: policy.sourceNat }) }),
                    policy.schedule === null ? "" : fill(t.flagSchedule, { name: policy.schedule }),
                    policy.profile === null ? "" : fill(t.flagProfile, { name: policy.profile }),
                    policy.log ? t.flagLogged : "",
                    policy.enabled ? "" : t.flagDisabled,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </p>
              <p className="font-mono text-xs break-all text-text">
                {fill(t.policySummary, { from: zoneList(policy.from), to: zoneList(policy.to), sources: policy.sources.join(", "), destinations: policy.destinations.join(", "), services: policy.services.join(", ") })}
              </p>
              {by !== undefined && <p className="text-xs font-semibold text-warning">{fill(t.shadowed, { by })}</p>}
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="ghost" disabled={disabled || index === 0} aria-label={fill(t.moveUp, { id: policy.id })} onClick={() => { apply((doc) => moveFirewallPolicy(doc, { deviceId, id: policy.id, before: policies[index - 1]?.id ?? null })); }}>
                  {t.up}
                </Button>
                <Button size="sm" variant="ghost" disabled={disabled || next === undefined} aria-label={fill(t.moveDown, { id: policy.id })} onClick={() => { apply((doc) => moveFirewallPolicy(doc, { deviceId, id: policy.id, before: policies[index + 2]?.id ?? null })); }}>
                  {t.down}
                </Button>
                <Button size="sm" variant="ghost" disabled={disabled} aria-label={fill(policy.enabled ? t.disable : t.enable, { id: policy.id })} onClick={() => { apply((doc) => setFirewallPolicy(doc, { deviceId, policy: { ...policy, enabled: !policy.enabled } })); }}>
                  {policy.enabled ? t.off : t.on}
                </Button>
                <Button size="sm" variant="ghost" disabled={disabled} aria-label={fill(t.edit, { id: policy.id })} onClick={() => { onEdit(policy); }}>
                  {t.change}
                </Button>
                <Button size="sm" variant="ghost" disabled={disabled} aria-label={fill(t.remove, { id: policy.id })} onClick={() => { apply((doc) => deleteFirewallPolicy(doc, { deviceId, id: policy.id })); }}>
                  {t.delete}
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
      <ErrorLine error={error} />
    </>
  );
}

type ObjectKind = "address" | "service" | "address-group" | "service-group";

/** Objets d'une famille (liste, ajout ou remplacement, retrait) : mêmes commandes que « object … » à la console. */
function ObjectSection({ projectId, deviceId, firewall, kind, disabled }: { projectId: string; deviceId: string; firewall: FirewallConfig; kind: ObjectKind; disabled: boolean }) {
  const titleId = useId();
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [protocol, setProtocol] = useState<"tcp" | "udp">("tcp");
  const [error, setError] = useState<string | null>(null);
  const title = kind === "address" ? t.addressesTitle : kind === "service" ? t.servicesTitle : t.groupsTitle[kind === "address-group" ? "address" : "service"];
  const rows: Array<{ name: string; text: string }> =
    kind === "address"
      ? firewall.addresses.map((item) => ({ name: item.name, text: `${item.address}/${String(item.prefixLength)}` }))
      : kind === "service"
        ? firewall.services.map((item) => ({ name: item.name, text: `${item.protocol.toUpperCase()} ${item.from === item.to ? String(item.from) : `${String(item.from)}-${String(item.to)}`}` }))
        : (kind === "address-group" ? firewall.addressGroups : firewall.serviceGroups).map((item) => ({ name: item.name, text: item.members.join(", ") }));
  const predefined = kind === "address" ? Object.keys(PREDEFINED_ADDRESSES) : kind === "service" ? Object.keys(PREDEFINED_SERVICES) : [];

  const remove = (target: string) => {
    const edit =
      kind === "address"
        ? (doc: NfgDocument) => setFirewallAddress(doc, { deviceId, name: target, value: null })
        : kind === "service"
          ? (doc: NfgDocument) => setFirewallService(doc, { deviceId, name: target, value: null })
          : (doc: NfgDocument) => (kind === "address-group" ? setFirewallAddressGroup : setFirewallServiceGroup)(doc, { deviceId, name: target, members: null });
    setError(errorsOf(useLabStore.getState().apply(projectId, edit)));
  };

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    let edit: (doc: NfgDocument) => CommandResult;
    if (kind === "address") {
      const [address = "", prefix = ""] = value.trim().split("/");
      const prefixLength = /^\d{1,2}$/.test(prefix) ? Number(prefix) : Number.NaN;
      edit = (doc) => setFirewallAddress(doc, { deviceId, name: name.trim(), value: { address, prefixLength } });
    } else if (kind === "service") {
      const ports = parsePortRange(value);
      if (!ports) {
        setError(formatIssue({ code: "app.invalid-port", severity: "error", params: { value: value.trim() } }));
        return;
      }
      edit = (doc) => setFirewallService(doc, { deviceId, name: name.trim(), value: { protocol, ...ports } });
    } else {
      const members = splitNames(value);
      edit = (doc) => (kind === "address-group" ? setFirewallAddressGroup : setFirewallServiceGroup)(doc, { deviceId, name: name.trim(), members });
    }
    const message = errorsOf(useLabStore.getState().apply(projectId, edit));
    setError(message);
    if (message === null) {
      setName("");
      setValue("");
    }
  };

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {title}
      </h4>
      {predefined.length > 0 && <p className="text-xs text-text-muted">{fill(t.predefined, { names: predefined.join(", ") })}</p>}
      {rows.length === 0 ? (
        <p className="text-sm text-text-muted">{t.noObjects}</p>
      ) : (
        <ul aria-label={title} className="flex flex-col gap-1">
          {rows.map((row) => (
            <li key={row.name} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1">
              <span className="min-w-0 font-mono text-xs break-all text-text">
                {row.name} <span className="text-text-muted">· {row.text}</span>
              </span>
              <Button size="sm" variant="ghost" disabled={disabled} aria-label={fill(t.removeObject, { name: row.name })} onClick={() => { remove(row.name); }}>
                {t.delete}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate aria-label={title} className="flex flex-wrap items-end gap-2">
        <TextField label={t.objectName} value={name} spellCheck={false} className="w-36" disabled={disabled} onChange={(event) => { setName(event.target.value); }} />
        {kind === "service" && (
          <SelectField
            label={messages.properties.listeningProtocol}
            value={protocol}
            className="w-24"
            disabled={disabled}
            options={[
              { value: "tcp", label: "TCP" },
              { value: "udp", label: "UDP" },
            ]}
            onChange={(event) => {
              setProtocol(event.target.value === "udp" ? "udp" : "tcp");
            }}
          />
        )}
        <TextField
          label={kind === "address" ? t.addressValue : kind === "service" ? t.servicePorts : t.members}
          hint={kind === "address" ? t.addressHint : kind === "service" ? t.servicePortsHint : undefined}
          value={value}
          spellCheck={false}
          className="min-w-40 flex-1"
          disabled={disabled}
          onChange={(event) => {
            setValue(event.target.value);
          }}
        />
        <Button type="submit" size="sm" variant="secondary" disabled={disabled}>
          {t.saveObject}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Onglet « Pare-feu » d'un NG-100 : politiques dans l'ordre, formulaire, objets et groupes. */
export function FirewallTab({ projectId, doc, device, disabled }: { projectId: string; doc: NfgDocument; device: Device; disabled: boolean }) {
  const titleId = useId();
  const firewall = doc.configurations[device.id]?.firewall ?? emptyFirewall();
  const [editing, setEditing] = useState<FirewallPolicy | null>(null);
  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-xs text-text-muted">{t.processing}</p>
      <section aria-labelledby={titleId} className="flex flex-col gap-2">
        <h3 id={titleId} className="text-sm font-semibold text-text">
          {t.policiesTitle}
        </h3>
        <PolicyList projectId={projectId} deviceId={device.id} firewall={firewall} disabled={disabled} onEdit={setEditing} />
      </section>
      <PolicyForm
        key={editing ? `edit-${String(editing.id)}` : `new-${String(nextPolicyId(firewall))}`}
        projectId={projectId}
        deviceId={device.id}
        firewall={firewall}
        editing={editing}
        disabled={disabled}
        onDone={() => {
          setEditing(null);
        }}
      />
      {(["address", "address-group", "service", "service-group"] as const).map((kind) => (
        <ObjectSection key={kind} projectId={projectId} deviceId={device.id} firewall={firewall} kind={kind} disabled={disabled} />
      ))}
      <PoolSection projectId={projectId} deviceId={device.id} firewall={firewall} disabled={disabled} />
      <VipSection projectId={projectId} device={device} firewall={firewall} disabled={disabled} />
      <ProfileSection projectId={projectId} deviceId={device.id} firewall={firewall} disabled={disabled} />
      <VpnSection projectId={projectId} device={device} firewall={firewall} disabled={disabled} />
      <RemoteAccessSection
        key={firewall.remoteAccess ? `remote-${firewall.remoteAccess.interface}-${firewall.remoteAccess.poolStart}-${firewall.remoteAccess.poolEnd}-${firewall.remoteAccess.keyId}` : "remote-none"}
        projectId={projectId}
        device={device}
        firewall={firewall}
        disabled={disabled}
      />
      <SdwanSection projectId={projectId} device={device} firewall={firewall} disabled={disabled} />
      <DomainSection projectId={projectId} deviceId={device.id} firewall={firewall} disabled={disabled} />
      <HaSection
        key={firewall.ha ? `ha-${String(firewall.ha.group)}-${String(firewall.ha.priority)}-${firewall.ha.heartbeat}-${firewall.ha.monitored.join(",")}` : "ha-none"}
        projectId={projectId}
        device={device}
        firewall={firewall}
        disabled={disabled}
      />
      <ScheduleSection projectId={projectId} deviceId={device.id} firewall={firewall} disabled={disabled} />
      <ClockForm key={`${firewall.clock.day}-${String(firewall.clock.minutes)}`} projectId={projectId} deviceId={device.id} firewall={firewall} disabled={disabled} />
    </div>
  );
}

/** Liste d'éléments nommés avec un bouton de retrait (plages, adresses virtuelles, horaires). */
function NamedList({ title, rows, disabled, onRemove }: { title: string; rows: ReadonlyArray<{ name: string; text: string }>; disabled: boolean; onRemove: (name: string) => void }) {
  if (rows.length === 0) return <p className="text-sm text-text-muted">{t.noObjects}</p>;
  return (
    <ul aria-label={title} className="flex flex-col gap-1">
      {rows.map((row) => (
        <li key={row.name} className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1">
          <span className="min-w-0 font-mono text-xs break-all text-text">
            {row.name} <span className="text-text-muted">· {row.text}</span>
          </span>
          <Button
            size="sm"
            variant="ghost"
            disabled={disabled}
            aria-label={fill(t.removeObject, { name: row.name })}
            onClick={() => {
              onRemove(row.name);
            }}
          >
            {t.delete}
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** Plages du NAT source : même commande que « object pool » à la console. */
function PoolSection({ projectId, deviceId, firewall, disabled }: { projectId: string; deviceId: string; firewall: FirewallConfig; disabled: boolean }) {
  const titleId = useId();
  const [name, setName] = useState("");
  const [range, setRange] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const [start = "", end = start] = range.trim().split("-");
    const message = errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallPool(doc, { deviceId, name: name.trim(), value: { start: start.trim(), end: end.trim() } })));
    setError(message);
    if (message === null) {
      setName("");
      setRange("");
    }
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {t.poolsTitle}
      </h4>
      <NamedList
        title={t.poolsTitle}
        rows={firewall.pools.map((pool) => ({ name: pool.name, text: `${pool.start}-${pool.end}` }))}
        disabled={disabled}
        onRemove={(target) => {
          setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallPool(doc, { deviceId, name: target, value: null }))));
        }}
      />
      <form onSubmit={submit} noValidate aria-label={t.poolsTitle} className="flex flex-wrap items-end gap-2">
        <TextField label={t.objectName} value={name} spellCheck={false} className="w-36" disabled={disabled} onChange={(event) => { setName(event.target.value); }} />
        <TextField label={t.poolRange} hint={t.poolHint} value={range} spellCheck={false} className="min-w-48 flex-1" disabled={disabled} onChange={(event) => { setRange(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary" disabled={disabled}>
          {t.saveObject}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Adresses virtuelles (NAT de destination) : même commande que « vip » à la console. */
function VipSection({ projectId, device, firewall, disabled }: { projectId: string; device: Device; firewall: FirewallConfig; disabled: boolean }) {
  const titleId = useId();
  const ports = getModel(device.model).ports.map((port) => port.id);
  const [name, setName] = useState("");
  const [iface, setIface] = useState(ports[0] ?? "");
  const [external, setExternal] = useState("");
  const [mapped, setMapped] = useState("");
  const [forward, setForward] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const words = forward.trim().split(/\s+/).filter((word) => word !== "");
    const [protocolText, externalText, mappedText] = words;
    const protocol = protocolText === undefined ? null : protocolText.toLowerCase();
    const externalPort = externalText === undefined ? null : parseAppPort(externalText);
    const mappedPort = mappedText === undefined ? null : parseAppPort(mappedText);
    if ((words.length !== 0 && words.length !== 3) || (protocol !== null && protocol !== "tcp" && protocol !== "udp") || (words.length === 3 && (externalPort === null || mappedPort === null))) {
      setError(t.invalidVipPorts);
      return;
    }
    const vipProtocol: "tcp" | "udp" | null = protocol === "tcp" || protocol === "udp" ? protocol : null;
    const value = { interface: iface, external: external.trim(), mapped: mapped.trim(), protocol: vipProtocol, externalPort, mappedPort };
    const message = errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallVirtualIp(doc, { deviceId: device.id, name: name.trim(), value })));
    setError(message);
    if (message === null) {
      setName("");
      setExternal("");
      setMapped("");
      setForward("");
    }
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {t.vipsTitle}
      </h4>
      <NamedList
        title={t.vipsTitle}
        rows={firewall.virtualIps.map((item) => ({ name: item.name, text: vipText(item) }))}
        disabled={disabled}
        onRemove={(target) => {
          setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallVirtualIp(doc, { deviceId: device.id, name: target, value: null }))));
        }}
      />
      <form onSubmit={submit} noValidate aria-label={t.vipsTitle} className="flex flex-wrap items-end gap-2">
        <TextField label={t.objectName} value={name} spellCheck={false} className="w-32" disabled={disabled} onChange={(event) => { setName(event.target.value); }} />
        <SelectField label={t.vipInterface} value={iface} className="w-24" disabled={disabled} options={ports.map((port) => ({ value: port, label: port }))} onChange={(event) => { setIface(event.target.value); }} />
        <TextField label={t.vipExternal} value={external} inputMode="decimal" spellCheck={false} className="w-36" disabled={disabled} onChange={(event) => { setExternal(event.target.value); }} />
        <TextField label={t.vipMapped} value={mapped} inputMode="decimal" spellCheck={false} className="w-36" disabled={disabled} onChange={(event) => { setMapped(event.target.value); }} />
        <TextField label={t.vipPorts} hint={t.vipPortsHint} value={forward} spellCheck={false} className="min-w-40 flex-1" disabled={disabled} onChange={(event) => { setForward(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary" disabled={disabled}>
          {t.saveObject}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Profils de sécurité simulés : même commande que « security-profile » à la console. */
function ProfileSection({ projectId, deviceId, firewall, disabled }: { projectId: string; deviceId: string; firewall: FirewallConfig; disabled: boolean }) {
  const titleId = useId();
  const [name, setName] = useState("");
  const [categories, setCategories] = useState<WebCategory[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [ips, setIps] = useState(false);
  const [antivirus, setAntivirus] = useState(false);
  const [tlsInspection, setTlsInspection] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const message = errorsOf(
      useLabStore.getState().apply(projectId, (doc) => setFirewallProfile(doc, { deviceId, name: name.trim(), value: { categories, applications, ips, antivirus, tlsInspection } })),
    );
    setError(message);
    if (message === null) setName("");
  };
  const check = (label: string, checked: boolean, onChange: (value: boolean) => void) => (
    <label key={label} className="flex items-center gap-1.5 text-sm text-text">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
      {label}
    </label>
  );
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {t.profilesTitle}
      </h4>
      <p className="text-xs text-text-muted">{t.profilesHint}</p>
      <NamedList
        title={t.profilesTitle}
        rows={firewall.profiles.map((item) => ({ name: item.name, text: profileText(item) }))}
        disabled={disabled}
        onRemove={(target) => {
          setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallProfile(doc, { deviceId, name: target, value: null }))));
        }}
      />
      <form onSubmit={submit} noValidate aria-label={t.profilesTitle} className="flex flex-col gap-2">
        <TextField label={t.objectName} value={name} spellCheck={false} className="w-36" disabled={disabled} onChange={(event) => { setName(event.target.value); }} />
        <fieldset className="flex flex-col gap-1">
          <legend className="text-xs font-medium text-text">{t.profileCategories}</legend>
          <div className="flex flex-wrap gap-3">
            {WEB_CATEGORIES.map((category) =>
              check(t.categories[category], categories.includes(category), (value) => {
                setCategories(value ? WEB_CATEGORIES.filter((item) => item === category || categories.includes(item)) : categories.filter((item) => item !== category));
              }),
            )}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-1">
          <legend className="text-xs font-medium text-text">{t.profileApplications}</legend>
          <div className="flex flex-wrap gap-3">
            {APPLICATIONS.map((application) =>
              check(t.applications[application], applications.includes(application), (value) => {
                setApplications(value ? APPLICATIONS.filter((item) => item === application || applications.includes(item)) : applications.filter((item) => item !== application));
              }),
            )}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-3">
          {check(t.profileIps, ips, setIps)}
          {check(t.profileAntivirus, antivirus, setAntivirus)}
          {check(t.profileTls, tlsInspection, setTlsInspection)}
        </div>
        <Button type="submit" size="sm" variant="secondary" disabled={disabled} className="self-start">
          {t.saveObject}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Réseaux « adresse/préfixe » séparés par des virgules ; un préfixe illisible devient NaN (refusé par la commande). */
function parseNetworks(text: string): Array<{ address: string; prefixLength: number }> {
  return splitNames(text).map((item) => {
    const [address = "", prefix = ""] = item.split("/");
    return { address, prefixLength: /^\d{1,2}$/.test(prefix) ? Number(prefix) : Number.NaN };
  });
}

/** Tunnels IPsec site à site : même commande que « vpn tunnel » à la console. */
function VpnSection({ projectId, device, firewall, disabled }: { projectId: string; device: Device; firewall: FirewallConfig; disabled: boolean }) {
  const titleId = useId();
  const ports = getModel(device.model).ports.map((port) => port.id);
  const [name, setName] = useState("");
  const [iface, setIface] = useState(ports[0] ?? "");
  const [peer, setPeer] = useState("");
  const [local, setLocal] = useState("");
  const [remote, setRemote] = useState("");
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const cidrs = (list: ReadonlyArray<{ address: string; prefixLength: number }>) => list.map((item) => `${item.address}/${String(item.prefixLength)}`).join(", ");
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const value = { interface: iface, peer: peer.trim(), localNetworks: parseNetworks(local), remoteNetworks: parseNetworks(remote), keyId: key.trim() };
    const message = errorsOf(useLabStore.getState().apply(projectId, (doc) => setVpnTunnel(doc, { deviceId: device.id, name: name.trim(), value })));
    setError(message);
    if (message === null) {
      setName("");
      setPeer("");
      setLocal("");
      setRemote("");
      setKey("");
    }
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {t.vpnTitle}
      </h4>
      <p className="text-xs text-text-muted">{t.vpnHint}</p>
      <NamedList
        title={t.vpnTunnels}
        rows={firewall.tunnels.map((tunnel) => ({ name: tunnel.name, text: fill(t.vpnTunnelText, { interface: tunnel.interface, peer: tunnel.peer, local: cidrs(tunnel.localNetworks), remote: cidrs(tunnel.remoteNetworks), key: tunnel.keyId }) }))}
        disabled={disabled}
        onRemove={(target) => {
          setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setVpnTunnel(doc, { deviceId: device.id, name: target, value: null }))));
        }}
      />
      <form onSubmit={submit} noValidate aria-label={t.vpnTunnels} className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-2">
          <TextField label={t.objectName} value={name} spellCheck={false} className="w-32" disabled={disabled} onChange={(event) => { setName(event.target.value); }} />
          <SelectField label={t.vpnInterface} value={iface} className="w-28" disabled={disabled} options={ports.map((port) => ({ value: port, label: port }))} onChange={(event) => { setIface(event.target.value); }} />
          <TextField label={t.vpnPeer} value={peer} inputMode="decimal" spellCheck={false} className="w-36" disabled={disabled} onChange={(event) => { setPeer(event.target.value); }} />
        </div>
        <TextField label={t.vpnLocal} hint={t.vpnNetworksHint} value={local} spellCheck={false} disabled={disabled} onChange={(event) => { setLocal(event.target.value); }} />
        <TextField label={t.vpnRemote} value={remote} spellCheck={false} disabled={disabled} onChange={(event) => { setRemote(event.target.value); }} />
        <TextField label={t.vpnKey} hint={t.vpnKeyHint} value={key} spellCheck={false} autoComplete="off" className="w-56" disabled={disabled} onChange={(event) => { setKey(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary" disabled={disabled} className="self-start">
          {t.saveObject}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Accès distant : même commande que « vpn remote-access » à la console. */
function RemoteAccessSection({ projectId, device, firewall, disabled }: { projectId: string; device: Device; firewall: FirewallConfig; disabled: boolean }) {
  const titleId = useId();
  const ports = getModel(device.model).ports.map((port) => port.id);
  const current = firewall.remoteAccess;
  const cidrs = (list: ReadonlyArray<{ address: string; prefixLength: number }>) => list.map((item) => `${item.address}/${String(item.prefixLength)}`).join(", ");
  const [iface, setIface] = useState(current?.interface ?? ports[0] ?? "");
  const [pool, setPool] = useState(current ? `${current.poolStart}-${current.poolEnd}` : "");
  const [networks, setNetworks] = useState(current ? cidrs(current.networks) : "");
  const [key, setKey] = useState(current?.keyId ?? "");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const [poolStart = "", poolEnd = poolStart] = pool.split("-").map((item) => item.trim());
    const value = { interface: iface, poolStart, poolEnd, networks: parseNetworks(networks), keyId: key.trim() };
    setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setVpnRemoteAccess(doc, { deviceId: device.id, value }))));
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {t.remoteTitle}
      </h4>
      <p className="text-xs text-text-muted">{t.remoteHint}</p>
      {current ? (
        <div className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1">
          <span className="min-w-0 font-mono text-xs break-words text-text">
            {fill(t.remoteText, { interface: current.interface, start: current.poolStart, end: current.poolEnd, networks: cidrs(current.networks), key: current.keyId })}
          </span>
          <Button
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={() => {
              setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setVpnRemoteAccess(doc, { deviceId: device.id, value: null }))));
            }}
          >
            {t.remoteDelete}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-text-muted">{t.remoteNone}</p>
      )}
      <form onSubmit={submit} noValidate aria-label={t.remoteTitle} className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-2">
          <SelectField label={t.remoteInterface} value={iface} className="w-32" disabled={disabled} options={ports.map((port) => ({ value: port, label: port }))} onChange={(event) => { setIface(event.target.value); }} />
          <TextField label={t.remotePool} value={pool} spellCheck={false} className="min-w-48 flex-1" disabled={disabled} onChange={(event) => { setPool(event.target.value); }} />
        </div>
        <TextField label={t.remoteNetworks} hint={t.vpnNetworksHint} value={networks} spellCheck={false} disabled={disabled} onChange={(event) => { setNetworks(event.target.value); }} />
        <TextField label={t.vpnKey} hint={t.vpnKeyHint} value={key} spellCheck={false} autoComplete="off" className="w-56" disabled={disabled} onChange={(event) => { setKey(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary" disabled={disabled} className="self-start">
          {t.remoteSave}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Pare-feux logiques : même commande que « domain » à la console. */
function DomainSection({ projectId, deviceId, firewall, disabled }: { projectId: string; deviceId: string; firewall: FirewallConfig; disabled: boolean }) {
  const titleId = useId();
  const [name, setName] = useState("");
  const [interfaces, setInterfaces] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const list = splitNames(interfaces).map((item) => item.toLowerCase());
    const message = errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallDomain(doc, { deviceId, name: name.trim(), interfaces: list })));
    setError(message);
    if (message === null) {
      setName("");
      setInterfaces("");
    }
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {t.domainsTitle}
      </h4>
      <p className="text-xs text-text-muted">{t.domainsHint}</p>
      <NamedList
        title={t.domainsTitle}
        rows={firewall.domains.map((item) => ({ name: item.name, text: item.interfaces.join(", ") }))}
        disabled={disabled}
        onRemove={(target) => {
          setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallDomain(doc, { deviceId, name: target, interfaces: null }))));
        }}
      />
      <form onSubmit={submit} noValidate aria-label={t.domainsTitle} className="flex flex-wrap items-end gap-2">
        <TextField label={t.objectName} value={name} spellCheck={false} className="w-36" disabled={disabled} onChange={(event) => { setName(event.target.value); }} />
        <TextField label={t.domainInterfaces} hint={t.domainInterfacesHint} value={interfaces} spellCheck={false} className="min-w-48 flex-1" disabled={disabled} onChange={(event) => { setInterfaces(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary" disabled={disabled}>
          {t.saveObject}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Haute disponibilité : mêmes commandes que « ha » et « ha virtual-address » à la console. */
function HaSection({ projectId, device, firewall, disabled }: { projectId: string; device: Device; firewall: FirewallConfig; disabled: boolean }) {
  const titleId = useId();
  const ports = getModel(device.model).ports.map((port) => port.id);
  const current = firewall.ha;
  const [group, setGroup] = useState(String(current?.group ?? 1));
  const [priority, setPriority] = useState(String(current?.priority ?? 100));
  const [heartbeat, setHeartbeat] = useState(current?.heartbeat ?? ports.at(-1) ?? "");
  const [monitored, setMonitored] = useState(current?.monitored.join(", ") ?? "");
  const [virtualPort, setVirtualPort] = useState(ports[0] ?? "");
  const [virtualAddress, setVirtualAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const value = { group: Number(group.trim()), priority: Number(priority.trim()), heartbeat, monitored: splitNames(monitored).map((item) => item.toLowerCase()) };
    setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallHa(doc, { deviceId: device.id, value }))));
  };
  const submitVirtual = (event: SubmitEvent) => {
    event.preventDefault();
    const message = errorsOf(useLabStore.getState().apply(projectId, (doc) => setHaVirtualAddress(doc, { deviceId: device.id, portId: virtualPort, address: virtualAddress.trim() })));
    setError(message);
    if (message === null) setVirtualAddress("");
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {t.haTitle}
      </h4>
      <p className="text-xs text-text-muted">{t.haHint}</p>
      {current ? (
        <div className="flex items-center justify-between gap-2 rounded-sm border border-border px-2 py-1">
          <span className="min-w-0 font-mono text-xs break-words text-text">
            {fill(t.haText, { group: current.group, priority: current.priority, heartbeat: current.heartbeat, monitored: current.monitored.length === 0 ? t.haNoMonitored : current.monitored.join(", ") })}
          </span>
          <Button
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={() => {
              setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallHa(doc, { deviceId: device.id, value: null }))));
            }}
          >
            {t.haDelete}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-text-muted">{t.haNone}</p>
      )}
      <form onSubmit={submit} noValidate aria-label={t.haTitle} className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-2">
          <TextField label={t.haGroup} value={group} inputMode="numeric" className="w-32" disabled={disabled} onChange={(event) => { setGroup(event.target.value); }} />
          <TextField label={t.haPriority} value={priority} inputMode="numeric" className="w-32" disabled={disabled} onChange={(event) => { setPriority(event.target.value); }} />
          <SelectField label={t.haHeartbeat} value={heartbeat} className="w-40" disabled={disabled} options={ports.map((port) => ({ value: port, label: port }))} onChange={(event) => { setHeartbeat(event.target.value); }} />
        </div>
        <TextField label={t.haMonitored} hint={t.haMonitoredHint} value={monitored} spellCheck={false} disabled={disabled} onChange={(event) => { setMonitored(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary" disabled={disabled} className="self-start">
          {t.haSave}
        </Button>
      </form>
      {current && (
        <>
          <NamedList
            title={t.haVirtualTitle}
            rows={current.virtualAddresses.map((item) => ({ name: item.interface, text: item.address }))}
            disabled={disabled}
            onRemove={(target) => {
              setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setHaVirtualAddress(doc, { deviceId: device.id, portId: target, address: null }))));
            }}
          />
          <form onSubmit={submitVirtual} noValidate aria-label={t.haVirtualTitle} className="flex flex-wrap items-end gap-2">
            <SelectField label={t.haVirtualInterface} value={virtualPort} className="w-28" disabled={disabled} options={ports.map((port) => ({ value: port, label: port }))} onChange={(event) => { setVirtualPort(event.target.value); }} />
            <TextField label={t.haVirtualAddress} value={virtualAddress} inputMode="decimal" spellCheck={false} className="w-40" disabled={disabled} onChange={(event) => { setVirtualAddress(event.target.value); }} />
            <Button type="submit" size="sm" variant="secondary" disabled={disabled}>
              {t.saveObject}
            </Button>
          </form>
        </>
      )}
      <ErrorLine error={error} />
    </section>
  );
}

/** SD-WAN : mêmes commandes que « sdwan member » et « sdwan probe » à la console. */
function SdwanSection({ projectId, device, firewall, disabled }: { projectId: string; device: Device; firewall: FirewallConfig; disabled: boolean }) {
  const titleId = useId();
  const ports = getModel(device.model).ports.map((port) => port.id);
  const [iface, setIface] = useState(ports[0] ?? "");
  const [gateway, setGateway] = useState("");
  const [priority, setPriority] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const sdwan = firewall.sdwan;
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const value = { gateway: gateway.trim(), priority: Number(priority.trim()) };
    const message = errorsOf(useLabStore.getState().apply(projectId, (doc) => setSdwanMember(doc, { deviceId: device.id, portId: iface, value })));
    setError(message);
    if (message === null) setGateway("");
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {t.sdwanTitle}
      </h4>
      <p className="text-xs text-text-muted">{t.sdwanHint}</p>
      <NamedList
        title={t.sdwanMembers}
        rows={(sdwan?.members ?? []).map((member) => ({ name: member.interface, text: fill(t.sdwanMemberText, { gateway: member.gateway, priority: member.priority }) }))}
        disabled={disabled}
        onRemove={(target) => {
          setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setSdwanMember(doc, { deviceId: device.id, portId: target, value: null }))));
        }}
      />
      <form onSubmit={submit} noValidate aria-label={t.sdwanMembers} className="flex flex-wrap items-end gap-2">
        <SelectField label={t.sdwanInterface} value={iface} className="w-24" disabled={disabled} options={ports.map((port) => ({ value: port, label: port }))} onChange={(event) => { setIface(event.target.value); }} />
        <TextField label={t.sdwanGateway} value={gateway} inputMode="decimal" spellCheck={false} className="w-36" disabled={disabled} onChange={(event) => { setGateway(event.target.value); }} />
        <TextField label={t.sdwanPriority} hint={t.sdwanPriorityHint} value={priority} inputMode="numeric" className="w-36" disabled={disabled} onChange={(event) => { setPriority(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary" disabled={disabled}>
          {t.saveObject}
        </Button>
      </form>
      <ErrorLine error={error} />
      {sdwan ? (
        <SdwanProbeForm key={`${sdwan.target ?? ""}-${String(sdwan.intervalSeconds)}-${String(sdwan.failures)}-${String(sdwan.recoveries)}`} projectId={projectId} deviceId={device.id} sdwan={sdwan} disabled={disabled} />
      ) : (
        <p className="text-xs text-text-muted">{t.sdwanNoProbe}</p>
      )}
    </section>
  );
}

function SdwanProbeForm({ projectId, deviceId, sdwan, disabled }: { projectId: string; deviceId: string; sdwan: NonNullable<FirewallConfig["sdwan"]>; disabled: boolean }) {
  const [target, setTarget] = useState(sdwan.target ?? "");
  const [intervalText, setIntervalText] = useState(String(sdwan.intervalSeconds));
  const [failures, setFailures] = useState(String(sdwan.failures));
  const [recoveries, setRecoveries] = useState(String(sdwan.recoveries));
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const params = { deviceId, target: target.trim() === "" ? null : target.trim(), intervalSeconds: Number(intervalText.trim()), failures: Number(failures.trim()), recoveries: Number(recoveries.trim()) };
    setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setSdwanProbe(doc, params))));
  };
  return (
    <form onSubmit={submit} noValidate aria-label={t.sdwanProbes} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <TextField label={t.sdwanTarget} hint={t.sdwanTargetHint} value={target} inputMode="decimal" spellCheck={false} className="min-w-48 flex-1" disabled={disabled} onChange={(event) => { setTarget(event.target.value); }} />
        <TextField label={t.sdwanInterval} value={intervalText} inputMode="numeric" className="w-28" disabled={disabled} onChange={(event) => { setIntervalText(event.target.value); }} />
        <TextField label={t.sdwanFailures} value={failures} inputMode="numeric" className="w-36" disabled={disabled} onChange={(event) => { setFailures(event.target.value); }} />
        <TextField label={t.sdwanRecoveries} value={recoveries} inputMode="numeric" className="w-44" disabled={disabled} onChange={(event) => { setRecoveries(event.target.value); }} />
      </div>
      <Button type="submit" size="sm" variant="secondary" disabled={disabled} className="self-start">
        {t.sdwanProbeSave}
      </Button>
      <ErrorLine error={error} />
    </form>
  );
}

/** Horaires des politiques : même commande que « schedule » à la console. */
function ScheduleSection({ projectId, deviceId, firewall, disabled }: { projectId: string; deviceId: string; firewall: FirewallConfig; disabled: boolean }) {
  const titleId = useId();
  const [name, setName] = useState("");
  const [days, setDays] = useState<WeekDay[]>(["mon", "tue", "wed", "thu", "fri"]);
  const [hours, setHours] = useState("08:00-18:00");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const [startText = "", endText = ""] = hours.split("-");
    const start = parseClockTime(startText);
    const end = parseClockTime(endText);
    if (start === null || end === null) {
      setError(formatIssue({ code: "firewall.invalid-schedule", severity: "error", params: { name: name.trim() } }));
      return;
    }
    const message = errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallSchedule(doc, { deviceId, name: name.trim(), value: { days, start, end } })));
    setError(message);
    if (message === null) setName("");
  };
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {t.schedulesTitle}
      </h4>
      <NamedList
        title={t.schedulesTitle}
        rows={firewall.schedules.map((item) => ({ name: item.name, text: scheduleText(item) }))}
        disabled={disabled}
        onRemove={(target) => {
          setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallSchedule(doc, { deviceId, name: target, value: null }))));
        }}
      />
      <form onSubmit={submit} noValidate aria-label={t.schedulesTitle} className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-2">
          <TextField label={t.objectName} value={name} spellCheck={false} className="w-36" disabled={disabled} onChange={(event) => { setName(event.target.value); }} />
          <TextField label={t.scheduleHours} value={hours} spellCheck={false} className="w-40" disabled={disabled} onChange={(event) => { setHours(event.target.value); }} />
        </div>
        <fieldset className="flex flex-col gap-1">
          <legend className="text-xs font-medium text-text">{t.scheduleDays}</legend>
          <div className="flex flex-wrap gap-3">
            {WEEK_DAYS.map((day) => (
              <label key={day} className="flex items-center gap-1.5 text-sm text-text">
                <input
                  type="checkbox"
                  checked={days.includes(day)}
                  disabled={disabled}
                  onChange={(event) => {
                    setDays(event.target.checked ? WEEK_DAYS.filter((item) => item === day || days.includes(item)) : days.filter((item) => item !== day));
                  }}
                />
                {t.days[day]}
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" size="sm" variant="secondary" disabled={disabled} className="self-start">
          {t.saveObject}
        </Button>
      </form>
      <ErrorLine error={error} />
    </section>
  );
}

/** Horloge du pare-feu au démarrage de la simulation : même commande que « clock » à la console. */
function ClockForm({ projectId, deviceId, firewall, disabled }: { projectId: string; deviceId: string; firewall: FirewallConfig; disabled: boolean }) {
  const titleId = useId();
  const [day, setDay] = useState<WeekDay>(firewall.clock.day);
  const [time, setTime] = useState(formatClockTime(firewall.clock.minutes));
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const minutes = parseClockTime(time);
    if (minutes === null || minutes >= 1440) {
      setError(formatIssue({ code: "firewall.invalid-clock", severity: "error", params: { day, minutes: time } }));
      return;
    }
    setError(errorsOf(useLabStore.getState().apply(projectId, (doc) => setFirewallClock(doc, { deviceId, day, minutes }))));
  };
  return (
    <form onSubmit={submit} noValidate aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-3">
      <h4 id={titleId} className="text-sm font-semibold text-text">
        {t.clockTitle}
      </h4>
      <p className="text-xs text-text-muted">{t.clockHint}</p>
      <div className="flex flex-wrap items-end gap-2">
        <SelectField
          label={t.clockDay}
          value={day}
          className="w-36"
          disabled={disabled}
          options={WEEK_DAYS.map((value) => ({ value, label: t.days[value] }))}
          onChange={(event) => {
            const value = WEEK_DAYS.find((item) => item === event.target.value);
            if (value) setDay(value);
          }}
        />
        <TextField label={t.clockTime} value={time} spellCheck={false} className="w-28" disabled={disabled} onChange={(event) => { setTime(event.target.value); }} />
        <Button type="submit" size="sm" variant="secondary" disabled={disabled}>
          {t.clockSave}
        </Button>
      </div>
      <ErrorLine error={error} />
    </form>
  );
}
