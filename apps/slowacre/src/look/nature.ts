/** Puts a country into the engine: ground, water, woods, stones, houses. All of it is made once and dealt out anew for each road. */
import type { Engine, GrassKind, Material, MaterialId, MeshData, Rgb, Transforms, Water } from "@vektor/engine"; // prettier-ignore
import {
  growBoulder,
  growBush,
  growConifer,
  growTree,
  growUmbrella,
  type Tree,
} from "@vektor/plants";
import { breathe, inTurn } from "@vektor/shell";
import { PLACES, type Place } from "../core/goods";
import { houseModel } from "./houses";
import { compose, type Kit, Model, sizeOf, type Texture } from "./kit";
import { COVER, type Land, SIZE, type Spotted, TREES, type TreeName } from "./land";

interface Wood {
  tree: (shape: number) => Tree;
  shapes: number;
  /** Most that one country has. */
  most: number;
  bark: readonly [Texture, Rgb];
  leaf: Rgb;
  through: number;
  sway: number;
}
const WOODS: Readonly<Record<TreeName, Wood>> = {
  birch: { tree: (s) => growTree(0, s), shapes: 2, most: 6000, bark: ["beechbark", [2.1, 2.05, 1.9]], leaf: [3.6, 1.7, 0.32], through: 1, sway: 0.24 }, // prettier-ignore
  oak: { tree: (s) => growTree(0, s + 2), shapes: 1, most: 900, bark: ["beechbark", [0.8, 0.78, 0.72]], leaf: [1, 1, 0.9], through: 1, sway: 0.2 }, // prettier-ignore
  pine: { tree: (s) => growTree(1, s), shapes: 1, most: 700, bark: ["pinebark", [1, 1, 1]], leaf: [0.95, 1, 1], through: 0.5, sway: 0.16 }, // prettier-ignore
  bare: { tree: (s) => growTree(2, s), shapes: 1, most: 300, bark: ["beechbark", [0.75, 0.7, 0.62]], leaf: [1, 1, 1], through: 0.5, sway: 0.1 }, // prettier-ignore
  blossom: { tree: (s) => growTree(3, s), shapes: 2, most: 1500, bark: ["beechbark", [0.6, 0.52, 0.46]], leaf: [8.5, 4.1, 18], through: 0.9, sway: 0.2 }, // prettier-ignore
  apple: { tree: (s) => growTree(3, s + 1), shapes: 1, most: 1300, bark: ["beechbark", [0.6, 0.52, 0.46]], leaf: [1.5, 1.35, 0.9], through: 1, sway: 0.2 }, // prettier-ignore
  spruce: { tree: (s) => growConifer("spruce", s), shapes: 2, most: 4400, bark: ["pinebark", [0.8, 0.8, 0.8]], leaf: [1.5, 1.7, 1.9], through: 0.4, sway: 0.12 }, // prettier-ignore
  larch: { tree: (s) => growConifer("larch", s), shapes: 1, most: 900, bark: ["pinebark", [0.9, 0.85, 0.8]], leaf: [1.9, 1.5, 0.7], through: 0.6, sway: 0.14 }, // prettier-ignore
  umbrella: { tree: (s) => growUmbrella(s), shapes: 1, most: 500, bark: ["pinebark", [1.1, 1, 0.9]], leaf: [1.1, 1.1, 0.8], through: 0.5, sway: 0.1 }, // prettier-ignore
};
const ENDS = [34, 80, 170];

