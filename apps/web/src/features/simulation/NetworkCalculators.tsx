import { useId, useMemo, useState, type SubmitEvent, type ReactNode } from "react";
import type { NfgDocument } from "@netforge/project";
import { Button } from "../../components/ui/Button";
import { messages } from "../../i18n";
import { convertInteger, inventoryIpv4, ipv4Block, ipv6Block, opticalBudget, planVlsm } from "./networkCalculations";

const t = messages.simulation.calculators;
const tools = ["ipv4", "ipv6", "vlsm", "integer", "ipam", "optics"] as const;
type Tool = typeof tools[number];
const inputStyle = "min-h-9 rounded border border-border bg-canvas px-2 py-1";
const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });

function Results({ rows }: { rows: readonly (readonly [string, string | number])[] }) {
  return <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_minmax(0,1fr)]">
    {rows.map(([label, value]) => <div key={label} className="contents">
      <dt>{label}</dt><dd className="break-all font-mono">{value}</dd>
    </div>)}
  </dl>;
}

function Inventory({ document }: { document: NfgDocument }) {
  const [filter, setFilter] = useState("");
  const { rows, counts } = useMemo(() => {
    const rows = inventoryIpv4(document);
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(row.ip, (counts.get(row.ip) ?? 0) + 1);
    return { rows, counts };
  }, [document]);
  const query = filter.trim().toLowerCase();
  const shown = rows.filter((row) => [row.device, row.port, row.address].some((value) => value.toLowerCase().includes(query)));
  if (rows.length === 0) return <p>{t.noAddresses}</p>;
  return (
    <div className="space-y-2">
      <label className="flex flex-wrap items-center gap-2">{t.search}
        <input type="search" className={inputStyle} value={filter} onChange={(event) => { setFilter(event.target.value); }} />
      </label>
      {shown.length === 0 ? <p>{t.noAddresses}</p> : <table className="w-full text-left">
        <thead><tr>{[t.device, t.port, t.ip].map((label) => <th key={label} scope="col" className="px-2">{label}</th>)}</tr></thead>
        <tbody>{shown.map((row) => <tr key={row.key} className="border-t border-border">
          <td className="px-2">{row.device}</td><td className="px-2">{row.port}</td>
          <td className="px-2 font-mono">{row.address}{(counts.get(row.ip) ?? 0) > 1 && <span className="ml-2 font-sans">{t.repeated}</span>}</td>
        </tr>)}</tbody>
      </table>}
    </div>
  );
}

const fields = {
  ipv4: [[t.ipv4Input, "192.168.10.42/24"]],
  ipv6: [[t.ipv6Input, "2001:db8:1::42/64"]],
  vlsm: [[t.parent, "192.168.10.0/24"], [t.hosts, "100, 50, 20"]],
  integer: [[t.integerInput, "0xff"]],
  optics: [[t.km, "5"], [t.connections, "4"], [t.splices, "6"], [t.splitter, "32"], [t.available, "28"], [t.reserve, "3"]],
} as const;

function calculate(tool: keyof typeof fields, values: readonly string[]): ReactNode {
  const first = values[0] ?? "";
  switch (tool) {
    case "ipv4": {
      const result = ipv4Block(first);
      return result && <Results rows={[[t.prefix, result.cidr], [t.mask, result.mask], [t.broadcast, result.broadcast ?? t.none],
        [t.first, result.first], [t.lastHost, result.last], [t.size, result.size]]} />;
    }
    case "ipv6": {
      const result = ipv6Block(first);
      return result && <Results rows={[[t.address, result.address], [t.prefix, result.cidr], [t.last, result.last], [t.size, result.size]]} />;
    }
    case "vlsm": {
      const result = planVlsm(first, values[1] ?? "");
      if (!result) return null;
      if (!result.fits) return <p>{t.noSpace}</p>;
      return <div className="space-y-2">
        <table className="w-full text-left">
          <thead><tr>{[t.demand, t.prefix, t.capacity].map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{result.blocks.map((row) => <tr key={row.cidr} className="border-t border-border">
            <td>{row.hosts}</td><td className="font-mono">{row.cidr}</td><td>{row.capacity}</td>
          </tr>)}</tbody>
        </table>
        <Results rows={[[t.remaining, result.remaining]]} />
      </div>;
    }
    case "integer": {
      const result = convertInteger(first);
      return result && <Results rows={[[t.decimal, result.decimal], [t.binary, result.binary], [t.hex, result.hex]]} />;
    }
    case "optics": {
      if (values.some((value) => !/^\d+(?:[.,]\d+)?$/.test(value.trim()))) return null;
      const [km, connections, splices, splitter, available, reserve] = values.map((value) => Number(value.replace(",", ".")));
      if (km === undefined || connections === undefined || splices === undefined || splitter === undefined || available === undefined || reserve === undefined ||
          !Number.isFinite(km) || !Number.isSafeInteger(connections) || !Number.isSafeInteger(splices) ||
          !Number.isFinite(available) || !Number.isFinite(reserve)) return null;
      const result = opticalBudget(km, connections, splices, splitter, available, reserve);
      return result && <Results rows={[[t.loss, decimal.format(result.loss)], [t.margin, decimal.format(result.margin)]]} />;
    }
  }
}

function CalculatorForm({ tool }: { tool: keyof typeof fields }) {
  const [result, setResult] = useState<ReactNode>(undefined);
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget).getAll("value").map(String);
    setResult(calculate(tool, values));
  }
  return (
    <div className="space-y-2">
      {tool === "optics" && <p className="text-text-muted">{t.opticalModel}</p>}
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        {fields[tool].map(([label, initial]) => <label key={label} className="flex flex-col gap-1">
          {label}<input name="value" required maxLength={tool === "vlsm" ? 1200 : 130} defaultValue={initial}
            inputMode={tool === "optics" ? "decimal" : undefined} className={inputStyle} />
        </label>)}
        <Button type="submit" size="sm">{t.calculate}</Button>
      </form>
      <div aria-live="polite">{result === null ? <p>{t.invalid}</p> : result}</div>
    </div>
  );
}

export function NetworkCalculators({ document }: { document: NfgDocument }) {
  const id = useId();
  const [tool, setTool] = useState<Tool>("ipv4");
  return <div className="h-full space-y-3 overflow-auto p-3 text-sm">
    <div className="flex items-center gap-2">
      <label htmlFor={id}>{t.tool}</label>
      <select id={id} value={tool} className={inputStyle} onChange={(event) => {
        const selected = tools.find((candidate) => candidate === event.target.value);
        if (selected) setTool(selected);
      }}>
        {tools.map((item) => <option key={item} value={item}>{t[item]}</option>)}
      </select>
    </div>
    {tool === "ipam" ? <Inventory document={document} /> : <CalculatorForm key={tool} tool={tool} />}
  </div>;
}
