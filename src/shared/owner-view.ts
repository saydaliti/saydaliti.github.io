// ============================================================================
// صيدليتي — v1.30: عرض صاحب الصيدلية (pure: no imports at all).
// Used by the app's /owner page (through branch-summary.ts) AND copied as-is into the online owner app
// (owner_app/src/shared/owner-view.ts, by scripts/sync_owner_app.cjs — a test checks the copy is identical).
// Edit it HERE only, then run: node scripts/sync_owner_app.cjs
// ============================================================================

export const SUMMARY_VERSION = 1;
export const OWNER_BRANCH_CODE = "OWNER";

export function isOwnerBranchCode(code: unknown): boolean {
  return String(code ?? "").trim().toUpperCase() === OWNER_BRANCH_CODE;
}

export interface BranchSummary {
  v: number;
  day: string;
  generated_at: string | null;
  last_sale_at: string | null;
  sales: { gross: number; returns: number; net: number; count: number; avg: number };
  week: Array<{ day: string; net: number; count: number }>;
  shifts: { open: number; closed_today: number; cash_difference: number };
  stock: { low_count: number; value_cost: number; expiring_30_value: number; expiring_30_count: number; expired_value: number };
  debt_total: number | null;
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const money = (v: unknown) => Math.round(num(v) * 100) / 100;

export type Freshness = "live" | "late" | "stale";

export interface OwnerBranchCard {
  branch_code: string;
  branch_name: string;
  updated_at: string | null;
  minutesAgo: number | null;
  freshness: Freshness;
  isToday: boolean;
  summary: BranchSummary | null;
}

export interface OwnerOverview {
  branches: OwnerBranchCard[];
  totals: { net: number; count: number; returns: number; openShifts: number; cashDifference: number; lowCount: number; expiring30: number; debt: number; reporting: number };
}

/** live < 15 min, late < 2 h, stale after (or never). */
export function freshnessOf(minutesAgo: number | null): Freshness {
  if (minutesAgo === null || !Number.isFinite(minutesAgo)) return "stale";
  if (minutesAgo < 15) return "live";
  if (minutesAgo < 120) return "late";
  return "stale";
}

function asSummary(raw: unknown): BranchSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as any;
  if (typeof s.day !== "string") return null;
  return {
    v: num(s.v) || SUMMARY_VERSION,
    day: s.day,
    generated_at: s.generated_at ?? null,
    last_sale_at: s.last_sale_at ?? null,
    sales: { gross: num(s.sales?.gross), returns: num(s.sales?.returns), net: num(s.sales?.net), count: num(s.sales?.count), avg: num(s.sales?.avg) },
    week: (Array.isArray(s.week) ? s.week : []).filter((w: any) => w && typeof w.day === "string").map((w: any) => ({ day: w.day, net: num(w.net), count: num(w.count) })),
    shifts: { open: num(s.shifts?.open), closed_today: num(s.shifts?.closed_today), cash_difference: num(s.shifts?.cash_difference) },
    stock: {
      low_count: num(s.stock?.low_count),
      value_cost: num(s.stock?.value_cost),
      expiring_30_value: num(s.stock?.expiring_30_value),
      expiring_30_count: num(s.stock?.expiring_30_count),
      expired_value: num(s.stock?.expired_value),
    },
    debt_total: s.debt_total === null || s.debt_total === undefined ? null : num(s.debt_total),
  };
}

/**
 * Server rows → cards + totals. A branch whose summary is from another day reported nothing today yet:
 * its "today" figures are NOT added to the totals (yesterday's sales never look like today's).
 */
