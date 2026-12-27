#!/usr/bin/env python3
"""Refresh roadmap snapshot (Rust + frontend) from local EXECUTION_PLAN.md files or GitHub raw URLs.

Environment variables (optional, used by CI or local runs):
  ONYXINE_PLAN_URL, OPALINE_PLAN_URL, ROSA_PLAN_URL — URL to raw markdown to fetch over HTTPS.
  ONYXINE_PLAN_PATH, OPALINE_PLAN_PATH, ROSA_PLAN_PATH — override local file paths.
"""
import json
import os
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULTS = {
    "onyxine": ("T", r"D:\kali_blackarch_tools\implemented\rust\tensorhive\EXECUTION_PLAN.md"),
    "rosa": ("R", r"D:\rust_projects\llm\EXECUTION_PLAN.md"),
    "opaline": ("O", r"D:\rust_projects\opaline\EXECUTION_PLAN.md"),
}


def parse_plan(slug: str, prefix: str, text: str, source: str) -> dict:
    ph_meta = {}
    in_panel = False
    for line in text.splitlines():
        if line.startswith("## "):
            in_panel = line.startswith("## Панель статуса фаз")
        if in_panel:
            m = re.match(r"^\|\s*`([OTR]\d+)`\s*\|\s*([^|]+)\|\s*([^|]+)\|", line)
            if m and m.group(1) not in ph_meta:
                st_raw = m.group(3).strip().strip("`").strip()
                st_code = st_raw.split(" — ")[0].strip().strip("`")
                ph_meta[m.group(1)] = (st_code, st_raw)
    phases = {}
    order = []
    cur = None
    for line in text.splitlines():
        if line.startswith("## ") and not line.startswith("### "):
            cur = None
            continue
        m = re.match(r"^### Фаза ([OTR]\d+)\s+—\s+(.+)$", line)
        if m:
            if m.group(1).startswith(prefix):
                pid = m.group(1)
                cur = pid
                st_code, st_raw = ph_meta.get(pid, ("not started", "not started"))
                phases[pid] = {
                    "id": pid, "title": m.group(2).strip(), "phase_status": st_code,
                    "phase_status_note": st_raw, "done": 0, "doing": 0, "blocked": 0,
                    "cancelled": 0, "open": 0, "total": 0,
                }
                order.append(pid)
            else:
                cur = None
            continue
        if cur and line.startswith("- [") and len(line) >= 4:
            ch = line[3]
            if ch in "xX":
                phases[cur]["done"] += 1
            elif ch == "~":
                phases[cur]["doing"] += 1
            elif ch == "!":
                phases[cur]["blocked"] += 1
            elif ch == "-":
                phases[cur]["cancelled"] += 1
            else:
                phases[cur]["open"] += 1
            phases[cur]["total"] += 1
    ph_list = [phases[k] for k in sorted(order, key=lambda x: int(x[1:]))]
    sums = {k: sum(x[k] for x in ph_list) for k in ["done", "open", "doing", "blocked", "cancelled"]}
    return {
        "slug": slug, "plan_available": bool(ph_list), "source": source,
        "total_done": sums["done"], "total_open": sums["open"], "total_doing": sums["doing"],
        "total_blocked": sums["blocked"], "total_cancelled": sums["cancelled"], "phases": ph_list,
    }


def main():
    prev_path = ROOT / "src" / "roadmap_snapshot.json"
    prev = {x["slug"]: x for x in json.loads(prev_path.read_text(encoding="utf-8"))} if prev_path.exists() else {}
    out = []
    for slug, (prefix, default_path) in DEFAULTS.items():
        url = os.environ.get(f"{slug.upper()}_PLAN_URL", "").strip()
        pth = Path(os.environ.get(f"{slug.upper()}_PLAN_PATH", default_path))
        text = None
        source = "snapshot"
        if url.startswith("http://") or url.startswith("https://"):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "mineral-stack-roadmap-sync"})
                with urllib.request.urlopen(req, timeout=30) as r:
                    if r.status in (200, 206):
                        text = r.read().decode("utf-8", errors="replace")
                source = "url-sync"
                print(f"Fetched {slug} from {url}")
            except Exception as e:
                print(f"WARN: failed to fetch {url}: {e} — falling back to local/snapshot")
        elif pth.is_file():
            text = pth.read_text(encoding="utf-8")
            source = "local-file-sync"
        if text:
            parsed = parse_plan(slug, prefix, text, "snapshot")
            parsed["source"] = "snapshot"  # baked into bundle snapshot
            out.append(parsed)
        else:
            out.append(prev.get(slug, {"slug": slug, "plan_available": False, "source": "snapshot", "total_done": 0, "total_open": 0, "total_doing": 0, "total_blocked": 0, "total_cancelled": 0, "phases": []}))

    prev_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    frontend_out = ROOT / "frontend" / "src" / "data" / "roadmapSnapshot.json"
    frontend_out.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Updated both snapshots:", prev_path, frontend_out)


if __name__ == "__main__":
    main()
