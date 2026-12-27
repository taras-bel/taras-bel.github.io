import { createSignal } from "solid-js";

export interface LangOption {
  code: string;
  short: string;
  name: string;
}

export const BASE_LANGS: LangOption[] = [
  { code: "ru", short: "RU", name: "Русский" },
  { code: "en", short: "EN", name: "English" },
  { code: "de", short: "DE", name: "Deutsch" },
  { code: "fr", short: "FR", name: "Français" },
  { code: "es", short: "ES", name: "Español" },
  { code: "pt", short: "PT", name: "Português" },
  { code: "zh", short: "中文", name: "中文" },
  { code: "ja", short: "日本語", name: "日本語" },
  { code: "ko", short: "한국어", name: "한국어" },
  { code: "uk", short: "UK", name: "Українська" },
  { code: "it", short: "IT", name: "Italiano" },
  { code: "pl", short: "PL", name: "Polski" },
  { code: "tr", short: "TR", name: "Türkçe" },
  { code: "nl", short: "NL", name: "Nederlands" },
  { code: "cs", short: "CS", name: "Čeština" },
  { code: "sv", short: "SV", name: "Svenska" },
];

const STORAGE_KEY = "site_lang";
const CYRILLIC_RE = /[А-Яа-яЁё]/;
const SEP = "⟪i18n-sep⟫";
const CODE_RE = /^[a-z]{2}$/;
const FAIL_COOLDOWN_MS = 20000;

export function normalizeLang(raw: string | null | undefined): string {
  const s = (raw || "").trim().toLowerCase();
  if (!s) return "";
  const base = s.split(/[-_]/)[0];
  return CODE_RE.test(base) ? base : "";
}

function readStorage(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeStorage(key: string, val: string): void {
  try { localStorage.setItem(key, val); } catch { /* private mode or quota */ }
}

function detectInitialLang(): string {
  const params = new URLSearchParams(window.location.search);
  const qLang = normalizeLang(params.get("lang"));
  if (qLang) {
    writeStorage(STORAGE_KEY, qLang);
    return qLang;
  }
  const saved = normalizeLang(readStorage(STORAGE_KEY));
  if (saved) return saved;
  const navList = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]);
  for (const item of navList) {
    const l = normalizeLang(item);
    if (l) return l;
  }
  return "ru";
}

export const [lang, setLangSignal] = createSignal<string>(detectInitialLang());
export const [isTranslating, setIsTranslating] = createSignal(false);
export const [lastError, setLastError] = createSignal(false);

const DICT_LOADERS: Record<string, () => Promise<{ default: Record<string, string> }>> = {
  en: () => import("./dicts/en.json"),
  de: () => import("./dicts/de.json"),
  fr: () => import("./dicts/fr.json"),
  es: () => import("./dicts/es.json"),
  pt: () => import("./dicts/pt.json"),
  zh: () => import("./dicts/zh.json"),
  uk: () => import("./dicts/uk.json"),
};
const bundledLoaded = new Set<string>();
const bundledPromises = new Map<string, Promise<void>>();
const templateMaps = new Map<string, Map<string, string>>();

function ensureBundled(target: string): void {
  if (!DICT_LOADERS[target] || bundledLoaded.has(target)) return;
  let pr = bundledPromises.get(target);
  if (!pr) {
    pr = DICT_LOADERS[target]()
      .then((mod) => {
        const cache = getCache(target);
        const tMap = new Map<string, string>();
        for (const [k, v] of Object.entries(mod.default)) {
          cache.set(k, v);
          if (/\d/.test(k)) {
            const norm = k.replace(/\d+(?:[.,]\d+)?/g, "#");
            const vNorm = v.replace(/\d+(?:[.,]\d+)?/g, "#");
            if (norm !== k && norm.length >= 10) tMap.set(norm, vNorm);
          }
        }
        templateMaps.set(target, tMap);
      })
      .catch(() => { /* fall back to online MT if chunk fails to load */ })
      .finally(() => {
        bundledLoaded.add(target);
        void scanDom();
      });
    bundledPromises.set(target, pr);
  }
}


