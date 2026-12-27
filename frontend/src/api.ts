import type { KvCurve, PlanOutput, Product, ProjectRoadmap, RosaArchitecture, RosaSpec, SupportOut } from "./types";
import fallbackJson from "./data/fallbackData.json";
import roadmapSnapshot from "./data/roadmapSnapshot.json";
import supportSnapshot from "./data/supportSnapshot.json";
import { computeLocalKvCurve, computeLocalPlan } from "./utils/localPlan";
import type { ComponentDetail } from "./types";

export class BackendUnavailableError extends Error {}

const fallbackProjects = (fallbackJson as { projects: Product[] }).projects as Product[];
const fallbackSpec = (fallbackJson as { rosaSpec: RosaSpec }).rosaSpec as RosaSpec;
const fallbackComponents = (fallbackJson as { rosaComponents: ComponentDetail[] }).rosaComponents as ComponentDetail[];
const fallbackRoadmap = roadmapSnapshot as ProjectRoadmap[];

const GOOGLE_FORM_RESPONSE_URL = "https://docs.google.com/forms/d/e/1FAIpQLSelsFKwMuP7jgTRyBUWOhBoXfveJ7JLTXQk8gW0H3zWMci7Fg/formResponse";

async function submitGoogleNotify(email: string, product: string, os: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const body = new URLSearchParams();
    body.set("entry.518808865", email);
    body.set("entry.394070086", product);
    body.set("entry.1600332618", os);
    await fetch(GOOGLE_FORM_RESPONSE_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: body.toString(),
      signal: controller.signal,
    });
    return {
      ok: true,
      already_registered: false,
      position: 0,
      message: "Заявка отправлена — сообщим на почту, когда сборка будет готова.",
    };
  } finally {
    clearTimeout(timer);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new BackendUnavailableError("Сервер API недоступен — используем статический снимок.");
  }
  const contentType = res.headers.get("content-type") ?? "";
  const text = await res.text();
  if (!contentType.includes("json")) {
    // Static hosts serve HTML 404 pages (or SPA index) for /api/* paths
    throw new BackendUnavailableError("Ответ не JSON — сайт запущен в статическом режиме.");
  }
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    throw new BackendUnavailableError("Ответ не JSON");
  }
  if (!res.ok) {
    const msg =
      body && typeof body === "object" && "error" in body
        ? String((body as { error: unknown }).error)
        : `Ошибка сервера (${res.status})`;
    throw new Error(msg);
  }
  return body as T;
}

function localArchitecture(layers: number): RosaArchitecture {
  const n = Math.min(64, Math.max(4, Math.round(layers)));
  const layer_blocks: RosaArchitecture["layer_blocks"] = [];
  let kda = 0, mla = 0;
  for (let i = 0; i < n; i++) {
    if (i % 4 === 3) {
      mla++;
      layer_blocks.push({ index: i + 1, kind: "MLA", attention: "full", summary: "Multi-head Latent Attention: низкоранговый KV-латент и компрессированный кэш внимания" });
    } else {
      kda++;
      layer_blocks.push({ index: i + 1, kind: "KDA", attention: "recurrent", summary: "Линейное внимание по gated delta rule: фиксированное рекуррентное состояние S" });
    }
  }
  return { layers: n, kda_count: kda, mla_count: mla, pattern_label: "Повтор цикла: KDA · KDA · KDA · MLA", layer_blocks, components: fallbackComponents };
}

let sharedRoadmapPromise: Promise<ProjectRoadmap[]> | null = null;
export function fetchRoadmapShared(): Promise<ProjectRoadmap[]> {
  if (!sharedRoadmapPromise) {
    sharedRoadmapPromise = api.roadmap().catch((e) => {
      sharedRoadmapPromise = null;
      throw e;
    });
  }
  return sharedRoadmapPromise;
}

export const api = {
  projects: async (): Promise<Product[]> => {
    try {
      return await request<Product[]>("/api/projects");
    } catch (e) {
      if (e instanceof BackendUnavailableError) return fallbackProjects;
      throw e;
    }
  },
  project: async (slug: string): Promise<Product> => {
    try {
      return await request<Product>(`/api/projects/${encodeURIComponent(slug)}`);
    } catch (e) {
      if (e instanceof BackendUnavailableError) {
        const p = fallbackProjects.find((x) => x.slug === slug);
        if (p) return p;
      }
      throw e;
    }
  },
  roadmap: async (): Promise<ProjectRoadmap[]> => {
    try {
      return await request<ProjectRoadmap[]>("/api/roadmap");
    } catch (e) {
      if (e instanceof BackendUnavailableError) return fallbackRoadmap;
      throw e;
    }
  },
  planOnyxine: async (
    input: { model_gib: number; vram_gib: number; ram_gib: number; dense_gib: number; slab_reserve_mb: number },
    signal?: AbortSignal,
  ): Promise<PlanOutput> => {
    try {
      return await request<PlanOutput>("/api/onyxine/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal,
      });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      if (e instanceof BackendUnavailableError) return computeLocalPlan(input);
      throw e;
    }
  },
  rosaArchitecture: async (layers: number): Promise<RosaArchitecture> => {
    try {
      return await request<RosaArchitecture>(`/api/rosa/architecture?layers=${layers}`);
    } catch (e) {
      if (e instanceof BackendUnavailableError) return localArchitecture(layers);
      throw e;
    }
  },
  rosaKvCurve: async (maxTokens: number): Promise<KvCurve> => {
    try {
      return await request<KvCurve>(`/api/rosa/kv-curve?max_tokens=${maxTokens}`);
    } catch (e) {
      if (e instanceof BackendUnavailableError) return computeLocalKvCurve(maxTokens);
      throw e;
    }
  },
  rosaSpec: async (): Promise<RosaSpec> => {
    try {
      return await request<RosaSpec>("/api/rosa/spec");
    } catch (e) {
      if (e instanceof BackendUnavailableError) return fallbackSpec;
      throw e;
    }
  },
  support: async (): Promise<SupportOut> => {
    try {
      return await request<SupportOut>("/api/support");
    } catch (e) {
      if (e instanceof BackendUnavailableError) return supportSnapshot as SupportOut;
      return supportSnapshot as SupportOut;
    }
  },
  notify: async (payload: { email: string; product: string; os?: string }) => {
    const email = payload.email.trim().toLowerCase();
    if (email.length < 5 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      throw new Error("Укажите корректный email, например you@example.com");
    }
    const product = ["all", "onyxine", "opaline", "rosa"].includes(payload.product) ? payload.product : "all";
    const os = payload.os === "Windows" || payload.os === "Linux" || payload.os === "macOS" ? payload.os : "Любая";

    try {
      return await submitGoogleNotify(email, product, os);
    } catch {
      try {
        return await request<{ ok: boolean; already_registered: boolean; position: number; message: string }>("/api/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, product, os: os === "Любая" ? undefined : os }),
        });
      } catch (backendErr) {
        if (backendErr instanceof BackendUnavailableError || backendErr instanceof TypeError || backendErr instanceof DOMException) {
          throw new Error("Не удалось отправить заявку через форму — попробуйте позже или напишите в GitHub.");
        }
        throw backendErr;
      }
    }
  },
};
