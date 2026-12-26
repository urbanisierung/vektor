/** Who does something special among the supporters: flags, the choreography of the home end, and those who work beside the pitch. */
import { FanSeat } from "@vektor/engine";
import type { Places } from "../part";
import { poseIndex } from "@vektor/people/fans";
import { Camp, packSeat, SEAT_WORDS, SeatFlag, type Seats, Stand } from "./seats";

/** Colour 1..4 of the card at a place of the home end: u from its left to its right as the pitch sees it, v upwards, both 0..1. */
export type Picture = (u: number, v: number) => number;

/** The same number for the same place, 0..1. */
const dice = (n: number): number => {
  let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

export const OUTFIT = { yellow: 0, club: 1, dark: 2, orange: 3, grey: 4 } as const;
export interface Worker {
  at: readonly [number, number, number];
  yaw: number;
  pose: Parameters<typeof poseIndex>[0];
  outfit: number;
  camp?: number;
}

/** Stewards look at the stands, everybody else at the match. Depends on how much room there is around the pitch. */
export function workers({ free, benches }: Pick<Places, "free" | "benches">): Worker[] {
  const list: Worker[] = [];
  const clear = (x: number, z: number, by: number): boolean =>
    benches.every(([bx, , bz]) => Math.abs(bx - x) > by || Math.abs(bz - z) > 4) &&
    (Math.abs(x) > 6 || z > 0);
  const across = Math.min(free.x + 0.2, 61.5);
  const deep = Math.min(free.z + 0.2, 43);
  for (const s of [-1, 1]) {
    for (let x = -48; x <= 48; x += 12)
      if (clear(x, s * deep, 8))
        list.push({
          at: [x + 2 * dice(x + s), 0, s * deep],
          yaw: s < 0 ? 0 : Math.PI,
          pose: dice(x * 3 + s) > 0.5 ? "behind" : "crossed",
          outfit: OUTFIT.yellow,
        });
    for (let z = -30; z <= 30; z += 10)
      list.push({
        at: [s * across, 0, z + 2 * dice(z + s)],
        yaw: (-s * Math.PI) / 2,
        pose: dice(z * 5 + s) > 0.5 ? "behind" : "stand",
        outfit: OUTFIT.yellow,
      });
    // Ball children on their stools, photographers behind the line of the goal.
    for (const x of [-40, -22, 22, 40])
      list.push({
        at: [x, 0, s * 37.4],
        yaw: s < 0 ? Math.PI : 0,
        pose: "stool",
        outfit: OUTFIT.grey,
      });
    for (const z of [-14, 14])
      list.push({
        at: [s * 56.2, 0, z],
        yaw: (s * Math.PI) / 2,
        pose: "stool",
        outfit: OUTFIT.grey,
      });
    for (let i = 0; i < 14; i++) {
      const z = (i < 7 ? -1 : 1) * (8 + (i % 7) * 1.9 + 0.8 * dice(i + 40 * s));
      const [x, look] = [s * (56.9 + 0.5 * dice(i * 7 + s)), s * 44];
      // Towards the goal mouth and the box before it.
      list.push({
        at: [x, 0, z],
        yaw: Math.atan2(x - look, z * 0.8),
        pose: "crouch",
        outfit: OUTFIT.orange,
      });
    }
  }
  benches.forEach(([x, y, z], camp) => {
    const yaw = z < 0 ? Math.PI : 0;
    const to = z < 0 ? 1 : -1;
    for (let i = 0; i < 9; i++)
      list.push({
        at: [x + (i - 4) * 0.62, y, z],
        yaw,
        pose: i % 4 === 1 ? "lean" : "sit",
        outfit: OUTFIT.club,
        camp,
      });
    list.push(
      {
        at: [x + (camp ? -3.4 : 3.4), y, z + to * 2.1],
        yaw: yaw + 0.2,
        pose: "crossed",
        outfit: OUTFIT.dark,
        camp,
      },
      {
        at: [x + (camp ? 1.2 : -1.2), y, z + to * 1.5],
        yaw,
        pose: "point",
        outfit: OUTFIT.club,
        camp,
      },
    );
  });
  return list;
}

const isEnd = (info: number): boolean => ((info >>> 10) & 15) === Stand.left;

/** The seats once more, with flags and cards written into them, and the workers behind them. */
export function arrange(
  { words }: Seats,
  picture: Picture,
  staff: readonly Worker[],
): Uint32Array<ArrayBuffer> {
  const out = new Uint32Array(words.length + staff.length * SEAT_WORDS);
  out.set(words);
  const floats = new Float32Array(out.buffer);
  const ends = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < words.length; i += SEAT_WORDS) {
    if (!isEnd(words[i + 3]!)) continue;
    const [y, z] = [floats[i + 1]!, floats[i + 2]!];
    ends[0] = Math.min(ends[0]!, z);
    ends[1] = Math.max(ends[1]!, z);
    ends[2] = Math.min(ends[2]!, y);
    ends[3] = Math.max(ends[3]!, y);
  }
  for (let i = 0; i < words.length; i += SEAT_WORDS) {
    let info = words[i + 3]!;
    if ((info >>> 16) & SeatFlag.empty) continue;
    const camp = (info >>> 14) & 3;
    const luck = dice(i);
    const end = isEnd(info);
    const terrace = ((info >>> 16) & SeatFlag.terrace) !== 0;
    if (camp !== Camp.mixed && luck < (terrace ? 0.014 : camp === Camp.away ? 0.012 : 0.002))
      info |= FanSeat.flag << 16;
    if (end) {
      // Whoever looks from the pitch has -z on the right.
      const u = (ends[1]! - floats[i + 2]!) / (ends[1]! - ends[0]! || 1);
      const v = (floats[i + 1]! - ends[2]!) / (ends[3]! - ends[2]! || 1);
      info |= picture(u, v) << 24;
    }
    out[i + 3] = info >>> 0;
  }
  staff.forEach(({ at, yaw, pose, outfit, camp = Camp.home }, n) => {
    const i = words.length + n * SEAT_WORDS;
    floats.set(at, i);
    const info = packSeat({ at: [0, 0, 0], yaw, stand: 15, camp, flags: FanSeat.staff });
    out[i + 3] = (info | ((poseIndex(pose) | (outfit << 5)) << 24)) >>> 0;
  });
  return out;
}

