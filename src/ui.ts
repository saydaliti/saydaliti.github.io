// صيدليتي — برنامج صاحب الصيدلية: tiny DOM helpers. Text always goes through textContent (never parsed as markup), so a
// branch name, a product name or a server message can never become markup. No inline style attributes either
// (the CSP forbids them): sizes are set through element.style.
type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, string | number | boolean | null | undefined | ((e: Event) => void)>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "style") throw new Error("use element.style (CSP)");
    if (typeof v === "function") el.addEventListener(k.replace(/^on/, "").toLowerCase(), v as EventListener);
    else if (k === "class") el.className = String(v);
    else if (k === "value" && "value" in el) (el as HTMLInputElement).value = String(v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  append(el, ...children);
  return el;
}

export function append(el: Element, ...children: Child[]): void {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** v1.31: the header's brand block — logo mark + name + a small second line (text or a live element). */
export function brandBlock(name: string, sub: Node | string): HTMLElement {
  return h(
    "div",
    { class: "brand" },
    h("img", { src: "./logo-mark.png", alt: "", width: 38, height: 38, decoding: "async" }),
    h("span", { class: "brand-text" }, h("span", { class: "brand-name" }, name), sub instanceof Node ? sub : h("small", {}, sub))
  );
}

let toastTimer: number | undefined;
export function toast(message: string, kind: "ok" | "error" | "info" = "info"): void {
  let box = document.getElementById("toast");
  if (!box) {
    box = h("div", { id: "toast", role: "status", "aria-live": "polite" });
    document.body.append(box);
  }
  box.textContent = message;
  box.className = `toast show ${kind}`;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => box && (box.className = "toast"), kind === "error" ? 7000 : 3500);
}

/** Yes / no dialog. Clicking outside does NOT confirm. */
export function confirmAction(title: string, message: string, label: string, danger = false): Promise<boolean> {
  return new Promise((resolve) => {
    const close = (v: boolean) => {
      overlay.remove();
      resolve(v);
    };
    const overlay: HTMLDivElement = h(
      "div",
      { class: "overlay", onclick: (e: Event) => e.target === overlay && close(false) },
      h(
        "div",
        { class: "dialog", role: "dialog", "aria-modal": "true" },
        h("h3", {}, title),
        h("p", {}, message),
        h("div", { class: "row end" }, h("button", { class: "btn ghost", onclick: () => close(false) }, "رجوع"), h("button", { class: `btn ${danger ? "danger" : "primary"}`, onclick: () => close(true) }, label))
      )
    );
    document.body.append(overlay);
  });
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(d);
}

export function fmtNum(n: unknown): string {
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString("ar-EG", { maximumFractionDigits: 2 }) : "—";
}

export function errorText(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message || "حصل خطأ.");
  return String(e || "حصل خطأ.");
}
