/** Seats: rows with a texture for all of them, a moulded shell for those near the camera. */
import { cuts, spot } from "./front";
import { blocksOf, type Ground, RUN, runsOf, type Stand, type V3 } from "./ground";
import type { Home } from "./homes";
import type { Kit, Piece, Stuff } from "./kit";
import { inside, letters } from "./word";
import { Shape } from "@vektor/shell/shape";

const plastic = (baseColor: Stuff["baseColor"]): Stuff => ({ baseColor, roughness: 0.46 });
const rows = (baseColor: Stuff["baseColor"]): Stuff => ({
  surface: "seat",
  repeat: [4, 2],
  roughness: 1,
  baseColor,
});
const P = { x: 0, z: 0, nx: 0, nz: 0 };

/** 0..1 for two whole numbers. */
export function chance(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const at = ({ front }: Stand, s: number, d: number, y: number): V3 => {
  spot(front, s, d, P);
  return [P.x, y, P.z];
};

/** Which of the home's three colours a seat has. */
function painter(home: Home, lean: boolean) {
  const size = 9;
  const word = letters(home.word, size).map((poly) => ({
    poly,
    from: Math.min(...poly.map((p) => p[0])),
    to: Math.max(...poly.map((p) => p[0])),
  }));
  return (
    tier: number,
    row: number,
    of: number,
    block: number,
    seat: number,
    x: number,
    far: boolean,
  ): number => {
    if (far && tier === 0 && row >= 1 && row <= 14) {
      const y = ((row - 1.5) / 12) * size;
      for (const { poly, from, to } of word)
        if (x >= from && x <= to && inside(poly, x, y)) return 2;
      return 0;
    }
    switch (home.pattern) {
      case "plain":
        return row === of - 1 ? 1 : 0;
      case "blocks":
        // Slanting bands.
        return tier === 1 && (seat + row + block * 9) % 27 < 6 ? 1 : 0;
      case "rings":
        return (row + tier * 2) % 12 < 2 ? 1 : 0;
      case "confetti":
        // Denser towards the top.
        return chance(block * 997 + (lean ? seat >> 2 : seat), row + tier * 64) <
          0.03 + (0.34 * row * row) / (of * of)
          ? 1
          : 0;
    }
  };
}

/** One seat in a hall's coordinates: it looks along -z, the floor under the feet is y = 0, the origin below the pan's middle. */
function shell(): Shape {
  const s = new Shape([1, 1]);
  // From the lip of the pan to the top of the back: z, y.
  const line = [
    [-0.215, 0.405],
    [-0.2, 0.435],
    [-0.06, 0.425],
    [0.13, 0.415],
    [0.185, 0.47],
    [0.225, 0.68],
    [0.25, 0.86],
  ] as const;
  const across = [-0.225, 0, 0.225];
  const point = (i: number, k: number, out: number): V3 => {
    const [z, y] = line[i]!;
    const [pz, py] = line[Math.max(0, i - 1)]!;
    const [qz, qy] = line[Math.min(line.length - 1, i + 1)]!;
    const long = Math.hypot(qz - pz, qy - py);
    const edge = k === 1 ? -0.012 : 0.022;
    const by = edge + out;
    return [across[k]!, y + ((qz - pz) / long) * by, z - ((qy - py) / long) * by];
  };
  s.grid(line.map((_, i) => [0, 1, 2].map((k) => point(i, k, 0.004))));
  s.grid(line.map((_, i) => [2, 1, 0].map((k) => point(i, k, -0.022))));
  // On a bracket at the riser behind.
  s.box([0, 0.33, 0.13], [0.06, 0.09, 0.34], false);
  return s;
}

export function buildSeats(kit: Kit, ground: Ground, home: Home): Piece[] {
  const colour = painter(home, kit.lean);
  const places: number[][] = [[], [], []];
  const strips = home.seats.map((c) => kit.of(rows(c)));
  let blocks = 0;
  for (const stand of ground.stands) {
    const { front, tiers } = stand;
    tiers.forEach((tier, level) => {
      for (let b = 0; b < blocksOf(tier); b++, blocks++) {
        tier.y.forEach((y, row) => {
          const d = tier.d + row * RUN;
          let seat = 0;
          for (const run of runsOf(front, tier, row, b)) {
            const step = (run.to - run.from) / run.seats;
            const from = seat;
            const of = (k: number): number => {
              const s = run.from + (k + 0.5) * step;
              spot(front, s, tier.d + (row + 0.62) * RUN, P);
              return colour(
                level,
                row,
                tier.y.length,
                blocks,
                from + k,
                P.x,
                P.nz < -0.9 && stand === ground.stands[0],
              );
            };
            for (let k = 0; k < run.seats;) {
              const c = of(k);
              let end = k + 1;
              while (end < run.seats && of(end) === c) end++;
              // A strip of one colour, bent where the stand bends.
              const shape = strips[c]!;
              const [p, q] = [run.from + k * step, run.from + end * step];
              const list = cuts(front, p, q);
              // Rows begin anywhere in the picture, so that no two neighbours look alike.
              const [begin, low] = [Math.floor(chance(blocks, row) * 8), (row & 1) / 2];
              const lay = (s: number): number => (begin + from + (s - run.from) / step) / 8;
              for (let i = 1; i < list.length; i++) {
                if (kit.lean && list.length > 2 && i % 2 && i < list.length - 1) list.splice(i, 1);
                const [l, r] = [list[i - 1]!, list[i]!];
                const strip = (
                  d0: number,
                  y0: number,
                  d1: number,
                  y1: number,
                  v0: number,
                  v1: number,
                ): void =>
                  shape.face(
                    [
                      at(stand, l, d + d0, y + y0),
                      at(stand, r, d + d0, y + y0),
                      at(stand, r, d + d1, y + y1),
                      at(stand, l, d + d1, y + y1),
                    ],
                    [
                      [lay(l), low + v0 / 2],
                      [lay(r), low + v0 / 2],
                      [lay(r), low + v1 / 2],
                      [lay(l), low + v1 / 2],
                    ],
                  );
                strip(0.29, 0.43, 0.64, 0.41, 1, 0.5);
                strip(0.66, 0.44, 0.735, 0.85, 0.5, 0);
                if (!kit.lean) strip(0.745, 0.85, 0.675, 0.44, 0, 0.5);
              }
              if (!kit.lean)
                for (let n = k; n < end; n++) {
                  spot(front, run.from + (n + 0.5) * step, d + 0.62 * RUN, P);
                  const l = Math.hypot(P.nx, P.nz);
                  const [nx, nz] = [P.nx / l, P.nz / l];
                  // z of the shell points away from the pitch.
                  places[c]!.push(nz, 0, -nx, 0, 0, 1, 0, 0, nx, 0, nz, 0, P.x, y, P.z, 1);
                }
              k = end;
            }
            seat += run.seats;
          }
        });
      }
    });
  }
  if (kit.lean) return [];
  const mesh = shell();
  return places.flatMap((many, c) =>
    many.length
      ? [
          {
            stuff: plastic(home.seats[c]!),
            ...mesh.build(),
            many: new Float32Array(many),
            far: 20,
            castsShadow: false,
          },
        ]
      : [],
  );
}
