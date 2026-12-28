import { useState } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { BottomSheet } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";

const SHOWN = 3;

// Today's photos, small (a tap opens one: "top left" is easier to check on
// it), with the way to add another beside them. Only while the app stays
// open: the photos aren't saved, so a list reopened later comes without.
export function ScanPhotos({ photos, onAnother }: { photos: string[]; onAnother: () => void }) {
  const [gone, setGone] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const shown = photos.filter((uri) => !gone.includes(uri)).slice(-SHOWN);
  return (
    <View className="mt-4 flex-row items-center gap-2">
      {shown.map((uri, i) => (
        <Pressable
          key={uri}
          onPress={() => {
            setViewing(uri);
            setOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`See photo ${i + 1}`}
          className="active:opacity-80"
        >
          <Image source={{ uri }} style={{ width: 56, height: 72, borderRadius: 6 }} contentFit="cover" onError={() => setGone((g) => [...g, uri])} />
        </Pressable>
      ))}
      <Pressable onPress={onAnother} hitSlop={8} accessibilityRole="button" className={`flex-1 justify-center active:opacity-60 ${shown.length ? "min-h-11 pl-2" : ""}`}>
        <Text className="font-inter-semibold text-body text-primary">Add another photo</Text>
        <Text className="font-inter-regular text-small tracking-normal text-ink-subtle">Like your freezer. Uses 1 scan.</Text>
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} fitContent heightPercent={0.88}>
        <View className="px-5 pb-5 pt-9">{viewing && <Image source={{ uri: viewing }} style={{ width: "100%", aspectRatio: 3 / 4, borderRadius: 8 }} contentFit="contain" accessibilityLabel="Your photo" />}</View>
      </BottomSheet>
    </View>
  );
}
