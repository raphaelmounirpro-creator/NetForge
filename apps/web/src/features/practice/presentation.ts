import { practiceRubric, type PracticeExercise, type PracticeSetting } from "@netforge/engine";
import { fill, messages } from "../../i18n";
import { textPdf, wrapLines } from "../optics/pdf";

const t = messages.practice;

export function practiceSettingTitle(setting: PracticeSetting): string {
  const [, label = setting.key, number] = /^(.*?)(?:-(\d+))?$/.exec(setting.key) ?? [];
  const labels: Readonly<Record<string, string>> = t.fieldLabels;
  return `${labels[label] ?? label}${number === undefined ? "" : ` · ${String(Number(number) + (label === "policy" || label === "ospf" ? 0 : 1))}`}`;
}

export function practiceSubjectLines(exercise: PracticeExercise): string[] {
  const { request, ipv4Block, ipv6Block, needs } = exercise.subject;
  return [
    `${t.labels[request.theme]} · ${messages.exercises.levels[request.level]} · ${t.seed} ${String(request.seed)}`,
    ...(request.context ? [request.context] : []),
    ...(ipv4Block ? [`${t.block4} ${request.ipv4}`] : []), ...(ipv6Block ? [`${t.block6} ${request.ipv6}`] : []),
    ...needs.map((need, index) => {
      const demand = request.theme === "dhcp" ? `${t.clients} ${String(need.hosts - 2)}` : `${t.demand} ${String(need.hosts)}`;
      return `${t.segment} ${String(index + 1)}${need.vlan === 1 ? "" : ` · ${t.vlan} ${String(need.vlan)}`}${ipv4Block ? ` · ${demand}` : ""}`;
    }),
    t.work[request.theme], t.levelWork[request.level],
    ...exercise.initial.map((setting) => `${t.initial} · ${practiceSettingTitle(setting)} — ${setting.values.join(" · ")}`),
  ];
}

export function ipv4Explanation(prefix: number): string {
  return fill(t.details4, { prefix, size: 2 ** (32 - prefix) });
}

export function practicePdf(exercise: PracticeExercise, teacher: boolean) {
  const { request } = exercise.subject;
  const { ipv4, ipv6, transits4, transit6, settings } = exercise.correction;
  const lines = practiceSubjectLines(exercise);
  if (teacher) {
    lines.push("", t.correction);
    for (const [index, row] of ipv4.entries()) {
      lines.push(`${t.segment} ${String(index + 1)} · ${row.network}/${String(row.prefix)} · ${t.mask} ${row.mask}`,
        `${row.first} – ${row.last} · ${t.broadcast} ${row.broadcast} · ${t.gateway} ${row.gateway} · ${t.client} ${row.client ?? t.dynamic}`,
        ipv4Explanation(row.prefix));
    }
    for (const [index, row] of ipv6.entries()) lines.push(`${t.segment} ${String(index + 1)} · ${row.prefix} · ${t.gateway} ${row.gateway} · ${t.client} ${row.client}`);
    if (ipv6.length > 0) lines.push(t.details6);
    for (const row of transits4) lines.push(`${t.transit} ${row.network}/${String(row.prefix)} · ${row.first} – ${row.last}`);
    if (transit6) lines.push(`${t.transit} ${transit6.prefix} · ${transit6.first} – ${transit6.last}`);
    lines.push(...settings.map((setting) => `${practiceSettingTitle(setting)} · ${setting.values.join(" · ")}`));
    if (exercise.commands.length > 0) lines.push(t.commandHelp);
    for (const block of exercise.commands) lines.push("", block.device, ...block.lines);
    lines.push("", t.rubric, ...practiceRubric(request.theme).map(({ key, points }) => `${t.rubricLabels[key]} · ${String(points)}`));
  }
  return textPdf(request.title, lines.flatMap((line) => line ? wrapLines([line]) : [""]));
}
