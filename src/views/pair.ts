// صيدليتي — برنامج صاحب الصيدلية: شاشة الربط (أول مرة، أو بعد إلغاء الربط).
import { callOwner } from "../api";
import { formatPairCode, normalizePairCode } from "../pairing";
import { saveSession } from "../store";
import { clear, errorText, h, toast } from "../ui";

export async function claimCode(code: string, label: string): Promise<void> {
  const res = await callOwner<{ token: string; device: { id: string; label: string }; pharmacyName: string | null }>(
    "claim",
    { code, label },
    { token: null }
  );
  if (!res || typeof res.token !== "string") throw new Error("رد غير متوقع من السيرفر.");
  saveSession({ token: res.token, deviceId: res.device?.id ?? "", label: res.device?.label ?? label, pharmacyName: res.pharmacyName ?? null });
}

export function renderPair(root: HTMLElement, opts: { onLinked: () => void; presetCode?: string | null; error?: string | null }): void {
  clear(root);
  const codeInput = h("input", {
    id: "pair-code",
    dir: "ltr",
    inputmode: "text",
    autocomplete: "one-time-code",
    autocapitalize: "characters",
    spellcheck: "false",
    maxlength: 20,
    placeholder: "ABCD-EFGH-JKMN",
    value: opts.presetCode ? formatPairCode(opts.presetCode) : "",
  });
  const labelInput = h("input", { id: "pair-label", maxlength: 40, value: "موبايلي" });
  const err = h("p", { class: "error" }, opts.error ?? "");
  const btn = h("button", { class: "btn primary big", type: "submit" }, "ربط الموبايل");

  const hero = h(
    "div",
    { class: "hero" },
    h("img", { src: "./logo-hero.png", alt: "صيدليتي", width: 132, height: 132, decoding: "async" }),
    h("h1", {}, "ربط الموبايل بالصيدلية"),
    h("p", {}, "وجّه كاميرا الموبايل على الـ QR اللي في برنامج الصيدلية")
  );
  const form = h(
    "form",
    {
      class: "card narrow",
      onsubmit: async (e: Event) => {
        e.preventDefault();
        const code = normalizePairCode(codeInput.value);
        if (!code) {
          err.textContent = "الكود لازم يكون 12 حرف/رقم زي اللي ظاهر على شاشة برنامج الصيدلية.";
          return;
        }
        btn.disabled = true;
        btn.textContent = "بيتربط…";
        err.textContent = "";
        try {
          await claimCode(code, labelInput.value);
          toast("الموبايل اتربط بالصيدلية ✓", "ok");
          opts.onLinked();
        } catch (ex) {
          err.textContent = errorText(ex);
          btn.disabled = false;
          btn.textContent = "ربط الموبايل";
        }
      },
    },
    h("h2", {}, "أو اربطه بالكود"),
    h(
      "ol",
      { class: "steps" },
      h("li", {}, "في برنامج الصيدلية على الكمبيوتر: الإعدادات ← الأجهزة ← «موبايل صاحب الصيدلية» ← «ربط موبايل جديد»."),
      h("li", {}, "وجّه كاميرا الموبايل على الـ QR — هيفتح هنا ويتربط لوحده."),
      h("li", {}, "أو اكتب الكود اللي تحت الـ QR هنا.")
    ),
    h("label", { class: "field", for: "pair-code" }, h("span", { class: "label" }, "كود الربط"), codeInput),
    h("label", { class: "field", for: "pair-label" }, h("span", { class: "label" }, "اسم الموبايل (هيظهر في البرنامج)"), labelInput),
    err,
    btn,
    h("p", { class: "muted small" }, "الموبايل بيشوف بس — مبيبيعش ولا بيعدّل أي حاجة. ومدير الصيدلية يقدر يلغي ربطه في أي وقت.")
  );
  root.append(hero, form);
  if (!opts.presetCode) codeInput.focus();
}
