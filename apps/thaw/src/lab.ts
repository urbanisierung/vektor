/** Strips: one movement in twelve frames beside each other, played by the real rules. `shot=lab&move=run&every=5`. */
import type { Engine } from "@vektor/engine";
import type { GameParts } from "@vektor/shell";
import { build } from "./core/hall";
import { draw } from "./core/halls";
import { type Keys, press } from "./core/solve";
import { setOut, World } from "./core/world";
import { createBody, type Who } from "./look/body";
import { Kit, Model } from "./look/kit";
import { Person, shapeOf } from "./look/people";
import { createStuff } from "./look/stuff";

const HALL = build(
  draw("gate", "Lab", 60, 16, (r) => {
    r("#", 0, 0, 60, 3);
    r("S", 3, 3);
    r("#", 20, 3, 2, 1);
    r("#", 28, 3, 4, 3);
    r("#", 36, 3, 4, 2);
    r(" ", 44, 0, 4, 3);
    r("c", 41, 3, 1, 8);
    r("#", 42, 10, 3, 1);
    r("P", 54, 3);
    r("t", 8, 3, 1, 3);
  }, { c: { kind: "cascade", to: 60 }, P: { kind: "foe", foe: "page" }, t: { kind: "ice", thin: true, look: "wall", from: 10 } }),
); // prettier-ignore
/** Where it begins, keys before the first frame, keys while it runs. */
const MOVES: Record<string, { x: number; y?: number; first?: Keys; keys: Keys; every?: number }> = {
  stand: { x: 5, keys: [[0, 60]] },
  step: { x: 5, first: [[33, 20]], keys: [[33, 200]] },
  run: { x: 5, first: [[1, 50]], keys: [[1, 60]], every: 3 },
  skid: { x: 5, first: [[1, 50]], keys: [[2, 60]], every: 4 },
  leap: { x: 5, first: [[1, 50]], keys: [[17, 3], [1, 90]] },
  hop: { x: 5, keys: [[17, 3], [1, 60]] },
  pull: { x: 27, keys: [[4, 90]], every: 6 },
  vault: { x: 17, first: [[1, 22]], keys: [[1, 60]], every: 4 },
  lower: { x: 31.5, y: 6, keys: [[8, 3], [0, 60]], every: 5 },
  climb: { x: 41.5, first: [[4, 70]], keys: [[4, 90]], every: 8 },
  crouch: { x: 5, keys: [[8, 12], [9, 80]], every: 7 },
  slide: { x: 5, first: [[1, 50]], keys: [[9, 60]] },
  hard: { x: 5, y: 8, first: [[0, 28]], keys: [[0, 80]], every: 6 },
  fence: { x: 51.4, first: [[0, 70]], keys: [[256, 2], [0, 30], [128, 2], [0, 60]], every: 6 },
}; // prettier-ignore

