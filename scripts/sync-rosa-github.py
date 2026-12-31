#!/usr/bin/env python3
"""Publish a clean source/plan snapshot of the active local llm repo to public GitHub taras-bel/rosa.

Why this exists:
  The active development repo (default D:\\rust_projects\\llm, branch master) has legacy
  checkpoint blobs (>480 MB) in its git history and other agents commit to it live.
  Its current tracked tree is clean (~4 MB, .gitignore already excludes weights and junk).
  This script exports `git archive HEAD` (never touching the active worktree or its git state)
  into a separate clean checkout (default D:\\rust_projects\\rosa-gh, origin = taras-bel/rosa)
  while preserving the public Rosa README.md and .git, then commits and pushes to origin/main.

Usage:
  python scripts/sync-rosa-github.py                     # sync full source + EXECUTION_PLAN.md
  python scripts/sync-rosa-github.py --plan-only         # sync only EXECUTION_PLAN.md (fast)
  python scripts/sync-rosa-github.py --dry-run           # show what would change without pushing
"""
import argparse
import shutil
import subprocess
import tempfile
from pathlib import Path

SRC_REPO = Path(r"D:\rust_projects\llm")
DST_REPO = Path(r"D:\rust_projects\rosa-gh")
PRESERVE_IN_DST = {".git", "README.md", ".gitignore"}


def run(cmd, cwd=None):
    subprocess.run(cmd, cwd=str(cwd) if cwd else None, check=True)


def output(cmd, cwd=None):
    return subprocess.check_output(cmd, cwd=str(cwd) if cwd else None, text=True).strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", type=Path, default=SRC_REPO)
    ap.add_argument("--dst", type=Path, default=DST_REPO)
    ap.add_argument("--plan-only", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    run(["git", "fetch", "origin", "main"], cwd=args.dst)
    run(["git", "reset", "--hard", "origin/main"], cwd=args.dst)
    run(["git", "clean", "-fd"], cwd=args.dst)

    if args.plan_only:
        sha = output(["git", "rev-parse", "HEAD"], cwd=args.src)
        raw = subprocess.check_output(["git", "show", "HEAD:EXECUTION_PLAN.md"], cwd=str(args.src))
        (args.dst / "EXECUTION_PLAN.md").write_bytes(raw)
        print(f"Exported EXECUTION_PLAN.md from llm commit {sha[:12]}")
    else:
        sha = output(["git", "rev-parse", "HEAD"], cwd=args.src)
        with tempfile.TemporaryDirectory() as tmp:
            tar_path = Path(tmp) / "src.tar"
            run(["git", "archive", "HEAD", "-o", str(tar_path)], cwd=args.src)
            run(["tar", "-xf", "src.tar"], cwd=tmp)
            staged = Path(tmp)
            for item in args.dst.iterdir():
                if item.name not in PRESERVE_IN_DST and item.name != "README.md":
                    if item.is_dir():
                        shutil.rmtree(item)
                    else:
                        item.unlink()
            for item in staged.iterdir():
                if item.name == "README.md":
                    continue
                dst_item = args.dst / item.name
                if item.is_dir():
                    shutil.copytree(item, dst_item)
                else:
                    shutil.copy2(item, dst_item)
        print(f"Exported full tracked tree from llm commit {sha[:12]}")

    run(["git", "add", "-A"], cwd=args.dst)
    status = output(["git", "diff", "--cached", "--name-status"], cwd=args.dst)
    if not status:
        print("No content changes relative to origin/main — nothing to push.")
        return
    print("Changed entries:")
    print("\n".join(status.splitlines()[:30]))
    if args.dry_run:
        run(["git", "reset"], cwd=args.dst)
        print("Dry run — not committing.")
        return
    msg = "sync: EXECUTION_PLAN.md from llm" if args.plan_only else f"sync: source and EXECUTION_PLAN.md from llm {sha[:12]}"
    run(["git", "commit", "-m", msg], cwd=args.dst)
    run(["git", "push", "origin", "main"], cwd=args.dst)
    print("Pushed to https://github.com/taras-bel/rosa (site reads GitHub main plans live every minute and refreshes baked snapshot hourly)")


if __name__ == "__main__":
    main()
