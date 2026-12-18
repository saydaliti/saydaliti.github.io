// صيدليتي — برنامج صاحب الصيدلية: what the phone keeps. Only the token (read-only, revocable from the pharmacy
// program) and the names to show. This origin (owner.saydaliti.site) holds this app only.
const KEY = "saydaliti_owner_v1";

export interface OwnerSession {
  token: string;
  deviceId: string;
  label: string;
  pharmacyName: string | null;
}

export function loadSession(): OwnerSession | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && typeof raw.token === "string" && /^sown1_[A-Za-z0-9_-]{43}$/.test(raw.token)) {
      return { token: raw.token, deviceId: String(raw.deviceId || ""), label: String(raw.label || ""), pharmacyName: raw.pharmacyName ? String(raw.pharmacyName) : null };
    }
  } catch {
    // unreadable: link again
  }
  return null;
}

export function saveSession(s: OwnerSession): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}
