import { practiceLevels, practiceOptions, practiceThemes, type PracticeRequest } from "@netforge/engine";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { messages } from "../../i18n";

const t = messages.practice;
const fieldClass = "min-h-10 w-full rounded-sm border border-border-strong bg-canvas px-3 text-text";

export function PracticeForm({ request, onGenerate }: { request: PracticeRequest; onGenerate: (next: PracticeRequest) => void }) {
  const [theme, setTheme] = useState(request.theme);
  const options = practiceOptions(theme);
  return (
    <form className="space-y-4 rounded-md border border-border bg-surface p-4" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const get = (key: string) => {
        const value = data.get(key);
        return typeof value === "string" ? value : "";
      };
      const level = practiceLevels.find((candidate) => candidate === get("level")) ?? "beginner";
      const hosts = options.acceptsHosts && get("hosts").trim() ? get("hosts").split(",").map((part) => part.trim() === "" ? Number.NaN : Number(part)) : undefined;
      onGenerate({ theme, level, title: get("title").trim() || t.labels[theme], context: get("context"), seed: Number(get("seed")),
        count: options.fixedCount !== undefined ? Math.max(2, options.fixedCount) : Number(get("count")),
        ipv4: options.ipv4 ? get("ipv4") : request.ipv4, ipv6: options.ipv6 ? get("ipv6") : request.ipv6,
        ...(hosts ? { hosts } : {}), ...(options.ipv6 && get("subnetStart") !== "" ? { subnetStart: Number(get("subnetStart")) } : {}),
      });
    }}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="block text-sm text-text">{t.theme}
          <select name="theme" value={theme} className={fieldClass} onChange={(event) => {
            const selected = practiceThemes.find((candidate) => candidate === event.target.value);
            if (selected) setTheme(selected);
          }}>
            {practiceThemes.map((item) => <option key={item} value={item}>{t.labels[item]}</option>)}
          </select>
        </label>
        <label className="block text-sm text-text">{t.level}
          <select name="level" defaultValue={request.level} className={fieldClass}>
            {practiceLevels.map((level) => <option key={level} value={level}>{messages.exercises.levels[level]}</option>)}
          </select>
        </label>
        <label className="block text-sm text-text">{t.seed}
          <input name="seed" type="number" min="1" max="4294967295" required defaultValue={request.seed} className={fieldClass} />
        </label>
        {options.fixedCount === undefined && (
          <label className="block text-sm text-text">{t.count}
            <input name="count" type="number" min="2" max="5" required defaultValue={request.count} className={fieldClass} />
          </label>
        )}
        {options.ipv4 && <label className="block text-sm text-text">{t.block4}<input name="ipv4" required defaultValue={request.ipv4} className={fieldClass} /></label>}
        {options.ipv6 && <label className="block text-sm text-text">{t.block6}<input name="ipv6" required defaultValue={request.ipv6} className={fieldClass} /></label>}
        {options.ipv6 && <label className="block text-sm text-text">{t.subnetStart}<input name="subnetStart" type="number" min="0" max="4294967295" defaultValue={request.subnetStart} className={fieldClass} /></label>}
        {options.acceptsHosts && <label className="block text-sm text-text">{t.hosts}<input name="hosts" aria-describedby="practice-hosts-help" defaultValue={request.hosts?.join(", ")} className={fieldClass} /><span id="practice-hosts-help" className="text-xs text-text-muted">{t.chooseHosts}</span></label>}
        <label className="block text-sm text-text">{t.subjectTitle}<input name="title" maxLength={120} defaultValue={request.title === t.labels[request.theme] ? "" : request.title} className={fieldClass} /></label>
        <label className="block text-sm text-text sm:col-span-2">{t.context}<textarea name="context" maxLength={1200} rows={2} defaultValue={request.context} className={fieldClass} /></label>
      </div>
      <Button type="submit" variant="primary">{t.generate}</Button>
    </form>
  );
}
