import { View } from "react-native";
import { Bookmark, CalendarDays, Check } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { TileButton } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import type { PantryIngredient } from "@/frontend/core/pantry/types";
import { groupGroceryItems } from "../utils/groupGroceryItems";
import type { GroceryListTab } from "./FullGroceryListSheet";

type GroceryListTilesProps<T extends GroceryListTab> = {
  tabs: T[];
  value: T["key"];
  onChange: (key: T["key"]) => void;
  pantry: PantryIngredient[];
  /** Item ids ticked on this visit (see groupGroceryItems). */
  tickedNow?: ReadonlySet<string>;
};

// Which grocery list to show, as two large buttons side by side (saved meals,
// the meal plan), each with how much it has left to buy.
export function GroceryListTiles<T extends GroceryListTab>({ tabs, value, onChange, pantry, tickedNow }: GroceryListTilesProps<T>) {
  return (
    <View className="flex-row gap-3" accessibilityRole="radiogroup">
      {tabs.map((tab) => {
        const selected = tab.key === value;
        const left = groupGroceryItems(tab.items, pantry, tickedNow).toBuy.length;
        const detail = tab.items.length === 0 ? (tab.loading ? "Loading..." : "Nothing yet") : left === 0 ? "All set" : `${left} to buy`;
        return (
          <TileButton
            key={tab.key}
            Icon={tab.key === "saved" ? Bookmark : CalendarDays}
            title={tab.label}
            detail={detail}
            filled={selected}
            selected={selected}
            corner={selected ? <Check color={colors.white} size={18} strokeWidth={2.5} /> : undefined}
            onPress={() => {
              if (selected) return;
              Haptics.selectionAsync();
              onChange(tab.key);
            }}
          />
        );
      })}
    </View>
  );
}
