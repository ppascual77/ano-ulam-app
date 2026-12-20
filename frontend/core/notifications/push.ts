import { Platform } from "react-native";
import Constants from "expo-constants";
import { track } from "@/frontend/core/analytics/analytics";
import { registerPushToken, unregisterPushToken } from "@/api/push";

// Push notifications (for now: "Your recipe is live", sent by the database
// when an admin approves a user's recipe). The phone's side: the permission,
// this install's Expo push token, and saving it to the account.

/** "granted": banners and sound. "quiet": iOS's provisional mode, turned on
 *  at sign-in with no prompt: pushes land silently in Notification Center
 *  (the user can Keep or Turn off there), and "Notify me" / Settings upgrade
 *  it to banners with iOS's prompt. "unavailable": this build has no
 *  notifications module (a dev build made before expo-notifications was
 *  added): everything here is a no-op and the notification UI hides,
 *  instead of the app crashing on launch. */
export type PushPermission = "granted" | "quiet" | "denied" | "undetermined" | "unavailable";

/** Pushes reach this phone (with banners or quietly): a token worth saving. */
export const canReceivePush = (p: PushPermission | null) => p === "granted" || p === "quiet";

type NotificationsModule = typeof import("expo-notifications");

// Loaded optionally: importing expo-notifications throws ("Cannot find
// native module 'ExpoPushTokenManager'") on a build without it.
const Notifications: NotificationsModule | null = (() => {
  try {
    return require("expo-notifications") as NotificationsModule;
  } catch {
    return null;
  }
})();

// Notifications the app already shows itself while it's open (a cook timer
// ringing in the cook mode it belongs to: it has its own banner and chime).
// Set by the code that shows them (useCookTimers).
let shownInApp: (data: Record<string, unknown>) => boolean = () => false;
export function setShownInApp(test: (data: Record<string, unknown>) => boolean) {
  shownInApp = test;
}

// Shown as a banner even while the app is open (the reward celebration plays
// on the next foreground either way), unless the app is showing it itself.
Notifications?.setNotificationHandler({
  handleNotification: async (notification) => {
    const show = !shownInApp(notification.request.content.data ?? {});
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
  },
});

// Android: pushes need a notification channel, and on Android 13+ the
// permission prompt only appears once one exists. The database sends every
// push with channelId "default" (send_expo_push), so this is the channel
// people see in the app's notification settings.
let channelReady = false;
async function ensureAndroidChannel() {
  if (Platform.OS !== "android" || !Notifications || channelReady) return;
  try {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Notifications",
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: "#09773E",
    });
    channelReady = true;
  } catch (err) {
    if (__DEV__) console.warn("[push] creating the Android channel failed:", err);
  }
}

// Cook mode's timers ring on their own channel, at high importance so they
// show over whatever is on screen (people can turn them down separately in
// Android's settings without losing the other notifications).
// No `sound` key: that's the phone's default notification sound. ("default"
// is read as a sound file named default, which doesn't exist, and Android
// then makes the channel silent.) A channel's sound can't change once it's
// on a phone, so the earlier "timers" channel, made with "default", is
// replaced by this one and removed.
const TIMER_CHANNEL = "cook-timers";
const OLD_TIMER_CHANNEL = "timers";
// The doneness check ("Check the pork") is a buzz without a sound: its own
// channel, since Android sets sound per channel.
const CHECK_CHANNEL = "timer-checks";
let timerChannelReady = false;
async function ensureTimerChannel() {
  if (Platform.OS !== "android" || !Notifications || timerChannelReady) return;
  try {
    await Notifications.setNotificationChannelAsync(TIMER_CHANNEL, {
      name: "Cooking timers",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: "#E36B17",
    });
    await Notifications.deleteNotificationChannelAsync(OLD_TIMER_CHANNEL).catch(() => {});
    await Notifications.setNotificationChannelAsync(CHECK_CHANNEL, {
      name: "Cooking timer checks",
      importance: Notifications.AndroidImportance.HIGH,
      sound: null,
      vibrationPattern: [0, 200],
      lightColor: "#286046",
    });
    timerChannelReady = true;
  } catch (err) {
    if (__DEV__) console.warn("[push] creating the timers channel failed:", err);
  }
}

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

function toPermission(settings: Awaited<ReturnType<NotificationsModule["getPermissionsAsync"]>>): PushPermission {
  const ios = settings.ios?.status;
  if (ios === Notifications?.IosAuthorizationStatus.PROVISIONAL) return "quiet";
  if (settings.granted) return "granted";
  // Still askable: never decided, or (Android) not refused for good.
  if (ios === Notifications?.IosAuthorizationStatus.NOT_DETERMINED || (ios == null && settings.canAskAgain)) return "undetermined";
  return "denied";
}

export async function getPushPermission(): Promise<PushPermission> {
  if (!Notifications) return "unavailable";
  return toPermission(await Notifications.getPermissionsAsync());
}

// This install's token, or null where there isn't one (no module or
// projectId, a simulator without push, or no network).
async function currentToken(): Promise<string | null> {
  if (!Notifications || !projectId) {
    if (__DEV__) console.warn("[push] no token:", !Notifications ? "no notifications module in this build" : "no EAS projectId");
    return null;
  }
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (err) {
    if (__DEV__) console.warn("[push] getExpoPushTokenAsync failed:", err);
    return null;
  }
}

