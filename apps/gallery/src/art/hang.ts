/** Puts the works on the walls: canvas, frame, card and lamps. */
import type { MaterialId, MeshData } from "@vektor/engine";
import { breathe, type V3 } from "@vektor/shell";
import type { Kit, RoomKit } from "../look/kit";
import { local, onWall, type RoomId, roomIndex, YAW } from "../plan";
import { type Painting, PAINTINGS, SCREENS, SCULPTURES, type Work } from "./catalogue";
import { Frames, reach } from "./frames";
import { CARD, drawCard } from "./label";
import { SHEETS } from "./sizes";
import type { Stream } from "./stream";

/** Where the lamps for the paintings of a room hang: height, and metres in front of the wall. */
const TRACKS: Partial<Record<RoomId, readonly [y: number, out: number]>> = {
  long: [4.75, 2.1],
  cabinet: [4.45, 1.9],
  hall: [5.6, 2.3],
  gold: [4.2, 1.7],
  aurora: [4.7, 2],
};
export const HEIGHT = 1.62;

/** A flat rectangle that shows a picture: `at` is its middle, `yaw` the way it faces. */
export function sheet(at: V3, yaw: number, w: number, h: number): MeshData {
  const n = local([0, 0, 0], yaw, 0, 0, 1);
  const vertices = new Float32Array(
    [
      [-w / 2, -h / 2, 0, 1],
      [w / 2, -h / 2, 1, 1],
      [w / 2, h / 2, 1, 0],
      [-w / 2, h / 2, 0, 0],
    ].flatMap(([u, y, s, t]) => [...local(at, yaw, u!, y!, 0), ...n, s!, t!]),
  );
  return { vertices, indices: new Uint32Array([0, 1, 2, 0, 2, 3]) };
}

/** One tile of a picture, `canvas` weave under it. */
export function pictureMaterial(
  kit: Kit,
  mean: readonly [number, number, number],
  more: { relief?: number; gilding?: number; roughness?: number; paper?: boolean } = {},
): MaterialId {
  const { weave } = kit;
  // Something to hold on to until the first picture is there.
  const picture = kit.blank;
  return kit.engine.addMaterial({
    baseColor: mean,
    roughness: more.roughness ?? 0.5,
    picture,
    ...(more.paper || !weave ? {} : weave),
    ...(more.relief ? { relief: more.relief } : {}),
    ...(more.gilding ? { gilding: more.gilding } : {}),
  });
}

/** The card of a work, on a wall or a plinth. */
export function card(r: RoomKit, work: Work, at: V3, yaw: number, dark = false): void {
  const { engine } = r.kit;
  const { width: w, height: h, pixels } = CARD;
  const picture = engine.createPicture(pixels[0], pixels[1]);
  const paper = drawCard(work, dark);
  picture.update(paper);
  paper.width = 0; // gives its memory back at once
  const material = engine.addMaterial({ baseColor: [0.7, 0.68, 0.64], roughness: 0.7, picture });
  r.flat(dark ? r.m.paintBlack : r.m.paper, false).box(at, [w / 2, h / 2, 0.002], 0.0006, yaw);
  r.kit.raw(sheet(local(at, yaw, 0, 0, 0.0026), yaw, w, h), material, r.room, false);
}

const RELIEF: Readonly<Record<string, number>> = {
  torrent: 1.5,
  prendergast: 1.3,
  appledore: 1.1,
  navesink: 1.1,
  jonah: 1.2,
  angel: 1.1,
  nocturne: 0.25,
  bognor: 0.2,
  valparaiso: 0.3,
};

export interface Placed {
  work: Painting;
  at: V3;
  yaw: number;
  size: readonly [number, number];
}
export const placed = (): Placed[] =>
  PAINTINGS.map((work) => ({
    work,
    at: onWall(work.room, work.side, work.u, work.y ?? HEIGHT),
    yaw: YAW[work.side],
    size: SHEETS[work.id]!.size,
  }));

