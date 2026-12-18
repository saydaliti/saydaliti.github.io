// صيدليتي — برنامج صاحب الصيدلية: calls to the Edge Function `owner` (read-only). The token goes in a header,
// never in the URL. A 401 means the phone was unlinked from the pharmacy program: the session is cleared.
import { FUNCTIONS_URL, TOKEN_HEADER } from "./config";
import { clearSession, loadSession } from "./store";

export class OwnerApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string | null) {
    super(message);
  }
}

let onUnlinked: (() => void) | null = null;
export function setUnlinkedHandler(fn: () => void): void {
  onUnlinked = fn;
}

export async function callOwner<T = any>(action: string, body: Record<string, unknown> = {}, opts: { token?: string | null } = {}): Promise<T> {
  const token = opts.token === undefined ? loadSession()?.token ?? null : opts.token;
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers[TOKEN_HEADER] = token;
  let res: Response;
  try {
    res = await fetch(`${FUNCTIONS_URL}/owner`, { method: "POST", headers, body: JSON.stringify({ ...body, action }), cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
  } catch {
    throw new OwnerApiError("مفيش إنترنت أو السيرفر مش بيرد — جرّب تاني.", 0, "NETWORK");
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    // not JSON
  }
  if (!res.ok) {
    const code = data && typeof data.code === "string" ? data.code : null;
    if (res.status === 401 && code === "OWNER_TOKEN" && action !== "claim") {
      clearSession();
      onUnlinked?.();
    }
    throw new OwnerApiError(data && typeof data.error === "string" ? data.error : `خطأ من السيرفر (${res.status}).`, res.status, code);
  }
  return data as T;
}
