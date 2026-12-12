import { router } from "expo-router";
import { isOfficialUser } from "./official";

// Where tapping an author goes (a meal's "Created by", a post's author):
// no poster = an official AnoUlam meal -> the official profile; the official
// account (its own posts) -> that profile's posts; yourself -> your own
// profile; anyone else -> their profile.
export function openProfile(userId: string | null | undefined, meId: string | null) {
  if (!userId) return router.push("/profile/anoulam");
  if (isOfficialUser(userId)) return router.push({ pathname: "/profile/anoulam", params: { tab: "posts" } });
  if (userId === meId) return router.push("/profile");
  router.push({ pathname: "/profile/[userId]", params: { userId } });
}