export function ownerOverview(rows: unknown, nowMs: number, todayKey: string): OwnerOverview {
  const branches: OwnerBranchCard[] = (Array.isArray(rows) ? rows : [])
    .filter((r: any) => r && r.branch_code && !isOwnerBranchCode(r.branch_code))
    .map((r: any) => {
      const t = Date.parse(String(r.updated_at ?? ""));
      const minutesAgo = Number.isFinite(t) ? Math.max(0, Math.round((nowMs - t) / 60000)) : null;
      const summary = asSummary(r.summary);
      return {
        branch_code: String(r.branch_code),
        branch_name: String(r.branch_name || r.branch_code),
        updated_at: Number.isFinite(t) ? new Date(t).toISOString() : null,
        minutesAgo,
        freshness: freshnessOf(minutesAgo),
        isToday: Boolean(summary && summary.day === todayKey),
        summary,
      };
    })
    .sort((a, b) => a.branch_name.localeCompare(b.branch_name, "ar"));
  const totals = { net: 0, count: 0, returns: 0, openShifts: 0, cashDifference: 0, lowCount: 0, expiring30: 0, debt: 0, reporting: 0 };
  for (const b of branches) {
    const s = b.summary;
    if (!s) continue;
    totals.lowCount += s.stock.low_count;
    totals.expiring30 += s.stock.expiring_30_value;
    totals.debt += s.debt_total ?? 0;
    totals.openShifts += s.shifts.open;
    if (!b.isToday) continue;
    totals.reporting++;
    totals.net += s.sales.net;
    totals.count += s.sales.count;
    totals.returns += s.sales.returns;
    totals.cashDifference += s.shifts.cash_difference;
  }
  for (const k of Object.keys(totals) as Array<keyof typeof totals>) if (k !== "reporting" && k !== "count" && k !== "lowCount" && k !== "openShifts") totals[k] = money(totals[k]);
  return { branches, totals };
}

// ----------------------------------------------------------------------------
// Display helpers (Arabic) — shared by the /owner page and the online owner app
// ----------------------------------------------------------------------------

/** "1٬250 ج.م" (rounded to the pound). */
export function formatMoneyAr(n: unknown): string {
  return `${Math.round(num(n)).toLocaleString("ar-EG")} ج.م`;
}

/** "دلوقتي" / "من 5 دقيقة" / "من 3 ساعة" / "من 2 يوم" / "مفيش تحديث". */
export function formatAgoAr(m: number | null): string {
  if (m === null || !Number.isFinite(m)) return "مفيش تحديث";
  if (m < 1) return "دلوقتي";
  if (m < 60) return `من ${m.toLocaleString("ar-EG")} دقيقة`;
  if (m < 1440) return `من ${Math.round(m / 60).toLocaleString("ar-EG")} ساعة`;
  return `من ${Math.round(m / 1440).toLocaleString("ar-EG")} يوم`;
}

/** The device's local day "YYYY-MM-DD" (same rule as expiry.localDateKey). */
export function localTodayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ----------------------------------------------------------------------------
// Transfers between branches (read-only view). Must agree with branch-transfers.ts — a test checks it.
// ----------------------------------------------------------------------------

export const OWNER_TRANSFER_STATUS_LABELS: Record<string, string> = {
  requested: "مطلوب",
  approved: "اتوافق عليه",
  shipped: "اتشحن",
  received: "اتاستلم",
  rejected: "مرفوض",
  cancelled: "اتلغى",
};

export interface OwnerTransferRow {
  id: string;
  from_branch_name?: string | null;
  to_branch_name?: string | null;
  from_branch?: string | null;
  to_branch?: string | null;
  status: string;
  items?: Array<{ product_id?: unknown; quantity?: unknown }> | null;
  shipped_items?: Array<{ product_id?: unknown; quantity?: unknown }> | null;
  updated_at?: string | null;
}

export function isOpenTransferView(t: { status?: unknown } | null | undefined): boolean {
  return Boolean(t) && ["requested", "approved", "shipped"].includes(String(t!.status));
}

/** Lines (distinct products once shipped) and packs — same numbers as branch-transfers.transferSummary. */
export function transferLinesView(t: OwnerTransferRow | null | undefined): { lines: number; packs: number } {
  if (!t) return { lines: 0, packs: 0 };
  const round = (v: number) => Math.round(v * 1e6) / 1e6;
  const shipped = ["shipped", "received"].includes(String(t.status)) && Array.isArray(t.shipped_items) ? t.shipped_items : null;
  if (shipped) return { lines: new Set(shipped.map((l) => l.product_id)).size, packs: round(shipped.reduce((a, l) => a + num(l.quantity), 0)) };
  const items = Array.isArray(t.items) ? t.items : [];
  return { lines: items.length, packs: round(items.reduce((a, l) => a + num(l.quantity), 0)) };
}
