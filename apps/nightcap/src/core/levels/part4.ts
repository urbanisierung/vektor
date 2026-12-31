/** Clock Square: bells, a cock, and hands that are bridges twice an hour. */
import type { Recipe } from "../build";
import { M } from "../tuning";

export const PART4: Recipe[] = [
  {
    id: "quarter",
    name: "A Quarter Past",
    says: "Level, the hands are a bridge. Upright, they are none.",
    stock: { statue: 1 },
    par: 1,
    draw(t) {
      t.house(0, 44, 34, { roof: "flat", style: "stone", hue: 0 })
        .wall(44, 0, 33, 4)
        .house(77, 51, 34, { roof: "flat", style: "timber", hue: 2 })
        .hand(60, 33, 16, 640, 0, true)
        .door(6, 34, 1, 10, 24)
        .bed(114, 34);
    },
    plan: ["statue 0 r38", "take 0 t1640"],
  },
  {
    id: "ropes",
    name: "Bell Ropes",
    says: "Whoever walks into the rope rings the bell. There is a way over it, and one below.",
    stock: { pudding: 1, mole: 1, mason: 1 },
    par: 1,
    draw(t) {
      t.house(0, 30, 28, { roof: "flat", style: "stone", hue: 4 })
        .wall(30, 0, 98, 18)
        .poly(M.snow, [
          [30, 18],
          [100, 18],
          [100, 28],
          [30, 28],
        ]) // prettier-ignore
        .bell(64, 31, 26)
        .door(6, 28, 1, 10, 70)
        .bed(118, 18);
    },
    plan: ["mason 0 r42"],
  },
  {
    id: "cockcrow",
    name: "The Early Cock",
    says: "It crows every half minute, and it means it.",
    stock: { song: 1, statue: 1 },
    par: 1,
    draw(t) {
      t.house(0, 40, 26, { roof: "flat", style: "timber", hue: 1 })
        .house(40, 48, 26, { roof: "flat", style: "stone", hue: 3 })
        .house(88, 40, 26, { roof: "flat", style: "plaster", hue: 5 })
        .cock(64, 36, 34, 420, 420)
        .door(6, 26, 1, 14, 16)
        .bed(118, 26);
    },
    plan: ["song 6 r10"],
  },
  {
    id: "tower",
    name: "Up the Clock Tower",
    says: "In at the bottom, and up on the outside.",
    stock: { goat: 1, statue: 1, mole: 1 },
    par: 1,
    draw(t) {
      t.house(0, 44, 14, { roof: "flat", style: "timber", hue: 2 })
        .house(44, 28, 38, { roof: "flat", style: "stone", hue: 0 })
        .wall(72, 0, 27, 6)
        .house(99, 29, 38, { roof: "flat", style: "plaster", hue: 4 })
        .hand(86, 37, 14, 800, 0, true)
        .door(6, 14, 1, 10, 24)
        .bed(116, 38);
    },
    plan: ["goat 0 r24"],
  },
  {
    id: "chimes",
    name: "Snow and Chimes",
    says: "The bell wakes people. It wakes the snow, too.",
    stock: { song: 1, statue: 1 },
    par: 1,
    draw(t) {
      t.house(0, 54, 24, { roof: "flat", style: "stone", hue: 1 })
        .wall(0, 24, 6, 10)
        .wall(54, 0, 10, 14)
        .water(54, 14, 10, 7)
        .wall(64, 0, 64, 24)
        .house(66, 44, 42, { roof: "steep", style: "timber", hue: 4, from: 40 })
        .loose([
          [65, 42],
          [87, 64],
          [84, 69],
          [65, 52],
        ]) // prettier-ignore
        .bell(14, 27, 58)
        .door(8, 24, 1, 8, 16)
        .bed(120, 24);
    },
    plan: ["song 0 t82"],
  },
  {
    id: "carousel",
    name: "Two Clocks",
    says: "One goes a little faster than the other. It always has.",
    stock: { statue: 1 },
    par: 1,
    draw(t) {
      t.house(0, 34, 40, { roof: "flat", style: "stone", hue: 3 })
        .wall(34, 0, 25, 4)
        .house(59, 14, 40, { roof: "flat", style: "timber", hue: 5 })
        .wall(73, 0, 25, 4)
        .house(98, 30, 40, { roof: "flat", style: "plaster", hue: 0 })
        .hand(46, 39, 12, 640, 0, true)
        .hand(85, 39, 12, 840, 0, true)
        .door(5, 40, 1, 12, 20)
        .bed(118, 40);
    },
    plan: ["statue 0 r14", "take 0 t560"],
  },
  {
    id: "vespers",
    name: "Under the Bell",
    says: "Over it, under it, or singing.",
    stock: { pudding: 1, mole: 1, mason: 1 },
    par: 2,
    draw(t) {
      t.wall(0, 0, 128, 14)
        .house(0, 24, 28, { roof: "steep", style: "timber", hue: 2, from: 14 })
        .poly(M.snow, [
          [24, 14],
          [80, 14],
          [80, 28],
          [24, 28],
        ]) // prettier-ignore
        .wall(80, 20, 6, 24, "stone")
        .bell(62, 31, 30)
        .door(28, 28, 1, 10, 80)
        .bed(118, 14);
    },
    plan: ["pudding 0 r36", "mole any y<16"],
  },
  {
    id: "changing",
    name: "The Changing of the Guard",
    says: "Two watches, two houses, one bridge.",
    stock: { mason: 2, statue: 1 },
    par: 2,
    draw(t) {
      t.house(0, 46, 30, { roof: "flat", style: "stone", hue: 4 })
        .wall(46, 0, 36, 24)
        .house(82, 46, 30, { roof: "flat", style: "timber", hue: 1 })
        .door(10, 30, 1, 8, 70)
        .door(117, 30, -1, 8, 70, 900)
        .bed(5, 30, 8)
        .bed(122, 30, 8);
    },
    plan: ["mason 0 r69 y<28", "mason any l59 y<28"],
  },
  {
    id: "fullmoon",
    name: "Full Moon",
    says: "Everybody who is not in bed yet.",
    stock: { feather: 1, mole: 1, mason: 1, statue: 1 },
    par: 3,
    draw(t) {
      t.house(0, 22, 58, { roof: "flat", style: "timber", hue: 3 })
        .wall(22, 0, 106, 10)
        .poly(M.snow, [
          [30, 10],
          [50, 10],
          [49, 24],
          [42, 30],
          [34, 26],
        ]) // prettier-ignore
        .house(82, 26, 20, { roof: "flat", style: "stone", hue: 5, from: 10 })
        .wall(108, 10, 20, 10, "stone")
        .door(4, 58, 1, 60, 16)
        .bed(120, 20);
    },
    plan: ["feather 0 r12", "mole any r26 y<14", "mason any r60 y<14"],
  },
];
