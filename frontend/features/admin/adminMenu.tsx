import { router } from "expo-router";
import { BellRing, ClipboardCheck, Carrot, Flag, Landmark, Sprout, User, Users, Utensils } from "lucide-react-native";
import type { DropdownItem } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";

// The admin menu, opened from the Profile tab's avatar in the bottom nav
// (it used to hang off Home's header avatar).
export function adminMenuItems(): DropdownItem[] {
  const icon = (Icon: typeof Users) => <Icon color={colors.ink.subtle} size={18} />;
  return [
    { label: "Manage Users", icon: icon(Users), onPress: () => router.push("/manage-users") },
    { label: "Manage Meals", icon: icon(Utensils), onPress: () => router.push("/manage-meals") },
    { label: "Manage Ingredients", icon: icon(Carrot), onPress: () => router.push("/manage-ingredients") },
    { label: "DA Daily Prices", icon: icon(Landmark), onPress: () => router.push("/da-prices") },
    { label: "Seed Meal", icon: icon(Sprout), onPress: () => router.push("/seed-meal") },
    { label: "Review Recipes", icon: icon(ClipboardCheck), onPress: () => router.push("/review-recipes") },
    { label: "Reported Posts", icon: icon(Flag), onPress: () => router.push("/reported-posts") },
    { label: "Send Notification", icon: icon(BellRing), onPress: () => router.push("/send-push") },
    { label: "Visit Profile", icon: icon(User), onPress: () => router.navigate("/profile") },
  ];
}
