import type { PhaseProgress, ProjectRoadmap } from "../types";

export function parsePlanMarkdown(slug: string, prefix: string, text: string, source: string): ProjectRoadmap {
  const lines = text.split(/\r?\n/);
  const phMeta = new Map<string, [string, string]>();
  let inPanel = false;
  for (const line of lines) {
    if (line.startsWith("## ")) {
      inPanel = line.startsWith("## Панель статуса фаз");
      continue;
    }
    if (inPanel && line.startsWith("|")) {
      const cells = line.split("|").map((s) => s.trim());
      if (cells.length >= 5) {
        const id = cells[1].replace(/^`+|`+$/g, "");
        if (id.startsWith(prefix) && id.length > 1 && /^[0-9]+$/.test(id.slice(1)) && !phMeta.has(id)) {
          const stRaw = cells[3].replace(/^`+|`+$/g, "").trim();
          const stCode = stRaw.split(" — ")[0].trim().replace(/^`+|`+$/g, "");
          phMeta.set(id, [stCode, stRaw]);
        }
      }
    }
  }

  const order: string[] = [];
  const map = new Map<string, PhaseProgress>();
  let cur: string | null = null;

  for (const line of lines) {
    if (line.startsWith("## ") && !line.startsWith("### ")) {
      cur = null;
      continue;
    }
    if (line.startsWith("### Фаза ")) {
      const rest = line.slice("### Фаза ".length);
      const sep = rest.indexOf(" — ");
      if (sep >= 0) {
        const pid = rest.slice(0, sep).trim();
        const title = rest.slice(sep + 3).trim();
        if (pid.startsWith(prefix) && pid.length > 1 && /^[0-9]+$/.test(pid.slice(1))) {
          const [stCode, stRaw] = phMeta.get(pid) ?? ["not started", "not started"];
          order.push(pid);
          map.set(pid, {
            id: pid,
            title,
            phase_status: stCode,
            phase_status_note: stRaw,
            done: 0,
            doing: 0,
            blocked: 0,
            cancelled: 0,
            open: 0,
            total: 0,
          });
          cur = pid;
        } else {
          cur = null;
        }
      } else {
        cur = null;
      }
      continue;
    }
    if (cur !== null && line.startsWith("- [") && line.length >= 4) {
      const ch = line[3];
      const p = map.get(cur);
      if (p) {
        if (ch === "x" || ch === "X") p.done += 1;
        else if (ch === "~") p.doing += 1;
        else if (ch === "!") p.blocked += 1;
        else if (ch === "-") p.cancelled += 1;
        else p.open += 1;
        p.total += 1;
      }
    }
  }

  order.sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10));
  const phases = order.map((k) => map.get(k)!).filter((p) => p && p.id.length > 0);
  const sum = (k: "done" | "open" | "doing" | "blocked" | "cancelled") => phases.reduce((acc, p) => acc + p[k], 0);
  const total_done = sum("done");
  const total_open = sum("open");
  const total_doing = sum("doing");
  const total_blocked = sum("blocked");
  const total_cancelled = sum("cancelled");

  return {
    slug,
    plan_available: phases.length > 0,
    source,
    total_done,
    total_open,
    total_doing,
    total_blocked,
    total_cancelled,
    phases,
  };
}
