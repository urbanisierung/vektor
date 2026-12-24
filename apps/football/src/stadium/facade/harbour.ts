/** Beside the water: overlapping bands of timber or corrugated metal, long ribbon windows, terraces with glass rails, containers behind. */
import type { V3 } from "@vektor/shell/shape";
import { floodlit, line, sheet, steel } from "../kit";
import { rail } from "../stands";
import {
  band,
  BASE,
  BLACK,
  bays,
  box,
  CAST,
  CLEAR,
  GLASS,
  groundFloor,
  LIT,
  METAL,
  PANE,
  panel,
  placeAt,
  type Side,
  wash,
  WHITE,
  type Yard,
} from "./yard";

const TIMBER = sheet([0.42, 0.25, 0.13]);

export function harbour(yard: Yard, sides: readonly Side[]): void {
  for (const side of sides) one(yard, side);
}

function one(yard: Yard, side: Side): void {
  const { home, lean } = yard;
  const { front, back, top } = side;
  const low = Math.min(BASE, top - 0.5);
  const list = bays(side, lean ? 10 : 6);
  groundFloor(
    yard,
    side,
    CAST,
    low,
    list.flatMap((place, i) => (i % 3 === 1 ? [{ place, wide: 3.6 }] : [])),
  );
  // Round windows like a ship's, and a painted line, between the gates.
  band(yard, side, steel(home.accent), [back + 0.03, 0.95], [back + 0.03, 0.7]);
  if (!lean)
    list.forEach((place, i) => {
      if (i % 3 === 1 || low < 3.5) return;
      for (const x of [-1.2, 1.2]) {
        const round = (r: number, z: number): V3[] =>
          Array.from({ length: 10 }, (_, k): V3 => {
            const a = (k / 10) * Math.PI * 2;
            return [x + Math.cos(a) * r, 2.3 + Math.sin(a) * r, z];
          });
        yard.on(place, WHITE).face(round(0.62, 0.03));
        yard.on(place, PANE).face(round(0.48, 0.05));
      }
    });
  // Corrugated metal in the club's colour; on a pale ground its accent, and timber between.
  const metal = sheet((home.wall.surface === "sheet" ? home.wall : steel(home.accent)).baseColor);
  if (top < 8) {
    band(yard, side, wash(metal, home, 0.2), [back + 0.3, top - 0.5], [back + 0.05, low]);
    return;
  }
  const floors = Math.max(1, Math.round((top - 0.5 - low) / 4.4));
  const storey = (top - 0.5 - low) / floors;
  for (let k = 0; k < floors; k++) {
    const y = low + k * storey;
    // Coloured light would turn the timber muddy: it has warm lamps.
    const stuff =
      k % 2 === 0 ? wash(metal, home, k === 0 ? 0.28 : 0.1) : floodlit(TIMBER, [0.6, 0.45, 0.28]);
    const high = storey * 0.56;
    // The band hangs out at its foot, over the windows below.
    band(yard, side, stuff, [back + 0.15, y + high], [back + 0.62, y - 0.15]);
    band(yard, side, BLACK, [back + 0.62, y - 0.15], [back, y - 0.15]);
    band(yard, side, WHITE, [back, y + high], [back + 0.18, y + high]);
    band(yard, side, GLASS, [back, y + storey], [back, y + high]);
    band(yard, side, LIT, [back + 0.02, y + storey - 0.2], [back + 0.02, y + storey - 0.38]);
    list.forEach((place, i) => {
      const h = place.width / 2;
      const posts = yard.on(place, METAL);
      for (const x of lean ? [-h] : [-h, -h / 3, h / 3])
        box(posts, x, y + high, 0.08, 0.09, storey - high - 0.1, 0.1);
      if ((i * 5 + k * 3) % 4 === 0)
        panel(yard.on(place, PANE), -h + 0.1, h - 0.1, y + high + 0.05, y + storey - 0.45, 0.05);
      // Slats of timber stand proud of the metal here and there.
      if (!lean && i % 4 === 2) {
        const slats = yard.on(place, TIMBER);
        for (let x = -h + 0.3; x < h; x += 0.5)
          slats.bar([x, y - 0.1, 0.66], [x, y + high, 0.22], 0.14, 0.14);
      }
    });
    // Terraces that look out, on every third bay or so, from the second floor up.
    if (k === 0) continue;
    list.forEach((place, i) => {
      if ((i + k * 2) % 5 !== 0) return;
      const h = place.width / 2 - 0.2;
      const at = y + high - 0.25;
      box(yard.on(place, WHITE), 0, at - 0.22, 1, h * 2, 0.22, 2);
      const glass = yard.on(place, CLEAR);
      panel(glass, -h, h, at, at + 1.05, 1.95);
      glass.face([
        [h, at, 1.93],
        [-h, at, 1.93],
        [-h, at + 1.05, 1.93],
        [h, at + 1.05, 1.93],
      ]);
      const rails = yard.on(place, line(home.steel));
      rails.line(
        [
          [-h, at, 0.1],
          [-h, at + 1.1, 0.1],
          [-h, at + 1.1, 1.95],
          [h, at + 1.1, 1.95],
          [h, at + 1.1, 0.1],
          [h, at, 0.1],
        ],
        0.04,
      );
      if (!lean) {
        const chairs = yard.on(place, steel(home.seats[0]));
        for (const x of [-1.2, 0, 1.2]) box(chairs, x, at, 0.8, 0.5, 0.5, 0.5);
      }
    });
  }
  rail(yard.of(line(home.steel)), front, 0, front.length, back + 0.55, top, 0.9, 4, lean);
  band(yard, side, WHITE, [back + 0.6, top], [back + 0.6, top - 0.5]);
  band(yard, side, WHITE, [back + 0.25, top], [back + 0.6, top]);
  band(yard, side, WHITE, [back + 0.6, top - 0.5], [back, top - 0.5]);
  containers(yard, side);
}

/** Containers behind the stands, one or two high, well short of the water. */
function containers(yard: Yard, side: Side): void {
  const { home, lean } = yard;
  const { front, back } = side;
  const colours = [home.accent, [0.3, 0.05, 0.03], [0.02, 0.12, 0.2], [0.55, 0.55, 0.52]] as const;
  for (let i = 0; i < 9; i++) {
    const place = placeAt(front, ((i + 0.3) / 9) * front.length, back + 14.5);
    const [x, , z] = place.at;
    if (x > 90 || Math.hypot(x, z) > 134) continue;
    for (let k = 0; k <= (i % 3 === 0 ? 1 : 0); k++) {
      const y = k * 2.6;
      const colour = colours[(i + k) % colours.length]!;
      box(yard.on(place, sheet(colour)), k * 0.8, y, 0, 6.1, 2.55, 2.45);
      if (lean) continue;
      const iron = yard.on(place, steel([0.12, 0.12, 0.13]));
      for (const sx of [-3.02, 3.02])
        for (const sz of [-1.2, 1.2]) box(iron, sx + k * 0.8, y, sz, 0.14, 2.6, 0.14);
      // Doors at one end.
      for (const dz of [-0.6, -0.15, 0.15, 0.6])
        iron.bar([3.09 + k * 0.8, y + 0.15, dz], [3.09 + k * 0.8, y + 2.4, dz], 0.05);
    }
  }
}