/** The club's letters before rays in its colours, as far as this browser draws letters. */
export function paintPicture(code: string, seed: number): Picture {
  const [w, h] = [320, 110];
  const c =
    typeof OffscreenCanvas === "undefined"
      ? null
      : new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
  const rays: Picture = (u, v) => {
    const angle = Math.atan2(v + 0.15, (u - 0.5) * 2.6);
    return 1 + (Math.floor((angle / Math.PI) * 18 + (seed % 2)) & 1);
  };
  if (!c) return rays;
  c.fillStyle = "#000";
  c.fillRect(0, 0, w, h);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.font = `900 ${h * 0.92}px "Arial Black", Impact, system-ui, sans-serif`;
  const letters = [...code].join(" ");
  c.strokeStyle = "#808080";
  c.lineWidth = 12;
  c.strokeText(letters, w / 2, h * 0.52, w * 0.8);
  c.fillStyle = "#fff";
  c.fillText(letters, w / 2, h * 0.52, w * 0.8);
  const { data } = c.getImageData(0, 0, w, h);
  return (u, v) => {
    const x = Math.min(w - 1, Math.floor(u * w));
    const y = Math.min(h - 1, Math.floor((1 - v) * h));
    const lit = data[(y * w + x) * 4]!;
    return lit > 190 ? 3 : lit > 60 ? 4 : rays(u, v);
  };
}