interface NodeState { orig: string; written: string; lang: string; }

const nodeStates = new Map<Text, NodeState>();
const attrStates = new Map<Element, Map<string, NodeState>>();
const memCaches = new Map<string, Map<string, string>>();
const failedUntil = new Map<string, number>();

const inflight = new Map<string, number>();
const prioritySet = new Set<string>();
const normalSet = new Set<string>();
let batchQueue: string[][] = [];
let activeWorkers = 0;
let inFlightBatches = 0;

let currentGen = 0;
let flushTimer: ReturnType<typeof setTimeout> | undefined;
let scanTimer: ReturnType<typeof setTimeout> | undefined;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let persistTimer: ReturnType<typeof setTimeout> | undefined;
let observer: MutationObserver | undefined;
let started = false;
let googleCoolUntil = 0;

function scheduleRetrySweep(): void {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = undefined;
    void scanDom();
  }, FAIL_COOLDOWN_MS + 1000);
}

function getCache(target: string): Map<string, string> {
  let m = memCaches.get(target);
  if (m) return m;
  m = new Map<string, string>();
  try {
    const raw = localStorage.getItem(`ms_i18n_v1_${target}`);
    if (raw) {
      const obj = JSON.parse(raw) as Record<string, string>;
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === "string" && v && k.length <= 5000 && v.length <= 8000) m.set(k, v);
      }
    }
  } catch { /* ignore corrupted cache */ }
  memCaches.set(target, m);
  return m;
}

function persistCacheNow(target: string): void {
  try {
    const m = getCache(target);
    while (m.size > 900) {
      const first = m.keys().next().value as string | undefined;
      if (!first) break;
      m.delete(first);
    }
    localStorage.setItem(`ms_i18n_v1_${target}`, JSON.stringify(Object.fromEntries(m)));
  } catch { /* quota exceeded — keep in-memory only */ }
}

function schedulePersist(target: string): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => { persistTimer = undefined; persistCacheNow(target); }, 900);
}

function decodeEntities(s: string): string {
  if (!s.includes("&")) return s;
  const ta = document.createElement("textarea");
  ta.innerHTML = s;
  return ta.value;
}