/** What each cover of `COVER` is here: surface, tint, size against the true one. */
type Covers = readonly (readonly [Texture, Rgb, number?])[];
const COVERS: Readonly<Record<Place, Covers>> = {
  marsh: [["turf", [1.05, 1, 0.8]], ["leaves", [0.7, 0.8, 0.6]], ["limestone", [0.7, 0.7, 0.66]], ["beach", [0.5, 0.44, 0.34]], ["trodden", [0.75, 0.7, 0.6]], ["snow", [1, 1, 1]], ["redearth", [1, 1, 1]], ["turf", [1.35, 1.1, 0.6]]], // prettier-ignore
  birch: [["turf", [1.1, 1, 0.68]], ["leaves", [0.95, 1.2, 0.5]], ["limestone", [0.75, 0.74, 0.7]], ["beach", [1, 1, 1]], ["trodden", [1.05, 0.95, 0.8]], ["snow", [1, 1, 1]], ["redearth", [1, 1, 1]], ["turf", [1.5, 1.1, 0.6]]], // prettier-ignore
  canyon: [["turf", [1.3, 1.1, 0.6]], ["leaves", [1, 1, 1]], ["limestone", [0.9, 0.6, 0.45]], ["redearth", [1.34, 1.16, 0.98]], ["trodden", [1.4, 0.9, 0.6]], ["snow", [1, 1, 1]], ["redrock", [1, 1, 1]], ["redearth", [1.25, 1.12, 0.8]]], // prettier-ignore
  snow: [["rimegrass", [1, 1, 1]], ["rimegrass", [1.1, 1.1, 1.1]], ["limestone", [0.62, 0.66, 0.74]], ["snow", [0.95, 0.97, 1]], ["snow", [0.82, 0.88, 0.98]], ["snow", [1, 1, 1]], ["redearth", [1, 1, 1]], ["rimegrass", [1, 1, 1]]], // prettier-ignore
  lake: [["turf", [0.75, 0.95, 0.85]], ["leaves", [0.7, 0.75, 0.7]], ["limestone", [0.62, 0.66, 0.7]], ["beach", [0.6, 0.6, 0.6]], ["trodden", [0.7, 0.7, 0.7]], ["snow", [1, 1, 1]], ["redearth", [1, 1, 1]], ["turf", [1, 1, 0.8]]], // prettier-ignore
  coast: [["turf", [0.95, 1.16, 0.8]], ["leaves", [0.9, 0.9, 0.7]], ["chalk", [1, 0.96, 0.88]], ["beach", [1.15, 1.08, 0.95]], ["trodden", [1.15, 1.05, 0.9]], ["snow", [1, 1, 1]], ["redearth", [1, 1, 1]], ["turf", [1.4, 1.2, 0.7]]], // prettier-ignore
};
const GRASS: Readonly<Record<Place, Partial<Record<keyof typeof COVER, GrassKind>>>> = {
  marsh: {
    grass: { height: 0.62, color: [0.16, 0.19, 0.06], dry: 0.35, reeds: 2.3, flowers: [0.8, 0.75, 0.6] }, // prettier-ignore
    dry: { height: 0.8, color: [0.3, 0.23, 0.09], dry: 0.8, reeds: 2.4 },
    sand: { height: 0.4, color: [0.14, 0.17, 0.07], dry: 0.5, reeds: 2.6 },
    road: { height: 0.2, color: [0.15, 0.16, 0.06], dry: 0.4 },
  },
  birch: {
    grass: { height: 0.5, color: [0.27, 0.21, 0.06], dry: 0.5, flowers: [0.55, 0.3, 0.6] },
    wood: { height: 0.3, color: [0.24, 0.19, 0.06], dry: 0.5 },
    road: { height: 0.16, color: [0.2, 0.17, 0.06], dry: 0.5 },
    dry: { height: 0.6, color: [0.34, 0.24, 0.08], dry: 0.8 },
  },
  canyon: { dry: { height: 0.5, color: [0.38, 0.29, 0.12], dry: 0.9 } },
  snow: { wood: { height: 0.35, color: [0.5, 0.55, 0.6], dry: 0.6, still: true } },
  lake: {
    grass: { height: 0.5, color: [0.08, 0.14, 0.07], dry: 0.2, reeds: 2.2, flowers: [0.5, 0.5, 0.8] }, // prettier-ignore
    wood: { height: 0.25, color: [0.08, 0.12, 0.06] },
    sand: { height: 0.3, color: [0.1, 0.14, 0.07], reeds: 2.4 },
  },
  coast: {
    grass: { height: 0.48, color: [0.15, 0.25, 0.06], dry: 0.15, flowers: [0.85, 0.78, 0.3] },
    dry: { height: 0.6, color: [0.28, 0.28, 0.09], dry: 0.5, flowers: [0.8, 0.25, 0.2] },
    road: { height: 0.16, color: [0.17, 0.22, 0.06], dry: 0.3 },
    wood: { height: 0.3, color: [0.14, 0.2, 0.05] },
  },
};
/** Summits around, by compass, and where snow begins. */
const AROUND: Readonly<Record<Place, { peaks: readonly number[]; snow: number }>> = {
  marsh: { peaks: [30, 60, 160, 90, 20, 15, 25, 40], snow: 900 },
  birch: { peaks: [180, 260, 420, 300, 200, 160, 240, 380], snow: 900 },
  canyon: { peaks: [260, 420, 300, 180, 380, 520, 300, 240], snow: 2000 },
  snow: { peaks: [900, 1250, 1050, 800, 1150, 1400, 1000, 1200], snow: 60 },
  lake: { peaks: [420, 700, 520, 300, 460, 800, 620, 380], snow: 560 },
  coast: { peaks: [0, 0, 0, 0, 0, 0, 0, 0], snow: 900 },
};

