import { ReactNode, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { Breathing } from "@/frontend/components/ui/Breathing";
import { openWebUrl } from "@/lib/openWebUrl";
import { Text } from "@/frontend/components/ui/Text";
import { Image, type ImageSource } from "expo-image";
import { BadgeCheck, MapPin, Star } from "lucide-react-native";
import { UserAvatar } from "@/frontend/core/users/components/UserAvatar";
import { OFFICIAL_USER_ID } from "@/frontend/core/users/official";
import { colors } from "@/frontend/constants/theme";
import type { PostPlace } from "@/api/posts";
import { mapsUrl } from "../utils/mapsUrl";

// Pieces shared by FoodPostCard and OfficialPostCard, so a community post
// and an AnoUlam post read the same.

// Avatar + name (+ verified badge) row, with an optional trailing slot (the
// own-post "..." menu). Tapping the author opens their profile when the
// caller passes onPress. With a place, it goes under the name, its own button
// (opens Maps), so it isn't inside the author's.
export function PostAuthor({
  name,
  avatarUrl,
  official = false,
  trailing,
  onPress,
  place,
}: {
  name: string;
  avatarUrl?: string | null;
  official?: boolean;
  trailing?: ReactNode;
  /** Tapping the avatar or name (opens the author's profile). */
  onPress?: () => void;
  place?: PostPlace | null;
}) {
  const avatar = <UserAvatar userId={official ? OFFICIAL_USER_ID : null} name={name} imageUri={avatarUrl} size={32} />;
  const nameRow = (
    <View className="flex-row items-center gap-1">
      <Text numberOfLines={1} className="flex-shrink font-inter-semibold text-body text-web-ink">
        {name}
      </Text>
      {official && <BadgeCheck color={colors.white} fill={colors.verified} size={14} />}
    </View>
  );
  if (place) {
    return (
      <View className="flex-row items-start gap-2.5 px-4 pt-4">
        {/* The name beside it is the same button, so this one's not read out. */}
        <Pressable
          onPress={onPress}
          disabled={!onPress}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="pt-0.5"
        >
          {avatar}
        </Pressable>
        <View className="flex-1">
          <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? "button" : undefined}>
            {nameRow}
          </Pressable>
          <PlaceLine place={place} />
        </View>
        {trailing}
      </View>
    );
  }
  return (
    <View className="flex-row items-center gap-2.5 px-4 pt-4">
      <Pressable onPress={onPress} disabled={!onPress} className="flex-1 flex-row items-center gap-2.5">
        {avatar}
        <View className="flex-1">{nameRow}</View>
      </Pressable>
      {trailing}
    </View>
  );
}

// Where the meal was eaten, under the poster's name: a pin, the place in
// semibold, then its area, on one line (the area is cut first). Opens Maps.
function PlaceLine({ place }: { place: PostPlace }) {
  return (
    <Pressable
      onPress={() => openWebUrl(mapsUrl(place, Platform.OS))}
      accessibilityRole="link"
      accessibilityLabel={`At ${[place.name, place.area].filter(Boolean).join(", ")}`}
      accessibilityHint="Opens in Maps"
      hitSlop={{ left: 8, right: 8 }}
      // Padded below for an easier tap; max-w-full so a long name is cut.
      className="max-w-full flex-row items-center gap-1 self-start pb-2 pt-0.5 active:opacity-60"
    >
      <MapPin color={colors.like} size={13} />
      <Text numberOfLines={1} className="flex-shrink font-inter-regular text-small text-web-ink-body">
        <Text className="font-inter-medium text-brand-green">{place.name}</Text>
        {!!place.area && ` · ${place.area}`}
      </Text>
    </Pressable>
  );
}

const CAPTION_URL_REGEX = /(?:https?:\/\/|www\.)\S+\.\S+/g;

// Caption text with any URLs rendered as green, underlined, tappable links
// (same matching as the web app's renderCaption).
export function PostCaption({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let last = 0;
  CAPTION_URL_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CAPTION_URL_REGEX.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const raw = match[0];
    const href = raw.startsWith("http") ? raw : `https://${raw}`;
    nodes.push(
      <Text key={match.index} className="text-brand-green underline" onPress={() => openWebUrl(href)}>
        {raw}
      </Text>,
    );
    last = match.index + raw.length;
  }
  if (last < text.length) nodes.push(text.slice(last));

  return <Text className="mt-2.5 px-4 font-inter-regular text-body leading-6 text-web-ink-soft">{nodes}</Text>;
}

