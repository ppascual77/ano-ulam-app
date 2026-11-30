import oil from "../../assets/icons/oil-icon.png";
import other from "../../assets/icons/other-icon.png";
import pork from "../../assets/icons/pork-icon.png";
import spices from "../../assets/icons/spices-icon.png";
import veg from "../../assets/icons/vegetable.icon.png";

// Pork Adobo's ingredients and steps for the ingredients and steps sections.
// SAMPLE: written to read believably, not taken from the catalog. Replace with the
// catalog's lines before posting. `base` is the quantity for BASE_SERVINGS and
// `scaled` for SCALED_SERVINGS (the servings tap in the ingredients section).
export const BASE_SERVINGS = 4;
export const SCALED_SERVINGS = 6;

export const INGREDIENTS = [
  { icon: pork, name: "Pork belly", base: "1 kg", scaled: "1.5 kg" },
  { icon: veg, name: "Patatas", base: "2 pcs", scaled: "3 pcs" },
  { icon: spices, name: "Bawang", base: "1 head", scaled: "1½ heads" },
  { icon: other, name: "Toyo", base: "½ cup", scaled: "¾ cup" },
  { icon: other, name: "Suka", base: "⅓ cup", scaled: "½ cup" },
  { icon: veg, name: "Laurel", base: "2 leaves", scaled: "3 leaves" },
  { icon: oil, name: "Mantika", base: "1 tbsp", scaled: "1½ tbsp" },
];

export const STEPS = [
  { title: "Brown the pork", detail: "Medium heat, about 8 minutes" },
  { title: "Add garlic and patatas", detail: "Sauté until fragrant" },
  { title: "Pour in toyo and suka", detail: "Don't stir until it boils" },
  { title: "Add laurel and pepper", detail: "Bring it to a boil" },
  { title: "Simmer 40 minutes", detail: "Until the pork is tender", timer: true },
];
