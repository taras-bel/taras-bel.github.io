use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PhaseProgress {
    pub id: String,
    pub title: String,
    pub phase_status: String,
    pub phase_status_note: String,
    pub done: usize,
    pub doing: usize,
    pub blocked: usize,
    pub cancelled: usize,
    pub open: usize,
    pub total: usize,
}

impl PhaseProgress {
    pub fn effective_status(&self) -> &'static str {
        if self.phase_status == "done" || (self.total > 0 && self.open == 0 && self.doing == 0 && self.blocked == 0 && self.done > 0) {
            "done"
        } else if self.done > 0 || self.doing > 0 || self.phase_status == "in progress" {
            "in_progress"
        } else if self.blocked > 0 || self.phase_status == "blocked" {
            "blocked"
        } else {
            "planned"
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectRoadmap {
    pub slug: String,
    pub plan_available: bool,
    pub source: String,
    pub total_done: usize,
    pub total_open: usize,
    pub total_doing: usize,
    pub total_blocked: usize,
    pub total_cancelled: usize,
    pub phases: Vec<PhaseProgress>,
}

pub fn parse_plan_markdown(slug: &str, prefix: &str, text: &str, source: &str) -> ProjectRoadmap {
    let mut ph_meta: HashMap<String, (String, String)> = HashMap::new();
    let mut in_panel = false;
    for line in text.lines() {
        if line.starts_with("## ") {
            in_panel = line.starts_with("## Панель статуса фаз");
            continue;
        }
        if in_panel && line.starts_with('|') {
            let cells: Vec<&str> = line.split('|').map(|s| s.trim()).collect();
            if cells.len() >= 5 {
                let id = cells[1].trim_matches('`');
                if id.starts_with(prefix) && id[1..].chars().all(|c| c.is_ascii_digit()) && !ph_meta.contains_key(id) {
                    let st_raw = cells[3].trim_matches('`').trim().to_string();
                    let st_code = st_raw.split(" — ").next().unwrap_or(&st_raw).trim().trim_matches('`').to_string();
                    ph_meta.insert(id.to_string(), (st_code, st_raw));
                }
            }
        }
    }

    let mut order: Vec<String> = Vec::new();
    let mut map: HashMap<String, PhaseProgress> = HashMap::new();
    let mut cur: Option<String> = None;

    for line in text.lines() {
        if line.starts_with("## ") && !line.starts_with("### ") {
            cur = None;
            continue;
        }
        if let Some(rest) = line.strip_prefix("### Фаза ") {
            if let Some((pid_raw, title)) = rest.split_once(" — ") {
                let pid = pid_raw.trim();
                if pid.starts_with(prefix) && pid[1..].chars().all(|c| c.is_ascii_digit()) {
                    let (st_code, st_raw) = ph_meta.get(pid).cloned().unwrap_or(("not started".into(), "not started".into()));
                    order.push(pid.to_string());
                    map.insert(pid.to_string(), PhaseProgress {
                        id: pid.into(),
                        title: title.trim().to_string(),
                        phase_status: st_code,
                        phase_status_note: st_raw,
                        done: 0,
                        doing: 0,
                        blocked: 0,
                        cancelled: 0,
                        open: 0,
                        total: 0,
                    });
                    cur = Some(pid.to_string());
                } else {
                    cur = None;
                }
            } else {
                cur = None;
            }
            continue;
        }
        if let Some(id) = &cur {
            if line.starts_with("- [") && line.len() >= 4 {
                let ch = line.as_bytes()[3] as char;
                if let Some(p) = map.get_mut(id) {
                    match ch {
                        'x' | 'X' => p.done += 1,
                        '~' => p.doing += 1,
                        '!' => p.blocked += 1,
                        '-' => p.cancelled += 1,
                        _ => p.open += 1,
                    }
                    p.total += 1;
                }
            }
        }
    }

    order.sort_by(|a, b| {
        let na: usize = a[1..].parse().unwrap_or(0);
        let nb: usize = b[1..].parse().unwrap_or(0);
        na.cmp(&nb)
    });
    let mut phases: Vec<PhaseProgress> = order.into_iter().filter_map(|k| map.remove(&k)).collect();
    phases.retain(|p| !p.id.is_empty());
    let total_done = phases.iter().map(|p| p.done).sum();
    let total_open = phases.iter().map(|p| p.open).sum();
    let total_doing = phases.iter().map(|p| p.doing).sum();
    let total_blocked = phases.iter().map(|p| p.blocked).sum();
    let total_cancelled = phases.iter().map(|p| p.cancelled).sum();
    let plan_available = !phases.is_empty();

    ProjectRoadmap {
        slug: slug.into(),
        plan_available,
        source: source.into(),
        total_done,
        total_open,
        total_doing,
        total_blocked,
        total_cancelled,
        phases,
    }
}

pub fn load_roadmaps() -> Vec<ProjectRoadmap> {
    let defaults = [
        ("onyxine", "T", r"D:\kali_blackarch_tools\implemented\rust\tensorhive\EXECUTION_PLAN.md"),
        ("rosa", "R", r"D:\rust_projects\llm\EXECUTION_PLAN.md"),
        ("opaline", "O", r"D:\rust_projects\opaline\EXECUTION_PLAN.md"),
    ];
    let snapshot: Vec<ProjectRoadmap> = serde_json::from_str(include_str!("roadmap_snapshot.json")).unwrap_or_default();
    let mut result = Vec::new();
    for (slug, prefix, default_path) in defaults {
        let env_key = format!("{}_PLAN_PATH", slug.to_uppercase());
        let path: PathBuf = std::env::var(&env_key).map(PathBuf::from).unwrap_or_else(|_| PathBuf::from(default_path));
        if let Ok(text) = std::fs::read_to_string(&path) {
            let mut r = parse_plan_markdown(slug, prefix, &text, "live-local-file");
            if r.plan_available {
                r.plan_available = true;
                result.push(r);
                continue;
            }
        }
        if let Some(mut snap) = snapshot.iter().find(|s| s.slug == slug).cloned() {
            snap.source = "snapshot".into();
            result.push(snap);
        } else {
            result.push(ProjectRoadmap {
                slug: slug.into(),
                plan_available: false,
                source: "unavailable".into(),
                total_done: 0,
                total_open: 0,
                total_doing: 0,
                total_blocked: 0,
                total_cancelled: 0,
                phases: vec![],
            });
        }
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parser_handles_messy_markers_and_phase_boundaries() {
        let md = "## Панель статуса фаз\n| `X0` | Ignored | `done` |\n| Фаза | Название | Статус |\n| `T0` | Первая | `done` |\n\n### Фаза T0 — Первая\n- [x **Старая задача без ID**\n  - [ ] вложенный подпункт не считается\n- [ ] `T0-02` открытая\n- [x ] `T0-03` нестандартная скобка\n\n### Фаза T1 — Вторая\n- [~] `T1-01` в работе\n- [!] `T1-02` блокер\n- [-] `T1-03` отменена\n\n## Реестр источников\n- [ ] это не задача фазы\n";
        let r = parse_plan_markdown("onyxine", "T", md, "test");
        assert!(r.plan_available);
        assert_eq!(r.phases.len(), 2);
        assert_eq!(r.phases[0].done, 2);
        assert_eq!(r.phases[0].open, 1);
        assert_eq!(r.phases[0].phase_status, "done");
        assert_eq!(r.phases[1].doing, 1);
        assert_eq!(r.phases[1].blocked, 1);
        assert_eq!(r.phases[1].cancelled, 1);
        assert_eq!(r.total_done, 2);
    }

    #[test]
    fn embedded_snapshot_is_valid() {
        let r = load_roadmaps();
        assert_eq!(r.len(), 3);
        assert!(r.iter().all(|p| p.plan_available && !p.phases.is_empty()));
    }
}
