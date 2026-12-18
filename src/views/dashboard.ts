// صيدليتي — برنامج صاحب الصيدلية: كل الفروع في شاشة واحدة (نفس أرقام صفحة «متابعة الفروع» في البرنامج).
import { callOwner } from "../api";
import {
  OWNER_TRANSFER_STATUS_LABELS,
  formatAgoAr,
  formatMoneyAr,
  isOpenTransferView,
  localTodayKey,
  ownerOverview,
  transferLinesView,
  type OwnerBranchCard,
  type OwnerTransferRow,
} from "../shared/owner-view";
import { clear, errorText, fmtNum, h } from "../ui";

const money = formatMoneyAr;

function stat(label: string, value: string, hint?: string, tone?: "warn" | "bad"): HTMLElement {
  return h("div", { class: `stat ${tone ?? ""}` }, h("span", { class: "small" }, label), h("b", {}, value), hint ? h("small", { class: "muted" }, hint) : null);
}

function mini(label: string, value: string): HTMLElement {
  return h("div", { class: "mini" }, h("small", { class: "muted" }, label), h("b", {}, value));
}

function weekBars(b: OwnerBranchCard): HTMLElement {
  const week = b.summary?.week ?? [];
  const max = Math.max(1, ...week.map((w) => Math.max(0, w.net)));
  const box = h("div", { class: "bars", "aria-label": "مبيعات آخر 7 أيام" });
  for (const w of week) {
    const bar = h("div", { class: "bar", title: `${w.day}: ${money(w.net)} (${fmtNum(w.count)} فاتورة)` });
    bar.style.height = `${Math.max(2, (Math.max(0, w.net) / max) * 100)}%`;
    box.append(h("div", { class: "bar-slot" }, bar));
  }
  return box;
}

function branchCard(b: OwnerBranchCard): HTMLElement {
  const s = b.summary;
  const today = b.isToday;
  const head = h(
    "div",
    { class: "row between" },
    h("div", {}, h("b", {}, b.branch_name), h("div", { class: "small muted" }, h("span", { class: `dot ${b.freshness}` }), ` آخر تحديث ${formatAgoAr(b.minutesAgo)}`)),
    !today ? h("span", { class: "pill bad" }, "مابلّغش النهارده") : null
  );
  if (!s) return h("div", { class: `card branch ${b.freshness}` }, head, h("p", { class: "muted small" }, "الملخص مش مقروء — حدّث البرنامج في الفرع ده."));
  const cash = h("span", { class: today && Math.abs(s.shifts.cash_difference) >= 1 ? "error" : "" }, `فرق الخزنة: ${today ? money(s.shifts.cash_difference) : "—"}`);
  return h(
    "div",
    { class: `card branch ${b.freshness}` },
    head,
    h("div", { class: "minis" }, mini("صافي المبيعات", today ? money(s.sales.net) : "—"), mini("فواتير", today ? fmtNum(s.sales.count) : "—"), mini("متوسط الفاتورة", today ? money(s.sales.avg) : "—")),
    weekBars(b),
    h(
      "div",
      { class: "facts2 small" },
      h("span", {}, `مرتجعات: ${today ? money(s.sales.returns) : "—"}`),
      h("span", {}, `شيفتات مفتوحة: ${fmtNum(s.shifts.open)}`),
      cash,
      h("span", {}, `نواقص: ${fmtNum(s.stock.low_count)}`),
      h("span", {}, `صلاحية 30 يوم: ${money(s.stock.expiring_30_value)}`),
      h("span", {}, `منتهي: ${money(s.stock.expired_value)}`),
      h("span", {}, `قيمة المخزون: ${money(s.stock.value_cost)}`),
      h("span", {}, `الآجل: ${s.debt_total === null ? "—" : money(s.debt_total)}`)
    )
  );
}

function transfersCard(rows: OwnerTransferRow[] | null, error: string | null): HTMLElement {
  const card = h("div", { class: "card" }, h("h3", {}, "التحويلات المفتوحة بين الفروع"));
  if (error) {
    card.append(h("p", { class: "error small" }, error));
    return card;
  }
  const open = (rows ?? []).filter(isOpenTransferView);
  if (!open.length) {
    card.append(h("p", { class: "muted small" }, "مفيش تحويلات مفتوحة."));
    return card;
  }
  const list = h("ul", { class: "plain" });
  for (const t of open.slice(0, 20)) {
    const s = transferLinesView(t);
    list.append(
      h(
        "li",
        { class: "row between" },
        h("span", { class: "small" }, `من ${t.from_branch_name || t.from_branch || "—"} إلى ${t.to_branch_name || t.to_branch || "—"} — ${fmtNum(s.lines)} صنف`),
        h("span", { class: "pill" }, OWNER_TRANSFER_STATUS_LABELS[t.status] ?? t.status)
      )
    );
  }
  card.append(list);
  return card;
}

/** Loads and draws the dashboard into root. Returns false when loading failed. */
export async function renderDashboard(root: HTMLElement): Promise<boolean> {
  const [sum, tr] = await Promise.allSettled([callOwner<{ rows: unknown[] }>("summary"), callOwner<{ rows: OwnerTransferRow[] }>("transfers", { limit: 100 })]);
  clear(root);
  if (sum.status === "rejected") {
    root.append(h("div", { class: "card" }, h("p", { class: "error" }, errorText(sum.reason))));
    return false;
  }
  const ov = ownerOverview(sum.value?.rows ?? [], Date.now(), localTodayKey());
  if (!ov.branches.length) {
    root.append(h("div", { class: "card" }, h("p", { class: "muted" }, "لسه مفيش فرع رفع ملخص. الملخص بيتبعت مع المزامنة السحابية من الجهاز الرئيسي لكل فرع (كل 5 دقايق).")));
    return true;
  }
  const t = ov.totals;
  root.append(
    h(
      "div",
      { class: "stats" },
      stat("مبيعات النهارده (صافي)", money(t.net), `${fmtNum(t.count)} فاتورة — ${fmtNum(t.reporting)} من ${fmtNum(ov.branches.length)} فرع بلّغوا`),
      stat("شيفتات مفتوحة", fmtNum(t.openShifts), `فرق الخزنة: ${money(t.cashDifference)}`, Math.abs(t.cashDifference) >= 1 ? "warn" : undefined),
      stat("أصناف ناقصة", fmtNum(t.lowCount), "في كل الفروع", t.lowCount ? "warn" : undefined),
      stat("صلاحية خلال 30 يوم", money(t.expiring30), "بسعر الشراء", t.expiring30 ? "bad" : undefined)
    ),
    ...ov.branches.map(branchCard),
    transfersCard(tr.status === "fulfilled" ? tr.value?.rows ?? [] : null, tr.status === "rejected" ? errorText(tr.reason) : null)
  );
  return true;
}
