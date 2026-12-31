/** Chimney Hill: goats, warm air, cats, a song and a stork. */
import type { Recipe } from "../build";
import { M } from "../tuning";

export const PART2: Recipe[] = [
  {
    id: "goat",
    name: "Mountain Goat",
    says: "The goat climbs any wall. What it holds on to is the dream.",
    stock: { goat: 3 },
    par: 1,
    draw(t) {
      t.house(0, 60, 14, { roof: "flat", style: "plaster", hue: 0 })
        .house(60, 40, 40, { roof: "flat", style: "timber", hue: 3 })
        .house(100, 28, 40, { roof: "flat", style: "plaster", hue: 5 })
        .door(6, 14, 1, 10, 66)
        .bed(116, 40);
    },
    plan: ["goat 0 r40"],
  },
  {
    id: "draught",
    name: "Warm Air",
    says: "Over a fire a feather rises.",
    stock: { feather: 2 },
    par: 1,
    draw(t) {
      t.house(0, 50, 26, { roof: "flat", style: "timber", hue: 1 })
        .wall(50, 0, 8, 4)
        .house(58, 26, 48, { roof: "flat", style: "brick", hue: 4 })
        .house(84, 44, 42, { roof: "flat", style: "plaster", hue: 2 })
        .draught(50, 57, 4, 52)
        .door(6, 26, 1, 12, 40)
        .bed(114, 42);
    },
    plan: ["feather 0 r30"],
  },
  {
    id: "cats",
    name: "Two Cats",
    says: "Who hears the song walks with the singer, and nothing can wake them. Cats like it, too.",
    stock: { song: 2 },
    par: 1,
    draw(t) {
      t.house(0, 40, 26, { roof: "flat", style: "timber", hue: 5 })
        .house(40, 40, 26, { roof: "gable", style: "plaster", hue: 0 })
        .house(80, 48, 26, { roof: "flat", style: "timber", hue: 2 })
        .cat(48, 30)
        .cat(90, 26)
        .door(6, 26, 1, 12, 18)
        .bed(118, 26);
    },
    plan: ["song 6 r20"],
  },
  {
    id: "aunt",
    name: "Aunt Philomena",
    says: "She comes from the other side, and she is hard to overhear.",
    stock: { song: 1 },
    par: 1,
    draw(t) {
      t.house(0, 26, 22, { roof: "flat", style: "plaster", hue: 3 })
        .house(26, 40, 30, { roof: "flat", style: "timber", hue: 4 })
        .house(66, 22, 30, { roof: "flat", style: "brick", hue: 1 })
        .wall(88, 0, 10, 3)
        .house(98, 30, 42, { roof: "flat", style: "plaster", hue: 0 })
        .wall(72, 37, 26, 5, "wood")
        .door(34, 30, 1, 10, 30, 60)
        .door(110, 42, -1, 1, 60, 60)
        .bed(8, 22);
    },
    plan: ["song 1 l105"],
  },
  {
    id: "stork",
    name: "The Stork's Shift",
    says: "The stork takes whoever steps into its nest, one at a time.",
    stock: { statue: 1 },
    par: 1,
    draw(t) {
      t.house(0, 34, 44, { roof: "gable", style: "timber", hue: 2 })
        .house(34, 44, 34, { roof: "flat", style: "brick", hue: 5 })
        .wall(78, 0, 22, 3)
        .house(100, 28, 24, { roof: "flat", style: "plaster", hue: 1 })
        .stork(56, 34, 106, 24, 1)
        .door(38, 34, 1, 8, 110)
        .bed(120, 24);
    },
    plan: ["statue 1 r66", "take 1 t4200"],
  },
  {
    id: "slowfirst",
    name: "The Slow One First",
    says: "Who digs is slow, and the others catch up. Only one dream fits into a head.",
    stock: { mole: 1, goat: 1 },
    par: 2,
    draw(t) {
      t.house(0, 26, 40, { roof: "gable", style: "plaster", hue: 4 })
        .wall(26, 0, 64, 16)
        .poly(M.snow, [
          [36, 16],
          [88, 16],
          [84, 30],
          [74, 38],
          [56, 41],
          [44, 34],
        ]) // prettier-ignore
        .house(90, 38, 38, { roof: "flat", style: "timber", hue: 1 })
        .door(29, 16, 1, 8, 50)
        .bed(118, 38);
    },
    plan: ["mole 0 r33", "goat any r88"],
  },
  {
    id: "sweep",
    name: "The Sweep's Way Home",
    says: "In at the bottom, out at the top.",
    stock: { mole: 1, feather: 2, goat: 1 },
    par: 3,
    draw(t) {
      t.wall(0, 0, 128, 8)
        .house(0, 24, 40, { roof: "steep", style: "timber", hue: 0, from: 8 })
        .poly(M.snow, [
          [44, 8],
          [60, 8],
          [60, 34],
          [52, 32],
          [46, 22],
        ]) // prettier-ignore
        .wall(60, 14, 5, 34, "brick")
        .wall(74, 8, 5, 40, "brick")
        .house(79, 30, 44, { roof: "flat", style: "plaster", hue: 3, from: 8 })
        .house(109, 19, 38, { roof: "flat", style: "timber", hue: 5, from: 8 })
        .draught(65, 73, 8, 52)
        .door(26, 8, 1, 10, 50)
        .bed(119, 38);
    },
    plan: ["mole 0 r32", "feather any r62", "feather any r62 y<14 t1500"],
  },
  {
    id: "choir",
    name: "Rehearsal",
    says: "Two groups, one singer, and a cat in the middle.",
    stock: { song: 1, statue: 1 },
    par: 1,
    draw(t) {
      t.house(0, 44, 30, { roof: "flat", style: "brick", hue: 2 })
        .house(44, 40, 30, { roof: "step", style: "plaster", hue: 4 })
        .house(84, 44, 30, { roof: "flat", style: "timber", hue: 3 })
        .cat(64, 42)
        .cat(76, 34)
        .door(6, 30, 1, 14, 14)
        .bed(118, 30);
    },
    plan: ["song 6 r20"],
  },
  {
    id: "everybodyup",
    name: "Everybody Up",
    says: "The whole choir lives at the very top.",
    stock: { goat: 1, mason: 1, feather: 1 },
    par: 2,
    draw(t) {
      t.house(0, 34, 12, { roof: "flat", style: "timber", hue: 1 })
        .house(34, 30, 34, { roof: "flat", style: "plaster", hue: 0 })
        .house(64, 30, 46, { roof: "flat", style: "brick", hue: 5 })
        .house(94, 34, 46, { roof: "flat", style: "timber", hue: 2 })
        .door(4, 12, 1, 45, 24)
        .bed(118, 46);
    },
    plan: ["goat 0 r20", "mason any r40 y>30"],
  },
];
