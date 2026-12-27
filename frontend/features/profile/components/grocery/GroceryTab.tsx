import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { router } from "expo-router";
import { ChevronRight, Lightbulb, ShoppingCart, Utensils } from "lucide-react-native";
import { AppText, Spinner } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { useGroceryTabs, type GroceryTabKey } from "@/frontend/core/grocery/hooks/useGroceryTabs";
import { useCountUp } from "../../hooks/useCountUp";
import { EmptyState } from "../EmptyState";
import { GroceryRow, formatPeso } from "@/frontend/core/grocery/components/GroceryRow";
import { FullGroceryListSheet } from "@/frontend/core/grocery/components/FullGroceryListSheet";
import { GroceryListTiles } from "@/frontend/core/grocery/components/GroceryListTiles";
import { GrocerySectionHeader } from "@/frontend/core/grocery/components/GrocerySection";
import { coveringName, groupGroceryItems } from "@/frontend/core/grocery/utils/groupGroceryItems";

const PREVIEW_LIMIT = 7;

function SummaryRow({ dotClassName, label, count }: { dotClassName: string; label: string; count: number }) {
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-2">
        <View className={`h-2 w-2 rounded-full ${dotClassName}`} />
        <Text className="font-inter-regular text-body text-ink">{label}</Text>
      </View>
      <Text className="font-inter-semibold text-body text-ink-emphasis">{count}</Text>
    </View>
  );
}

// Owner-only: the shopping list for the saved home-cooked meals, or for the
// meal plan (two large buttons, once there's a plan): a preview of up to 7 items (rest
// in a sheet), and a summary.
export function GroceryTab() {
  const { tabs, defaultTab, pantry, planLoading } = useGroceryTabs();
  // The list picked here; until then, the default one.
  const [picked, setPicked] = useState<GroceryTabKey | null>(null);
  const [fullOpen, setFullOpen] = useState(false);
  const tab = tabs.find((t) => t.key === (picked ?? defaultTab)) ?? tabs[0];
  const { items } = tab;
  // An empty saved list waits for the plan, which may be the one to show.
  const loading = items.length === 0 && (tab.loading || planLoading);
  // To buy, and what's already at home: the same split as the full list.
  // The preview shows the first few of each; the headers count the whole
  // list.
  const groups = groupGroceryItems(items, pantry);
  const shopping = groups.toBuy;
  const previewShopping = shopping.slice(0, PREVIEW_LIMIT);
  const previewHome = groups.atHome.slice(0, Math.max(0, PREVIEW_LIMIT - previewShopping.length));
  // What this list buys: things already at home aren't counted.
  const { total } = groups;
  const shownTotal = useCountUp(total);

  return (
    <View className="gap-4 pb-6">
      <View className="p-3">
        {/* Dotted title (and item count) like the other profile tabs, with
            the estimated total big on the right. */}
        <View className="flex-row items-end justify-between gap-3">
          <View className="flex-1 flex-row items-baseline gap-1.5">
            <AppText variant="sectionSubtitle" dot>
              Grocery preview
            </AppText>
            {items.length > 0 && <Text className="font-inter-semibold text-body text-ink-subtle">{items.length}</Text>}
          </View>
          {total > 0 && (
            <View className="items-end">
              <Text className="font-inter-medium text-small text-ink-subtle">Total cost</Text>
              <Text className="font-inter-extrabold text-heading tracking-display text-primary">
                ~₱{formatPeso(shownTotal, 0)}
              </Text>
            </View>
          )}
        </View>

        {tabs.length > 1 && (
          <View className="mt-3">
            <GroceryListTiles tabs={tabs} value={tab.key} onChange={setPicked} pantry={pantry} />
          </View>
        )}

        {loading ? (
          <View className="items-center py-10">
            <Spinner size={20} color={colors.primary} trackColor={colors.webDivider} />
          </View>
        ) : items.length === 0 ? (
          // The same empty state as the other profile tabs.
          <EmptyState
            Icon={ShoppingCart}
            iconColor={colors.accent}
            title="Your list is empty"
            body={tab.emptyText}
            action={{ label: "Explore Meals", Icon: Utensils, onPress: () => router.navigate("/browse") }}
          />
        ) : (
          // The whole preview opens the full list (its rows aren't checked
          // off here).
          <Pressable
            onPress={() => setFullOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="View grocery list"
            className="mt-3 gap-4 rounded-2xl border-2 border-dashed border-accent px-3 pb-1 pt-4"
          >
            {[
              { title: "To buy", rows: previewShopping, count: shopping.length, home: false },
              { title: "In your pantry", rows: previewHome, count: groups.atHome.length, home: true },
            ]
              .filter((section) => section.rows.length > 0)
              .map((section) => (
                <View key={section.title}>
                  <GrocerySectionHeader title={section.title} count={section.count} />
                  {section.rows.map((item) => (
                    <GroceryRow
                      key={item.id}
                      item={item}
                      checked={false}
                      onToggle={() => setFullOpen(true)}
                      atHome={section.home}
                      usingName={section.home ? coveringName(pantry, item) : undefined}
                      preview
                    />
                  ))}
                </View>
              ))}
            <View className="h-[30px] flex-row items-center justify-center gap-1">
              <Text className="font-inter-medium text-small text-primary">View Grocery List</Text>
              <ChevronRight color={colors.primary} size={15} />
            </View>
          </Pressable>
        )}
      </View>

      {/* Only once there's a list: empty, the empty state above says it all. */}
      {items.length > 0 && (
        <View className="gap-3">
          <Text className="font-inter-semibold text-body text-ink">Shopping Summary</Text>
          <View className="gap-3 rounded-2xl border border-ink-emphasis/10 p-4">
            <View>
              <Text className="font-inter-bold text-heading text-ink-emphasis">₱{formatPeso(total, 0)}</Text>
              <Text className="font-inter-regular text-small text-ink-subtle">Estimated total, minus what's in your pantry</Text>
            </View>
            <View className="h-px bg-ink-emphasis/5" />
            <SummaryRow dotClassName="bg-primary" label="To buy" count={groups.toBuy.length} />
            <SummaryRow dotClassName="bg-ink-placeholder" label="In your pantry" count={groups.atHome.length} />
          </View>
          <View className="rounded-2xl bg-notice-bg p-4">
            <View className="flex-row items-center gap-1.5">
              <Lightbulb color={colors.notice.icon} size={14} />
              <Text className="font-inter-semibold text-body text-ink-emphasis">Tips</Text>
            </View>
            <Text className="mt-1 font-inter-regular text-small text-ink">
              Packaged items are priced as whole packs. Anything you tick goes to your pantry, so it won&apos;t be counted
              next time. Cooked a meal? We&apos;ll ask on Home and take it off your list.
            </Text>
          </View>
        </View>
      )}

      <FullGroceryListSheet
        visible={fullOpen}
        onClose={() => setFullOpen(false)}
        initialTab={tab.key}
        tabs={tabs}
        pantry={pantry}
      />
    </View>
  );
}
