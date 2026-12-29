/** Cadaqués, Portlligat, Castelló d'Empúries and Figueres: churches, and Dalí's two houses of eggs. */
import type { V3 } from "@vektor/shell";
import { battlements, inset, placed } from "../karlsruhe/parts";
import { church, moved, opening } from "../cinqueterre/parts";
import { ERASE, type Kit, type Model, STAND } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import { PORTLLIGAT } from "./sea-data";

/** An egg stood on its blunt end, `high` metres. */
function egg(kit: Kit, at: V3, high: number, stuff: "white" | "floodWhite" = "white"): void {
  const profile = (n: number): P2[] =>
    Array.from({ length: n + 1 }, (_, i): P2 => {
      const a = (i / n) * Math.PI;
      const wide = Math.sin(a) * (1 + 0.14 * Math.cos(a)) * high * 0.36;
      return [((1 - Math.cos(a)) / 2) * high, Math.max(0.05, wide)];
    });
  kit.near(stuff).lathe(at, profile(9), 12);
  kit.far(stuff).lathe(at, profile(3), 5);
}

/** The outline of a terrace, `w` and `d` from its middle. */
const terrace = (w: number, d: number): P2[] => [
  [-w, -d * 0.6],
  [-w * 0.55, -d],
  [w * 0.7, -d],
  [w, -d * 0.3],
  [w * 0.85, d],
  [-w * 0.75, d],
];
const CADAQUES: V3 = [8900, 0, -9882];
const cadaques: Model = {
  id: "cadaques",
  marks: [3],
  at: CADAQUES,
  far: 2200,
  build(kit) {
    // The top of the old town: terraces that hold the church above the roofs.
    kit.both("dryStone").walls(terrace(30, 21), { from: -3, to: 13 });
    kit.both("white").walls(terrace(25, 17), { from: 13, to: 19, top: false });
    kit.both("limestone").flat(terrace(25, 17), 19);
    church(kit, [0, 0, 0], Math.PI / 2 - 0.15, {
      wide: 17,
      long: 36,
      eaves: 14,
      rise: 4,
      y: 19,
      wall: "white",
    });
    // Chapels along its sides, and the square tower with its small eight-sided lantern.
    kit.both("white").box([-2, 23, -11], [24, 8, 6], false);
    kit.both("clayRoof").box([-2, 27.4, -11], [25, 0.8, 7], false);
    const side = rect(17, 9, 7.6, 7.6);
    kit.both("white").walls(side, { from: 10, to: 40 });
    kit.near("limestone").box([17, 34, 9], [8.2, 0.6, 8.2]);
    for (let k = 0; k < 4; k++)
      placed(kit.near("black"), [17, 0, 9], (k * Math.PI) / 2, (s) =>
        opening(s, 0, 35, 2.6, 4, -3.9),
      );
    kit.both("white").walls(circle(17, 9, 3.4, 8, Math.PI / 8), { from: 40, to: 43.5 });
    kit.both("clayRoof").walls(circle(17, 9, 3.6, 8, Math.PI / 8), {
      from: 43.5,
      to: 47,
      into: circle(17, 9, 0.3, 8, Math.PI / 8),
    });
    kit.solid([17, 10, 9], [17, 47, 9], 8, 8, ERASE | STAND);
  },
};

