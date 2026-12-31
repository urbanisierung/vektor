/** The Old Harbour: giants, rotten boards, skylights, cranes and snow that comes down. */
import type { Recipe } from "../build";
import { M } from "../tuning";

export const PART3: Recipe[] = [
  {
    id: "giant",
    name: "Rotten Boards",
    says: "Whoever dreams of being a giant is as heavy as one. Some boards have water below.",
    stock: { giant: 1 },
    par: 1,
    draw(t) {
      t.house(0, 18, 32, { roof: "flat", style: "wood", hue: 1 })
        .wall(18, 0, 24, 6)
        .water(18, 6, 24, 10)
        .board(18, 30, 24, 2)
        .wall(42, 0, 10, 32, "brick")
        .wall(52, 0, 76, 20)
        .board(52, 30, 13, 2)
        .wall(65, 28, 8, 18, "brick")
        .house(98, 30, 40, { roof: "gable", style: "wood", hue: 3, from: 30 })
        .door(6, 32, 1, 10, 70)
        .bed(118, 20);
    },
    plan: ["giant 0 r56"],
  },
  {
    id: "skylight",
    name: "The Skylight",
    says: "Glass is loud. Sing.",
    stock: { giant: 1, song: 1, mole: 1 },
    par: 3,
    draw(t) {
      t.house(0, 14, 34, { roof: "flat", style: "brick", hue: 2 })
        .wall(14, 0, 20, 6)
        .water(14, 6, 20, 10)
        .board(14, 32, 20, 2)
        .wall(34, 0, 10, 34, "brick")
        .wall(44, 0, 84, 18)
        .glass(44, 32, 14, 2)
        .poly(M.snow, [
          [44, 18],
          [58, 18],
          [58, 20],
          [54, 22],
          [48, 22],
          [44, 21],
        ]) // prettier-ignore
        .wall(58, 27, 6, 7, "brick")
        .poly(M.snow, [
          [74, 18],
          [94, 18],
          [92, 28],
          [85, 36],
          [77, 30],
        ]) // prettier-ignore
        .house(100, 28, 40, { roof: "gable", style: "wood", hue: 0, from: 28 })
        .door(6, 34, 1, 14, 24)
        .bed(118, 18);
    },
    plan: ["song 4 r12", "giant 0 r49", "mole any r66 y<20"],
  },
  {
    id: "seesaw",
    name: "The Long Plank",
    says: "A giant tips a plank from its raised side.",
    stock: { giant: 1, mole: 1 },
    par: 2,
    draw(t) {
      t.house(0, 40, 37, { roof: "flat", style: "wood", hue: 4 })
        .wall(40, 0, 25, 18)
        .house(65, 63, 37, { roof: "flat", style: "brick", hue: 1 })
        .poly(M.snow, [
          [84, 37],
          [104, 37],
          [102, 48],
          [95, 54],
          [87, 47],
        ]) // prettier-ignore
        .saw(52, 30, 12, 1)
        .door(6, 37, 1, 10, 60)
        .bed(114, 37);
    },
    plan: ["giant 0 r40", "take 0 r46", "mole any r70"],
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
    stock: { statue: 1, song: 1, mole: 1 },
    par: 2,
    draw(t) {
      t.house(0, 54, 24, { roof: "flat", style: "wood", hue: 1 })
        .wall(54, 0, 10, 14)
        .water(54, 14, 10, 7)
        .wall(64, 0, 64, 24)
        .house(66, 44, 42, { roof: "steep", style: "brick", hue: 3, from: 40 })
        .snow(94, 24, 13, 16)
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
    plan: ["statue 0 r30", "take 0 t1500", "mole any r70"],
  },
  {
    id: "floors",
    name: "The Bosun",
    says: "The tune knows where it is going. The boards do not mind music.",
    stock: { song: 1, giant: 1 },
    par: 2,
    draw(t) {
      t.wall(0, 0, 100, 28)
        .house(0, 26, 56, { roof: "flat", style: "wood", hue: 4, from: 28 })
        .board(26, 38, 22, 2)
        .wall(48, 36, 52, 4, "wood")
        .wall(94, 28, 6, 8, "brick")
        .wall(100, 0, 10, 4)
        .water(100, 4, 10, 12)
        .house(110, 18, 52, { roof: "flat", style: "brick", hue: 2 })
        .wall(82, 47, 28, 5, "wood")
        .door(58, 40, 1, 12, 24, 160)
        .door(120, 52, -1, 1, 60, 60)
        .bed(66, 28);
    },
    plan: ["song 0 l112", "giant 4 l42 t600"],
  },
  {
    id: "hoist",
    name: "The Hoist",
    says: "Down in the dock there is a platform. It carries as many as stand on it.",
    stock: { feather: 1, pudding: 1, mole: 1 },
    par: 3,
    draw(t) {
      t.wall(0, 0, 128, 8)
        .house(0, 30, 48, { roof: "flat", style: "wood", hue: 0, from: 8 })
        .snow(30, 43, 26, 5)
        .wall(56, 14, 5, 42, "brick")
        .wall(82, 8, 46, 36, "brick")
        .poly(M.snow, [
          [93, 44],
          [113, 44],
          [111, 54],
          [104, 60],
          [96, 55],
        ]) // prettier-ignore
        .lift(61, 7, 61, 43, 21, 7, 420)
        .door(5, 48, 1, 12, 72)
        .bed(121, 44);
    },
    plan: ["pudding 0 r40", "feather any fall", "mole any r84 y>40"],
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
