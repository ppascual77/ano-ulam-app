import { useEffect, useState } from "react";
import { Keyboard, ScrollView, View } from "react-native";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Coffee, MapPin, Plus, Store, Utensils } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { MAX_PLACE_NAME, MIN_PLACE_QUERY, searchPlaces, type PlaceKind } from "@/api/places";
import type { PostPlace } from "@/api/posts";
import { PickerMessage, PickerPage, PickerRow, PickerSheet, PickerSkeleton, type PickerSheetProps } from "./PickerSheet";

const SEARCH_DEBOUNCE_MS = 400;
const KIND_ICONS: Record<PlaceKind, typeof Utensils> = { food: Utensils, cafe: Coffee, shop: Store };

type PlacePickerSheetProps = PickerSheetProps & { onSelect: (place: PostPlace) => void };

// "Add a place": searches places to eat by name.
export function PlacePickerSheet({ visible, ...props }: PlacePickerSheetProps) {
  return (
    <PickerSheet visible={visible} onClose={props.onClose}>
      <PlaceSearch {...props} />
    </PickerSheet>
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

  const choose = (place: PostPlace) => {
    Keyboard.dismiss();
    onSelect(place);
  };

  return (
    <PickerPage
      title="Add a place"
      onClose={onClose}
      keyboardSpace={keyboardSpace}
      search={{
        value: text,
        onChange: setText,
        placeholder: "Restaurant, café, karinderya…",
        label: "Search for a place",
        maxLength: MAX_PLACE_NAME,
        autoFocus: true,
      }}
      footer={
        <>
          {/* Always within reach, whatever the search finds (or while it's
              still looking): the many karinderyas and home kitchens on no
              map. */}
          {typed.length > 0 && (
            <View className="border-t border-web-divider">
              <PickerRow
                leading={
                  <View className="h-10 w-10 items-center justify-center rounded-full bg-web-divider">
                    <Plus color={colors.webInk.soft} size={18} />
                  </View>
                }
                title={`Use “${typed}”`}
                subtitle="Not on the list? Add it as typed"
                onPress={() => choose({ name: typed, area: null, lat: null, lng: null })}
              />
            </View>
          )}
          {/* Attribution: required by Geoapify and OpenStreetMap. */}
          <Text className="py-2 text-center font-inter-regular text-sub text-web-ink-body">
            Powered by Geoapify · © OpenStreetMap contributors
          </Text>
        </>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!canSearch ? (
          <PickerMessage
            title="Where did you eat"
            mark="?"
            body="Add the branch or city to narrow it down, like “Manam Taguig”. Everyone who sees your post will see the place."
          />
        ) : searching && places.length === 0 ? (
          <PickerSkeleton label="Searching for places" />
        ) : isError && !searching ? (
          <PickerMessage
            title="Search isn't available right now"
            body="You can still add the name you typed, below."
            onRetry={() => void refetch()}
          />
        ) : places.length === 0 ? (
          <PickerMessage title="No matches" body="Not every place is on the map yet. You can still add the name you typed, below." />
        ) : (
          // Dimmed while the list is still the previous search's.
          <View accessibilityLiveRegion="polite" className={searching ? "opacity-50" : ""}>
            {places.map((place) => {
              const Icon = KIND_ICONS[place.kind] ?? MapPin;
              return (
                <PickerRow
                  key={place.id}
                  leading={
                    <View className="h-10 w-10 items-center justify-center rounded-full bg-tinted-bg">
                      <Icon color={colors.brandGreen.DEFAULT} size={18} />
                    </View>
                  }
                  title={place.name}
                  subtitle={place.area}
                  onPress={() => choose({ name: place.name, area: place.area, lat: place.lat, lng: place.lng })}
                />
              );
            })}
          </View>
        )}
      </ScrollView>
    </PickerPage>
  );
}
