// Where AnoUlam is listed, for links people share. The App Store link only
// opens once the app is live (before that it shows "not available").
export const APP_STORE_ID = "6832169504";
export const APP_STORE_URL = `https://apps.apple.com/app/id${APP_STORE_ID}`;
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.anoulam.app";

// A meal's share link: its page on anoulam.app (rich preview with the meal's
// photo; opens the meal in the app when installed, else the store). The
// website's worker serves it (ano-ulam/worker/marketing-worker.js).
export const mealShareUrl = (mealId: string) => `https://anoulam.app/meal/${mealId}`;
