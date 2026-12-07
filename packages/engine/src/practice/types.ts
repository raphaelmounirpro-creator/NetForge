import { z } from "zod";

export const PRACTICE_VERSION = 1;
export const practiceThemes = ["ipv4", "vlsm", "vlan", "static", "ospf", "dhcp", "dns", "nat", "acl", "multilayer", "ipv6", "dual", "fortigate", "troubleshoot"] as const;
export const practiceLevels = ["beginner", "intermediate", "advanced"] as const;

export const practiceRequestSchema = z.strictObject({
  theme: z.enum(practiceThemes),
  seed: z.number().int().min(1).max(0xffffffff),
  level: z.enum(practiceLevels),
  count: z.number().int().min(2).max(5),
  title: z.string().trim().min(1).max(120),
  context: z.string().trim().max(1200),
  ipv4: z.string().trim().max(19),
  ipv6: z.string().trim().max(50),
  hosts: z.array(z.number().int().min(2).max(1000)).min(2).max(5).optional(),
  subnetStart: z.number().int().nonnegative().max(0xffffffff).optional(),
});

export type PracticeRequest = z.infer<typeof practiceRequestSchema>;
export type PracticeTheme = PracticeRequest["theme"];

export interface Ipv4Block { address: number; prefix: number }
export interface Ipv6Block { address: string; prefix: number }
export interface PracticeNeed { hosts: number; vlan: number; prefix: number }

export interface PracticeIpv4 {
  network: string;
  prefix: number;
  mask: string;
  broadcast: string;
  first: string;
  last: string;
  capacity: number;
  gateway: string;
  client: string | null;
  vlan: number;
}

export interface PracticeIpv6 {
  prefix: string;
  gateway: string;
  client: string;
  vlan: number;
}

export interface PracticeSubject {
  version: typeof PRACTICE_VERSION;
  request: PracticeRequest;
  ipv4Block: Ipv4Block | null;
  ipv6Block: Ipv6Block | null;
  needs: readonly PracticeNeed[];
  transits4: number;
}

export interface PracticeTransit4 { network: string; prefix: number; first: string; last: string }
export interface PracticeTransit6 { prefix: string; first: string; last: string }
export interface PracticePlan {
  ipv4: readonly PracticeIpv4[];
  ipv6: readonly PracticeIpv6[];
  transits4: readonly PracticeTransit4[];
  transit6: PracticeTransit6 | null;
}

export type PracticeIssueCode = "request" | "block" | "capacity" | "count" | "network" | "prefix" | "mask" | "range" | "gateway" | "client" | "vlan" | "overlap" | "transit" | "setting";
export interface PracticeIssue { code: PracticeIssueCode; index?: number; field?: string }
export interface PracticeSetting { key: string; values: readonly string[] }
export interface PracticeCommands { device: string; lines: readonly string[] }
export interface PracticeCorrection extends PracticePlan { settings: readonly PracticeSetting[] }