// A post's photo or GIF that shows a skeleton until it has loaded (the
// same breathing as PostSkeleton; still with Reduce motion), then fades in.
export function SkeletonImage({
  source,
  contentFit = "cover",
  style,
}: {
  source: ImageSource | number;
  contentFit?: "cover" | "contain";
  style: object;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <View style={style}>
      {!loaded && (
        <View pointerEvents="none" className="absolute inset-0">
          <Breathing className="flex-1 bg-web-divider" />
        </View>
      )}
      <Image
        source={source}
        style={{ flex: 1 }}
        contentFit={contentFit}
        transition={200}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
      />
    </View>
  );
}

// How a post sits on its screen:
// - "feed": edge to edge, white on the gray that shows between posts (Community)
// - "card": a white rounded card of its own, photo inset (Profile's Created)
// - "row": a plain row with a divider under it (someone else's profile)
export type PostLayout = "feed" | "card" | "row";

export const POST_LAYOUT_CLASS: Record<PostLayout, string> = {
  feed: "bg-white pb-1",
  card: "overflow-hidden rounded-2xl border border-ink-emphasis/10 bg-white pb-1",
  row: "border-b border-web-divider pb-1",
};

// The post's photo; tap opens the lightbox. 4:3, as the composer previews
// it: full width in the feed, inset with rounded corners in a card. A row's
// is full width at 16:9. children overlay the photo (the rating badge).
export function PostPhoto({
  source,
  onPress,
  layout = "row",
  children,
}: {
  source: ImageSource | number;
  onPress: () => void;
  layout?: PostLayout;
  children?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`mt-3 active:opacity-90 ${layout === "card" ? "mx-2.5 overflow-hidden rounded-2xl" : "w-full"}`}
    >
      <SkeletonImage source={source} style={{ width: "100%", aspectRatio: layout === "row" ? 16 / 9 : 4 / 3 }} />
      {children}
    </Pressable>
  );
}

// The poster's own 1-10 rating ("★ 10/10"). "photo": a white pill over the
// bottom-left of the post's photo; "tile": a smaller white pill at a tile's
// top right (the Discover reel's Community slide, whose captions take the
// bottom); "inline": a soft orange pill in the post's body, for posts
// without a photo.
// layout "feed" moves the photo's pill in line with the post's text.
export function RatingBadge({
  rating,
  variant,
  layout = "row",
}: {
  rating: number;
  variant: "photo" | "tile" | "inline";
  layout?: PostLayout;
}) {
  const label = `Rated ${rating} out of 10`;
  if (variant === "tile") {
    return (
      <View
        accessible
        accessibilityLabel={label}
        className="absolute right-2 top-2 flex-row items-center gap-0.5 rounded-full bg-white py-0.5 pl-1.5 pr-2"
      >
        <Star color={colors.accent} fill={colors.accent} size={11} />
        <Text className="font-inter-bold text-small text-web-ink">
          {rating}
          <Text className="font-inter-medium text-web-ink-body">/10</Text>
        </Text>
      </View>
    );
  }
  // Two static classNames: toggling a shadow-* class crashes NativeWind.
  if (variant === "photo") {
    return (
      <View
        accessible
        accessibilityLabel={label}
        className={`absolute flex-row items-center gap-1 rounded-full bg-white py-1 pl-2 pr-3 shadow-sm ${layout === "feed" ? "bottom-3 left-4" : "bottom-2.5 left-2.5"}`}
      >
        <Star color={colors.accent} fill={colors.accent} size={14} />
        <Text className="font-inter-bold text-body text-web-ink">
          {rating}
          <Text className="font-inter-medium text-web-ink-body">/10</Text>
        </Text>
      </View>
    );
  }
  return (
    <View
      accessible
      accessibilityLabel={label}
      className="mx-4 mt-3 flex-row items-center gap-1 self-start rounded-full bg-category-breakfast py-1 pl-2 pr-3"
    >
      <Star color={colors.accent} fill={colors.accent} size={14} />
      <Text className="font-inter-bold text-body text-notice-text">
        {rating}
        <Text className="font-inter-medium">/10</Text>
      </Text>
    </View>
  );
}
