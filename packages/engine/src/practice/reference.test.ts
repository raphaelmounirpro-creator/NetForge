import { readFileSync } from "node:fs";
import { formatIpv4 } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { generatePractice, practiceThemes, validatePractice, type PracticeCorrection, type PracticeIpv4, type PracticeSetting, type PracticeTheme } from "./index.js";

const object = z.record(z.string(), z.unknown());
const objects = z.array(object);
const fixture = z.array(z.object({
  request: z.object({ seed: z.number(), level: z.enum(["Débutant", "Intermédiaire", "Avancé"]), count: z.number(), network: z.string(), ipv6Prefix: z.string(), title: z.string() }),
  subject: z.array(z.unknown()),
  correction: z.object({ solution: object, commands: z.string(), rubric: z.object({ total: z.number() }) }),
}));

const levels = { "Débutant": "beginner", "Intermédiaire": "intermediate", "Avancé": "advanced" } as const;
const number = (raw: unknown) => z.number().parse(raw);
const string = (raw: unknown) => z.string().parse(raw);
const ip4 = (raw: unknown) => typeof raw === "string" ? raw : formatIpv4(number(raw));
const setting = (key: string, ...values: string[]): PracticeSetting => ({ key, values });
const route = (raw: Record<string, unknown>, key: string): PracticeSetting =>
  setting(key, string(raw.router), `${ip4(raw.network)}/${String(number(raw.p))}`, ip4(raw.nextHop));

function internet(raw: Record<string, unknown>, edge: string): PracticeSetting[] {
  const wan = object.parse(raw.wan);
  const external = object.parse(raw.external);
  return [setting("wan", string(wan.prefix), ip4(wan[edge]), ip4(wan.isp)), setting("external", string(external.prefix), ip4(external.gateway), ip4(external.server))];
}

function referenceSettings(theme: PracticeTheme, raw: Record<string, unknown>, rows: readonly Record<string, unknown>[]): PracticeSetting[] {
  switch (theme) {
    case "vlan": {
      const vlans = rows.map((row) => String(number(row.vlan)));
      return [...vlans.map((vlan, index) => setting(`access-${String(index)}`, vlan)), setting("trunk", ...vlans)];
    }
    case "static": return objects.parse(raw.routes).map((row, index) => route(row, `route-${String(index)}`));
    case "ospf": return [
      ...objects.parse(raw.routers).map((row, index) => setting(`ospf-${String(index + 1)}`, String(number(row.process)), String(number(row.area)), string(row.routerId))),
      ...objects.parse(raw.transits).map((row, index) => {
        const a = object.parse(row.a);
        const b = object.parse(row.b);
        return setting(`ospf-link-${String(index)}`, string(a.router), string(a.interface), string(b.router), string(b.interface), String(number(row.cost)));
      }),
    ];
    case "dhcp": return rows.map((row, index) => setting(`pool-${String(index)}`, ip4(row.excludedStart), ip4(row.excludedEnd), ip4(row.poolStart), ip4(row.poolEnd)));
    case "dns": {
      const [record] = objects.parse(raw.records);
      const client = objects.parse(raw.devices).find((row) => row.name === "PC1");
      const services = object.parse(raw.services);
      return [setting("dns-client", ip4(client?.dns)), setting("dns-record", string(record?.name), string(record?.type), ip4(record?.address)), setting("services", ...(services.dns === true ? ["DNS"] : []), ...(services.http === true ? ["HTTP"] : []))];
    }
    case "nat": {
      const nat = object.parse(raw.nat);
      return [setting("default-route", ip4(objects.parse(raw.routes)[0]?.nextHop)), setting("pat", string(nat.inside), string(nat.outside), ip4(nat.source), ip4(nat.wildcard), nat.overload === true ? "overload" : ""), ...internet(raw, "edge")];
    }
    case "acl": {
      const acl = object.parse(raw.acl);
      const [first, second] = objects.parse(acl.rules);
      return [setting("acl-interface", string(acl.interface), string(acl.direction)),
        setting("acl-permit", string(first?.action), string(first?.protocol), ip4(first?.source), ip4(first?.wildcard), ip4(first?.destination), String(number(first?.port))),
        setting("acl-deny", string(second?.action), string(second?.protocol), string(second?.source), string(second?.destination))];
    }
    case "multilayer": return [setting("routing", raw.routingEnabled === true ? "ip routing" : ""), ...rows.map((row, index) => setting(`svi-${String(index)}`, string(row.svi)))];
    case "ipv6":
    case "dual": return objects.parse(raw.routes).flatMap((row, index) => [
      setting(`route6-${String(index)}`, string(row.router), string(row.destination), string(row.nextHop)),
      ...(theme === "dual" ? [setting(`route4-${String(index)}`, string(row.router), string(row.destination4), string(row.nextHop4))] : []),
    ]);
    case "fortigate": return [...objects.parse(raw.policies).map((row) => setting(`policy-${String(number(row.id))}`, string(row.from), string(row.to), string(row.src), string(row.dst), string(row.service), row.nat === true ? "enable" : "disable")), ...internet(raw, "firewall")];
    case "troubleshoot": {
      const target = object.parse(raw.target);
      return [setting("gateways", ...z.array(z.number()).parse(target.gateways).map(formatIpv4)),
        setting("trunk", ...z.array(z.number()).parse(target.allowedVlans).map(String)),
        setting("interfaces", ...z.array(z.boolean()).parse(target.subinterfacesUp).map((up) => up ? "up" : "shutdown"))];
    }
    default: return [];
  }
}

