import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getTrendingMeals } from "@/api/trending";
import { useRealMeals } from "./useRealMeals";
import { joinTrending, TRENDING_BADGE_RANKS } from "../trending";

// Under ["meals"], so anything that refreshes the catalog refreshes this too.
export const trendingKeys = { list: ["meals", "trending"] as const };

// Today's and this week's most saved catalog meals, as anonymous totals,
// matched to the catalog (useRealMeals) for their photo and name.
export function useTrendingMeals() {
  const catalog = useRealMeals();
  const query = useQuery({
    queryKey: trendingKeys.list,
    queryFn: () => getTrendingMeals(10),
    staleTime: 5 * 60 * 1000,
  });
  const entries = useMemo(() => joinTrending(query.data ?? [], catalog.data ?? []), [query.data, catalog.data]);
  return { entries, loading: query.isLoading || catalog.isLoading, refetch: query.refetch };
}

// A meal's place in the trending list when it's near the top (meal cards'
// "Trending #N"), else null.
export function useTrendingRank(mealId: string | undefined): number | null {
  const { entries } = useTrendingMeals();
  if (!mealId) return null;
  const rank = entries.find((e) => e.meal.id === mealId)?.rank;
  return rank && rank <= TRENDING_BADGE_RANKS ? rank : null;
}
