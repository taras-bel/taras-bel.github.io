export const YM_COUNTER_ID = 115984034;

declare global {
  interface Window {
    ym?: (counterId: number, method: string, ...args: unknown[]) => void;
  }
}

export function trackHit(url: string, referer?: string): void {
  if (typeof window === "undefined" || typeof window.ym !== "function") return;
  try {
    const params: Record<string, unknown> = { title: document.title };
    if (referer) params.referer = referer;
    window.ym(YM_COUNTER_ID, "hit", url, params);
  } catch {
    // Analytics must never break navigation or page logic (e.g. when blocked by an extension).
  }
}
