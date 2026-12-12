import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { ChefHat, ChevronRight } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import type { PostRecipe } from "@/api/posts";

const THUMB_SIZES = {
  /** A list row, or the card on a post. */
  medium: "h-12 w-12 rounded-xl",
  /** The recipe picker's saved recipes. */
  circle: "h-14 w-14 rounded-full",
};

/** A recipe's little photo (a chef's hat when it has none). */
export function RecipeThumb({ imageUrl, size = "medium" }: { imageUrl: string | null | undefined; size?: keyof typeof THUMB_SIZES }) {
  return (
    <View className={`items-center justify-center overflow-hidden bg-tinted-bg ${THUMB_SIZES[size]}`}>
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={200} />
      ) : (
        <ChefHat color={colors.brandGreen.DEFAULT} size={20} />
      )}
    </View>
  );
}

// "I cooked this": the AnoUlam recipe on a post. Tap to open it.
export function PostRecipeCard({ recipe, onPress }: { recipe: PostRecipe; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`I cooked this: ${recipe.name}`}
      accessibilityHint="Opens the recipe"
      className="flex-row items-center gap-3 rounded-2xl border border-web-divider p-2 active:opacity-70"
    >
      <RecipeThumb imageUrl={recipe.image_url} />
      <View className="flex-1">
        <Text className="font-inter-medium text-small text-brand-green">I cooked this</Text>
        <Text numberOfLines={1} className="font-inter-semibold text-body text-web-ink">
          {recipe.name}
        </Text>
      </View>
      <View className="pr-1.5">
        <ChevronRight color={colors.webInk.muted} size={18} />
      </View>
    </Pressable>
  );
}
