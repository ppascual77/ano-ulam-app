import { Pressable, View } from "react-native";
import { ImageIcon } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { POST_PROMPT } from "@/frontend/core/posts/components/CreatePostSheet";
import { UserAvatar } from "@/frontend/core/users/components/UserAvatar";

type PostPromptProps = {
  userId: string | null;
  author: { name: string; avatarUrl: string | null };
  /** Opens New Post; withPhoto goes straight on to picking a photo. */
  onPress: (withPhoto: boolean) => void;
};

// Top of the Community feed, like Facebook's "What's on your mind?": your
// avatar and a light gray pill that opens New Post, with a photo icon inside
// it that opens the photo library too. Looks like a field, but nothing is
// typed here. The + in the tabs row stays for a post or a recipe.
export function PostPrompt({ userId, author, onPress }: PostPromptProps) {
  return (
    <View className="flex-row items-center gap-3 px-4 pb-4 pt-2">
      <UserAvatar userId={userId} name={author.name} imageUri={author.avatarUrl} size={40} />
      {/* Two buttons side by side in one pill, not one inside the other, so
          screen readers reach both. */}
      <View className="h-11 flex-1 flex-row overflow-hidden rounded-full bg-web-divider">
        <Pressable
          onPress={() => onPress(false)}
          accessibilityRole="button"
          accessibilityLabel={`${POST_PROMPT} Share a food post`}
          className="flex-1 justify-center pl-4 active:opacity-60"
        >
          <Text numberOfLines={1} className="font-inter-regular text-body text-web-ink-body">
            {POST_PROMPT}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onPress(true)}
          accessibilityRole="button"
          accessibilityLabel="Share a food photo"
          className="w-12 items-center justify-center pr-1 active:opacity-60"
        >
          <ImageIcon color={colors.webInk.muted} size={20} />
        </Pressable>
      </View>
    </View>
  );
}
