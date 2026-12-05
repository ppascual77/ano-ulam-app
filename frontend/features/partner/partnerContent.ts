// Copy for Partner with AnoUlam (Settings > About): the summary sheet, the
// details page and one page per kind of partner. Text only; each kind's
// colors, icon and in-app preview live in components/partnerTheme.tsx.
//
// The previews and "ways to work together" pitch ideas that aren't built
// yet (a sponsored ingredient line, "get it ready-made", appliance versions,
// expert plans). They're for partners to picture it; build whichever one a
// partner signs up for.

export const PARTNER_EMAIL = "anoulam.app@gmail.com";

/** Who a partner reaches: every line is a real part of the app (recipes,
 *  Price Watch, the meal planner and pantry), no made-up numbers. */
export const PARTNER_AUDIENCE = [
  { title: "Home cooks deciding what’s for ulam", body: "Everyday meals that are sulit and easy to make." },
  { title: "Ready to shop", body: "They check real market prices before they buy." },
  { title: "Planning the week ahead", body: "Meals, groceries and pantry, all in one app." },
] as const;

export type PartnerTypeId = "food-brands" | "meal-prep" | "kitchen" | "wellness";

export type PartnerType = {
  id: PartnerTypeId;
  /** The details page's "Are you a…?" row. */
  question: string;
  teaser: string;
  /** The type page. */
  chip: string;
  headline: string;
  intro: string;
  ways: { title: string; body: string }[];
  gets: { title: string; body: string }[];
  ctaTitle: string;
  ctaBody: string;
  emailSubject: string;
};

export const PARTNER_TYPES: PartnerType[] = [
  {
    id: "food-brands",
    question: "Are you a food or ingredient brand?",
    teaser: "Get your product into the meals people cook.",
    chip: "For food & ingredient brands",
    headline: "Get into the meals people cook",
    intro: "Every AnoUlam recipe lists what goes in it. Make sure your product is the one in the pot.",
    ways: [
      { title: "Sponsored recipes", body: "Recipes built around your product, clearly labeled as sponsored." },
      { title: "Your brand in the ingredient list", body: "Your product named right where the recipe calls for it." },
      { title: "Launches and campaigns", body: "New product? We’ll put it into meals people want to cook." },
    ],
    gets: [
      { title: "Cooks choosing ingredients", body: "Right when they decide what to buy." },
      { title: "Your product in use", body: "Not just seen, but cooked with." },
      { title: "Everyday dishes", body: "The ulam families make every week." },
      { title: "Labeled and honest", body: "Placements cooks can trust." },
    ],
    ctaTitle: "Got a product cooks should know?",
    ctaBody: "Let’s talk about putting it in the meals they make.",
    emailSubject: "Partnership: food or ingredient brand",
  },
  {
    id: "meal-prep",
    question: "Are you a meal prep business or home kitchen?",
    teaser: "Reach cooks on the days they’d rather order.",
    chip: "For meal prep & home kitchens",
    headline: "Be there when they’d rather order",
    intro: "Some days nobody has time to cook. Be the kitchen AnoUlam cooks turn to when that happens.",
    ways: [
      { title: "Featured kitchen", body: "Your kitchen shown to cooks in the areas you serve." },
      { title: "Your version of the meal", body: "Offer your ready-made adobo, sinigang or kare-kare right next to the recipe." },
      { title: "Promos for AnoUlam cooks", body: "Special offers that bring first-time customers to your kitchen." },
    ],
    gets: [
      { title: "Hungry, local customers", body: "People already deciding what to eat." },
      { title: "The right moment", body: "Right when cooking feels like too much." },
      { title: "Your dishes, seen", body: "Next to the meals they already love." },
      { title: "Regulars", body: "Busy weeks come back. So do they." },
    ],
    ctaTitle: "Cooking for busy families?",
    ctaBody: "Let’s talk about bringing your kitchen to AnoUlam.",
    emailSubject: "Partnership: meal prep or home kitchen",
  },
  {
    id: "kitchen",
    question: "Are you a kitchen or appliance brand?",
    teaser: "Show what your cookware can make, meal by meal.",
    chip: "For kitchen & appliance brands",
    headline: "Show what your gear can make",
    intro: "People come to AnoUlam to decide what to cook. Show them how your rice cooker, air fryer or pan makes it easier.",
    ways: [
      { title: "Recipes made for your appliance", body: "Favorite ulam, adapted step by step for your product." },
      { title: "Tips inside Cook Mode", body: "Short how-tos right where cooks follow the steps." },
      { title: "Launches and campaigns", body: "A new model? Show it off through the meals it makes." },
    ],
    gets: [
      { title: "Cooks mid-recipe", body: "Seeing your product when it matters." },
      { title: "Proof, not promises", body: "Real meals made with your gear." },
      { title: "Lasting presence", body: "Recipes stay in the app, week after week." },
      { title: "Practical appeal", body: "For families who cook every day." },
    ],
    ctaTitle: "Making cooking easier?",
    ctaBody: "Let’s talk about showing it in the meals people cook.",
    emailSubject: "Partnership: kitchen or appliance brand",
  },
  {
    id: "wellness",
    question: "Are you in nutrition or wellness?",
    teaser: "Bring healthy eating to everyday, budget meals.",
    chip: "For nutrition & wellness",
    headline: "Make healthy eating affordable",
    intro: "AnoUlam shows the protein, carbs and fat of every meal. Help cooks use it to eat better without spending more.",
    ways: [
      { title: "Expert meal plans", body: "Healthy weekly plans built from budget meals, under your name." },
      { title: "Tips beside the meals", body: "Short, practical advice where people decide what to eat." },
      { title: "Programs for your people", body: "Bring your clients, members or patients to plans that fit their budget." },
    ],
    gets: [
      { title: "People who want to eat better", body: "And are already planning their meals." },
      { title: "Your expertise, credited", body: "Your name on every plan you make." },
      { title: "Advice that sticks", body: "Healthy meals they can actually afford." },
      { title: "A trusted place", body: "Next to honest, real-price meals." },
    ],
    ctaTitle: "Helping people eat better?",
    ctaBody: "Let’s talk about bringing your plans to AnoUlam.",
    emailSubject: "Partnership: nutrition or wellness",
  },
];

export const findPartnerType = (id: string | undefined): PartnerType | undefined => PARTNER_TYPES.find((t) => t.id === id);
