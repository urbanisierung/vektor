/** The Old Harbour: giants, rotten boards, skylights, cranes and snow that comes down. */
import type { Recipe } from "../build";
import { M } from "../tuning";

export const PART3: Recipe[] = [
  {
    id: "giant",
    name: "Rotten Boards",
    says: "Whoever dreams of being a giant is as heavy as one. The boards know it, too.",
    stock: { giant: 2 },
    par: 1,
    draw(t) {
      t.wall(0, 0, 128, 20)
        .house(0, 36, 32, { roof: "flat", style: "wood", hue: 1, from: 20 })
        .board(36, 30, 34, 2)
        .wall(70, 28, 8, 18, "brick")
        .house(98, 30, 40, { roof: "gable", style: "wood", hue: 3, from: 30 })
        .door(6, 32, 1, 10, 90)
        .bed(118, 20);
    },
    plan: ["giant 0 r46"],
  },
  {
    id: "skylight",
    name: "The Skylight",
    says: "Glass is loud. Sing.",
    stock: { giant: 1, song: 1 },
    par: 2,
    draw(t) {
      t.wall(0, 0, 128, 18)
        .house(0, 30, 34, { roof: "flat", style: "brick", hue: 2, from: 18 })
        .glass(30, 32, 44, 2)
        .poly(M.snow, [
          [30, 18],
          [74, 18],
          [74, 20],
          [60, 22],
          [40, 22],
          [30, 21],
        ]) // prettier-ignore
        .wall(74, 27, 6, 21, "brick")
        .house(100, 28, 40, { roof: "gable", style: "wood", hue: 0, from: 28 })
        .door(6, 34, 1, 14, 24)
        .bed(118, 18);
    },
    plan: ["song 4 r12", "giant 0 r44"],
  },
  {
    id: "seesaw",
    name: "The Long Plank",
    says: "A giant tips a plank from its raised side.",
    stock: { giant: 1 },
    par: 1,
    draw(t) {
      t.house(0, 40, 37, { roof: "flat", style: "wood", hue: 4 })
        .wall(40, 0, 25, 18)
        .house(65, 63, 37, { roof: "flat", style: "brick", hue: 1 })
        .saw(52, 30, 12, 1)
        .door(6, 37, 1, 10, 60)
        .bed(114, 37);
    },
    plan: ["giant 0 r40", "take 0 r46"],
  },
  {
    id: "crane",
    name: "The Night Crane",
    says: "The crane goes to and fro, all night. Nobody has told it to stop.",
    stock: { statue: 1 },
    par: 1,
    draw(t) {
      t.house(0, 40, 30, { roof: "flat", style: "brick", hue: 5 })
        .wall(40, 0, 44, 6)
        .water(40, 6, 44, 12)
        .house(84, 44, 30, { roof: "flat", style: "wood", hue: 2 })
        .lift(40, 29, 70, 29, 14, 6, 480)
        .door(6, 30, 1, 10, 26)
        .bed(116, 30);
    },
    plan: ["statue 0 r14", "take 0 t1375"],
  },
  {
    id: "avalanche",
    name: "Snow on the Roof",
    says: "Loose snow comes down at any noise. The weathercock is noise enough.",
    stock: { statue: 1, song: 1 },
    par: 1,
    draw(t) {
      t.house(0, 54, 24, { roof: "flat", style: "wood", hue: 1 })
        .wall(54, 0, 10, 14)
        .water(54, 14, 10, 7)
        .wall(64, 0, 64, 24)
        .house(66, 44, 42, { roof: "steep", style: "brick", hue: 3, from: 40 })
        .loose([
          [65, 42],
          [87, 64],
          [84, 69],
          [65, 52],
        ]) // prettier-ignore
        .cock(88, 64, 28, 900, 900)
        .door(6, 24, 1, 8, 60)
        .bed(120, 24);
    },
    plan: ["statue 0 r30", "take 0 t1500"],
  },
  {
    id: "floors",
    name: "Floor after Floor",
    says: "A giant does not stop at one floor.",
    stock: { giant: 1, mole: 1 },
    par: 2,
    draw(t) {
      t.wall(0, 0, 128, 10)
        .wall(0, 10, 10, 44, "brick")
        .board(10, 42, 50, 2)
        .board(10, 30, 50, 2)
        .board(10, 18, 50, 2)
        .wall(60, 17, 6, 37, "brick")
        .poly(M.snow, [
          [66, 10],
          [96, 10],
          [94, 22],
          [84, 30],
          [74, 30],
          [67, 24],
        ]) // prettier-ignore
        .house(100, 28, 40, { roof: "gable", style: "wood", hue: 4, from: 20 })
        .door(14, 44, 1, 10, 100)
        .bed(118, 10);
    },
    plan: ["giant 6 t1019", "mole 0 t2340"],
  },
  {
    id: "hoist",
    name: "The Hoist",
    says: "Down in the dock there is a platform. It carries as many as stand on it.",
    stock: { feather: 1, pudding: 1, goat: 0 },
    par: 2,
    draw(t) {
      t.wall(0, 0, 128, 8)
        .house(0, 30, 48, { roof: "flat", style: "wood", hue: 0, from: 8 })
        .snow(30, 43, 26, 5)
        .wall(56, 14, 5, 42, "brick")
        .wall(82, 8, 46, 36, "brick")
        .lift(61, 7, 61, 43, 21, 7, 300)
        .door(5, 48, 1, 12, 72)
        .bed(118, 44);
    },
    plan: ["pudding 0 r40", "feather any fall"],
  },
  {
    id: "quay",
    name: "Low Tide",
    says: "Swimmers first. The rest will have to be clever.",
    stock: { swimmer: 1, mason: 1, giant: 1 },
    par: 3,
    draw(t) {
      t.house(0, 36, 40, { roof: "flat", style: "brick", hue: 3 })
        .board(36, 38, 16, 2)
        .wall(52, 33, 6, 21, "brick")
        .wall(36, 0, 16, 26)
        .wall(52, 0, 26, 8)
        .water(52, 8, 26, 16)
        .wall(78, 0, 50, 26)
        .house(106, 22, 38, { roof: "flat", style: "wood", hue: 5, from: 26 })
        .door(6, 40, 1, 12, 70)
        .bed(118, 38);
    },
    plan: ["giant 0 r37", "swimmer any r46 y<30", "mason any r81 y<30"],
  },
  {
    id: "shift",
    name: "End of the Late Shift",
    says: "Sixty dockers, dead tired, and heavy as they are.",
    stock: { feather: 1, giant: 1, mole: 1, statue: 1, song: 1 },
    par: 4,
    draw(t) {
      t.wall(0, 0, 128, 10)
        .house(0, 26, 56, { roof: "flat", style: "brick", hue: 2, from: 10 })
        .wall(26, 10, 34, 14, "wood")
        .board(60, 22, 22, 2)
        .wall(82, 17, 6, 34, "brick")
        .poly(M.snow, [
          [92, 10],
          [112, 10],
          [110, 24],
          [102, 30],
          [94, 22],
        ]) // prettier-ignore
        .door(4, 56, 1, 60, 18)
        .bed(121, 10);
    },
    plan: ["feather 0 r20", "song 5 r58 y<40", "giant any r62 y<40", "mole any r86 y<20"],
  },
];
