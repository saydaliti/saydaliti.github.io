// صيدليتي — برنامج صاحب الصيدلية: reading the pairing code (pure — tested under Node).
// The QR holds https://owner.saydaliti.site/#pair=CODE. The code sits in the #hash, so GitHub never receives it;
// the app removes it from the address bar right after reading it.
export const PAIR_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const PAIR_CODE_LENGTH = 12;

/** Typed or scanned text → the 12-letter code, or null. Spaces, dashes and lower case are fine. */
export function normalizePairCode(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 64) return null;
  const s = input.toUpperCase().replace(/[\s-]+/g, "");
  if (s.length !== PAIR_CODE_LENGTH) return null;
  for (const ch of s) if (!PAIR_CODE_ALPHABET.includes(ch)) return null;
  return s;
}

/** "#pair=ABCD…" (also "#pair=ABCD-EFGH-JKMN", "#/pair=…") → the code, or null. */
export function pairCodeFromHash(hash: unknown): string | null {
  const m = /(?:^|[#&/])pair=([^&]*)/.exec(String(hash ?? ""));
  if (!m) return null;
  let v = m[1];
  try {
    v = decodeURIComponent(v);
  } catch {
    return null;
  }
  return normalizePairCode(v);
}

/** "ABCD-EFGH-JKMN" */
export function formatPairCode(code: string): string {
  return String(code ?? "").replace(/(.{4})(?=.)/g, "$1-");
}
