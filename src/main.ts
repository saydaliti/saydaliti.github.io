// صيدليتي — برنامج صاحب الصيدلية الأونلاين (PWA). Screens: ربط الموبايل، الفروع، أرصدة الأصناف.
// Read-only: the Edge Function `owner` serves only reads for the pharmacy this phone was linked to.
import "./styles.css";
import { callOwner, setUnlinkedHandler } from "./api";
import { APP_VERSION, REFRESH_MS } from "./config";
import { pairCodeFromHash } from "./pairing";
import { clearSession, loadSession } from "./store";
import { brandBlock, clear, confirmAction, errorText, h, toast } from "./ui";
import { installButton, reloadButton } from "./install";
import { claimCode, renderPair } from "./views/pair";
import { renderDashboard } from "./views/dashboard";
import { renderStock } from "./views/stock";

type Tab = "branches" | "stock";
const app = document.getElementById("app")!;
let tab: Tab = "branches";
let timer: number | undefined;
let loading = false;

function stopRefresh(): void {
  window.clearInterval(timer);
  timer = undefined;
}

function showPair(presetCode?: string | null, error?: string | null): void {
  stopRefresh();
  clear(app);
  const body = h("main", {});
  app.append(h("header", { class: "top" }, brandBlock("صيدليتي", "صاحب الصيدلية"), h("div", { class: "row nowrap" }, installButton(), reloadButton())), body);
  renderPair(body, { onLinked: showApp, presetCode, error });
}

async function refreshBranches(body: HTMLElement, stamp: HTMLElement): Promise<void> {
  if (loading) return;
  loading = true;
  stamp.textContent = "بيتحدث…";
  try {
    const ok = await renderDashboard(body);
    stamp.textContent = ok ? `اتحدث ${new Date().toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })}` : "مفيش تحديث";
  } finally {
    loading = false;
  }
}

function showApp(): void {
  const session = loadSession();
  if (!session) return showPair();
  stopRefresh();
  clear(app);
  const stamp = h("small", { class: "stamp" }, session.label || "للقراءة بس");
  const body = h("main", {});
  const tabLink = (id: Tab, label: string) =>
    h("a", { href: `#${id}`, class: tab === id ? "active" : "", onclick: (e: Event) => { e.preventDefault(); tab = id; showApp(); } }, label);
  const refreshBtn = h("button", { class: "btn small", onclick: () => void refreshBranches(body, stamp) }, "تحديث");
  app.append(
    h("header", { class: "top" }, brandBlock(session.pharmacyName || "صيدليتي", stamp), h("div", { class: "row nowrap" }, installButton(), tab === "branches" ? refreshBtn : null, reloadButton())),
    h("nav", { class: "tabs" }, tabLink("branches", "الفروع"), tabLink("stock", "أرصدة الأصناف")),
    body,
    h(
      "footer",
      { class: "small muted" },
      h("button", { class: "btn ghost small", onclick: () => void logout() }, "إلغاء ربط الموبايل ده"),
      h("div", {}, `v${APP_VERSION}`)
    )
  );
  if (tab === "stock") {
    renderStock(body);
    return;
  }
  body.append(h("div", { class: "card muted" }, "بيحمّل…"));
  void refreshBranches(body, stamp);
  timer = window.setInterval(() => {
    if (document.visibilityState === "visible") void refreshBranches(body, stamp);
  }, REFRESH_MS);
}

async function logout(): Promise<void> {
  if (!(await confirmAction("إلغاء ربط الموبايل؟", "الموبايل ده مش هيشوف الصيدلية تاني لحد ما تربطه بكود جديد من برنامج الصيدلية.", "إلغاء الربط", true))) return;
  try {
    await callOwner("logout");
  } catch {
    // unlinked locally anyway; the manager can also remove it from the pharmacy program
  }
  clearSession();
  toast("اتلغى ربط الموبايل.", "ok");
  showPair();
}

async function start(): Promise<void> {
  setUnlinkedHandler(() => showPair(null, "الموبايل ده اتلغى ربطه من برنامج الصيدلية. اربطه تاني بكود جديد."));
  const code = pairCodeFromHash(location.hash);
  if (location.hash.includes("pair=")) history.replaceState(null, "", location.pathname + location.search); // the code never stays in the address bar
  if (code) {
    if (loadSession() && !(await confirmAction("ربط بصيدلية تانية؟", "الموبايل ده مربوط بالفعل. تربطه بالكود الجديد بدل الربط الحالي؟", "ربط بالكود الجديد"))) return showApp();
    clear(app);
    app.append(h("header", { class: "top" }, brandBlock("صيدليتي", "صاحب الصيدلية")), h("main", {}, h("div", { class: "card narrow" }, h("p", {}, "بيربط الموبايل بالصيدلية…"))));
    try {
      await claimCode(code, "موبايلي");
      toast("الموبايل اتربط بالصيدلية ✓", "ok");
      return showApp();
    } catch (e) {
      return showPair(code, errorText(e));
    }
  }
  if (location.hash === "#stock") tab = "stock";
  showApp();
}

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => void navigator.serviceWorker.register("./sw.js").catch(() => undefined));
}
void start();
