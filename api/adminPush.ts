import { supabase } from "@/lib/supabase";

// Admin → Send Notification: a one-off push to every phone with
// notifications on, or only to the admin's own phones (a test). The database
// checks who's asking and does the sending (20261225123249_admin_push).

/** Where a tap on the push lands (PushTapRouter). */
export type PushScreen = "home" | "price_watch" | "discover" | "meal_planner";

/** The database's own limits, checked there too. */
export const PUSH_TITLE_MAX = 65;
export const PUSH_BODY_MAX = 200;

export type PushDraft = { title: string; body: string; screen: PushScreen };

export type PushAudience = { people: number; phones: number; ownPhones: number };

export type SentPush = { id: string; title: string; body: string; phones: number; sentAt: string };

/** The same message already went to everyone in the last 24 hours. */
export class PushAlreadySentError extends Error {}
/** Nobody to send to: for a test, this account has no phone with notifications on. */
export class NoPushPhonesError extends Error {}

export async function getPushAudience(): Promise<PushAudience> {
  const { data, error } = await supabase.rpc("admin_push_audience").single();
  if (error) throw error;
  return { people: data.people, phones: data.phones, ownPhones: data.own_phones };
}

/** Returns how many phones it was sent to. */
export async function sendAdminPush(draft: PushDraft, everyone: boolean): Promise<number> {
  const { data, error } = await supabase.rpc("admin_send_push", {
    p_title: draft.title,
    p_body: draft.body,
    p_screen: draft.screen,
    p_everyone: everyone,
  });
  if (error?.hint === "already_sent") throw new PushAlreadySentError();
  if (error?.hint === "no_phones") throw new NoPushPhonesError();
  if (error) throw error;
  return data;
}

/** The latest pushes sent to everyone, newest first. */
export async function getSentPushes(): Promise<SentPush[]> {
  const { data, error } = await supabase
    .from("admin_pushes")
    .select("id, title, body, phones, sent_at")
    .order("sent_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return data.map((row) => ({ id: row.id, title: row.title, body: row.body, phones: row.phones, sentAt: row.sent_at }));
}
