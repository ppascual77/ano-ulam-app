import type { PantryMealMatch } from "@/frontend/core/pantry/matching";
import { pantryNameLower } from "@/frontend/core/pantry/pantryName";

const NAMED = 2;

/** "Buy sesame oil and oyster sauce"; for a meal they can cook as it is,
 *  "Without bay leaf and black peppercorns". */
export function missingLine({ tier, missing }: Pick<PantryMealMatch, "tier" | "missing">): string {
  if (!missing.length) return "You have everything";
  const names = missing.slice(0, NAMED).map((m) => pantryNameLower(m.name));
  const more = missing.length - names.length;
  return `${tier === "cookNow" ? "Without" : "Buy"} ${more ? `${names.join(", ")} and ${more} more` : names.join(" and ")}`;
}
