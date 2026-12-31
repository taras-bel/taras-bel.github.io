import { createSignal } from "solid-js";
import bakedSnapshot from "./data/roadmapSnapshot.json";
import type { ProjectRoadmap } from "./types";
import { parsePlanMarkdown } from "./utils/parsePlan";

const SESSION_KEY = "ms_roadmap_live_v1";
const POLL_LOCAL_MS = 15000;
const POLL_GITHUB_MS = 60000;

const REMOTE_PLANS: Array<{ slug: string; prefix: string; url: string }> = [
  { slug: "onyxine", prefix: "T", url: "https://raw.githubusercontent.com/taras-bel/onyxine/main/EXECUTION_PLAN.md" },
  { slug: "rosa", prefix: "R", url: "https://raw.githubusercontent.com/taras-bel/rosa/main/EXECUTION_PLAN.md" },
  { slug: "opaline", prefix: "O", url: "https://raw.githubusercontent.com/taras-bel/opaline/main/EXECUTION_PLAN.md" },
];

const baked = bakedSnapshot as ProjectRoadmap[];

function validRoadmapShape(v: unknown): v is ProjectRoadmap[] {
  return Array.isArray(v) && v.length === 3 && v.every((x) => x && typeof x.slug === "string" && Array.isArray(x.phases) && typeof x.total_done === "number");
}

function initialItems(): ProjectRoadmap[] {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (validRoadmapShape(parsed)) return parsed;
    }
  } catch { /* ignore storage access errors */ }
  return baked;
}

const [roadmapList, setRoadmapList] = createSignal<ProjectRoadmap[]>(initialItems());
export { roadmapList };

let started = false;
let useLocalBackend: boolean | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastRunAt = 0;
let inFlight: Promise<void> | null = null;
const parsedCache = new Map<string, { etag: string | null; item: ProjectRoadmap }>();

function publish(next: ProjectRoadmap[]) {
  if (JSON.stringify(next) === JSON.stringify(roadmapList())) return;
  setRoadmapList(next);
  if (useLocalBackend === false) {
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(next)); } catch { /* ignore quota */ }
  }
}

function scheduleNext(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void refreshRoadmapNow(), ms);
}

async function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(t);
  }
}

async function tickLocal(): Promise<void> {
  const res = await fetchWithTimeout("/api/roadmap", 8000);
  const ct = res.headers.get("content-type") ?? "";
  if (!res.ok || !ct.includes("json")) throw new Error("not-json");
  const body = (await res.json()) as ProjectRoadmap[];
  if (validRoadmapShape(body)) publish(body);
}

async function tickGithub(): Promise<void> {
  const current = roadmapList();
  const bySlug = new Map(current.map((p) => [p.slug, p]));
  const results = await Promise.allSettled(
    REMOTE_PLANS.map(async (cfg) => {
      const res = await fetchWithTimeout(cfg.url, 15000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const etag = res.headers.get("etag");
      const cached = parsedCache.get(cfg.slug);
      if (cached && etag && cached.etag === etag) return cached.item;
      const text = await res.text();
      const parsed = parsePlanMarkdown(cfg.slug, cfg.prefix, text, "github-main");
      if (!parsed.plan_available) throw new Error("plan empty");
      if (etag) parsedCache.set(cfg.slug, { etag, item: parsed });
      return parsed;
    }),
  );

  let anyUpdated = false;
  results.forEach((r, idx) => {
    if (r.status === "fulfilled" && r.value.plan_available) {
      bySlug.set(REMOTE_PLANS[idx].slug, r.value);
      anyUpdated = true;
    }
  });
  if (anyUpdated) {
    const ordered = current.map((p) => bySlug.get(p.slug) ?? p);
    publish(ordered);
  }
}

export function refreshRoadmapNow(): Promise<void> {
  if (inFlight) return inFlight;
  lastRunAt = Date.now();
  inFlight = (async () => {
    try {
      if (useLocalBackend === null) {
        try {
          await tickLocal();
          useLocalBackend = true;
          return;
        } catch {
          useLocalBackend = false;
        }
      }
      if (useLocalBackend) {
        try { await tickLocal(); } catch { /* keep last data */ }
      } else {
        await tickGithub();
      }
    } catch { /* keep last data */ } finally {
      inFlight = null;
      scheduleNext(useLocalBackend ? POLL_LOCAL_MS : POLL_GITHUB_MS);
    }
  })();
  return inFlight;
}

export function ensureRoadmapStore(): void {
  if (started) return;
  started = true;
  void refreshRoadmapNow();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - lastRunAt > 20000) void refreshRoadmapNow();
  });
}
