import { invokeEdgeFunction, supabase } from "@/lib/supabase";

// Scan your ref: the photo is read by the scan-ref edge function (it holds
// the OpenAI key), and scans are counted by the database
// (20261227132844_ref_scans.sql).

export type RefScanTier = "free" | "tryout" | "pro";

export type RefScanAllowance = {
  /** What the database has them on: tryout is earned Pro or the free trial. */
  tier: RefScanTier;
  max: number;
  left: number;
  /** Pro only: also capped by the day. */
  leftToday: number | null;
};

/** Why a scan was refused: none left, Pro's day used up, too many tries
 *  today, or the whole app's day used up. */
export type RefScanDenied = "limit" | "day_limit" | "tries" | "busy";

export type RefPhotoItem = {
  /** Empty: it saw food there but can't tell what. */
  name: string;
  /** What it saw and where ("Blue can, middle shelf"). */
  seen?: string;
  sure: boolean;
  /** Catalog names (canonical_name) it counts as; empty: not in our catalog. */
  catalog: string[];
};

/** The signed-in user's scans; null when they have no account row yet. */
export async function getRefScanAllowance(): Promise<RefScanAllowance | null> {
  const { data, error } = await supabase.rpc("my_ref_scans");
  if (error) throw error;
  const row = data[0];
  return row ? { tier: row.tier as RefScanTier, max: row.max_scans, left: row.scans_left, leftToday: row.left_today } : null;
}

// The function gives OpenAI 40 seconds; the rest is the upload.
const READ_TIMEOUT_MS = 75_000;

/** Reads a photo (JPEG, base64). Uses up one scan when food was found. */
export async function readRefPhoto(image: string): Promise<{ items: RefPhotoItem[] } | { denied: RefScanDenied }> {
  return invokeEdgeFunction("scan-ref", { image }, { timeout: READ_TIMEOUT_MS });
}
