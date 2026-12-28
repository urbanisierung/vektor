/** Woodlice, bristles, wasps, spiders, jackdaws: who they are and how they go. Their bodies are in `foes/`. */
import { breathe } from "@vektor/shell";
import type { FoeKind } from "../core/level";
import { AWAY, type Event, F, FOE, GONE, S, type World } from "../core/world";
import type { Kit } from "../look/kit";
import { bristle } from "./foes/bristle";
import { jackdaw } from "./foes/jackdaw";
import { louse } from "./foes/louse";
import { perches } from "./foes/perch";
import { Rig } from "./foes/rig";
import { spider } from "./foes/spider";
import type { Act, Breed, Herd } from "./foes/types";
import { wasp } from "./foes/wasp";
import { chameleon } from "./foes/chameleon";
import { mouse } from "./foes/mouse";
import { pendulum } from "./foes/pendulum";
import { gull } from "./foes/gull";
import { crab } from "./foes/crab";
import { icicle } from "./foes/icicle";
import { snowball } from "./foes/snowball";
import { ember } from "./foes/ember";
import { signal } from "./foes/signal";

export interface Foes {
  show(event: Event): void;
  update(dt: number, time: number): void;
}

const BREEDS: Readonly<Record<FoeKind, Breed>> = {
  louse,
  bristle,
  wasp,
  spider,
  jackdaw,
  chameleon,
  mouse,
  pendulum,
  gull,
  crab,
  icicle,
  snowball,
  ember,
  signal,
};
/** Turned this much to who looks on, out of the side view. */
const TURN = Math.PI / 2 - 0.62;
/** Whoever is further from the kettle than this is not in the picture. */
const SEEN = 22;
/** Seconds that one tumbles. */
const FALL = 1.15;

export async function createFoes(kit: Kit, world: World): Promise<Foes> {
  const { level, at } = world;
  const rig = new Rig(kit);
  const herds = new Map<FoeKind, Herd>();
  for (const kind of Object.keys(BREEDS) as FoeKind[]) {
    await breathe();
    const count = level.foes.filter((f) => f.kind === kind).length;
    if (count > 0) herds.set(kind, BREEDS[kind](kit, rig, count));
  }
  const seen = new Map<FoeKind, number>();
  const each = level.foes.map(({ kind }) => {
    const index = seen.get(kind) ?? 0;
    seen.set(kind, index + 1);
    return { kind, index, herd: herds.get(kind)! };
  });
  perches(kit, level);

  const n = level.foes.length;
  const yaw = new Float32Array(n).fill(TURN);
  const [lastX, lastY, climb] = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  /** Which way it is thrown, and whether it only falls: stomped, not blown. */
  const thrown = new Float32Array(n).fill(1);
  const stomped = new Uint8Array(n);
  const act: Act = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    spin: 0,
    way: 1,
    mood: 0,
    since: 0,
    gone: false,
    climb: 0,
    low: 0,
    turn: 0,
    kx: 0,
    ky: 0,
    seed: 0,
    dt: 0,
    time: 0,
  };
  const { effects } = kit.engine;

  return {
    show({ kind, x, y, n: i }) {
      if (kind !== "blown" && kind !== "stomp") return;
      const away = x >= world.state[S.x]! ? 1 : -1;
      thrown[i] = away;
      stomped[i] = kind === "stomp" ? 1 : 0;
      if (kind === "blown")
        for (let k = 0; k < 9; k++)
          effects.emit(0, x, y + 0.4, 0, away * (2 + k), 1 + k * 0.7, Math.sin(k * 2.4) * 2, 1.5);
      else for (let k = 0; k < 5; k++) effects.emit(0, x, y + 0.5, 0.2, (k - 2) * 1.6, 0.4, 0.4, 1);
    },
    update(dt, time) {
      const { state: s } = world;
      const [kx, ky] = [s[S.x]!, s[S.y]!];
      for (let i = 0; i < n; i++) {
        const o = at.foes + i * FOE;
        const { herd, index, kind } = each[i]!;
        const [x, y] = [s[o + F.x]!, s[o + F.y]!];
        const gone = s[o + F.mood] === GONE;
        const t = gone ? (s[S.tick]! - s[o + F.time]!) / 60 : 0;
        const [px, py] = [lastX[i]!, lastY[i]!];
        [lastX[i], lastY[i]] = [x, y];
        if (Math.abs(x - kx) > SEEN || t > FALL || (s[o + F.mood] === AWAY && kind !== "icicle")) {
          herd.hide(index);
          continue;
        }
        const way = s[o + F.way]! < 0 ? -1 : 1;
        yaw[i]! += (way * TURN - yaw[i]!) * (1 - Math.exp(-9 * dt));
        const run = Math.abs(x - px);
        if (run > 0.001 && run < 1)
          climb[i]! += (Math.atan2(y - py, run) - climb[i]!) * (1 - Math.exp(-14 * dt));
        act.x = x;
        act.y = y;
        act.z = 0;
        act.spin = 0;
        if (gone) {
          const [go, up, pull] = stomped[i] ? [1.4, 3, 26] : [8.5, 9, 17];
          act.x += thrown[i]! * go * t;
          act.y += up * t - pull * t * t;
          act.z = stomped[i] ? 1.2 * t : -3.4 * t;
          // Zero stands for "does not tumble".
          act.spin = 0.001 + (stomped[i] ? 5 : -11) * t;
          if (!stomped[i] && t < 0.5 && dt > 0)
            effects.emit(0, act.x, act.y + 0.4, act.z, thrown[i]! * 2, 1, 0, 26 * dt);
        }
        act.yaw = yaw[i]!;
        act.way = way;
        act.mood = s[o + F.mood]!;
        act.since = s[o + F.time]!;
        act.gone = gone;
        act.low = s[o + F.low]!;
        act.turn = s[o + F.way]!;
        act.climb = (kind === "jackdaw" || kind === "gull") && act.mood === 2 ? climb[i]! : 0;
        [act.kx, act.ky] = [kx - act.x, ky - act.y];
        act.seed = i * 1.7;
        act.dt = dt;
        act.time = time;
        herd.pose(index, act);
      }
    },
  };
}
