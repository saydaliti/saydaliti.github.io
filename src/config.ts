// صيدليتي — برنامج صاحب الصيدلية: public settings only. NO secret lives here: the phone gets its own token when
// it is linked (QR from the pharmacy program), and the Edge Function `owner` gives that token read access only.
export const SUPABASE_URL = "https://jdyjgwotsayajmvnrqip.supabase.co";
export const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`;
export const APP_VERSION = "1.0.0";
/** The dashboard refreshes this often while the app is on screen (branches upload every 5 minutes). */
export const REFRESH_MS = 2 * 60_000;
export const TOKEN_HEADER = "x-saydaliti-owner";