const LLIGAT: V3 = [9560, 0, -10_355];
const portlligat: Model = {
  id: "portlligat",
  marks: [4],
  at: LLIGAT,
  build(kit) {
    PORTLLIGAT.forEach(([ground, outline], i) => {
      const local = moved(LLIGAT, outline);
      const top = ground + 4.5 + ((i * 7) % 4) * 1.3;
      kit.both("white").walls(local, { from: -3, to: top, top: false });
      const ridge = inset(local, 1.6);
      kit.both("clayRoof").walls(inset(local, -0.3), { from: top, to: top + 1, into: ridge });
      const xs = local.map((p) => p[0]);
      const zs = local.map((p) => p[1]);
      const [a, b] = [Math.min(...xs), Math.max(...xs)];
      const [c, d] = [Math.min(...zs), Math.max(...zs)];
      // Small windows with blue shutters towards the bay.
      for (let j = 0; j < 3; j++) {
        const u = c + ((j + 0.5) * (d - c)) / 3;
        kit.near("steelBlue").facing(
          [
            [b + 0.05, ground + 1.6, u - 0.6],
            [b + 0.05, ground + 1.6, u + 0.6],
            [b + 0.05, ground + 3, u + 0.6],
            [b + 0.05, ground + 3, u - 0.6],
          ],
          [1, 0, 0],
        );
      }
      kit.solid(
        [(a + b) / 2, ground - 2, (c + d) / 2],
        [(a + b) / 2, top + 1, (c + d) / 2],
        b - a,
        d - c,
        ERASE | STAND,
      );
    });
    // The eggs on the roofs, one before the house, and the white dovecote with its forks.
    egg(kit, [-4, 9.5, -22], 7, "floodWhite");
    egg(kit, [8, 9, 2], 6, "floodWhite");
    egg(kit, [22, -0.5, -8], 3.5);
    const [x, z] = [8, 31];
    kit.both("white").walls(circle(x, z, 4.2, 12), {
      from: -3,
      to: 10,
      into: circle(x, z, 3.2, 12),
    });
    egg(kit, [x, 10, z], 5.5, "floodWhite");
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      kit.near("lineBrown").line(
        [
          [x + c * 3.3, 6.5 + (i % 3), z + s * 3.3],
          [x + c * 5.6, 8.5 + (i % 3), z + s * 5.6],
        ],
        0.09,
      );
    }
    kit.solid([x, -2, z], [x, 15, z], 8, 8, ERASE | STAND);
  },
};

const CASTELLO: V3 = [-7727, 0, -6609];
const castello: Model = {
  id: "castello-dempuries",
  marks: [5],
  at: CASTELLO,
  far: 2600,
  build(kit) {
    const yaw = Math.PI / 2 + 0.22;
    // Nave and aisles of honey stone, the front to the west.
    church(kit, [2, 0, 0], yaw, { wide: 18, long: 56, eaves: 23, rise: 5, y: 16 });
    for (const [dx, dz] of [
      [0, -13],
      [4, 13],
    ] as const) {
      placed(kit.both("castleStone"), [dx, 16, dz], yaw - Math.PI / 2, (s) =>
        s.walls(rect(0, 0, 50, 9), { from: -5, to: 14, top: false }),
      );
      placed(kit.both("clayRoof"), [dx, 16, dz], yaw - Math.PI / 2, (s) =>
        s.box([0, 14.3, 0], [51, 0.7, 10], false),
      );
      for (let i = -3; i <= 3; i++)
        placed(kit.near("castleStone"), [dx, 16, dz], yaw - Math.PI / 2, (s) =>
          s.box([i * 7.5, 9, Math.sign(dz) * 5], [1.6, 20, 2.4], false),
        );
    }
    // The apse.
    const [ax, az] = [31, 6.5];
    kit.both("castleStone").walls(circle(ax, az, 9, 10), { from: 10, to: 37, top: false });
    kit.both("clayRoof").walls(circle(ax, az, 9.6, 10), {
      from: 37,
      to: 41,
      into: circle(ax, az, 0.3, 10),
    });
    // The Romanesque tower, four storeys of paired arches.
    const [tx, tz] = [14, -19];
    kit.both("castleStone").walls(rect(tx, tz, 9, 9), { from: 10, to: 56 });
    battlements(kit.near("castleStone"), rect(tx, tz, 9, 9), 56, 1.1);
    for (let f = 0; f < 4; f++) {
      kit.near("limestone").box([tx, 27 + f * 7.5, tz], [9.5, 0.5, 9.5]);
      for (let k = 0; k < 4; k++)
        placed(kit.near("black"), [tx, 0, tz], (k * Math.PI) / 2, (s) => {
          for (const u of [-1.4, 1.4]) opening(s, u, 28.5 + f * 7.5, 1.7, 4.2, -4.58);
        });
    }
    kit.solid([tx, 10, tz], [tx, 57, tz], 9, 9, ERASE | STAND);
  },
};

