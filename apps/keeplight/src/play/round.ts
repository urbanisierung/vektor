/** One evening in the air: finds the lamp one flies to, asks its card, lights it, sends the bird on. */
import type { Engine } from "@vektor/engine";
import type { Evening } from "../cards/evening";
import type { Library } from "../cards/library";
import type { Answer } from "../cards/memory";
import type { Bird } from "../fly/bird";
import type { Chase } from "../fly/camera";
import { type FlightSim, turnTo } from "../fly/flight";
import { MOST_CALLS, type World } from "../world";
import { FLAME } from "../world/lamps";
import type { Spot } from "../world/sites";
import { GATES, type Marks, RING } from "../world/marks";
import type { CardActs, CardView } from "./card";
import type { Chart } from "./chart";
import type { Hud } from "./hud";
import { LOG } from "./log";
import { check } from "../cards/answer";

/** Metres from a lamp at which its card opens, level and up and down. */
const REACH = 9;
const [BELOW, ABOVE] = [6, 15];
/** Metres from the lamp to where the bird rests. */
const REST = 6.4;

export type Heard = "ask" | "right" | "almost" | "wrong" | "learn" | "find" | "ring";

export interface RoundParts {
  engine: Engine;
  sim: FlightSim;
  world: World;
  marks: Marks;
  chart: Chart;
  library: Library;
  bird: Bird;
  chase: Chase;
  hud: Hud;
  play(sound: Heard, run: number): void;
  now(): number;
  /** All lamps of the evening are done. */
  done(): void;
}

export interface Round extends CardActs {
  card: CardView;
  /** `null`: nobody asks anything. */
  start(evening: Evening | null): void;
  readonly evening: Evening | null;
  readonly state: "fly" | "ask" | "through" | "read";
  /** Bottles for every island whose page was not found yet. */
  bottles(): void;
  /** Once per frame, after the world and the camera. */
  update(dt: number): void;
  /** Tells the ring at a place on the page, -1 for none. */
  gate(index: number): void;
}

/** Where a point of the world is in the picture: x and y in -1..1, metres ahead. */
export function project(
  camera: Pick<Engine["camera"], "position" | "target" | "fov">,
  aspect: number,
  x: number,
  y: number,
  z: number,
  out: Float64Array,
): void {
  const { position: p, target: t } = camera;
  let [fx, fy, fz] = [t[0]! - p[0]!, t[1]! - p[1]!, t[2]! - p[2]!];
  const l = Math.hypot(fx, fy, fz) || 1;
  fx /= l;
  fy /= l;
  fz /= l;
  const flat = Math.hypot(fx, fz) || 1;
  const [rx, rz] = [-fz / flat, fx / flat];
  const [ux, uy, uz] = [-rz * fy, rz * fx - rx * fz, rx * fy];
  const [dx, dy, dz] = [x - p[0]!, y - p[1]!, z - p[2]!];
  const ahead = dx * fx + dy * fy + dz * fz;
  const k = 1 / (Math.tan(camera.fov / 2) * Math.max(ahead, 0.01));
  out[0] = ((dx * rx + dz * rz) * k) / aspect;
  out[1] = (dx * ux + dy * uy + dz * uz) * k;
  out[2] = ahead;
}