async function saveToken() {
  const token = await currentToken();
  if (!token) return;
  try {
    await registerPushToken(token, Platform.OS === "ios" ? "ios" : "android");
    if (__DEV__) console.log("[push] token saved:", token.slice(0, 22) + "…");
  } catch (err) {
    if (__DEV__) console.warn("[push] saving the token failed:", err);
    throw err;
  }
}

/** Banners and sound: iOS's prompt (from undecided or quiet; iOS shows it
 *  once), then saves this phone's token. True when banners are allowed. */
export async function enablePush(source: "recipe_submitted" | "settings" | "android_prompt"): Promise<boolean> {
  if (!Notifications) return false;
  await ensureAndroidChannel();
  let permission = await getPushPermission();
  if (permission === "undetermined" || permission === "quiet") {
    permission = toPermission(
      await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } }),
    );
  }
  if (__DEV__) console.log("[push] permission:", permission);
  if (permission === "granted" || permission === "denied") track("push_permission", { state: permission, source });
  if (canReceivePush(permission)) await saveToken();
  return permission === "granted";
}

/** Signed in: on by default. Undecided → quiet notifications (no prompt);
 *  already receiving → re-saves the token (it can change, and it moves to
 *  whoever is signed in now). Never shows a prompt. */
export async function syncPushToken() {
  if (!Notifications) return;
  await ensureAndroidChannel();
  let permission = await getPushPermission();
  if (permission === "undetermined" && Platform.OS === "ios") {
    permission = toPermission(
      await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: true, allowSound: true, allowProvisional: true },
      }),
    );
    if (__DEV__) console.log("[push] quiet by default:", permission);
    if (permission === "quiet") track("push_permission", { state: "quiet", source: "sign_in" });
  }
  if (canReceivePush(permission)) await saveToken();
}

/** Before a cook timer is scheduled: banners and sound, asking once (iOS's
 *  prompt, or Android 13+'s) when undecided or quiet. Local notifications
 *  only: no token is saved. True when the timer can ring on the lock screen. */
export async function allowTimerAlerts(): Promise<boolean> {
  if (!Notifications) return false;
  await ensureTimerChannel();
  let permission = await getPushPermission();
  if (permission === "undetermined" || permission === "quiet") {
    permission = toPermission(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } }));
    if (permission === "granted" || permission === "denied") track("push_permission", { state: permission, source: "cook_timer" });
  }
  return permission === "granted";
}

/** A cook timer's "time's up", `seconds` from now. Returns its id (to
 *  cancel it on pause or stop), or null when it couldn't be scheduled. */
export async function scheduleTimerAlert(alert: {
  title: string;
  body: string;
  seconds: number;
  data: Record<string, unknown>;
  /** No sound, just a buzz (the doneness check). */
  quiet?: boolean;
}): Promise<string | null> {
  if (!Notifications) return null;
  try {
    await ensureTimerChannel();
    return await Notifications.scheduleNotificationAsync({
      content: { title: alert.title, body: alert.body, data: alert.data, sound: alert.quiet ? false : "default" },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(alert.seconds)),
        channelId: alert.quiet ? CHECK_CHANNEL : TIMER_CHANNEL,
      },
    });
  } catch (err) {
    if (__DEV__) console.warn("[push] scheduling a timer failed:", err);
    return null;
  }
}

export function cancelTimerAlert(id: string) {
  void Notifications?.cancelScheduledNotificationAsync(id).catch(() => {});
}

/** Before logging out: this phone stops getting the account's pushes. */
export async function forgetPushToken() {
  try {
    if (!canReceivePush(await getPushPermission())) return;
    const token = await currentToken();
    if (token) await unregisterPushToken(token);
  } catch {
    // Logging out must never fail on this.
  }
}

/** Whether the app was opened by tapping a notification (the launch intro
 *  steps aside then, so the tap lands straight where it points). Only reads:
 *  listenForPushTaps still hands that tap over. */
export async function openedFromPushTap(): Promise<boolean> {
  if (!Notifications) return false;
  try {
    const response = await Notifications.getLastNotificationResponseAsync();
    return !!response && response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER;
  } catch {
    return false;
  }
}

/** A tapped push's data, from the moment of the tap or from the tap that
 *  opened the app (cold start, handed over once). Returns the unsubscribe. */
export function listenForPushTaps(onTap: (data: Record<string, unknown>) => void): () => void {
  if (!Notifications) return () => {};
  const N = Notifications;
  const sub = N.addNotificationResponseReceivedListener((response) => {
    if (response.actionIdentifier === N.DEFAULT_ACTION_IDENTIFIER) onTap(response.notification.request.content.data ?? {});
  });
  N.getLastNotificationResponseAsync()
    .then((response) => {
      if (!response || response.actionIdentifier !== N.DEFAULT_ACTION_IDENTIFIER) return;
      onTap(response.notification.request.content.data ?? {});
      return N.clearLastNotificationResponseAsync();
    })
    .catch(() => {});
  return () => sub.remove();
}
