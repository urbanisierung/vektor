/** What money is good for: six things, each changes how one gets away. */
import type { Owned, World } from "./world";

export const GOODS: readonly { id: keyof Owned; name: string; says: string; price: number }[] = [
  { id: "friend", name: "A card for ten coats", says: "Every sprayer in town takes half.", price: 120 }, // prettier-ignore
  { id: "band", name: "A wireless with a police band", says: "Map and small map show where they are.", price: 150 }, // prettier-ignore
  { id: "tyres", name: "Rain tyres", says: "Wet streets hold you as dry ones do.", price: 200 },
  {
    id: "tank",
    name: "A larger flask",
    says: "Five shots of colour instead of three.",
    price: 260,
  },
  { id: "suitcase", name: "A suitcase of coats", says: "Change your coat anywhere. Best where nobody looks.", price: 350 }, // prettier-ignore
  { id: "oil", name: "Oil for the atomiser", says: "Your colour survives rain, and the docks pay full price.", price: 480 }, // prettier-ignore
];
export function buy(w: World, id: keyof Owned): boolean {
  const g = GOODS.find((o) => o.id === id)!;
  if (w.owned[id] || w.money < g.price) return false;
  w.money -= g.price;
  w.owned[id] = true;
  return true;
}