function adaptCorrection(theme: PracticeTheme, raw: Record<string, unknown>): PracticeCorrection {
  const rows = objects.parse(raw.rows);
  const ipv4: PracticeIpv4[] = theme === "ipv6" ? [] : rows.map((row) => ({
    network: ip4(row.network), prefix: number(row.p), mask: ip4(row.mask), broadcast: ip4(row.broadcast), first: ip4(row.first),
    last: ip4(row.last), capacity: number(row.capacity), gateway: ip4(row.gateway),
    client: row.pc === null ? null : ip4(row.pc ?? row.host), vlan: row.vlan === undefined ? 1 : number(row.vlan),
  }));
  const ipv6 = theme === "ipv6" || theme === "dual" ? rows.map((row) => {
    const ip = object.parse(row.ipv6);
    return { prefix: string(ip.prefix), gateway: string(ip.gateway), client: string(ip.pc), vlan: number(row.vlan) };
  }) : [];
  const transit = raw.transit === undefined ? null : object.parse(raw.transit);
  const transits4 = theme === "ospf" ? objects.parse(raw.transits).map((row) => ({
    network: ip4(row.network), prefix: number(row.p), first: ip4(object.parse(row.a).address), last: ip4(object.parse(row.b).address),
  })) : [];
  if (theme === "static" && transit) transits4.push({ network: ip4(transit.network), prefix: number(transit.p), first: ip4(transit.r1), last: ip4(transit.r2) });
  if (theme === "dual" && transit) {
    const row = object.parse(transit.ipv4);
    transits4.push({ network: ip4(row.network), prefix: Number(string(row.prefix).split("/")[1]), first: ip4(row.r1), last: ip4(row.r2) });
  }
  const imported6 = transit?.ipv6 ? object.parse(transit.ipv6) : null;
  const transit6 = imported6 ? { prefix: string(imported6.prefix), first: string(imported6.r1), last: string(imported6.r2) } : null;
  return { ipv4, ipv6, transits4, transit6, settings: referenceSettings(theme, raw, rows) };
}

const variableHosts = new Set<PracticeTheme>(["ipv4", "vlsm", "vlan", "static", "ospf", "dhcp", "multilayer", "dual"]);

describe("Corrections de référence du commit de gel", () => {
  it.each(practiceThemes)("accepte les 50 corrigés %s", (theme) => {
    const entries = fixture.parse(JSON.parse(readFileSync(new URL(`../../test-fixtures/telecom-practice/${theme}.json`, import.meta.url), "utf8")));
    expect(entries.map(({ request }) => request.seed)).toEqual(Array.from({ length: 50 }, (_, index) => index + 1));
    for (const { request, correction, subject } of entries) {
      expect(subject.length).toBeGreaterThan(0);
      expect(correction.rubric.total).toBe(20);
      const rows = objects.parse(correction.solution.rows);
      const hosts = variableHosts.has(theme) ? rows.map((row) => number(theme === "dhcp" ? row.clients : row.hosts)) : undefined;
      const generated = generatePractice({ theme, seed: request.seed, count: request.count, level: levels[request.level], title: request.title,
        ipv4: request.network, ipv6: request.ipv6Prefix, context: "", ...(hosts ? { hosts } : {}) });
      if (!generated.ok) throw new Error(`Sujet incompatible (${theme}, graine ${String(request.seed)})`);
      const answer = adaptCorrection(theme, correction.solution);
      expect(validatePractice(generated.exercise.subject, answer), `${theme} ${String(request.seed)}`).toEqual([]);
      expect(validatePractice(generated.exercise.subject, generated.exercise.correction)).toEqual([]);
    }
  });
});
