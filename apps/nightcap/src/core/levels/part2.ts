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
    stock: { song: 1, mason: 1 },
    par: 2,
    draw(t) {
      t.house(0, 40, 26, { roof: "flat", style: "timber", hue: 5 })
        .house(40, 40, 26, { roof: "gable", style: "plaster", hue: 0 })
        .house(80, 30, 26, { roof: "flat", style: "timber", hue: 2 })
        .house(110, 18, 37, { roof: "flat", style: "plaster", hue: 3 })
        .cat(48, 30)
        .cat(98, 26)
        .door(6, 26, 1, 12, 18)
        .bed(120, 37);
    },
    plan: ["song 6 r20", "mason 0 r88"],
  },
  {
    id: "aunt",
    name: "Aunt Philomena",
    says: "She comes from the other side, and she is hard to overhear.",
    stock: { song: 1, feather: 1 },
    par: 2,
    draw(t) {
      t.house(0, 26, 12, { roof: "flat", style: "plaster", hue: 3 })
        .house(26, 40, 40, { roof: "flat", style: "timber", hue: 4 })
        .house(66, 22, 40, { roof: "flat", style: "brick", hue: 1 })
        .wall(88, 0, 10, 3)
        .house(98, 30, 52, { roof: "flat", style: "plaster", hue: 0 })
        .wall(72, 47, 26, 5, "wood")
        .door(34, 40, 1, 10, 30, 60)
        .door(110, 52, -1, 1, 60, 60)
        .bed(8, 12);
    },
    plan: ["song 1 l105", "feather any l28 fall"],
  },
  {
    id: "stork",
    name: "The Stork's Shift",
    says: "The stork takes whoever steps into its nest, one at a time. Over there, somebody has to be first.",
    stock: { statue: 1, mole: 1 },
    par: 2,
    draw(t) {
      t.house(0, 34, 44, { roof: "gable", style: "timber", hue: 2 })
        .house(34, 44, 34, { roof: "flat", style: "brick", hue: 5 })
        .wall(78, 0, 18, 3)
        .house(96, 32, 24, { roof: "flat", style: "plaster", hue: 1 })
        .poly(M.snow, [
          [105, 24],
          [120, 24],
          [118, 34],
          [112, 39],
          [107, 33],
        ]) // prettier-ignore
        .stork(56, 34, 100, 24, 1)
        .door(38, 34, 1, 8, 110)
        .bed(124, 24);
    },
    plan: ["mole 0 r46", "statue 1 r66", "take 1 t4200"],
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
    says: "Out, round and back again, and a cat sleeps at the edge.",
    stock: { song: 1, statue: 1, feather: 1 },
    par: 3,
    draw(t) {
      t.house(0, 16, 8, { roof: "flat", style: "timber", hue: 3 })
        .house(16, 40, 36, { roof: "flat", style: "brick", hue: 2 })
        .house(56, 40, 36, { roof: "step", style: "plaster", hue: 4 })
        .wall(96, 0, 32, 3)
        .cat(24, 36)
        .cat(76, 46)
        .door(40, 36, 1, 12, 16)
        .bed(5, 8);
    },
    plan: ["song 6 r51", "statue 0 r80", "take 0 t471", "feather any l18"],
  },
  {
    id: "everybodyup",
    name: "Everybody Up",
    says: "The whole choir lives at the very top.",
    stock: { goat: 1, mason: 1, feather: 1 },
    par: 3,
    draw(t) {
      t.house(0, 32, 10, { roof: "flat", style: "timber", hue: 1 })
        .house(32, 28, 30, { roof: "flat", style: "plaster", hue: 0 })
        .house(60, 28, 42, { roof: "flat", style: "brick", hue: 5 })
        .wall(88, 0, 9, 4)
        .house(97, 31, 57, { roof: "flat", style: "timber", hue: 2 })
        .draught(88, 96, 4, 60)
        .door(4, 10, 1, 45, 24)
        .bed(118, 57);
    },
    plan: ["goat 0 r20", "mason any r36 y>28", "feather any r80 y>40", "take 44 r50 y>28"],
  },
];
