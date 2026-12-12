import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { X } from "lucide-react-native";
import { AppText, BottomSheet, SearchBar } from "@/frontend/components/ui";
import { Breathing } from "@/frontend/components/ui/Breathing";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";

// The post composer's pickers (PlacePickerSheet, RecipePickerSheet) share
// this layout: a title, a search box, a list, and a footer that rides on the
// keyboard. They open inline over the composer (in its `overlay`), since two
// native Modals don't stack.

export type PickerSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** The composer's space for the keyboard, so the footer rides on it. */
  keyboardSpace: SharedValue<number>;
};

/** The sheet itself. What's inside mounts each time it opens, so a search
 *  always starts empty. */
export function PickerSheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <BottomSheet presentation="inline" visible={visible} onClose={onClose} heightPercent={0.9}>
      {children}
    </BottomSheet>
  );
}

export function PickerPage({
  title,
  onClose,
  keyboardSpace,
  search,
  children,
  footer,
}: Omit<PickerSheetProps, "visible"> & {
  title: string;
  search: {
    value: string;
    onChange: (text: string) => void;
    placeholder: string;
    label: string;
    maxLength: number;
    autoFocus?: boolean;
  };
  /** The list. */
  children: ReactNode;
  footer?: ReactNode;
}) {
  const spacerStyle = useAnimatedStyle(() => ({ height: keyboardSpace.value }));
  return (
    <View accessibilityViewIsModal className="flex-1 pt-10">
      <View className="flex-row items-center justify-between px-5">
        <Pressable
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back to your post"
          className="h-8 w-8 items-center justify-center rounded-full bg-web-divider"
        >
          <X color={colors.webInk.soft} size={16} />
        </Pressable>
        <Text accessibilityRole="header" className="font-inter-bold text-body text-web-ink">
          {title}
        </Text>
        <View className="w-8" />
      </View>
      <View className="px-5 pb-2 pt-4">
        <SearchBar
          value={search.value}
          onChangeText={search.onChange}
          onClear={() => search.onChange("")}
          placeholder={search.placeholder}
          accessibilityLabel={search.label}
          maxLength={search.maxLength}
          autoFocus={search.autoFocus}
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>
      <View className="flex-1">{children}</View>
      {footer}
      <Animated.View style={spacerStyle} />
    </View>
  );
}

// Title in the app's bold style with its orange ending (the dot, or a
// question's "?"), then a line of help.
export function PickerMessage({
  title,
  mark = ".",
  body,
  onRetry,
}: {
  title: string;
  mark?: "." | "?";
  body: string;
  onRetry?: () => void;
}) {
  return (
    <View className="items-center gap-2 px-8 pt-8">
      <AppText variant="sectionSubtitle" className="text-center">
        {title}
        <Text className="text-accent">{mark}</Text>
      </AppText>
      <Text className="text-center font-inter-regular text-body text-web-ink-body">{body}</Text>
      {onRetry && (
        <Pressable onPress={onRetry} accessibilityRole="button" className="min-h-11 justify-center px-4">
          <Text className="font-inter-semibold text-body text-brand-green">Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

/** One choice: a picture or icon, its name, and a quiet second line. */
export function PickerRow({
  leading,
  title,
  subtitle,
  onPress,
}: {
  leading: ReactNode;
  title: string;
  subtitle?: string | null;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle].filter(Boolean).join(", ")}
      className="min-h-14 flex-row items-center gap-3 px-5 py-2 active:bg-web-divider"
    >
      {leading}
      <View className="flex-1">
        <Text numberOfLines={1} className="font-inter-semibold text-body text-web-ink">
          {title}
        </Text>
        {!!subtitle && (
          <Text numberOfLines={1} className="font-inter-regular text-small text-web-ink-body">
            {subtitle}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

// Stand-ins the size of the rows on their way, so nothing jumps.
export function PickerSkeleton({ label, square = false }: { label: string; square?: boolean }) {
  return (
    <Breathing>
      <View accessible accessibilityLabel={label}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} className="min-h-14 flex-row items-center gap-3 px-5 py-2">
            <View className={`bg-web-divider ${square ? "h-12 w-12 rounded-xl" : "h-10 w-10 rounded-full"}`} />
            <View className="flex-1 gap-2">
              <View className="h-3.5 w-1/2 rounded-full bg-web-divider" />
              <View className="h-3 w-3/4 rounded-full bg-web-divider" />
            </View>
          </View>
        ))}
      </View>
    </Breathing>
  );
}
