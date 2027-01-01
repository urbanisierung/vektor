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
    says: "Whoever walks into the rope rings the bell. And then there is the clock.",
    stock: { mason: 1, statue: 1 },
    par: 2,
    draw(t) {
      t.house(0, 40, 28, { roof: "flat", style: "stone", hue: 4 })
        .house(40, 34, 28, { roof: "flat", style: "timber", hue: 1 })
        .wall(74, 0, 27, 4)
        .house(101, 27, 28, { roof: "flat", style: "stone", hue: 2 })
        .wall(50, 28, 4, 5, "stone")
        .bell(46, 31, 26)
        .hand(87, 27, 13, 720, 1, true)
        .door(6, 28, 1, 8, 48)
        .bed(118, 28);
    },
    plan: ["mason 0 r29", "statue 1 r62", "take any t1430"],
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
    says: "Up on the outside, over the hand, and in through the roof.",
    stock: { goat: 1, pudding: 1 },
    par: 2,
    draw(t) {
      t.house(0, 44, 14, { roof: "flat", style: "timber", hue: 2 })
        .house(44, 28, 38, { roof: "flat", style: "stone", hue: 0 })
        .wall(72, 0, 27, 6)
        .house(99, 29, 24, { roof: "flat", style: "plaster", hue: 4 })
        .wall(99, 24, 4, 14, "stone")
        .snow(103, 34, 25, 4)
        .hand(86, 37, 14, 800, 0, true)
        .door(6, 14, 1, 10, 24)
        .bed(118, 24);
    },
    plan: ["goat 0 r24", "pudding any r107 y>30"],
  },
  {
    id: "chimes",
    name: "Snow and Chimes",
    says: "The bell wakes people. It wakes the snow, too.",
    stock: { song: 1, statue: 1, mason: 1 },
    par: 2,
    draw(t) {
      t.house(0, 54, 24, { roof: "flat", style: "stone", hue: 1 })
        .wall(0, 24, 6, 10)
        .wall(54, 0, 10, 14)
        .water(54, 14, 10, 7)
        .wall(64, 0, 64, 24)
        .house(66, 38, 42, { roof: "steep", style: "timber", hue: 4, from: 40 })
        .house(108, 20, 34, { roof: "flat", style: "plaster", hue: 2, from: 24 })
        .loose([
          [65, 42],
          [87, 64],
          [84, 69],
          [65, 52],
        ]) // prettier-ignore
        .bell(14, 27, 58)
        .door(8, 24, 1, 8, 16)
        .bed(120, 34);
    },
    plan: ["song 0 t82", "mason any r88"],
  },
  {
    id: "carousel",
    name: "Two Clocks",
    says: "One goes a little faster than the other. It always has.",
    stock: { statue: 1, goat: 1 },
    par: 2,
    draw(t) {
      t.house(0, 34, 36, { roof: "flat", style: "stone", hue: 3 })
        .wall(34, 0, 25, 4)
        .house(59, 14, 36, { roof: "flat", style: "timber", hue: 5 })
        .wall(73, 0, 25, 4)
        .house(98, 10, 36, { roof: "flat", style: "timber", hue: 1 })
        .house(108, 20, 54, { roof: "flat", style: "plaster", hue: 0 })
        .hand(46, 35, 12, 640, 0, true)
        .hand(85, 35, 12, 840, 0, true)
        .door(5, 36, 1, 12, 20)
        .bed(119, 54);
    },
    plan: ["statue 0 r14", "take 0 t560", "goat any r100"],
  },
  {
    id: "vespers",
    name: "Under the Bell",
    says: "Over it, under it, or singing. And then up again.",
    stock: { pudding: 1, mole: 1, mason: 1 },
    par: 3,
    draw(t) {
      t.wall(0, 0, 128, 14)
        .house(0, 24, 28, { roof: "steep", style: "timber", hue: 2, from: 14 })
        .poly(M.snow, [
          [24, 14],
          [76, 14],
          [76, 28],
          [24, 28],
        ]) // prettier-ignore
        .wall(76, 20, 6, 24, "stone")
        .house(108, 20, 25, { roof: "flat", style: "plaster", hue: 3, from: 14 })
        .bell(58, 31, 30)
        .door(28, 28, 1, 10, 60)
        .bed(119, 25);
    },
    plan: ["pudding 0 r44", "mole any y<16", "take any t1094", "mason any r85"],
  },
  {
    id: "changing",
    name: "The Changing of the Guard",
    says: "The upper watch goes down, the lower watch goes up. There is one feather for both.",
    stock: { feather: 1, statue: 1, mole: 1, mason: 1 },
    par: 3,
    draw(t) {
      t.wall(0, 0, 128, 14)
        .house(13, 27, 50, { roof: "flat", style: "stone", hue: 4, from: 26 })
        .house(56, 26, 40, { roof: "gable", style: "timber", hue: 1, from: 28 })
        .house(118, 10, 24, { roof: "flat", style: "timber", hue: 5, from: 14 })
        .poly(M.snow, [
          [84, 14],
          [97, 14],
          [96, 24],
          [91, 29],
          [86, 23],
        ]) // prettier-ignore
        .draught(0, 12, 14, 54)
        .door(23, 50, 1, 8, 40)
        .door(80, 14, -1, 8, 40, 540)
        .bed(123, 24, 8)
        .bed(18, 50, 8);
    },
    plan: ["feather 0 r30", "mole any r74", "take any t1600", "mason any r98"],
  },
  {
    id: "fullmoon",
    name: "Full Moon",
    says: "Everybody who is not in bed yet.",
    stock: { feather: 1, mole: 1, mason: 1, goat: 1, statue: 1 },
    par: 4,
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
        .house(62, 38, 26, { roof: "flat", style: "stone", hue: 5, from: 10 })
        .house(100, 28, 38, { roof: "flat", style: "plaster", hue: 1, from: 10 })
        .door(4, 58, 1, 60, 24)
        .bed(118, 38);
    },
    plan: [
      "feather 0 r10",
      "mole any r26 y<14",
      "take any t989",
      "goat any r51 y<14",
      "mason any r77 y>20",
      "take 59 t1300 r45",
    ],
  },
];
