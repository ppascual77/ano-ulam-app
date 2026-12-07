import { useEffect, useRef, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Image } from "expo-image";
import { ChevronRight } from "lucide-react-native";
import { AppText } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import type { ContentSlideData } from "../slides";
import { HighlightedText } from "./HighlightedText";
import { HeroTitle } from "./HeroTitle";

// What each slide's `link` says.
const LINK_LABELS: Record<NonNullable<ContentSlideData["link"]>, string> = {
  numbers: "Where do our numbers come from?",
};

type Props = {
  slide: ContentSlideData;
  width: number;
  /** Opens the slide's explainer (only for slides with a `link`). */
  onLinkPress?: () => void;
  /** Stands in for the title's "." (see HeroTitle). */
  period?: ReactNode;
  /** On screen: a playOnView slide's GIF plays only then. */
  active?: boolean;
};

export function ContentSlide({ slide, width, onLinkPress, period, active = false }: Props) {
  // playOnView: still until the slide is on screen, paused again when it's
  // swiped away.
  const imageRef = useRef<Image>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  // The native view may not exist yet (or be gone): the call then rejects,
  // which is harmless. onLoad below applies it again once the GIF is up.
  const applyPlayback = () => {
    if (!slide.playOnView || !imageRef.current) return;
    const call = activeRef.current ? imageRef.current.startAnimating() : imageRef.current.stopAnimating();
    void Promise.resolve(call).catch(() => {});
  };
  useEffect(applyPlayback, [active, slide.playOnView]);

  return (
    <View style={{ width }} className="flex-1 justify-center px-10 overflow-hidden">
      <View className="w-full items-center mb-8">
        {slide.image ? (
          <Image
            ref={imageRef}
            source={slide.image}
            // imageScale draws it bigger without taking more room, so the
            // text sits where it does on the other slides.
            style={{ width: 352, height: 332, transform: [{ scale: slide.imageScale ?? 1 }] }}
            contentFit="contain"
            autoplay={!slide.playOnView}
            onLoad={applyPlayback}
          />
        ) : (
          <View className="w-[255px] h-[306px] items-center justify-center">
            <AppText variant="caption" className="text-ink-subtle text-center px-4">
              GIF goes here — see assets/onboarding/
            </AppText>
          </View>
        )}
      </View>

      <AppText variant="eyebrow" className="mb-2">
        {slide.caption}
      </AppText>

      <HeroTitle segments={slide.hero} className="text-hero" period={period} />

      <HighlightedText className="mt-3">{slide.description}</HighlightedText>

      {slide.link && onLinkPress && (
        // A soft pill rather than a bare link, so it reads as something to
        // open. 14px keeps the whole question on one line in the slide's
        // column. Orange, like the dot "Got it" later turns into.
        <Pressable
          onPress={onLinkPress}
          accessibilityRole="button"
          className="mt-5 flex-row items-center gap-2 self-start rounded-full bg-accent/85 py-2.5 pl-3.5 pr-3 active:opacity-80"
        >
          <View className="h-2 w-2 rounded-full bg-white" />
          <Text className="font-inter-semibold text-body text-white">{LINK_LABELS[slide.link]}</Text>
          <ChevronRight color={colors.white} size={16} />
        </Pressable>
      )}
    </View>
  );
}
