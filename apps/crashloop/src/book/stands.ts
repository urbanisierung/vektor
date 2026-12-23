/** Handbook pages in the building: a stand with an open binder where pages are left to take. */
import type { Engine } from "@vektor/engine";
import type { PageId, Place } from "@vektor/incidents";
import { Flat } from "@vektor/shell";
import { ahead, PLACE_PLAN, roomOf, spotOf, type V3 } from "../building/plan";
import type { Content } from "../story/content";
import { tierOf } from "../story/content";
import type { StoryView } from "../story/view";

const TOP = 1.02;
/** Beside the shelf, so that what stands there stays free. */
const ASIDE = 0.55;
/** Radians: the desk leans towards the reader. */
const LEAN = 0.42;
const PAPER = [256, 176] as const;

/** Pages that can be taken here now: those of the present problem, and what the player is ready for. */
export function pagesAt(
  content: Content,
  place: Place,
  view: StoryView | undefined,
  has: ReadonlySet<PageId>,
): PageId[] {
  const problem = content.incidents.find((i) => i.id === view?.incident);
  const near = new Set(problem?.problems.flatMap((p) => p.pages ?? []));
  const tier = view ? tierOf(view.save) : 1;
  return [...content.pages.values()]
    .filter((p) => p.place === place && !has.has(p.id) && (p.tier <= tier || near.has(p.id)))
    .map((p) => p.id);
}

/** Where the binder of a place lies. */
export function standOf(place: Place): V3 {
  const spot = spotOf(place, "shelf");
  const [x, y, z] = ahead(spot, TOP, 0.75);
  return [x + Math.cos(spot.yaw) * ASIDE, y, z - Math.sin(spot.yaw) * ASIDE];
}

function drawPaper(): OffscreenCanvas {
  const canvas = new OffscreenCanvas(...PAPER);
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#efe7d5";
  g.fillRect(0, 0, ...PAPER);
  g.fillStyle = "rgb(60 45 20 / 25%)";
  g.fillRect(PAPER[0] / 2 - 4, 0, 8, PAPER[1]);
  for (const [side, title] of ["LOOK FIRST", "THEN TYPE"].entries()) {
    const x = 14 + (side * PAPER[0]) / 2;
    g.fillStyle = "#2b2620";
    g.font = "bold 13px Georgia, serif";
    g.fillText(title, x, 24);
    for (let i = 0; i < 11; i++) {
      const code = i === 3 || i === 8;
      g.fillStyle = code ? "#1f3a33" : "rgb(43 38 32 / 55%)";
      g.fillRect(x, 36 + i * 11.5, code ? 62 : 80 + ((i * 37) % 18), code ? 6 : 2.5);
    }
  }
  g.strokeStyle = "rgb(120 70 20 / 30%)";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(208, 134, 22, 0.4, 5.9);
  g.stroke();
  return canvas;
}

export interface Stands {
  /** Shows a binder at these places only. */
  show(places: ReadonlySet<Place>): void;
}

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

export function createStands(engine: Engine): Stands {
  const picture = engine.createPicture(...PAPER);
  picture.update(drawPaper());
  const steel = engine.addMaterial({
    baseColor: [0.09, 0.09, 0.1],
    roughness: 0.45,
    metallic: 0.8,
  });
  const oak = engine.addMaterial({ baseColor: [0.36, 0.22, 0.1], roughness: 0.55 });
  const cover = engine.addMaterial({ baseColor: [0.32, 0.02, 0.02], roughness: 0.5 });
  const paper = engine.addMaterial({ baseColor: [0.85, 0.8, 0.68], roughness: 0.9, picture });

  // Around the origin, the reader at +Z.
  const post = new Flat();
  post.box([0, 0.012, 0], [0.19, 0.012, 0.15]);
  post.box([0, TOP / 2 - 0.05, 0], [0.018, TOP / 2 - 0.05, 0.018]);
  const [sin, cos] = [Math.sin(LEAN), Math.cos(LEAN)];
  /** A point of the leaning desk: `x` right, `up` out of it, `down` towards the reader. */
  const on = (x: number, up: number, down: number): V3 => [
    x,
    TOP + up * cos - down * sin,
    down * cos + up * sin,
  ];
  const slab = (into: Flat, w: number, low: number, high: number, d: number, x = 0): void => {
    const c = (i: number): V3 => on(x + (i & 1 ? w : -w), i & 2 ? high : low, i & 4 ? d : -d);
    const middle = on(x, (low + high) / 2, 0);
    for (const face of [
      [0, 1, 3, 2],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 3, 7, 5],
    ]) {
      const points = face.map(c);
      const out = [0, 1, 2].map(
        (k) => points.reduce((sum, p) => sum + p[k]!, 0) / 4 - middle[k]!,
      ) as unknown as V3;
      into.face(points, out);
    }
  };
  const desk = new Flat();
  slab(desk, 0.27, -0.03, -0.006, 0.19);
  slab(desk, 0.27, -0.006, 0.02, 0.006, 0);
  const binder = new Flat();
  slab(binder, 0.245, -0.005, 0.004, 0.165);
  /** Two pages that rise from the middle a little, as they do in a thick book. */
  const vertices: number[] = [];
  const indices: number[] = [];
  const STEPS = 12;
  for (let i = 0; i <= STEPS; i++) {
    const u = i / STEPS;
    const x = (u - 0.5) * 0.46;
    const bow = 0.012 + 0.016 * Math.sin(Math.PI * Math.min(1, Math.abs(u - 0.5) * 2.2));
    for (const v of [0, 1]) {
      vertices.push(...on(x, bow, (v - 0.5) * 0.31), 0, cos, sin, u, v);
      if (i < STEPS && v === 0) {
        const a = i * 2;
        indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
  }
  const pages = { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };

  const data = new Float32Array(16 * PLACE_PLAN.length);
  const transforms = engine.createTransforms(PLACE_PLAN.length);
  const parts = [
    [post.build(), steel],
    [desk.build(), oak],
    [binder.build(), cover],
    [pages, paper],
  ] as const;
  const meshes = parts.map(([mesh, material]) => ({ mesh: engine.addMesh(mesh), material }));
  PLACE_PLAN.forEach(({ id }, i) => {
    for (const { mesh, material } of meshes)
      engine.addBatch({
        mesh,
        material,
        transforms,
        instances: new Uint32Array([i]),
        room: roomOf(id),
      });
  });
  return {
    show(places) {
      data.fill(0);
      PLACE_PLAN.forEach(({ id }, i) => {
        if (!places.has(id)) return;
        const { yaw, at } = spotOf(id, "shelf");
        const [x, , z] = standOf(id);
        const m = i * 16;
        data.set(IDENTITY, m);
        data[m] = data[m + 10] = Math.cos(yaw);
        data[m + 2] = -Math.sin(yaw);
        data[m + 8] = Math.sin(yaw);
        data[m + 12] = x;
        data[m + 13] = at[1];
        data[m + 14] = z;
      });
      transforms.write(data);
    },
  };
}
