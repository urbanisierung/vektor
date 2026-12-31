/** Thatchers' Row: snow, straw, and the first four dreams. */
import type { Recipe } from "../build";
import { M } from "../tuning";

export const PART0: Recipe[] = [
  {
    id: "drift",
    name: "The Drift",
    says: "The mole goes through snow. Give it to one who walks towards the drift.",
    stock: { mole: 3 },
    par: 1,
    draw(t) {
      t.house(0, 44, 20, { roof: "flat", style: "timber", hue: 1 })
        .house(44, 36, 20, { roof: "flat", style: "plaster", hue: 2 })
        .house(80, 48, 20, { roof: "flat", style: "timber", hue: 3 })
        .poly(M.snow, [
          [52, 20],
          [79, 20],
          [77, 34],
          [70, 43],
          [62, 45],
          [55, 38],
        ]) // prettier-ignore
        .door(8, 20, 1, 8, 100)
        .bed(114, 20);
    },
    plan: ["mole 0 r40"],
  },
  {
    id: "pudding",
    name: "Snow Pudding",
    says: "Somebody dreams that the snow is pudding, and spoons straight down.",
    stock: { pudding: 2 },
    par: 1,
    draw(t) {
      t.wall(0, 0, 128, 12)
        .house(0, 26, 40, { roof: "gable", style: "timber", hue: 1, from: 12 })
        .house(98, 30, 34, { roof: "gable", style: "plaster", hue: 4, from: 18 })
        .poly(M.snow, [
          [26, 18],
          [98, 18],
          [98, 28],
          [88, 26],
          [70, 26],
          [40, 26],
          [26, 27],
        ]) // prettier-ignore
        .door(34, 26, 1, 10, 80)
        .bed(118, 12);
    },
    plan: ["pudding 0 r60"],
  },
  {
    id: "halt",
    name: "No Further",
    says: "A statue turns whoever comes face to face with it. Call the dream back, and it walks on the way it looks.",
    stock: { statue: 2 },
    par: 1,
    draw(t) {
      t.house(0, 22, 30, { roof: "flat", style: "plaster", hue: 0 })
        .house(22, 40, 40, { roof: "flat", style: "timber", hue: 2 })
        .house(62, 32, 40, { roof: "flat", style: "plaster", hue: 5 })
        .wall(94, 0, 34, 3)
        .door(44, 40, 1, 12, 80)
        .bed(6, 30);
    },
    plan: ["statue 0 r80", "take 0 t1400"],
  },
  {
    id: "feather",
    name: "One Feather",
    says: "Whoever touches a dreamer takes over the dream. What the first one is at, it dreams to the end.",
    stock: { feather: 3 },
    par: 1,
    draw(t) {
      t.house(0, 34, 56, { roof: "flat", style: "timber", hue: 3 })
        .house(34, 26, 56, { roof: "flat", style: "brick", hue: 1 })
        .house(60, 30, 14, { roof: "flat", style: "plaster", hue: 4 })
        .house(90, 38, 14, { roof: "flat", style: "timber", hue: 0 })
        .door(6, 56, 1, 14, 36)
        .bed(114, 14);
    },
    plan: ["feather 0 r50"],
  },
  {
    id: "passing",
    name: "Pass It On",
    says: "One mole for three drifts.",
    stock: { mole: 1 },
    par: 1,
    draw(t) {
      t.house(0, 38, 24, { roof: "flat", style: "plaster", hue: 5 })
        .house(38, 46, 24, { roof: "flat", style: "timber", hue: 1 })
        .house(84, 44, 24, { roof: "flat", style: "plaster", hue: 2 })
        .poly(M.snow, [
          [34, 24],
          [50, 24],
          [48, 36],
          [42, 40],
          [36, 34],
        ]) // prettier-ignore
        .poly(M.snow, [
          [60, 24],
          [80, 24],
          [78, 38],
          [70, 46],
          [63, 40],
        ]) // prettier-ignore
        .poly(M.snow, [
          [90, 24],
          [106, 24],
          [104, 35],
          [98, 40],
          [92, 36],
        ]) // prettier-ignore
        .door(8, 24, 1, 10, 70)
        .bed(118, 24);
    },
    plan: ["mole 0 r20"],
  },
  {
    id: "hollow",
    name: "The Hollow Hill",
    says: "Somebody built a cottage, and then it snowed for a week.",
    stock: { mole: 1, pudding: 1 },
    par: 2,
    draw(t) {
      t.wall(0, 0, 128, 18)
        .house(0, 34, 32, { roof: "flat", style: "timber", hue: 2, from: 18 })
        .wall(72, 18, 10, 44, "brick")
        .poly(M.snow, [
          [34, 18],
          [110, 18],
          [106, 28],
          [96, 42],
          [84, 60],
          [70, 64],
          [56, 60],
          [44, 48],
          [34, 36],
        ]) // prettier-ignore
        .poly(M.air, [
          [42, 18],
          [72, 18],
          [72, 24],
          [66, 26],
          [50, 26],
          [43, 23],
        ]) // prettier-ignore
        .door(6, 32, 1, 10, 70)
        .bed(68, 18);
    },
    plan: ["mole 0 r24", "pudding any r56 y<33"],
  },
  {
    id: "seven",
    name: "Seven and Seven",
    says: "The number on a house says how many beds are free.",
    stock: { statue: 2 },
    par: 1,
    need: 12,
    draw(t) {
      t.house(50, 28, 50, { roof: "flat", style: "timber", hue: 4 })
        .house(28, 22, 38, { roof: "flat", style: "plaster", hue: 1 })
        .house(0, 28, 26, { roof: "flat", style: "timber", hue: 0 })
        .house(78, 18, 40, { roof: "flat", style: "plaster", hue: 3 })
        .house(96, 20, 28, { roof: "flat", style: "timber", hue: 5 })
        .wall(116, 0, 12, 3)
        .door(56, 50, 1, 14, 90)
        .bed(108, 28, 7)
        .bed(6, 26, 7);
    },
    plan: ["statue 7 r70", "take 7 t1600"],
  },
  {
    id: "barn",
    name: "Through the Thatch",
    says: "A dream can be given in mid-air.",
    stock: { pudding: 1, feather: 2 },
    par: 2,
    draw(t) {
      t.wall(0, 0, 128, 6)
        .house(0, 24, 58, { roof: "gable", style: "timber", hue: 2, from: 6 })
        .house(104, 24, 58, { roof: "gable", style: "timber", hue: 3, from: 12 })
        .thatch(24, 45, 80, 4)
        .wall(24, 6, 3, 39, "wood")
        .door(30, 49, 1, 12, 64)
        .bed(118, 6);
    },
    plan: ["pudding 0 r60", "feather any fall"],
  },
  {
    id: "wedding",
    name: "After the Wedding",
    says: "Fifty guests, and all of them walk in their sleep.",
    stock: { feather: 2, mole: 1, statue: 1, pudding: 1 },
    par: 2,
    draw(t) {
      t.house(0, 40, 54, { roof: "flat", style: "timber", hue: 1 })
        .wall(40, 0, 88, 12)
        .poly(M.snow, [
          [68, 12],
          [102, 12],
          [100, 30],
          [92, 44],
          [80, 46],
          [71, 34],
        ]) // prettier-ignore
        .door(4, 54, 1, 50, 14)
        .bed(118, 12);
    },
    plan: ["feather 0 r30", "mole any r60 y<20"],
  },
];
