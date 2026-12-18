// صيدليتي — برنامج صاحب الصيدلية: البحث عن صنف في أرصدة كل الفروع (بالاسم أو المادة الفعالة أو الباركود).
import { callOwner } from "../api";
import { formatMoneyAr } from "../shared/owner-view";
import { clear, errorText, fmtDateTime, fmtNum, h } from "../ui";

interface StockRow {
  branch_code: string;
  branch_name: string | null;
  product_id: string;
  barcode: string | null;
  product_name: string | null;
  active_ingredient: string | null;
  quantity: number | null;
  price: number | null;
  expiry_date: string | null;
  updated_at: string | null;
}

/** Rows → one entry per product name (+ barcode), each with its branches. */
export function groupStock(rows: StockRow[]): Array<{ key: string; name: string; ingredient: string | null; barcode: string | null; total: number; branches: StockRow[] }> {
  const map = new Map<string, { key: string; name: string; ingredient: string | null; barcode: string | null; total: number; branches: StockRow[] }>();
  for (const r of rows) {
    const name = String(r.product_name || "صنف");
    const key = `${name}\u0000${r.barcode || ""}`;
    let g = map.get(key);
    if (!g) map.set(key, (g = { key, name, ingredient: r.active_ingredient ?? null, barcode: r.barcode ?? null, total: 0, branches: [] }));
    g.total += Number(r.quantity) || 0;
    g.branches.push(r);
  }
  return [...map.values()];
}

export function renderStock(root: HTMLElement): void {
  clear(root);
  const input = h("input", { type: "search", id: "stock-q", placeholder: "اسم الصنف أو المادة الفعالة أو الباركود", maxlength: 60, enterkeyhint: "search" });
  const out = h("div", { class: "list" });
  const btn = h("button", { class: "btn primary", type: "submit" }, "بحث");
  const form = h(
    "form",
    {
      class: "card",
      onsubmit: async (e: Event) => {
        e.preventDefault();
        const q = input.value.trim();
        if (q.length < 2) {
          clear(out);
          out.append(h("p", { class: "muted small" }, "اكتب حرفين على الأقل."));
          return;
        }
        btn.disabled = true;
        clear(out);
        out.append(h("p", { class: "muted small" }, "بيدوّر…"));
        try {
          const res = await callOwner<{ rows: StockRow[]; limited?: boolean }>("stock", { q });
          clear(out);
          const groups = groupStock(Array.isArray(res?.rows) ? res.rows : []);
          if (!groups.length) out.append(h("p", { class: "muted small" }, "مفيش صنف بالاسم ده في أرصدة الفروع."));
          for (const g of groups) {
            const list = h("ul", { class: "plain" });
            for (const b of g.branches) {
              list.append(
                h(
                  "li",
                  { class: "row between small" },
                  h("span", {}, b.branch_name || b.branch_code),
                  h("span", {}, `${fmtNum(b.quantity)} — ${b.price === null ? "—" : formatMoneyAr(b.price)}${b.expiry_date ? ` — صلاحية ${b.expiry_date}` : ""}`)
                )
              );
            }
            const newest = g.branches.map((b) => b.updated_at || "").sort().pop() || null;
            out.append(
              h(
                "div",
                { class: "item" },
                h("div", { class: "row between" }, h("b", {}, g.name), h("span", { class: "pill" }, `الإجمالي ${fmtNum(g.total)}`)),
                g.ingredient ? h("div", { class: "small muted" }, g.ingredient) : null,
                list,
                h("div", { class: "small muted" }, `آخر تحديث للأرصدة: ${fmtDateTime(newest)}`)
              )
            );
          }
          if (res?.limited) out.append(h("p", { class: "muted small" }, "ظهر أول 100 نتيجة بس — وضّح البحث أكتر."));
        } catch (ex) {
          clear(out);
          out.append(h("p", { class: "error" }, errorText(ex)));
        } finally {
          btn.disabled = false;
        }
      },
    },
    h("h2", {}, "أرصدة الفروع"),
    h("div", { class: "row nowrap" }, input, btn),
    h("p", { class: "muted small" }, "الأرصدة بتتحدث مع المزامنة السحابية لكل فرع.")
  );
  root.append(form, out);
  input.focus();
}