const sheet = (reach: number): MeshData => ({
  vertices: new Float32Array(
    [
      [-reach, -reach],
      [-reach, reach],
      [reach, reach],
      [reach, -reach],
    ].flatMap(([x, z]) => [x!, 0, z!, 0, 1, 0, 0.1, 0.07]),
  ),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

/** Places of one kind of thing on the land. */
class Slots {
  readonly transforms: Transforms;
  readonly all: Uint32Array<ArrayBuffer>;
  private readonly m: Float32Array<ArrayBuffer>;
  constructor(
    engine: Engine,
    readonly most: number,
  ) {
    this.transforms = engine.createTransforms(most);
    this.all = Uint32Array.from({ length: most }, (_, i) => i);
    this.m = new Float32Array(most * 16);
    this.transforms.write(this.m);
  }
  deal(all: readonly Spotted[]): void {
    this.m.fill(0);
    all.slice(0, this.most).forEach(({ x, y, z, yaw, size }, i) => compose(this.m, i * 16, x, y, z, yaw, 0, 0, size)); // prettier-ignore
    this.transforms.write(this.m);
  }
}

export interface Nature {
  land: Land;
  show(land: Land): Promise<void>;
}
export async function createNature(kit: Kit, first: Land): Promise<Nature> {
  const { engine, lean } = kit;
  const levels = (
    slots: Slots,
    mine: Uint32Array<ArrayBuffer>,
    meshes: readonly (MeshData | null)[],
    ends: readonly number[],
    material: MaterialId,
  ) => {
    // prettier-ignore
    let part;
    meshes.forEach((data, i) => {
      if (!data || ends[i] === undefined) return;
      const mesh = engine.addMesh(data);
      part ??= { mesh, material };
      engine.addBatch({ mesh, material, transforms: slots.transforms, instances: mine, near: ends[i - 1] ?? 0, far: ends[i]! }); // prettier-ignore
    });
    return part as { mesh: ReturnType<Engine["addMesh"]>; material: MaterialId } | undefined;
  };
  const slots = {} as Record<TreeName, Slots>;
  for (const name of TREES) {
    const w = WOODS[name];
    const shapes = lean ? 1 : w.shapes;
    const mine = (slots[name] = new Slots(engine, Math.ceil(w.most * (lean ? 0.55 : 1))));
    const bark = kit.of(w.bark[0], 0xffffff, {
      baseColor: [...w.bark[1]],
      tiling: 0,
      sway: w.sway,
    });
    const leaf: Material = { baseColor: [...w.leaf], cutout: 0.5, translucency: w.through, sway: w.sway, tiling: 0 }; // prettier-ignore
    const crown = kit.of("twigs", 0xffffff, leaf);
    for (let shape = 0; shape < shapes; shape++) {
      const tree = await inTurn(() => w.tree(shape));
      const some = mine.all.filter((i) => i % shapes === shape);
      const ends = lean ? [22, 45, 90] : ENDS;
      const parts = [
        levels(mine, some, tree.levels.map((l) => l.wood), ends, bark),
        levels(mine, some, tree.levels.map((l) => l.leaves), ends, crown),
      ].filter((p) => p !== undefined); // prettier-ignore
      engine.addImpostor({
        parts,
        transforms: mine.transforms,
        instances: some,
        near: ends.at(-1)!,
      });
    }
  }
  const rocks = [0, 1, 2].map(() => new Slots(engine, 170));
  const red = [0, 1, 2].map(() => new Slots(engine, 170));
  for (const [set, stone] of [
    [rocks, kit.of("limestone", 0xffffff, { baseColor: [0.72, 0.73, 0.76] })],
    [red, kit.of("limestone", 0xffffff, { baseColor: [1.05, 0.52, 0.32] })],
  ] as const)
    for (let shape = 0; shape < 3; shape++)
      levels(set[shape]!, set[shape]!.all, await inTurn(() => growBoulder(shape)), [30, 90, 900], stone); // prettier-ignore
  const bushes = [0, 1].map(() => new Slots(engine, lean ? 400 : 900));
  for (let shape = 0; shape < 2; shape++) {
    const bush = await inTurn(() => growBush(shape));
    const twigs = kit.of("brush", 0xffffff, { baseColor: [1, 1, 0.85], cutout: 0.5, translucency: 0.7, sway: 2, tiling: 0 }); // prettier-ignore
    levels(bushes[shape]!, bushes[shape]!.all, bush.levels.map((l) => l.leaves), [30, 80, 220], twigs); // prettier-ignore
  }

  const houses = new Map<Place, number[]>();
  for (const p of PLACES) {
    const kinds: number[] = [];
    for (let kind = 0; kind < 3; kind++) {
      await breathe();
      kinds.push(kit.mover(houseModel(kit, p, kind), kind === 2 ? 2 : 26, true, "land"));
    }
    houses.set(p, kinds);
  }
  const paper = [0xffb45c, 0xff8a4a, 0xffd98a, 0x8fc7ff].map((c) => kit.glow(c, 3.2));
  const lanterns = paper.map((p) => {
    const one = new Model();
    one.round(p).lathe([[0.12, 0.34], [0.35, 0.48], [0.75, 0.5], [1.0, 0.36]], 10, [0, 0, 0], "y"); // prettier-ignore
    one.flat(kit.of("wood", 0x4a3626)).lathe([[-0.05, 0.05], [-0.05, 0.62], [0.12, 0.62], [0.12, 0.05]], 8, [0, 0, 0], "y"); // prettier-ignore
    return kit.mover(one, 82, false, "land");
  });

  await breathe();
  const sea: Water = engine.addWater({
    mesh: sheet(14000),
    kind: "sea",
    clarity: [0.5, 0.78, 0.8],
  });
  const still: Water = engine.addWater({ mesh: sheet(3000), kind: "still", clarity: [0.62, 0.7, 0.55] }); // prettier-ignore

  const spread = (set: readonly Slots[], all: readonly Spotted[]): void =>
    set.forEach((s, i) => s.deal(all.filter((_, k) => k % set.length === i)));
  const nature: Nature = {
    land: first,
    async show(land) {
      nature.land = land;
      const { place, side, spacing, heights, cover, grass } = land;
      const names = Object.keys(COVER) as (keyof typeof COVER)[];
      const layers = COVERS[place].map(([texture, tint, size = 1]) => {
        return kit.of(texture, 0xffffff, { baseColor: [...tint], tiling: 1 / (sizeOf(texture) * size) }); // prettier-ignore
      });
      const { peaks, snow } = AROUND[place];
      engine.setTerrain({
        side,
        spacing,
        min: [-SIZE / 2, -SIZE / 2],
        heights,
        cover,
        layers,
        ...(lean && { halved: true }),
        beyond: {
          reach: 14000,
          peaks,
          snow,
          layers: { low: place === "canyon" ? COVER.sand : COVER.grass, wood: COVER.wood, steep: place === "canyon" ? COVER.red : COVER.rock, high: COVER.snow }, // prettier-ignore
        },
      });
      engine.setGrass({ density: grass, kinds: names.map((n) => GRASS[place][n] ?? null) });
      await breathe();
      sea.visible = place === "coast";
      still.visible = place === "marsh" || place === "lake";
      for (const name of TREES) slots[name].deal(land.trees[name]);
      spread(rocks, place === "canyon" ? [] : land.rocks);
      spread(red, place === "canyon" ? land.rocks : []);
      spread(bushes, land.bushes);
      await breathe();
      for (const [p, kinds] of houses)
        kinds.forEach((slot, kind) => {
          const mine = p === place ? land.houses.filter((h) => h.kind === kind) : [];
          for (let i = 0; i < (kind === 2 ? 2 : 26); i++) {
            const h = mine[i];
            if (h) kit.put(slot + i, h.x, h.y, h.z, h.yaw, 0, 0, h.size);
            else kit.hide(slot + i);
          }
        });
      lanterns.forEach((slot, n) => {
        for (let i = 0; i < 82; i++) {
          const l = land.lanterns[i * 4 + n];
          if (l) kit.put(slot + i, l.x, l.y, l.z, l.yaw, 0, 0, l.size);
          else kit.hide(slot + i);
        }
      });
    },
  };
  return nature;
}
