/**
 * Pictures that get sharper as one comes closer. Each work hangs there small from the start; the sharp tiles
 * of the nearest ones are fetched when they are needed and given back when others need the room.
 */
import type { Engine, MaterialId, Picture } from "@vektor/engine";
import { SHEETS, type Sheet } from "./sizes";

interface Hung {
  id: string;
  sheet: Sheet;
  materials: readonly MaterialId[];
  at: readonly [number, number, number];
  room: number;
  small: Picture[];
  sharp: Picture[];
  state: "small" | "loading" | "sharp";
}

/** Texels of sharp tiles that may be there at once. */
const BUDGET = { phone: 1.8e6, low: 4e6, medium: 9e6, high: 15e6, ultra: 24e6 } as const;
/** The small ones, all together 16 million texels, are made smaller still where memory is short. */
const SMALL = { phone: 0.25, low: 0.5, medium: 0.7, high: 1, ultra: 1 } as const;
/** Pages of 4 million for them, the valley and the labels: see `picturePages` of the engine. */
export const PAGES = { phone: 2, low: 6, medium: 9, high: 14, ultra: 17 } as const;

const texels = ({ sheet }: Hung): number =>
  sheet.sharp[0] * sheet.sharp[1] * sheet.grid[0] * sheet.grid[1];

async function bitmap(url: string): Promise<ImageBitmap> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return createImageBitmap(await response.blob());
}

const DECODERS = 3;

/** Lets `most` at a time in: decoded, the pictures of the whole house take 175 MB. */
function gate(most: number) {
  let free = most;
  const waiting: (() => void)[] = [];
  return async <T>(work: () => Promise<T>): Promise<T> => {
    if (free > 0) free--;
    else await new Promise<void>((go) => waiting.push(go));
    try {
      return await work();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else free++;
    }
  };
}

export function createStream(engine: Engine) {
  const works: Hung[] = [];
  const { tier } = engine.context.quality;
  const budget = BUDGET[tier];
  // Each decoder takes a core, and the computer has other things to do, too.
  const inTurn = gate(tier === "phone" ? 1 : DECODERS);
  let busy = 0;
  let wait = 0;

  const show = (w: Hung, pictures: readonly Picture[]): void =>
    w.materials.forEach((m, i) => engine.setPicture(m, pictures[i] ?? w.small[i] ?? null));

  const drop = (w: Hung): void => {
    if (w.state !== "sharp") return;
    show(w, w.small);
    for (const p of w.sharp) p.destroy();
    w.sharp = [];
    w.state = "small";
  };

  const sharpen = async (w: Hung): Promise<void> => {
    w.state = "loading";
    busy++;
    try {
      const tiles = await Promise.all(w.materials.map((_, i) => bitmap(`./art/${w.id}-${i}.avif`)));
      w.sharp = tiles.map((tile) => {
        const picture = engine.createPicture(tile.width, tile.height);
        picture.update(tile);
        tile.close();
        return picture;
      });
      show(w, w.sharp);
      w.state = "sharp";
    } catch (error) {
      // It stays as it was; coming closer again tries once more.
      console.warn(`sharp ${w.id}`, error);
      w.state = "small";
      wait = 5;
    } finally {
      busy--;
    }
  };

  return {
    /** `materials`: one per tile, made with a picture. Resolves when the small picture is there. */
    async hang(
      id: string,
      materials: readonly MaterialId[],
      at: readonly [number, number, number],
      room: number,
    ): Promise<void> {
      const sheet = SHEETS[id]!;
      const w: Hung = { id, sheet, materials, at, room, small: [], sharp: [], state: "small" };
      works.push(w);
      await inTurn(async () => {
        const image = await bitmap(`./art/${id}.avif`);
        const [cols, rows] = sheet.grid;
        const [tw, th] = [Math.floor(image.width / cols), Math.floor(image.height / rows)];
        for (let i = 0; i < materials.length; i++) {
          const [wide, high] = [Math.round(tw * SMALL[tier]), Math.round(th * SMALL[tier])];
          const canvas = new OffscreenCanvas(wide, high);
          const [x, y] = [(i % cols) * tw, Math.floor(i / cols) * th];
          canvas
            .getContext("2d", { willReadFrequently: true })!
            .drawImage(image, x, y, tw, th, 0, 0, wide, high);
          const picture = engine.createPicture(wide, high);
          picture.update(canvas);
          canvas.width = 0; // gives its memory back at once
          w.small.push(picture);
        }
        image.close();
        // The next one only when this one's textures are gone, and the GPU has nothing else to do.
        await engine.context.device.queue.onSubmittedWorkDone();
      });
      if (w.state === "small") show(w, w.small);
    },

    /** Once per frame. `near`: rooms worth it, the visitor's own and its neighbours. */
    update(dt: number, x: number, z: number, near: (room: number) => boolean): void {
      wait -= dt;
      if (busy > 0 || wait > 0) return;
      wait = 0.15;
      let best: Hung | null = null;
      let score = Infinity;
      let used = 0;
      let far: Hung | null = null;
      let worst = -Infinity;
      for (const w of works) {
        const own = near(w.room);
        const distance =
          Math.hypot(w.at[0] - x, w.at[2] - z) / Math.max(1, w.sheet.size[0] * 0.6) +
          (own ? 0 : 12);
        if (w.state === "sharp") {
          used += texels(w);
          if (distance > worst) [far, worst] = [w, distance];
        } else if (w.state === "small" && distance < 11 && distance < score)
          [best, score] = [w, distance];
      }
      if (!best) return;
      if (used + texels(best) > budget) {
        // Only a much nearer one takes the place of another.
        if (far && worst > score * 1.35 + 0.5) drop(far);
        return;
      }
      void sharpen(best);
    },

    /** For stills: the works within `metres` at once. */
    async settle(x: number, z: number, metres: number): Promise<void> {
      const wanted = works
        .map((w) => ({ w, d: Math.hypot(w.at[0] - x, w.at[2] - z) }))
        .filter(({ d }) => d < metres)
        .toSorted((a, b) => a.d - b.d);
      let used = 0;
      for (const { w } of wanted) {
        if (w.state !== "small" || used + texels(w) > budget) continue;
        used += texels(w);
        await sharpen(w);
      }
    },
  };
}
export type Stream = ReturnType<typeof createStream>;
