export interface Pillar {
  title: string;
  text: string;
  tag: string;
}

export interface SpecItem {
  label: string;
  value: string;
}

export interface RoadmapTarget {
  horizon: string;
  title: string;
  outcome: string;
  tone: string;
}

export interface CodeSample {
  title: string;
  lang: string;
  code: string;
}

export interface Product {
  slug: string;
  name: string;
  former_name: string | null;
  role: string;
  stack_layer: string;
  tagline: string;
  hero_title: string;
  hero_lead: string;
  accent: string;
  accent2: string;
  icon_url: string;
  glyph_url: string;
  license: string;
  license_note: string;
  repo_url: string | null;
  author_github_url: string;
  status_label: string;
  release_note: string;
  notify_product: string;
  pillars: Pillar[];
  specs: SpecItem[];
  targets: RoadmapTarget[];
  samples: CodeSample[];
  honest_boundary: string;
}

export interface PhaseProgress {
  id: string;
  title: string;
  phase_status: string;
  phase_status_note: string;
  done: number;
  doing: number;
  blocked: number;
  cancelled: number;
  open: number;
  total: number;
}

export interface ProjectRoadmap {
  slug: string;
  plan_available: boolean;
  source: string;
  total_done: number;
  total_open: number;
  total_doing: number;
  total_blocked: number;
  total_cancelled: number;
  phases: PhaseProgress[];
}

export function effectivePhaseStatus(p: PhaseProgress): string {
  if (p.phase_status === "done" || (p.total > 0 && p.open === 0 && p.doing === 0 && p.blocked === 0 && p.done > 0)) return "done";
  if (p.done > 0 || p.doing > 0 || p.phase_status === "in progress") return "in_progress";
  if (p.blocked > 0 || p.phase_status === "blocked") return "blocked";
  return "planned";
}

export interface TierSegment {
  id: string;
  label: string;
  gib: number;
  percent: number;
  color_key: string;
}

export interface PlanOutput {
  model_gib: number;
  dense_total_gib: number;
  expert_total_gib: number;
  dense_vram_gib: number;
  dense_spill_gib: number;
  expert_vram_gib: number;
  expert_ram_gib: number;
  expert_nvme_gib: number;
  expert_vram_residency_pct: number;
  ram_slab_budget_gib: number;
  segments: TierSegment[];
  profile: string;
  headline: string;
  notes: string[];
  env_example: string;
  cli_check: string;
  honest_disclaimer: string;
}

export interface LayerBlock {
  index: number;
  kind: string;
  attention: string;
  summary: string;
}

export interface ComponentDetail {
  id: string;
  title: string;
  badge: string;
  formula: string;
  description: string;
  points: string[];
}

export interface RosaArchitecture {
  layers: number;
  kda_count: number;
  mla_count: number;
  pattern_label: string;
  layer_blocks: LayerBlock[];
  components: ComponentDetail[];
}

export interface KvCurve {
  points: { tokens: number; full_kv_units: number; hybrid_kv_units: number }[];
  end_ratio_pct: number;
  assumptions: string[];
}

export interface RosaSpec {
  title: string;
  status: string;
  sections: { h: string; body: string }[];
}

export interface WalletOut {
  key: string;
  symbol: string;
  name: string;
  network: string;
  warning: string;
  color: string;
  qr_payload: string;
  qr_image: string | null;
  address: string | null;
  configured: boolean;
}

export interface CardOut {
  key: string;
  title: string;
  subtitle: string;
  tag: string;
  masked: string;
  formatted: string;
  number: string | null;
  configured: boolean;
}

export interface PaymentLinksOut {
  boosty_url: string | null;
  donationalerts_url: string | null;
  card_checkout_url: string | null;
  sbp_link: string | null;
  sbp_qr_url: string | null;
}

export interface SupportOut {
  wallets: WalletOut[];
  cards: CardOut[];
  links: PaymentLinksOut;
  any_wallet_configured: boolean;
  any_card_configured: boolean;
  any_link_configured: boolean;
}