export function createRound(parts: RoundParts): Round {
  const { engine, sim, world, marks, chart, library, bird, chase, hud } = parts;
  const { floats } = sim;
  const names = new Map<string, string>();
  const seen = new Float64Array(3);
  let evening: Evening | null = null;
  let state: Round["state"] = "fly";
  let key = "";
  let pending: Answer | null = null;
  let chosen = -1;
  let wait = 0;
  let told = false;
  let lit = 0;
  const target = { x: 0, y: 0, z: 0 };

  const burst = (amount: number, up: number): void => {
    const s = chart.spot(key);
    if (!s) return;
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628;
      engine.effects.emit(
        1,
        s.x,
        s.y + FLAME,
        s.z,
        Math.cos(a) * 2.4,
        up,
        Math.sin(a) * 2.4,
        amount,
      );
    }
  };
  const push = (): number => Math.min(1, 0.25 + (evening?.run ?? 0) * 0.13);
  const leave = (by: number): void => {
    round.card.close();
    hud.gates(null);
    marks.gates(0, 0, 0, 0, 0, 0);
    chase.look = null;
    chase.rings = null;
    bird.write("");
    sim.release(by);
    state = "fly";
    wait = 0;
  };
  const showCalls = (): void => {
    const { calls } = world;
    calls.count = 0;
    if (!evening) return;
    for (const k of evening.open()) {
      const s = chart.spot(k);
      if (!s || calls.count >= MOST_CALLS) continue;
      const o = calls.count++ * 3;
      calls.places[o] = s.x;
      calls.places[o + 1] = s.y;
      calls.places[o + 2] = s.z;
    }
  };
  /** Counts the answer and shows it on the lamp. */
  const settle = (answer: Answer | { text: string }): Answer => {
    const now = parts.now();
    const form = evening!.ask(key).form;
    const result = evening!.answer(key, answer, now);
    library.backup.since++;
    chart.light(key, now, result === "missed" || form === "learn");
    chart.warm(sim);
    void library.save();
    showCalls();
    if (result !== "missed" && form !== "learn") {
      lit++;
      burst(4, 5);
    }
    return result;
  };
  /** Three rings beyond the lamp, square to the eye. */
  const hang = (texts: readonly string[]): void => {
    const lamp = chart.spot(key)!;
    const [dx, dz] = [lamp.x - target.x, lamp.z - target.z];
    const l = Math.hypot(dx, dz) || 1;
    const [ux, uz] = [dx / l, dz / l];
    const narrow = chase.aspect < 0.9;
    const away = narrow ? 15 : 11;
    const [mx, mz] = [lamp.x + ux * away, lamp.z + uz * away];
    // As `createChase` stands: a little to the right of the bird.
    const [ex, ez] = [target.x - ux * 5.2 + uz * 3.4, target.z - uz * 5.2 - ux * 3.4];
    const yaw = Math.atan2(-(mx - ex), -(mz - ez));
    const apart = narrow ? 4.5 : 6.7;
    let y = lamp.y + FLAME + (narrow ? 1.8 : 2.6);
    for (let i = -1; i <= 1; i++) {
      const [x, z] = [mx + Math.cos(yaw) * apart * i, mz - Math.sin(yaw) * apart * i];
      y = Math.max(y, world.height(x, z) + RING + 1);
    }
    marks.gates(texts.length, mx, y, mz, yaw, apart);
    if (narrow && texts.length === GATES) marks.middles[4]! += 5.6;
    chase.rings = { x: mx, y: narrow ? y + 1.9 : y, z: mz };
    hud.gates(texts);
  };
  /** From where one sees the lamp without trees and houses in between, as near as may be to `from`. */
  const clearest = (lamp: Spot, from: number): number => {
    const isle = chart.isles.find(({ site }) => {
      const land = world.sea.land(site);
      return Math.hypot(land.x - lamp.x, land.z - lamp.z) < 140;
    });
    if (!isle) return from;
    const { trees, houses } = world.sea.land(isle.site);
    let best = from;
    let least = Infinity;
    for (let i = 0; i < 16; i++) {
      const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
      const [s, c] = [Math.sin(from + turn), Math.cos(from + turn)];
      let cost = Math.abs(turn) * 0.6;
      // The ground in front of the lamp should not rise.
      cost += Math.max(0, world.height(lamp.x + s * 9, lamp.z + c * 9) - lamp.y - 3) * 0.8;
      for (const t of [...trees, ...houses]) {
        const [x, z] = [t.x - lamp.x, t.z - lamp.z];
        const along = x * s + z * c;
        if (along < -14 || along > 14) continue;
        // The eye stands a little left of the line.
        const beside = Math.abs(x * c - z * s + (along > 0 ? along * 0.25 : 0));
        if (beside < 4.5) cost += (4.5 - beside) * (along > 0 ? 1 : 0.25);
      }
      if (cost < least) [best, least] = [from + turn, cost];
    }
    return best;
  };
  const open = (k: string): void => {
    key = k;
    state = "ask";
    pending = null;
    chosen = -1;
    const lamp = chart.spot(k)!;
    const from = clearest(lamp, Math.atan2(floats[0]! - lamp.x, floats[2]! - lamp.z));
    const [dx, dz] = [Math.sin(from), Math.cos(from)];
    target.x = lamp.x + dx * REST;
    target.z = lamp.z + dz * REST;
    target.y = Math.max(lamp.y + FLAME + 0.7, world.height(target.x, target.z) + 2.2);
    sim.hold(target.x, target.y, target.z, Math.atan2(dx, dz));
    chase.rings = null;
    chase.look = { x: lamp.x, y: lamp.y + FLAME, z: lamp.z };
    const q = evening!.ask(k);
    bird.write(q.question.length < 40 ? q.question : "");
    round.card.ask(q, names.get(k.split("/")[0]!) ?? "");
    if (q.gates) hang(q.gates);
    hud.teach(null);
    parts.play("ask", evening!.run);
  };
  const nearest = (): void => {
    const [x, y, z, yaw] = [floats[0]!, floats[1]!, floats[2]!, floats[3]!];
    let best = Infinity;
    let goal: typeof sim.aim = null;
    for (const k of evening!.open()) {
      const s = chart.spot(k);
      if (!s) continue;
      const [dx, dz] = [s.x - x, s.z - z];
      const d = Math.hypot(dx, dz);
      const over = y - s.y - FLAME;
      if (d < REACH && over > -BELOW && over < ABOVE) return open(k);
      const off = Math.cos(turnTo(yaw, Math.atan2(-dx, -dz)));
      const cost = d * (1.7 - off);
      if (cost < best) {
        best = cost;
        goal = { x: s.x, y: s.y + FLAME + 1.5, z: s.z };
      }
    }
    sim.aim = goal;
  };
  const lessons = (): void => {
    if (library.taught || !evening) return;
    if (lit >= 2) {
      library.taught = true;
      hud.teach(null);
      return;
    }
    hud.teach(
      lit === 0
        ? "Fly to a lamp under a blue ray. It opens its card."
        : "Lit lamps warm the air. Fly over one and it carries you up.",
    );
  };

  const round: Round = {
    card: undefined as unknown as CardView,
    get evening() {
      return evening;
    },
    get state() {
      return state;
    },
    start(next) {
      if (state !== "fly") leave(0);
      evening = next;
      told = false;
      lit = 0;
      names.clear();
      for (const s of library.sets) names.set(s.id, s.name);
      sim.aim = null;
      chart.warm(sim);
      showCalls();
      round.bottles();
    },
    bottles() {
      for (const { set, site, part } of chart.isles)
        marks.bottle(
          site,
          library.finds.has(`${set.id}/${part}`) ? null : world.sea.land(site).find,
        );
    },
    seen() {
      if (state !== "ask") return;
      settle("good");
      parts.play("learn", 0);
      leave(0.35);
    },
    gate(index) {
      const q = state === "ask" && !pending ? evening!.ask(key) : null;
      const text = q?.gates?.[index];
      if (text === undefined || chosen >= 0) return;
      chosen = index;
      if (text === q!.answer) {
        settle({ text });
        marks.look(index, "right");
        hud.mark(index, "right");
        parts.play("right", evening!.run);
        round.card.close();
        chase.look = null;
        const o = index * 3;
        sim.dash(marks.middles[o]!, marks.middles[o + 1]!, marks.middles[o + 2]!, push());
        state = "through";
        return;
      }
      const right = q!.gates!.indexOf(q!.answer);
      marks.look(index, "wrong");
      hud.mark(index, "wrong");
      marks.look(right, "right");
      hud.mark(right, "right");
      pending = settle({ text });
      parts.play("wrong", 0);
      round.card.verdict({ result: "missed", given: text });
    },
    judge(answer) {
      if (state !== "ask" || pending) return;
      settle(answer);
      if (answer === "missed") {
        pending = answer;
        parts.play("wrong", 0);
        leave(0.1);
      } else {
        parts.play(answer === "hard" ? "almost" : "right", evening!.run);
        leave(push());
      }
    },
    typed(text) {
      if (state !== "ask" || pending) return;
      const { answer } = evening!.ask(key);
      const result = text.trim() ? check(text, answer) : "missed";
      if (result === "good") {
        settle("good");
        parts.play("right", evening!.run);
        leave(push());
        return;
      }
      pending = result;
      parts.play(result === "hard" ? "almost" : "wrong", 0);
      round.card.verdict({
        result,
        ...(text.trim() && { given: text.trim() }),
        mine: result === "missed" && text.trim() !== "",
      });
    },
    next(count) {
      if (state !== "ask" || !pending) return;
      // What was typed counts only now: it can still turn out to be right.
      if (chosen < 0) {
        const result = settle(count ? "good" : pending);
        if (count) parts.play("right", evening!.run);
        leave(result === "missed" ? 0.1 : push());
      } else leave(0.1);
    },
    update(dt) {
      if (state === "through" && !sim.dashing) {
        hud.gates(null);
        marks.gates(0, 0, 0, 0, 0, 0);
        bird.write("");
        state = "fly";
        wait = 0.3;
        parts.play("ring", evening?.run ?? 0);
      }
      if (state === "ask" || state === "through") {
        for (let i = 0; i < GATES; i++) {
          const o = i * 3;
          const m = marks.middles;
          project(engine.camera, chase.aspect, m[o]!, m[o + 1]!, m[o + 2]!, seen);
          const size =
            (RING / Math.max(1, seen[2]!) / Math.tan(engine.camera.fov / 2)) * (innerHeight / 2);
          const behind = seen[2]! < 1 ? 1e4 : 0;
          hud.place(
            i,
            ((seen[0]! + 1) / 2) * innerWidth + behind,
            ((1 - seen[1]!) / 2) * innerHeight,
            size,
          );
        }
      }
      if (state === "read" && !hud.reading) {
        sim.release(0.3);
        state = "fly";
      }
      if (state !== "fly") return;
      for (const { set, site, part } of chart.isles) {
        const id = `${set.id}/${part}`;
        if (library.finds.has(id)) continue;
        const f = world.sea.land(site).find;
        if (
          Math.hypot(floats[0]! - f.x, floats[2]! - f.z) > 5.5 ||
          Math.abs(floats[1]! - f.y - 2) > 6
        )
          continue;
        const page = LOG[library.finds.size % LOG.length]!;
        library.finds.add(id);
        marks.bottle(site, null);
        void library.save();
        sim.hold(f.x, f.y + 2.4, f.z + 0.01, floats[3]!);
        state = "read";
        parts.play("find", 0);
        hud.page("From the keeper's log", page, () => {});
        return;
      }
      if (!evening) return;
      hud.tonight(evening.left, evening.run);
      wait -= dt;
      if (wait > 0) return;
      wait = 0.12;
      if (evening.left === 0) {
        sim.aim = null;
        if (!told) {
          told = true;
          library.taught = true;
          hud.teach(null);
          parts.done();
        }
        return;
      }
      lessons();
      nearest();
    },
  };
  return round;
}