export async function createLab(engine: Engine): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const kit = new Kit(engine, Number(params.get("texels")) || 128);
  const stuff = createStuff(kit);
  const { environment, camera } = engine;
  environment.sun = { direction: [-0.35, 0.6, 0.72], color: [2.4, 2.3, 2.2] };
  environment.sky = 1.6;
  environment.rain = environment.wetness = 0;
  environment.ambient = [0.12, 0.14, 0.18];
  const moves = (params.get("move") ?? "run").split(",").map((m) => MOVES[m]!);
  const high = Number(params.get("high") ?? 2.7);
  const n = Number(params.get("n")) || 12;
  const gap = Number(params.get("gap")) || 1.25;
  const who = (params.get("who") ?? "sunniva").split(",") as Who[];
  const floor = new Model();
  for (let k = 0; k < moves.length; k++) floor.flat(stuff.floor).box([n * gap * 0.5, -0.1 - k * high, 0], [n * gap, 0.1, 0.6]); // prettier-ignore
  kit.place(floor);
  const block = new Model();
  block.flat(stuff.block).box([0.5, -0.5, -0.5], [0.49, 0.49, 0.5]);
  const blocks = kit.mover(block, n * moves.length);
  const foe = params.has("foe") ? (params.get("foe") as Who) : null;
  const shapes = who.map((w) => shapeOf(kit, createBody(engine, kit, stuff, w), params.has("cast") ? 1 : n * moves.length)); // prettier-ignore
  const other = foe && shapeOf(kit, createBody(engine, kit, stuff, foe), n * moves.length);
  if (params.has("cast")) {
    for (const [i, s] of shapes.entries()) {
      const p = new Person(engine, kit, s);
      const at = { doing: "asleep", t: 0, long: 60, dir: 1, way: 0, armed: true } as const;
      for (let k = 0; k < 90; k++) p.motion.foe(foeOf(who[i]!), at, i * gap, 0, 1 / 60);
      p.motion.yaw = Number(params.get("yaw") ?? 0.4);
      p.draw(i * gap, 0);
      if (who[i] === "lady") p.motion.pose[0] = 0;
    }
  } else
    for (const [row, move] of moves.entries()) {
      const every = Number(params.get("every")) || move.every || 5;
      const world = new World(HALL, setOut({ time: 0, runs: false }));
      const { hero } = world;
      hero.x = move.x;
      hero.y = move.y ?? 3;
      hero.top = hero.y;
      if (move.y === 8) hero.state = "fall";
      if (params.has("aim")) world.run.time = 20 * 60;
      const list = [...(move.first ?? []), ...move.keys].flatMap(([bits, t]) => Array.from({ length: t }, () => bits)); // prettier-ignore
      const lead =
        (move.first ?? []).reduce((a, [, t]) => a + t, 0) + (Number(params.get("skip")) || 0);
      // Each frame is a person of its own, which has lived through everything before.
      for (let i = 0; i < n; i++) {
        const p = new Person(engine, kit, shapes[0]!);
        const q = other && new Person(engine, kit, other);
        const w = new World(HALL, setOut());
        w.copy(world);
        for (let t = 0; t <= lead + i * every; t++) {
          press(w.input, list[t] ?? list.at(-1)!);
          w.step();
          const armed = w.against >= 0;
          for (let k = 0; k < (t ? 1 : 30); k++) p.motion.hero(w.hero, w.hero.x, w.hero.y, 1 / 60, armed); // prettier-ignore
          const f = w.foes[0]!;
          q?.motion.foe(f.kind, f, f.x, f.y, 1 / 60);
        }
        const h = w.hero;
        const y = h.y - (move.y === 6 ? 4 : 3) - row * high;
        const x = i * gap;
        if (params.has("yaw")) p.motion.yaw += Number(params.get("yaw"));
        p.draw(x, y);
        if (q) q.draw(x + w.foes[0]!.x - h.x, y);
        if (["hang", "pull", "vault", "lower", "rise"].includes(h.state)) {
          const top = (h.state === "hang" ? h.y + 2 : h.state === "lower" || h.state === "rise" ? h.toY + 2 : h.toY) - (move.y === 6 ? 4 : 3) - row * high; // prettier-ignore
          const cx = h.state === "hang" ? h.x + 0.28 * h.dir : h.state === "lower" || h.state === "rise" ? h.toX + 0.28 * h.dir : h.toX - 0.36 * h.dir; // prettier-ignore
          kit.put(blocks + row * n + i, x + (h.dir > 0 ? cx - h.x : cx - h.x - 1), top, 0);
        }
      }
    }
  kit.flush();
  await kit.ready;
  const wide = (params.has("cast") ? who.length : n) * gap;
  const mid = Number(params.get("at") ?? wide / 2 - gap / 2);
  const zoom = Number(params.get("zoom") ?? 1);
  return {
    controls() {},
    update() {
      camera.fov = 0.3;
      const far = (wide * 0.5) / Math.tan(0.15) / (innerWidth / innerHeight) / zoom;
      camera.target.set([mid, Number(params.get("h") ?? 1 - ((moves.length - 1) * high) / 2), 0]);
      camera.position.set([mid, 1.5 - ((moves.length - 1) * high) / 2, far]);
      engine.lens.aperture = 0;
    },
  };
}
const foeOf = (w: Who) => (w === "pike" || w === "porter" || w === "master" || w === "host" ? w : "page"); // prettier-ignore