const DALI: V3 = [-17_364, 53, -7558];
/** The walls of Torre Galatea, studded with loaves of bread, and the glass dome over the old stage. */
const daliMuseum: Model = {
  id: "dali-museum",
  marks: [6],
  at: DALI,
  far: 2400,
  build(kit) {
    const house = moved(DALI, [
      [-17_392, -7572],
      [-17_337, -7591],
      [-17_333, -7582],
      [-17_345, -7575],
      [-17_334, -7554],
      [-17_349, -7546],
      [-17_353, -7544],
      [-17_370, -7518],
      [-17_382, -7516],
      [-17_390, -7564],
    ]);
    kit.both("daliRed").walls(house, { from: -5, to: 16, top: false });
    kit.both("roofPale").flat(house, 15);
    kit.near("limestone").walls(inset(house, -0.4), { from: 16, to: 16.7, bottom: true });
    // Giant eggs along the parapet, golden figures between them.
    house.forEach((a, i) => {
      const b = house[(i + 1) % house.length]!;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.round(long / 9);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        egg(kit, [x, 16.6, z], 4.2, "floodWhite");
        const u = k / n;
        const [gx, gz] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
        kit.near("gold").lathe(
          [gx, 16.7, gz],
          [
            [0, 0.45],
            [1.6, 0.3],
            [2.1, 0.45],
            [2.6, 0.05],
          ],
          6,
        );
      }
    });
    // The tower at the corner: higher, redder, bread all over, and more eggs.
    const corner = rect(-24, 8, 15, 15);
    kit.both("daliRed").walls(corner, { from: -5, to: 30 });
    battlements(kit.near("daliRed"), corner, 30, 1);
    for (let k = 0; k < 4; k++)
      placed(kit.near("floodOchre"), [-24, 0, 8], (k * Math.PI) / 2, (s) => {
        for (let j = 0; j < 10; j++)
          for (let i = 0; i < 6; i++) {
            const x = (i - 2.5) * 2.3 + (j % 2) * 0.9;
            s.box([x, 2.5 + j * 2.6, -7.62], [0.8, 0.55, 0.3], false);
          }
      });
    for (const [dx, dz] of [
      [-5, -5],
      [5, -5],
      [5, 5],
      [-5, 5],
    ] as const)
      egg(kit, [-24 + dx, 30, 8 + dz], 5.6, "floodWhite");
    // The geodesic dome.
    const [cx, cz, r] = [6, -8, 11];
    const dome = Array.from({ length: 6 }, (_, i): P2 => {
      const a = (i / 5) * (Math.PI / 2);
      return [Math.sin(a) * r * 0.9, Math.max(0.1, Math.cos(a) * r)];
    });
    kit.both("concrete").walls(circle(cx, cz, r, 16), { from: 14, to: 20, top: false });
    kit.near("clearGlass").lathe([cx, 20, cz], dome, 16);
    kit.far("glass").lathe([cx, 20, cz], dome, 8);
    kit.near("glass").lathe(
      [cx, 20, cz],
      dome.map(([h, q]): P2 => [h * 0.93, q * 0.93]),
      16,
    );
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 5; j++) {
        const p = (a: number, b: number): V3 => {
          const [h, q] = dome[b]!;
          const turn = ((a + b / 2) / 16) * Math.PI * 2;
          return [cx + Math.cos(turn) * q * 1.01, 20 + h, cz + Math.sin(turn) * q * 1.01];
        };
        for (const [u, v] of [
          [p(i, j), p(i + 1, j)],
          [p(i, j), p(i, j + 1)],
          [p(i + 1, j), p(i, j + 1)],
        ] as const)
          kit.near("linePale").line([u, v], 0.14);
      }
    kit.solid([0, 0, -4], [0, 26, -4], 46, 46, ERASE | STAND);
  },
};

export const TOWNS: readonly Model[] = [cadaques, portlligat, castello, daliMuseum];
