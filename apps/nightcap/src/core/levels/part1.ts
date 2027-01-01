/** Canal Side: water, washing lines, pillows. */
import type { Recipe } from "../build";
import type { Draft } from "../build";
import { M } from "../tuning";

/** A canal between two walls: its water ends two cells below the banks. */
const canal = (t: Draft, x: number, w: number, bank: number, deep = 10): Draft =>
  t.water(x, Math.max(0, bank - deep), w, Math.min(deep, bank) - 2);

export const PART1: Recipe[] = [
  {
    id: "pillows",
    name: "Twelve Pillows",
    says: "The mason lays a stair of twelve pillows, up and ahead.",
    stock: { mason: 3 },
    par: 1,
    draw(t) {
      t.house(0, 20, 34, { roof: "right", style: "brick", hue: 1 })
        .wall(20, 0, 60, 18)
        .house(80, 48, 28, { roof: "flat", style: "brick", hue: 3 })
        .door(24, 18, 1, 8, 110)
        .bed(114, 28);
    },
    plan: ["mason 0 r57"],
  },
  {
    id: "swim",
    name: "Across the Canal",
    says: "Who dreams of swimming, swims. The others would wake up in the cold water.",
    stock: { swimmer: 3 },
    par: 1,
    draw(t) {
      t.house(0, 42, 18, { roof: "flat", style: "brick", hue: 0 });
      canal(t.wall(42, 0, 40, 6), 42, 40, 18, 12);
      t.house(82, 46, 18, { roof: "flat", style: "brick", hue: 2 })
        .door(6, 18, 1, 10, 60)
        .bed(114, 18);
    },
    plan: ["swimmer 0 r30"],
  },
  {
    id: "washing",
    name: "Washing Day",
    says: "A clothes line catches whoever falls on it.",
    stock: { mason: 1, swimmer: 1 },
    par: 2,
    draw(t) {
      t.house(0, 34, 40, { roof: "flat", style: "brick", hue: 4 });
      canal(t.wall(34, 0, 50, 4), 34, 50, 16, 12);
      t.house(84, 18, 16, { roof: "flat", style: "plaster", hue: 1 });
      canal(t.wall(102, 0, 14, 4), 102, 14, 16, 12);
      t.house(116, 12, 16, { roof: "flat", style: "brick", hue: 2 })
        .line(35, 36, 54, 19)
        .line(51, 53, 88, 24)
        .door(6, 40, 1, 12, 48)
        .bed(122, 16);
    },
    plan: ["mason 0 r31", "swimmer 0 r92 y<20"],
  },
  {
    id: "wrongway",
    name: "The Wrong Way Round",
    says: "Upstairs is where they came from. Stairs are also walls.",
    stock: { mason: 1, statue: 1 },
    par: 2,
    draw(t) {
      t.house(0, 34, 30, { roof: "flat", style: "brick", hue: 5, from: 24 })
        .wall(0, 0, 100, 18)
        .wall(0, 18, 4, 6);
      canal(t.wall(100, 0, 14, 6), 100, 14, 18, 12);
      t.house(114, 14, 38, { roof: "gable", style: "timber", hue: 2 })
        .door(8, 18, 1, 10, 30)
        .bed(6, 30);
    },
    plan: ["statue 0 r92", "mason 1 l58", "take 0 t1500"],
  },
  {
    id: "folding",
    name: "Bunched Up",
    says: "A canal is no place for stragglers. Pen them in, and let them walk up and down for a while.",
    stock: { swimmer: 1, statue: 1 },
    par: 2,
    draw(t) {
      t.house(0, 14, 40, { roof: "gable", style: "timber", hue: 1 }).house(14, 44, 20, {
        roof: "flat",
        style: "brick",
        hue: 3,
      });
      canal(t.wall(58, 0, 34, 6), 58, 34, 20, 14);
      t.house(92, 36, 20, { roof: "flat", style: "plaster", hue: 5 })
        .door(18, 20, 1, 10, 170)
        .bed(118, 20);
    },
    plan: ["statue 0 r34", "take 0 t2400", "swimmer any r40"],
  },
  {
    id: "cushion",
    name: "A Soft Landing",
    says: "Pillows are the softest thing there is, from any height. Somebody is up early.",
    stock: { mason: 1, swimmer: 1 },
    par: 2,
    draw(t) {
      t.house(0, 60, 54, { roof: "flat", style: "brick", hue: 2, from: 20 }).wall(0, 0, 20, 14);
      canal(t.wall(20, 0, 20, 3), 20, 20, 14, 11);
      t.wall(40, 0, 88, 14)
        .wall(0, 14, 4, 6)
        .door(8, 14, 1, 1, 60)
        .door(6, 54, 1, 12, 60, 900)
        .bed(118, 14);
    },
    plan: ["swimmer 0 r12", "mason 0 r59"],
  },
  {
    id: "culvert",
    name: "Under the Canal",
    says: "There is a way below. To the mole, pillows are as good as snow.",
    stock: { pudding: 1, mole: 1, mason: 1 },
    par: 3,
    draw(t) {
      t.wall(0, 0, 128, 16)
        .wall(0, 16, 18, 14, "brick")
        .poly(M.snow, [
          [18, 22],
          [32, 22],
          [32, 30],
          [18, 30],
        ]) // prettier-ignore
        .wall(32, 22, 10, 8, "brick")
        .wall(42, 22, 36, 2)
        .water(42, 24, 34, 4)
        .wall(76, 22, 5, 8, "brick")
        .snow(48, 16, 16, 6)
        .wall(82, 16, 46, 2)
        .house(108, 20, 30, { roof: "flat", style: "timber", hue: 4, from: 18 })
        .door(4, 30, 1, 10, 80)
        .bed(120, 30);
    },
    plan: ["pudding 0 r28", "mole any r40 y<20", "take any t900", "mason 3 r84 y<20"],
  },
  {
    id: "bothbanks",
    name: "Both Banks",
    says: "Those on the left sleep on the right, and the other way round. There is one swimmer.",
    stock: { swimmer: 1, mason: 2 },
    par: 3,
    draw(t) {
      t.house(0, 10, 34, { roof: "flat", style: "timber", hue: 4 }).house(10, 34, 22, {
        roof: "flat",
        style: "brick",
        hue: 1,
      });
      canal(t.wall(44, 0, 40, 6), 44, 40, 22, 16);
      t.house(84, 34, 22, { roof: "flat", style: "plaster", hue: 3 })
        .house(118, 10, 34, { roof: "flat", style: "timber", hue: 0 })
        .door(38, 22, 1, 7, 50)
        .door(90, 22, -1, 7, 50, 840)
        .bed(4, 34)
        .bed(123, 34);
    },
    plan: ["swimmer 0 r40", "mason 0 r94", "mason any l34"],
  },
  {
    id: "regatta",
    name: "The Rowing Club",
    says: "Forty oarsmen, not one boat.",
    stock: { feather: 1, swimmer: 1, mason: 1, statue: 1 },
    par: 3,
    draw(t) {
      t.house(0, 24, 58, { roof: "flat", style: "timber", hue: 2 }).house(24, 18, 22, {
        roof: "flat",
        style: "brick",
        hue: 0,
      });
      canal(t.wall(42, 0, 30, 8), 42, 30, 22, 14);
      t.wall(72, 0, 28, 22)
        .house(100, 28, 33, { roof: "flat", style: "brick", hue: 5 })
        .door(4, 58, 1, 40, 22)
        .bed(118, 33);
    },
    plan: ["feather 0 r10", "swimmer any r34 y<30", "mason any r78", "take 39 r30 y<30"],
  },
];
