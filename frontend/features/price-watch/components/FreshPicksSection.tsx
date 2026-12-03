import { memo, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { ScrollView as GestureScrollView } from "react-native-gesture-handler";
import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { AppText, CarouselIndicator } from "@/frontend/components/ui";
import type { PriceItem } from "@/frontend/core/prices/utils/prices";
import { FRESH_PICK_CARD_HEIGHT, FreshPickCard } from "./FreshPickCard";
import { BOARD_ROWS, FreshPicksBoard } from "./FreshPicksBoard";
import { PriceAlertBell } from "@/frontend/core/prices/components/PriceAlertBell";

// Card slides after the board: picks #4 to #7.
const PICK_CARDS = 4;
// How many picks the section shows in all (pass to pickFreshPicks).
export const FRESH_PICKS_COUNT = BOARD_ROWS + PICK_CARDS;

// The page's own horizontal padding (20px each side, Screen's px-5).
const SCREEN_PADDING = 40;
const CARD_HEIGHT = FRESH_PICK_CARD_HEIGHT;
// Space between neighboring cards while they slide: wide enough that a
// neighbor never peeks in past the screen edge.
const CARD_GAP = 40;
// Paging: cards slide over with a slight tilt, like the showreel.
const PAGE_TILT_DEG = 8;
// Gesture handler's ScrollView, animated: the page scrolls in the same kind
// (PriceWatchScreen), so the two are native scroll views nested the way iOS
// expects.
const AnimatedGestureScrollView = Animated.createAnimatedComponent(GestureScrollView);

// One card, placed by the page position `pos` (scroll x / step: 1.4 means
// 40% of the way from card 1 to card 2). The cards live inside a horizontal
// ScrollView but are drawn on a fixed "stage": translateX adds the scroll
// back (`scrollX`), then slides and tilts them like the showreel, so the
// look is the same as before. Off-page cards are hidden, so nothing peeks in.
function PagedCard({
  i,
  pos,
  scrollX,
  step,
  children,
}: {
  i: number;
  pos: SharedValue<number>;
  scrollX: SharedValue<number>;
  step: number;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const offset = i - pos.value;
    const tilt = Math.max(-1, Math.min(1, offset)) * PAGE_TILT_DEG;
    return {
      opacity: Math.abs(offset) >= 1 ? 0 : 1,
      transform: [{ translateX: scrollX.value + offset * step }, { rotate: `${tilt}deg` }],
    };
  });
  // The shadow sits on a wrapper: each card's own overflow-hidden (for its
  // rounded corners) would clip it on iOS.
  return (
    <Animated.View style={[{ position: "absolute", top: 0, left: 0, bottom: 0 }, style]}>
      <View style={{ flex: 1, borderRadius: 24 }} className="bg-white shadow-sm">
        {children}
      </View>
    </Animated.View>
  );
}

type FreshPicksSectionProps = {
  picks: PriceItem[];
  /** The top price rises: their own board, right after the drops. */
  rises: PriceItem[];
  loading: boolean;
  onSelect: (item: PriceItem) => void;
  /** Price Watch is on screen (focused, past its intro): the shown slide's
   *  prices roll then, and again on each return to the tab. */
  visible: boolean;
};

