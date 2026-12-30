/** The lagoon: islets under every place, shallow water between them, wooded shores and mountains around. */
import { isLean, type MeshData } from "@vektor/engine";
import { growBoulder, growBush, growTree, type Tree } from "@vektor/plants";
import { breathe } from "@vektor/shell";
import type { Kit } from "../look/kit";
import { dice, hills, smooth } from "../look/noise";
import { gapTo, nearestOn, type Place, type Plan, WATER, type Way } from "./plan";
import type { Mood } from "./sky";

const SIDE = 513;
const BED = -2.3;
const Ground = { turf: 0, sand: 1, rock: 2, path: 3, wood: 4 } as const;

export interface Ground {
  height(x: number, z: number): number;
}

const sheet = (x: number, z: number, reach: number): MeshData => ({
  vertices: new Float32Array(
    [
      [-reach, -reach],
      [-reach, reach],
      [reach, reach],
      [reach, -reach],
    ].flatMap(([dx, dz]) => [x + dx!, WATER, z + dz!, 0, 1, 0, 0.05, 0.03]),
  ),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

export async function createGround(
  kit: Kit,
  plan: Plan,
  ways: readonly Way[],
  mood: Mood,
): Promise<Ground> {
  const { engine } = kit;
  const lean = isLean(engine.context.quality.tier);
  // Where a courtyard is, its own places make the islets.
  const places = [...plan.places.values()].filter((p) => !plan.courts.has(p.id));
  const [mx, mz] = [(plan.min[0] + plan.max[0]) / 2, (plan.min[1] + plan.max[1]) / 2];
  const [rx, rz] = [(plan.max[0] - plan.min[0]) / 2, (plan.max[1] - plan.min[1]) / 2];
  const spacing = Math.max(0.42, (Math.max(rx, rz) + 98) / ((SIDE - 1) / 2));
  const [fx, fz] = [mx - ((SIDE - 1) / 2) * spacing, mz - ((SIDE - 1) / 2) * spacing];

  const inCourt = (x: number, z: number): boolean => {
    for (const court of plan.courts.values()) if (gapTo(court, x, z) < 0.4) return true;
    return false;
  };
  /** Metres outside of the whole diagram. */
  const outside = (x: number, z: number): number =>
    Math.hypot(Math.max(0, Math.abs(x - mx) - rx), Math.max(0, Math.abs(z - mz) - rz));
  const shape = (x: number, z: number): number => {
    const wave = hills(x * 0.09, z * 0.09, 3);
    const fine = hills(x * 0.31, z * 0.31, 4);
    let y = BED + 0.7 * wave + 0.25 * fine;
    const tight = inCourt(x, z);
    for (const p of places) {
      const rim = tight ? 0.7 : 2.6 + 1.5 * hills(x * 0.12, z * 0.12, 9) + 0.5 * fine;
      const gap = gapTo(p, x, z) - rim;
      if (gap > 4) continue;
      const top = p.y - 0.1 + 0.1 * fine * smooth(-rim, 0, gap);
      const k = 1 - smooth(-1.1, tight ? 0.8 : 2.8, gap);
      y = Math.max(y, y + (top - y) * k);
    }
    // Wooded shores, higher the further one looks.
    const away = outside(x, z) - 17 - 7 * hills(x * 0.035, z * 0.035, 12);
    if (away > -6) {
      const land =
        BED +
        3.6 * smooth(-6, 5, away) +
        13 * smooth(3, 55, away) * (0.7 + 0.5 * hills(x * 0.03, z * 0.03, 15));
      y = Math.max(y, land + 0.4 * fine);
    }
    return y;
  };

  const heights = new Float32Array(SIDE * SIDE);
  const cover = new Uint8Array(SIDE * SIDE);
  const density = new Uint8Array(SIDE * SIDE);
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      const [x, z] = [fx + i * spacing, fz + j * spacing];
      heights[j * SIDE + i] = shape(x, z);
    }
    if (j % 24 === 23) await breathe();
  }
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      const o = j * SIDE + i;
      const y = heights[o]!;
      const steep =
        Math.hypot(
          heights[Math.min(o + 1, o - i + SIDE - 1)]! - y,
          heights[Math.min(o + SIDE, SIDE * SIDE - 1)]! - y,
        ) / spacing;
      const [x, z] = [fx + i * spacing, fz + j * spacing];
      const far = outside(x, z);
      const wood = far > 26 && hills(x * 0.05, z * 0.05, 31) > 0.62;
      cover[o] =
        y < 0.28 ? Ground.sand : steep > 1.5 ? Ground.rock : wood ? Ground.wood : Ground.turf;
      if (cover[o] !== Ground.turf) continue;
      density[o] = 235;
    }
    if (j % 64 === 63) await breathe();
  }
  // Nothing grows through the paving.
  const at = (x: number, z: number): number =>
    Math.round((z - fz) / spacing) * SIDE + Math.round((x - fx) / spacing);
  for (const p of places) {
    for (let z = p.z - p.hd - 1; z <= p.z + p.hd + 1; z += spacing / 2)
      for (let x = p.x - p.hw - 1; x <= p.x + p.hw + 1; x += spacing / 2)
        if (gapTo(p, x, z) < 0.35) {
          density[at(x, z)] = 0;
          heights[at(x, z)] = Math.min(heights[at(x, z)]!, p.y - 0.16);
        }
  }
  for (const way of ways)
    for (let i = 0; i < way.xs.length; i++)
      for (let dz = -1.4; dz <= 1.4; dz += spacing / 2)
        for (let dx = -1.4; dx <= 1.4; dx += spacing / 2) {
          const o = at(way.xs[i]! + dx, way.zs[i]! + dz);
          density[o] = 0;
          heights[o] = Math.min(heights[o]!, way.ys[i]! - 0.2);
        }
  await breathe();

  const { of } = kit.stuff;
  engine.setTerrain({
    side: SIDE,
    spacing,
    min: [fx, fz],
    heights,
    cover,
    halved: true,
    layers: [
      of("turf", 0xe2ecc6),
      of("beach", 0xf6eedd),
      of("limestone", 0xe8e0d2),
      of("trodden", 0xd8c8a8),
      of("leaves", 0xb8c09a),
    ],
    beyond: {
      reach: 9000,
      peaks: [520, 700, 430, 260, 180, 240, 420, 640],
      snow: 470,
      layers: { low: Ground.turf, wood: Ground.wood, steep: Ground.rock, high: Ground.rock },
    },
  });
  engine.setGrass({
    density,
    kinds: [
      {
        height: 0.3,
        color: [0.15, 0.25, 0.05],
        flowers: [0.85, 0.55, 0.62],
        dry: 0.08,
        reeds: 1.2,
      },
      null,
      null,
      null,
      { height: 0.2, color: [0.1, 0.16, 0.05], dry: 0.2 },
    ],
  });
  engine.addWater({ mesh: sheet(mx, mz, 6000), kind: "still", clarity: mood.water });

  const height = (x: number, z: number): number => {
    const [u, v] = [
      Math.max(0, Math.min(SIDE - 1.001, (x - fx) / spacing)),
      Math.max(0, Math.min(SIDE - 1.001, (z - fz) / spacing)),
    ];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [a, b] = [u - i, v - j];
    const h = (di: number, dj: number): number => heights[(j + dj) * SIDE + i + di]!;
    return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b;
  };
  await plant(kit, plan, places, ways, height, outside, [fx, fz, SIDE * spacing], lean);
  return { height };
}

