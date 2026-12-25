export const priceKeys = {
  items: ["prices", "items"] as const,
  pricedLines: (ingredientIds: string[]) => ["prices", "priced-lines", ingredientIds] as const,
  mealsFor: (ingredientId: string | null) => ["prices", "meals-for", ingredientId] as const,
  weekChanges: (commodityIds: string[]) => ["prices", "week-changes", commodityIds] as const,
};
