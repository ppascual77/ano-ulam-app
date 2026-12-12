import { useMemo, useState } from "react";
import { FlatList, Keyboard, Pressable, ScrollView, View } from "react-native";
import { AppText } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { useRealMeals } from "@/frontend/core/meals/hooks/useRealMeals";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { useSavedMeals } from "@/frontend/core/saved/hooks/useSavedMeals";
import type { PostRecipe } from "@/api/posts";
import { searchRecipes } from "../utils/recipeSearch";
import { PickerMessage, PickerPage, PickerRow, PickerSheet, PickerSkeleton, type PickerSheetProps } from "./PickerSheet";
import { RecipeThumb } from "./PostRecipeCard";

const MAX_QUERY = 80;
// Your latest saved recipes, as circles on top.
const MAX_SAVED = 10;

type RecipePickerSheetProps = PickerSheetProps & { onSelect: (recipe: PostRecipe) => void };
type Recipe = MealType & { id: string };

// "What did you cook?": the AnoUlam recipes, with your saved ones on top.
// The keyboard stays down until the search box is tapped, so those are a
// tap away.
export function RecipePickerSheet({ visible, ...props }: RecipePickerSheetProps) {
  return (
    <PickerSheet visible={visible} onClose={props.onClose}>
      <RecipeSearch {...props} />
    </PickerSheet>
  );
}

function RecipeSearch({ onClose, onSelect, keyboardSpace }: Omit<RecipePickerSheetProps, "visible">) {
  const [text, setText] = useState("");
  const typed = text.trim();
  // The catalog: approved recipes only, the ones everyone can open.
  const { data: catalog, isError, isFetching, refetch } = useRealMeals();
  const { data: savedMeals } = useSavedMeals();

  const recipes = useMemo(() => (catalog ?? []).filter((meal): meal is Recipe => !!meal.id), [catalog]);
  // Only saved ones still in the catalog can be linked. Latest saved first.
  const saved = useMemo(() => {
    const byId = new Map<string | undefined, Recipe>(recipes.map((meal) => [meal.id, meal]));
    return (savedMeals ?? []).flatMap((entry) => byId.get(entry.id) ?? []).slice(0, MAX_SAVED);
  }, [recipes, savedMeals]);

  const choose = (meal: Recipe) => {
    Keyboard.dismiss();
    onSelect({ id: meal.id, name: meal.name, image_url: meal.image_url ?? null });
  };

  return (
    <PickerPage
      title="What did you cook?"
      onClose={onClose}
      keyboardSpace={keyboardSpace}
      search={{ value: text, onChange: setText, placeholder: "Search AnoUlam recipes", label: "Search recipes", maxLength: MAX_QUERY }}
    >
      {!catalog ? (
        isError && !isFetching ? (
          <PickerMessage title="Couldn't load the recipes" body="Check your connection and try again." onRetry={() => void refetch()} />
        ) : (
          <PickerSkeleton label="Loading recipes" square />
        )
      ) : (
        <FlatList
          data={typed ? searchRecipes(recipes, typed) : recipes}
          keyExtractor={(meal) => meal.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16 }}
          ListHeaderComponent={
            typed ? undefined : (
              <>
                {saved.length > 0 && <SavedRecipes recipes={saved} onSelect={choose} />}
                <SectionTitle>All recipes</SectionTitle>
              </>
            )
          }
          renderItem={({ item: meal }) => (
            <PickerRow
              leading={<RecipeThumb imageUrl={meal.image_url} />}
              title={meal.name}
              subtitle={meal.total_time ? `${meal.total_time} min` : null}
              onPress={() => choose(meal)}
            />
          )}
          ListEmptyComponent={<PickerMessage title="No matches" body="That recipe isn't on AnoUlam yet. Try another name." />}
        />
      )}
    </PickerPage>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <View className="px-5 pb-1 pt-3">
      <AppText variant="sheetSection" dot accessibilityRole="header">
        {children}
      </AppText>
    </View>
  );
}

// A sideways row of round photos; one cut off at the edge says there's more.
function SavedRecipes({ recipes, onSelect }: { recipes: Recipe[]; onSelect: (meal: Recipe) => void }) {
  return (
    <View className="pb-2">
      <SectionTitle>Your saved recipes</SectionTitle>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // 8, not 20: the photos are narrower than their labels' column, so
        // this lines the first one up with the title.
        contentContainerStyle={{ paddingHorizontal: 8, paddingTop: 8 }}
      >
        {recipes.map((meal) => (
          <Pressable
            key={meal.id}
            onPress={() => onSelect(meal)}
            accessibilityRole="button"
            accessibilityLabel={meal.name}
            className="w-20 items-center gap-1.5 px-1 active:opacity-70"
          >
            <RecipeThumb imageUrl={meal.image_url} size="circle" />
            <Text numberOfLines={2} className="text-center font-inter-medium text-small text-web-ink-soft">
              {meal.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