// Paging is a native horizontal ScrollView snapping one card at a time
// (gesture handler's, like the page's own): iOS sorts a sideways scroll
// inside the vertical page by itself (direction lock), and taps vs. swipes
// on the cards come for free. A custom pan here (two attempts, see
// fix/fresh-picks-swipe) never swiped on the phone: the touch went to the
// card's tap instead. The tilt still comes from the scroll position.
function FreshPicksSectionInner({ picks, rises, loading, onSelect, visible }: FreshPicksSectionProps) {
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = windowWidth - SCREEN_PADDING;
  const step = cardWidth + CARD_GAP;
  const [index, setIndex] = useState(0);
  // Page 0 is the market board with the top drops, then one with the top
  // rises; the rest of the drops each get a card. Every item has a week-ago
  // price (its % change needs one) to roll from.
  const boardItems = picks.slice(0, BOARD_ROWS);
  const riseItems = rises.slice(0, BOARD_ROWS);
  const cardItems = picks.slice(BOARD_ROWS, BOARD_ROWS + PICK_CARDS);
  const hasBoard = boardItems.length > 0;
  const hasRises = riseItems.length > 0;
  const risesPage = hasBoard ? 1 : 0;
  const firstCard = risesPage + (hasRises ? 1 : 0);
  const count = cardItems.length + firstCard;
  const current = Math.min(index, Math.max(count - 1, 0));
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(0);
  const pos = useDerivedValue(() => scrollX.value / step);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  // Which card is shown (for the dots and the shown card's own animations):
  // switches as soon as the next card is more than halfway in, not once the
  // scroll has come to rest, so the dots move with the swipe.
  useAnimatedReaction(
    () => Math.max(0, Math.min(count - 1, Math.round(pos.value))),
    (page, prev) => {
      if (prev !== null && page !== prev) scheduleOnRN(setIndex, page);
    },
    [count],
  );

  return (
    <View className="gap-3">
      <View className="flex-row items-start gap-3">
        <View className="flex-1">
          <AppText variant="sectionTitle" dot>
            This week&apos;s fresh picks
          </AppText>
          {/* Says what the shown board is: the rises board has its own line. */}
          <AppText variant="caption">{hasRises && current === risesPage ? "Prices that went up this week" : "Biggest price drops this week"}</AppText>
        </View>
        {/* Price drop alerts: Pro's on/off, or the feature sheet. */}
        <PriceAlertBell />
      </View>

      {loading ? (
        <View style={{ height: CARD_HEIGHT, borderRadius: 24 }} className="bg-ink-emphasis/10" />
      ) : count === 0 ? (
        <AppText variant="caption">
          No price changes yet. They need a saved DA price from a week before the latest one (Admin → DA Daily
          Prices → Import last 7 days).
        </AppText>
      ) : (
        <>
          <View className="items-center">
            <AnimatedGestureScrollView
              ref={scrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={step}
              decelerationRate="fast"
              disableIntervalMomentum
              onScroll={onScroll}
              scrollEventThrottle={16}
              // The cards are drawn on the fixed stage (PagedCard), so they
              // can tilt past the edges without being clipped.
              style={{ width: cardWidth, height: CARD_HEIGHT, overflow: "visible" }}
              contentContainerStyle={{ width: cardWidth + (count - 1) * step, height: CARD_HEIGHT }}
            >
              {hasBoard && (
                <PagedCard i={0} pos={pos} scrollX={scrollX} step={step}>
                  <FreshPicksBoard items={boardItems} width={cardWidth} active={visible && current === 0} onSelect={onSelect} />
                </PagedCard>
              )}
              {hasRises && (
                <PagedCard i={risesPage} pos={pos} scrollX={scrollX} step={step}>
                  <FreshPicksBoard
                    items={riseItems}
                    tone="rise"
                    width={cardWidth}
                    active={visible && current === risesPage}
                    onSelect={onSelect}
                  />
                </PagedCard>
              )}
              {cardItems.map((item, i) => (
                <PagedCard key={item.id} i={i + firstCard} pos={pos} scrollX={scrollX} step={step}>
                  <FreshPickCard
                    item={item}
                    index={i}
                    width={cardWidth}
                    active={visible && current === i + firstCard}
                    onPress={() => onSelect(item)}
                  />
                </PagedCard>
              ))}
            </AnimatedGestureScrollView>

          </View>

          {count > 1 && (
            <View className="items-center">
              <CarouselIndicator variant="hop" total={count} activeIndex={current} />
            </View>
          )}
        </>
      )}
    </View>
  );
}

// Re-renders only when its own props change, not whenever the screen does
// (a Price Watch re-render, e.g. on a tab switch, cost ~150-200ms when
// every section re-rendered with it).
export const FreshPicksSection = memo(FreshPicksSectionInner);