async function googleTranslateJoined(parts: string[], target: string): Promise<string[] | null> {
  const joined = parts.join(`\n${SEP}\n`);
  const body = new URLSearchParams();
  body.set("client", "gtx");
  body.set("sl", "ru");
  body.set("tl", target);
  body.set("dt", "t");
  body.set("q", joined);
  const res = await fetch("https://translate.googleapis.com/translate_a/single", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: body.toString(),
    signal: AbortSignal.timeout(12000),
    credentials: "omit",
  });
  if (!res.ok) {
    const err = new Error(`google http ${res.status}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const segs = data?.[0];
  if (!Array.isArray(segs)) return null;
  let full = "";
  for (const seg of segs) {
    if (seg && typeof seg[0] === "string") full += seg[0];
  }
  if (!full) return null;
  const out = full.split(SEP).map((s) => s.trim());
  if (out.length !== parts.length || out.some((s) => !s)) return null;
  return out;
}

function mmCode(target: string): string {
  return target === "zh" ? "zh-CN" : target;
}

function splitLong(text: string, maxLen: number): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur && (cur + " " + w).length > maxLen) {
      out.push(cur);
      cur = w;
    } else {
      cur = cur ? `${cur} ${w}` : w;
    }
  }
  if (cur) out.push(cur);
  return out.length ? out : [text];
}

async function myMemorySingle(text: string, target: string): Promise<string | null> {
  if (text.length > 450) {
    const out: string[] = [];
    for (const c of splitLong(text, 400)) {
      const t = await myMemorySingle(c, target);
      if (!t) return null;
      out.push(t);
    }
    return out.join(" ");
  }
  const u = new URL("https://api.mymemory.translated.net/get");
  u.searchParams.set("q", text);
  u.searchParams.set("langpair", `ru|${mmCode(target)}`);
  const res = await fetch(u.toString(), { signal: AbortSignal.timeout(9000), credentials: "omit" });
  if (!res.ok) return null;
  const data = await res.json();
  const raw = data?.responseData?.translatedText;
  if (data?.responseStatus !== 200 || typeof raw !== "string" || !raw.trim()) return null;
  if (raw.includes("MYMEMORY WARNING") || raw.toUpperCase().includes("QUERY LENGTH LIMIT")) return null;
  const clean = decodeEntities(raw).trim();
  return clean || null;
}

async function translateOneItem(text: string, target: string): Promise<string | null> {
  if (Date.now() >= googleCoolUntil) {
    try {
      const out = await googleTranslateJoined([text], target);
      if (out && out[0]) return out[0];
    } catch { /* fall through */ }
  }
  try {
    return await myMemorySingle(text, target);
  } catch {
    return null;
  }
}

async function runBatch(batch: string[], target: string): Promise<(string | null)[]> {
  if (Date.now() >= googleCoolUntil) {
    try {
      const out = await googleTranslateJoined(batch, target);
      if (out) return out;
    } catch (e) {
      const status = (e as { status?: number } | null)?.status;
      if (status === 429 || status === 503) googleCoolUntil = Date.now() + 15000;
    }
  }

  const results: (string | null)[] = new Array(batch.length).fill(null);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(3, batch.length) }, async () => {
    while (cursor < batch.length) {
      const i = cursor++;
      try { results[i] = await translateOneItem(batch[i], target); } catch { results[i] = null; }
    }
  });
  await Promise.all(workers);
  return results;
}

function makeBatches(strings: string[]): string[][] {
  const batches: string[][] = [];
  let cur: string[] = [];
  let chars = 0;
  for (const s of strings) {
    if (s.length > 2000) {
      if (cur.length) { batches.push(cur); cur = []; chars = 0; }
      batches.push([s]);
      continue;
    }
    if (cur.length && (cur.length >= 14 || chars + s.length > 2000)) {
      batches.push(cur);
      cur = [];
      chars = 0;
    }
    cur.push(s);
    chars += s.length;
  }
  if (cur.length) batches.push(cur);
  return batches;
}

function spawnWorkers(): void {
  while (activeWorkers < 3 && batchQueue.length > 0) {
    activeWorkers++;
    void workerLoop();
  }
}

async function workerLoop(): Promise<void> {
  try {
    while (batchQueue.length > 0) {
      const myGen = currentGen;
      const batch = batchQueue.shift()!;
      const target = lang();
      inFlightBatches++;
      setIsTranslating(true);
      setLastError(false);
      try {
        const results = await runBatch(batch, target);
        if (myGen === currentGen) {
          const cache = getCache(target);
          let anySaved = false;
          let anyFailed = false;
          for (let i = 0; i < batch.length; i++) {
            const t = results[i];
            if (t && typeof t === "string") {
              cache.set(batch[i], t);
              anySaved = true;
            } else {
              failedUntil.set(`${target}\u0000${batch[i]}`, Date.now() + FAIL_COOLDOWN_MS);
              anyFailed = true;
            }
          }
          if (anySaved) schedulePersist(target);
          if (anyFailed) scheduleRetrySweep();
          await scanDom();
        }
      } catch {
        setLastError(true);
        scheduleRetrySweep();
      } finally {
        for (const s of batch) {
          if (inflight.get(s) === myGen) inflight.delete(s);
        }
        inFlightBatches = Math.max(0, inFlightBatches - 1);
        if (inFlightBatches === 0) setIsTranslating(false);
      }
      if (myGen !== currentGen) break;
    }
  } finally {
    activeWorkers = Math.max(0, activeWorkers - 1);
    if (batchQueue.length > 0) spawnWorkers();
  }
}

function scheduleFlush(): void {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    const target = lang();
    if (target === "ru") return;
    const cache = getCache(target);
    const ordered: string[] = [];
    for (const s of [...prioritySet, ...normalSet]) {
      if (!cache.has(s) && (failedUntil.get(`${target}\u0000${s}`) ?? 0) <= Date.now()) ordered.push(s);
    }
    prioritySet.clear();
    normalSet.clear();
    if (!ordered.length) {
      // Strings dropped from batch (now failed/cached) must never stay stuck in inflight.
      for (const s of [...prioritySet, ...normalSet]) inflight.delete(s);
      return;
    }
    batchQueue.push(...makeBatches(ordered));
    spawnWorkers();
  }, 110);
}


function lookupTranslated(cache: Map<string, string>, tMap: Map<string, string> | undefined, core: string): string | undefined {
  const exact = cache.get(core);
  if (exact) return exact;
  if (tMap && core.length >= 12 && /\d/.test(core)) {
    const nums = core.match(/\d+(?:[.,]\d+)?/g) || [];
    if (nums.length > 0) {
      const norm = core.replace(/\d+(?:[.,]\d+)?/g, "#");
      const tmpl = tMap.get(norm);
      if (tmpl) {
        const hashCount = tmpl.split("#").length - 1;
        if (hashCount === nums.length) {
          let i = 0;
          return tmpl.replace(/#/g, () => nums[i++]);
        }
      }
    }
  }
  if (core.includes(": ")) {
    const idx = core.indexOf(": ");
    const head = lookupTranslated(cache, tMap, core.slice(0, idx));
    const tail = lookupTranslated(cache, tMap, core.slice(idx + 2));
    if (head) return tail ? `${head}: ${tail}` : `${head}: ${core.slice(idx + 2)}`;
  }
  return undefined;
}

function writeTranslated(n: Text, e: NodeState, translated: string, target: string): void {
  const lead = e.orig.slice(0, e.orig.length - e.orig.trimStart().length);
  const tail = e.orig.slice(e.orig.trimEnd().length);
  let effLead = lead;
  if (target === "zh" && /^[，。！？；：]/.test(translated.trim())) effLead = "";
  const out = `${effLead}${translated.trim()}${tail}`;
  e.written = out;
  e.lang = target;
  n.nodeValue = out;
}

const SKIP_SELECTOR = "script,style,noscript,pre,textarea,.wallet-address,.donate-card-num,[data-no-translate]";

function acceptTextNode(node: Node): number {
  const parent = (node as Text).parentElement;
  if (!parent) return NodeFilter.FILTER_REJECT;
  if (parent.closest(SKIP_SELECTOR)) return NodeFilter.FILTER_REJECT;
  if (parent.tagName !== "TITLE" && !parent.closest("body")) return NodeFilter.FILTER_REJECT;
  return NodeFilter.FILTER_ACCEPT;
}

function isUrgentElement(el: Element | null): boolean {
  if (!el) return false;
  if (el.closest(".modal-backdrop")) return true;
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight;
}



export async function scanDom(): Promise<void> {
  const target = lang();
  if (target === "ru") {
    for (const [n, e] of nodeStates) {
      if (!n.isConnected) { nodeStates.delete(n); continue; }
      if (n.nodeValue !== e.orig) n.nodeValue = e.orig;
    }
    for (const [el, m] of attrStates) {
      if (!el.isConnected) { attrStates.delete(el); continue; }
      for (const [attr, ps] of m) {
        if (el.getAttribute(attr) !== ps.orig) el.setAttribute(attr, ps.orig);
      }
    }
    return;
  }

  ensureBundled(target);
  const onlineAllowed = !DICT_LOADERS[target] || bundledLoaded.has(target);
  const cache = getCache(target);
  const tMap = templateMaps.get(target);
  const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT, { acceptNode: acceptTextNode });
  const toWrite: Array<[Text, NodeState, string]> = [];
  const urgentToAdd: string[] = [];
  const normalToAdd: string[] = [];
  let node: Node | null;

  while ((node = walker.nextNode())) {
    const n = node as Text;
    let e = nodeStates.get(n);
    if (!e) {
      e = { orig: n.nodeValue || "", written: n.nodeValue || "", lang: "" };
      nodeStates.set(n, e);
    } else if (n.nodeValue !== e.written) {
      e.orig = n.nodeValue || "";
      e.written = n.nodeValue || "";
      e.lang = "";
    }

    if (e.lang === target && n.nodeValue === e.written) continue;
    const core = e.orig.trim();
    if (!core || !CYRILLIC_RE.test(core)) continue;
    const cached = lookupTranslated(cache, tMap, core);
    if (cached) {
      toWrite.push([n, e, cached]);
    } else if (onlineAllowed && !inflight.has(core) && (failedUntil.get(`${target}\u0000${core}`) ?? 0) <= Date.now()) {
      inflight.set(core, currentGen);
      (isUrgentElement(n.parentElement) ? urgentToAdd : normalToAdd).push(core);
    }
  }

  for (const [n, e, text] of toWrite) writeTranslated(n, e, text, target);
  for (const s of urgentToAdd) prioritySet.add(s);
  for (const s of normalToAdd) normalSet.add(s);

  for (const el of document.querySelectorAll("[placeholder], [title], [aria-label]")) {
    if (el.closest(SKIP_SELECTOR)) continue;
    for (const attr of ["placeholder", "title", "aria-label"] as const) {
      const rawAttr = el.getAttribute(attr);
      if (rawAttr === null) continue;
      let m = attrStates.get(el);
      if (!m) { m = new Map(); attrStates.set(el, m); }
      let ps = m.get(attr);
      if (!ps) { ps = { orig: rawAttr, written: rawAttr, lang: "" }; m.set(attr, ps); }
      else if (rawAttr !== ps.written) { ps.orig = rawAttr; ps.written = rawAttr; ps.lang = ""; }
      if (ps.lang === target && rawAttr === ps.written) continue;
      const core = ps.orig.trim();
      if (!core || !CYRILLIC_RE.test(core)) continue;
      const t = lookupTranslated(cache, tMap, core);
      if (t) {
        ps.written = t;
        ps.lang = target;
        el.setAttribute(attr, t);
      } else if (onlineAllowed && !inflight.has(core) && (failedUntil.get(`${target}\u0000${core}`) ?? 0) <= Date.now()) {
        inflight.set(core, currentGen);
        normalSet.add(core);
      }
    }
  }

  if (urgentToAdd.length || normalToAdd.length || prioritySet.size || normalSet.size) scheduleFlush();
  if (failedUntil.size > 0) scheduleRetrySweep();

  for (const [n] of nodeStates) if (!n.isConnected) nodeStates.delete(n);
  for (const [el] of attrStates) if (!el.isConnected) attrStates.delete(el);
}

function scheduleScan(): void {
  if (scanTimer) clearTimeout(scanTimer);
  scanTimer = setTimeout(() => { void scanDom(); }, 70);
}

export function setLanguage(nextRaw: string): void {
  const next = normalizeLang(nextRaw) || "ru";
  currentGen++;
  prioritySet.clear();
  normalSet.clear();
  batchQueue = [];
  inflight.clear();
  failedUntil.clear();
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
  document.documentElement.lang = next;
  setLangSignal(next);
  void scanDom();
}

export function startAutoTranslator(): () => void {
  if (started) return () => {};
  started = true;
  document.documentElement.lang = lang();
  void scanDom();

  observer = new MutationObserver(() => scheduleScan());
  observer.observe(document, { childList: true, subtree: true, characterData: true });

  const interval = setInterval(() => { void scanDom(); }, 25000);
  const onVisibility = () => {
    if (document.visibilityState === "hidden") {
      if (persistTimer) { clearTimeout(persistTimer); persistTimer = undefined; }
      persistCacheNow(lang());
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    observer?.disconnect();
    observer = undefined;
    clearInterval(interval);
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = undefined; }
    document.removeEventListener("visibilitychange", onVisibility);
    started = false;
  };
}