type Spots = [number, number, number, number, number][];

async function plant(
  kit: Kit,
  plan: Plan,
  places: readonly Place[],
  ways: readonly Way[],
  height: (x: number, z: number) => number,
  outside: (x: number, z: number) => number,
  [fx, fz, reach]: readonly [number, number, number],
  lean: boolean,
): Promise<void> {
  const { engine } = kit;
  const roll = dice(41);
  const near = { along: 0, gap: 0 };
  /** Metres to the next paving. */
  const clear = (x: number, z: number): number => {
    let least = Infinity;
    for (const p of places) least = Math.min(least, gapTo(p, x, z));
    for (const w of ways) least = Math.min(least, nearestOn(w, x, z, near).gap - 1.1);
    for (const c of plan.courts.values()) least = Math.min(least, gapTo(c, x, z));
    return least;
  };
  const trees: Spots[] = [[], [], []];
  const bushes: Spots[] = [[], []];
  const rocks: Spots[] = [[], [], []];
  const apart = (list: readonly Spots[], x: number, z: number, least: number): boolean =>
    list.every((spots) => spots.every((s) => Math.hypot(s[0] - x, s[2] - z) > least));
  const most = lean ? 90 : 210;
  for (let i = 0; i < 5200; i++) {
    const [x, z] = [fx + roll(6, reach - 6), fz + roll(6, reach - 6)];
    const y = height(x, z);
    const far = outside(x, z);
    const free = far > 9 ? 99 : clear(x, z);
    const count = trees[0]!.length + trees[1]!.length + trees[2]!.length;
    if (far > 20 && y > 0.7 && count < most && apart(trees, x, z, 4.6)) {
      const kind = hills(x * 0.03, z * 0.03, 52) > 0.05 ? 1 : 0;
      trees[kind]!.push([x, y - 0.15, z, roll(0, 6.28), roll(0.62, 1.05)]);
    } else if (free > 1.2 && free < 12 && y > 0.55 && apart(trees, x, z, 6.5) && roll() < 0.4) {
      // Small ones beside the terraces.
      trees[2]!.push([x, y - 0.08, z, roll(0, 6.28), roll(0.26, 0.36)]);
    } else if (
      free > 0.75 &&
      y > 0.35 &&
      y < 6 &&
      far < 40 &&
      bushes[0]!.length < 90 &&
      apart(bushes, x, z, 1.7)
    )
      // Low beside the ways: nothing stands between the camera and the hare.
      bushes[i % 2]!.push([
        x,
        y - 0.06,
        z,
        roll(0, 6.28),
        Math.min(roll(0.45, 0.95), 0.2 + free * 0.08),
      ]);
    else if (
      free > 0.7 &&
      y > -1.4 &&
      y < 0.5 &&
      far < 30 &&
      rocks[0]!.length < 34 &&
      apart(rocks, x, z, 2.4)
    )
      rocks[i % 3]!.push([x, y - 0.1, z, roll(0, 6.28), roll(0.35, 1)]);
  }
  await breathe();

  const bark = (name: string, sway: number): number =>
    engine.addMaterial({
      baseColor: [0.95, 0.92, 0.88],
      layer: kit.stuff.layer(name),
      roughness: 1,
      sway,
    });
  const leaf = (name: string, colour: [number, number, number], sway: number): number =>
    engine.addMaterial({
      baseColor: colour,
      layer: kit.stuff.layer(name),
      roughness: 1,
      cutout: 0.5,
      translucency: 1,
      sway,
    });
  const grow = async (
    tree: Tree,
    spots: Spots,
    ends: readonly number[],
    wood: number,
    leaves: number,
    card = false,
  ): Promise<void> => {
    if (!spots.length) return;
    const matrices = new Float32Array(spots.length * 16);
    spots.forEach(([x, y, z, yaw, size], i) => {
      const [s, c] = [Math.sin(yaw) * size, Math.cos(yaw) * size];
      matrices.set([c, 0, -s, 0, 0, size, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16);
    });
    const transforms = engine.createTransforms(spots.length);
    transforms.write(matrices);
    const instances = Uint32Array.from(spots, (_, i) => i);
    const first: { mesh: never; material: never }[] = [];
    for (const [part, material] of [
      ["wood", wood],
      ["leaves", leaves],
    ] as const) {
      let begun = false;
      tree.levels.forEach((level, l) => {
        const data = level[part];
        if (!data || ends[l] === undefined || (lean && l === 0 && tree.levels.length > 1)) return;
        const mesh = engine.addMesh(data);
        if (!begun) first.push({ mesh, material } as never);
        const from = begun ? ends[l - 1]! : 0;
        begun = true;
        engine.addBatch({
          mesh,
          material: material as never,
          transforms,
          instances,
          near: from,
          far: ends[l]!,
        });
      });
    }
    if (card) engine.addImpostor({ parts: first, transforms, instances, near: ends.at(-1)! });
    await breathe();
  };
  const [beech, pine] = [bark("beechbark", 0.2), bark("pinebark", 0.14)];
  const green = leaf("twigs", [1, 1, 1], 0.2);
  const dark = leaf("twigs", [0.95, 1, 0.95], 0.14);
  const END = lean ? [14, 30, 70] : [24, 60, 120];
  await grow(growTree(0, 1), trees[0]!, END, beech, green, true);
  await grow(growTree(1, 0), trees[1]!, END, pine, dark, true);
  const blossom = leaf("twigs", [1.25, 1.15, 0.9], 0.5);
  await grow(growTree(0, 2), trees[2]!, [26, 60, 260], beech, blossom);
  const brush = leaf("brush", [1, 1.05, 0.9], 1.6);
  for (const k of [0, 1]) await grow(growBush(k), bushes[k]!, [16, 40, 160], beech, brush);
  const stone = kit.stuff.of("limestone", 0xe6dccb);
  for (const k of [0, 1, 2]) {
    const spots = rocks[k]!;
    if (!spots.length) continue;
    const boulder = growBoulder(k).at(lean ? -1 : 1)!;
    kit.lay(boulder, stone, spots);
  }
}
