import { useEffect, useState } from "react";
import { Keyboard, Pressable, ScrollView, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronRight, Coffee, MapPin, Plus, Store, Utensils, X } from "lucide-react-native";
import { AppText, BottomSheet, SearchBar } from "@/frontend/components/ui";
import { Breathing } from "@/frontend/components/ui/Breathing";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { MAX_PLACE_NAME, MIN_PLACE_QUERY, searchPlaces, type PlaceKind, type PlaceResult } from "@/api/places";
import type { PostPlace } from "@/api/posts";

const SEARCH_DEBOUNCE_MS = 400;
const KIND_ICONS: Record<PlaceKind, typeof Utensils> = { food: Utensils, cafe: Coffee, shop: Store };

type PlacePickerSheetProps = {
  visible: boolean;
  onClose: () => void;
  onSelect: (place: PostPlace) => void;
  /** The composer's space for the keyboard, shared so the bottom row here
   *  rides on it too. */
  keyboardSpace: SharedValue<number>;
};

// "Add a place": searches places to eat by name. Opens inline over the post
// composer (in its `overlay`), since two native Modals don't stack.
export function PlacePickerSheet({ visible, onClose, onSelect, keyboardSpace }: PlacePickerSheetProps) {
  return (
    <BottomSheet presentation="inline" visible={visible} onClose={onClose} heightPercent={0.9}>
      <PlaceSearch onClose={onClose} onSelect={onSelect} keyboardSpace={keyboardSpace} />
    </BottomSheet>
  );
}

function PlaceSearch({ onClose, onSelect, keyboardSpace }: Omit<PlacePickerSheetProps, "visible">) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const typed = text.trim();

  useEffect(() => {
    const timer = setTimeout(() => setQuery(typed), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["places", query.toLowerCase()],
    queryFn: () =>
      searchPlaces(query).catch((error: unknown) => {
        if (__DEV__) console.warn("Place search:", error instanceof Error ? error.message : error);
        throw error;
      }),
    enabled: query.length >= MIN_PLACE_QUERY,
    staleTime: 10 * 60 * 1000,
    retry: false,
    // The list holds still while typing on, instead of flashing.
    placeholderData: keepPreviousData,
  });
  const canSearch = typed.length >= MIN_PLACE_QUERY;
  const searching = typed !== query || isFetching;
  const places = data ?? [];

  const spacerStyle = useAnimatedStyle(() => ({ height: keyboardSpace.value }));

  const choose = (place: PostPlace) => {
    Keyboard.dismiss();
    onSelect(place);
  };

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
          Add a place
        </Text>
        <View className="w-8" />
      </View>

      <View className="px-5 pb-2 pt-4">
        <SearchBar
          value={text}
          onChangeText={setText}
          onClear={() => setText("")}
          placeholder="Restaurant, café, karinderya…"
          accessibilityLabel="Search for a place"
          autoFocus
          autoCorrect={false}
          maxLength={MAX_PLACE_NAME}
          returnKeyType="search"
        />
      </View>

      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!canSearch ? (
          <Message
            title="Where did you eat"
            mark="?"
            body="Add the branch or city to narrow it down, like “Manam Taguig”. Everyone who sees your post will see the place."
          />
        ) : searching && places.length === 0 ? (
          <SkeletonRows />
        ) : isError && !searching ? (
          <Message
            title="Search isn't available right now"
            body="You can still add the name you typed, below."
            onRetry={() => void refetch()}
          />
        ) : places.length === 0 ? (
          <Message title="No matches" body="Not every place is on the map yet. You can still add the name you typed, below." />
        ) : (
          // Dimmed while the list is still the previous search's.
          <View accessibilityLiveRegion="polite" className={searching ? "opacity-50" : ""}>
            {places.map((place) => (
              <PlaceRow
                key={place.id}
                place={place}
                onPress={() => choose({ name: place.name, area: place.area, lat: place.lat, lng: place.lng })}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Always within reach, whatever the search finds (or while it's still
          looking): the many karinderyas and home kitchens on no map. */}
      {typed.length > 0 && (
        <Pressable
          onPress={() => choose({ name: typed, area: null, lat: null, lng: null })}
          accessibilityRole="button"
          accessibilityLabel={`Use ${typed} as the place`}
          className="min-h-14 flex-row items-center gap-3 border-t border-web-divider px-5 py-2 active:bg-web-divider"
        >
          <View className="h-10 w-10 items-center justify-center rounded-full bg-web-divider">
            <Plus color={colors.webInk.soft} size={18} />
          </View>
          <View className="flex-1">
            <Text numberOfLines={1} className="font-inter-semibold text-body text-web-ink">
              Use “{typed}”
            </Text>
            <Text className="font-inter-regular text-small text-web-ink-body">Not on the list? Add it as typed</Text>
          </View>
        </Pressable>
      )}
      {/* Attribution: required by Geoapify and OpenStreetMap. */}
      <Text className="py-2 text-center font-inter-regular text-sub text-web-ink-body">
        Powered by Geoapify · © OpenStreetMap contributors
      </Text>
      <Animated.View style={spacerStyle} />
    </View>
  );
}

function PlaceRow({ place, onPress }: { place: PlaceResult; onPress: () => void }) {
  const Icon = KIND_ICONS[place.kind] ?? MapPin;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[place.name, place.area].filter(Boolean).join(", ")}
      className="min-h-14 flex-row items-center gap-3 px-5 py-2 active:bg-web-divider"
    >
      <View className="h-10 w-10 items-center justify-center rounded-full bg-tinted-bg">
        <Icon color={colors.brandGreen.DEFAULT} size={18} />
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className="font-inter-semibold text-body text-web-ink">
          {place.name}
        </Text>
        {!!place.area && (
          <Text numberOfLines={1} className="font-inter-regular text-small text-web-ink-body">
            {place.area}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

// Title in the app's bold style with its orange ending (the dot, or a
// question's "?"), then a line of help.
function Message({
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

// Stand-ins the size of the rows on their way, so nothing jumps.
function SkeletonRows() {
  return (
    <Breathing>
      <View accessible accessibilityLabel="Searching for places">
        {[0, 1, 2, 3].map((i) => (
          <View key={i} className="min-h-14 flex-row items-center gap-3 px-5 py-2">
            <View className="h-10 w-10 rounded-full bg-web-divider" />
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

// The composer's picked place: tap to change it, x to take it off.
export function PickedPlace({ place, onPress, onRemove }: { place: PostPlace; onPress: () => void; onRemove: () => void }) {
  return (
    <View className="mt-4 flex-row items-center rounded-2xl border border-web-divider">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Place: ${[place.name, place.area].filter(Boolean).join(", ")}`}
        accessibilityHint="Changes the place"
        className="min-h-14 flex-1 flex-row items-center gap-3 py-2 pl-3.5 active:opacity-70"
      >
        <View className="h-10 w-10 items-center justify-center rounded-full bg-like-soft">
          <MapPin color={colors.like} size={18} />
        </View>
        <View className="flex-1">
          <Text numberOfLines={1} className="font-inter-semibold text-body text-web-ink">
            {place.name}
          </Text>
          <Text numberOfLines={1} className="font-inter-regular text-small text-web-ink-body">
            {place.area ?? "Tap to change"}
          </Text>
        </View>
        <ChevronRight color={colors.webInk.muted} size={16} />
      </Pressable>
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel="Remove the place"
        className="h-14 w-12 items-center justify-center active:opacity-70"
      >
        <X color={colors.webInk.body} size={16} />
      </Pressable>
    </View>
  );
}