/** Resolves when the small pictures are there. */
export async function hangPaintings(
  kit: Kit,
  stream: Stream,
  wanted: (work: Painting) => boolean,
): Promise<unknown> {
  const frames = new Frames(kit);
  const waits: Promise<void>[] = [];
  for (const { work, at, yaw, size } of placed()) {
    if (!wanted(work)) continue;
    await breathe();
    const r = kit.room(work.room);
    const [w, h] = size;
    const { grid, mean } = SHEETS[work.id]!;
    const dark = work.room === "gold" || work.room === "aurora";
    const materials: MaterialId[] = [];
    for (let row = 0; row < grid[1]; row++)
      for (let col = 0; col < grid[0]; col++) {
        const material = pictureMaterial(kit, mean, { relief: RELIEF[work.id] ?? 0.7 });
        const [tw, th] = [w / grid[0], h / grid[1]];
        const middle = local(at, yaw, -w / 2 + (col + 0.5) * tw, h / 2 - (row + 0.5) * th, 0.02);
        kit.raw(sheet(middle, yaw, tw, th), material, r.room, false);
        materials.push(material);
      }
    // The stretcher behind it, far enough for the coarse depth of the floor's mirror.
    r.flat(r.m.linen, false).box(local(at, yaw, 0, 0, 0.001), [w / 2, h / 2, 0.001], 0, yaw);
    frames.add(r, at, yaw, w, h, work.frame);
    waits.push(stream.hang(work.id, materials, at, r.room));

    const k = work.frame === "ornate" ? Math.min(1.9, Math.max(1, Math.sqrt(w * h) / 1.15)) : 1;
    const beside = w / 2 + reach(work.frame) * k + 0.24;
    card(r, work, onWall(work.room, work.side, work.u + beside, 1.32, 0.004), yaw, dark);

    const track = TRACKS[work.room];
    if (!track) continue;
    const [ty, out] = track;
    const count = Math.max(1, Math.round(w / 1.7));
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.5) / count - 0.5) * w;
      const target = local(at, yaw, u, 0, 0);
      const from = local([at[0], ty, at[2]], yaw, count > 1 ? u * 1.05 : u + 0.35, 0, out);
      const d = Math.hypot(...from.map((v, n) => v - target[n]!));
      const outer = Math.atan((Math.hypot(w / count, h) / 2 + 0.3) / d);
      r.spot(from, target, {
        strength: 0.3 * d * d * (dark ? 0.55 : 1),
        outer,
        range: d * 2,
        inner: 0.7,
      });
    }
    // The rail the lamps hang from.
    const from = local([at[0], ty + 0.14, at[2]], yaw, 0, 0, out);
    r.flat(r.m.paintBlack, false).box(from, [Math.max(0.7, w * 0.62), 0.016, 0.018], 0.002, yaw);
    const top = work.room === "hall" ? 9.6 : work.room === "long" ? 6.5 : 7.6;
    for (const s of [-1, 1]) {
      const p = local(from, yaw, s * Math.max(0.6, w * 0.55), 0, 0);
      r.flat(r.m.darkSteel, false).box(
        [p[0], (p[1] + top) / 2, p[2]],
        [0.0025, (top - p[1]) / 2, 0.0025],
      );
    }
  }
  frames.flush();
  return Promise.all(waits);
}

/** For the look closer key and the guide: where one stands to see a work, and what one looks at. */
export interface Stop {
  work: Work;
  room: number;
  /** Middle of the work, and the way it faces. */
  at: V3;
  yaw: number;
  /** Half its width and height. */
  half: readonly [number, number];
  /** Stands free, one can go around it. */
  round?: boolean;
  /** From this many metres more than usual it can be seen. Default: half its width. */
  far?: number;
  /** An even rectangle, this many metres in front of `at`: the scan itself can be laid over it. */
  front?: number;
  /** The sheet that shows here, and its part from top to bottom. Default: all of the one with the work's id. */
  sheet?: { readonly id: string; readonly v: readonly [number, number] };
}
export function stops(): Stop[] {
  return [
    ...placed().map(({ work, at, yaw, size }) => ({
      work,
      room: roomIndex(work.room),
      at,
      yaw,
      half: [size[0] / 2, size[1] / 2] as const,
      front: 0.02,
    })),
    ...SCREENS.map((s) => ({
      work: s,
      room: roomIndex("gold"),
      at: [s.x, 1.1, s.z] as V3,
      yaw: s.yaw,
      half: [1.8, 0.85] as const,
    })),
    ...SCULPTURES.map((s) => {
      const tall =
        {
          washington: 3.4,
          buddha: 1.5,
          monster: 0.85,
          bust: 0.75,
          jackson: 0.6,
          garfield: 0.5,
          gong: 0.3,
        }[s.id] ?? 1;
      return {
        work: s,
        room: roomIndex(s.room),
        at: [s.x, s.plinth[0] + tall / 2, s.z] as V3,
        yaw: s.yaw,
        half: [s.plinth[1], tall / 2] as const,
        round: true,
      };
    }),
  ];
}
