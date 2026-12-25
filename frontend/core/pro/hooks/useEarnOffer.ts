import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { hasPendingRecipe } from "@/api/recipes";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { earnOffer } from "../earnOffer";
import { proKeys } from "../queryKeys";
import { usePaysForPro } from "../store/useProStore";
import { useProRewardProgress } from "./useProRewardProgress";

/** The free Pro this person can still earn (see earnOffer), for every
 *  prompt that offers it. `offer` is null until it's known, so nothing pops
 *  in for someone with nothing left to earn; `ready` tells the two apart. */
export function useEarnOffer() {
  const userId = useAuth().session?.user.id ?? null;
  const paysForPro = usePaysForPro();
  const { data: progress } = useProRewardProgress();
  const recipeOpen = !!progress && progress.approvedRecipes === 0;
  const pending = useQuery({
    queryKey: proKeys.pendingRecipe(userId ?? ""),
    queryFn: () => hasPendingRecipe(userId!),
    enabled: !!userId && recipeOpen,
  });
  // A failed check counts as none waiting: the offer still shows.
  const ready = !userId || (!!progress && (!recipeOpen || !pending.isLoading));
  const recipePending = pending.data ?? false;
  const offer = useMemo(
    () => (ready ? earnOffer({ signedIn: !!userId, paysForPro, progress, recipePending }) : null),
    [ready, userId, paysForPro, progress, recipePending],
  );
  return { offer, ready };
}
