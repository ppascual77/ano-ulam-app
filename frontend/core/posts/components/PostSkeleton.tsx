import { View } from "react-native";
import { Breathing } from "@/frontend/components/ui/Breathing";
import type { PostLayout } from "./PostParts";

const LAYOUT_CLASS: Record<PostLayout, string> = {
  feed: "bg-white pb-3",
  card: "overflow-hidden rounded-2xl bg-white pb-3",
  row: "border-b border-web-divider pb-4",
};

// Breathing placeholder in the shape of a FoodPostCard, while posts load
// (Community feed, Profile's Food Posts). layout: as FoodPostCard's.
export function PostSkeleton({ layout = "row" }: { layout?: PostLayout }) {
  return (
    <Breathing className={LAYOUT_CLASS[layout]}>
      <View className="flex-row items-center gap-2.5 px-4 pt-4">
        <View className="h-8 w-8 rounded-full bg-web-divider" />
        <View className="h-3.5 w-28 rounded bg-web-divider" />
      </View>
      <View className="mx-4 mt-3 h-3 rounded bg-web-divider" />
      <View className="mx-4 mt-2 h-3 w-2/3 rounded bg-web-divider" />
      {layout === "card" ? (
        <View className="mx-2.5 mt-3 rounded-2xl bg-web-divider" style={{ aspectRatio: 4 / 3 }} />
      ) : (
        <View className="mt-3 w-full bg-web-divider" style={{ aspectRatio: layout === "row" ? 16 / 9 : 4 / 3 }} />
      )}
    </Breathing>
  );
}
