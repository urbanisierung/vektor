/** What stands over the picture while one plays: score and clock, foam, where the ball is when one cannot see it, and now and then a word. */
import type { Engine } from "@vektor/engine";
import type { Drill } from "../core/drills";
import type { TubSim } from "../core/sim";
import { LF, type Shown } from "../core/tape";
import { HZ } from "../core/tuning";
import { el } from "./dom";

export interface Hud {
  show(on: boolean): void;
  /** Names and colours of both sides. */
  sides(a: string, b: string, colours: readonly [number, number]): void;
  /** A big word in the middle for a moment, and a line below. */
  shout(text: string, line?: string, seconds?: number): void;
  replay(on: boolean): void;
  hint(text: string | null): void;
  update(sim: TubSim, shown: Shown, drill: Drill | null, dt: number): void;
}
export const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`; // prettier-ignore

export function createHud(root: HTMLElement, engine: Engine, pause: () => void): Hud {
  const names = [el("span"), el("span")];
  const goals = [el("b"), el("b")];
  const time = el("time");
  const board = el("div", { cls: "board" }, names[0]!, goals[0]!, time, goals[1]!, names[1]!);
  const task = el("div", { cls: "task", hidden: true });
  const tanks = [0, 1].map(() => {
    const fill = el("i");
    const node = el("div", { cls: "foam", title: "Foam", aria: { hidden: "true" } }, fill, el("span", {}, "Foam")); // prettier-ignore
    return { node, fill, was: -1 };
  });
  tanks[1]!.node.classList.add("other");
  const arrow = el("div", { cls: "seek", hidden: true, aria: { hidden: "true" } }, el("i"));
  const big = el("strong");
  const small = el("span");
  const call = el("p", { cls: "shout", hidden: true, aria: { live: "polite" } }, big, small);
  const words = el("p", { cls: "hint", hidden: true, aria: { live: "polite" } });
  const again = el("p", { cls: "again", hidden: true }, "Once more");
  const all = el("div", { cls: "play-hud", hidden: true }, board, task, tanks[0]!.node, tanks[1]!.node, arrow, call, words, again, el("button", { type: "button", cls: "round pause", onclick: pause, title: "Pause (Esc)", aria: { label: "Pause" } })); // prettier-ignore
  root.append(all);
  const was = { a: -1, b: -1, time: "", task: "" };
  let left = 0;
  let said: string | null = null;
  return {
    show(on) {
      all.hidden = !on;
    },
    sides(a, b, [x, y]) {
      names[0]!.textContent = a;
      names[1]!.textContent = b;
      board.style.setProperty("--a", css(x));
      board.style.setProperty("--b", css(y));
      was.a = was.b = -1;
      was.time = "";
    },
    shout(text, line = "", seconds = 1.6) {
      big.textContent = text;
      small.textContent = line;
      left = seconds;
      call.hidden = false;
      // Begins its little jump anew.
      call.style.animation = "none";
      void call.offsetWidth;
      call.style.animation = "";
    },
    hint(text) {
      if (text === said) return;
      said = text;
      if (text) words.textContent = text;
      words.hidden = !text;
    },
    replay(on) {
      again.hidden = !on;
      if (on) call.hidden = true;
      all.classList.toggle("replaying", on);
    },
    update(sim, shown, drill, dt) {
      const { world, first, second } = sim;
      if (left > 0 && (left -= dt) <= 0) call.hidden = true;
      board.hidden = drill !== null || world.setup.seconds === 0;
      task.hidden = drill === null;
      if (drill) {
        const { kind, done, all: of } = drill;
        const text = `${kind.timed || of ? `${done} of ${of}` : done}  ·  ${kind.timed ? drill.clock.toFixed(1) : clock(Math.ceil(drill.clock))}`; // prettier-ignore
        if (text !== was.task) task.textContent = was.task = text;
      } else {
        if (world.score[0] !== was.a) goals[0]!.textContent = String((was.a = world.score[0]));
        if (world.score[1] !== was.b) goals[1]!.textContent = String((was.b = world.score[1]));
        const text = (world.golden ? "+" : "") + clock(world.golden ? world.clock / HZ : Math.ceil(world.clock / HZ)); // prettier-ignore
        if (text !== was.time) {
          time.textContent = was.time = text;
          time.classList.toggle("soon", !world.golden && world.clock < 15 * HZ);
        }
      }
      for (const [i, seat] of [
        [0, first],
        [1, second],
      ] as const) {
        // prettier-ignore
        const tank = tanks[i]!;
        const boat = world.boats[seat];
        tank.node.hidden = !boat;
        if (!boat) continue;
        const share = Math.round((boat.foam / boat.most) * 100);
        if (share === tank.was) continue;
        tank.was = share;
        tank.fill.style.setProperty("--full", String(share / 100));
        tank.node.classList.toggle("empty", share < 8);
      }
      // Where the ball is, when it is not in the picture.
      const { balls } = shown;
      let o = 0;
      const me = world.boats[Math.max(0, first)];
      if (world.balls.length > 1 && me) {
        const far = (k: number): number => balls[k + 8]! > 0.5 ? Math.hypot(balls[k]! - me.x, balls[k + 2]! - me.z) : 1e9; // prettier-ignore
        if (far(LF) < far(0)) o = LF;
      }
      const { position: p, target: t, fov } = engine.camera;
      const [fx, fy, fz] = [t[0]! - p[0]!, t[1]! - p[1]!, t[2]! - p[2]!];
      const l = Math.hypot(fx, fy, fz) || 1;
      const h = Math.hypot(fx, fz) || 1;
      const [bx, by, bz] = [balls[o]! - p[0]!, balls[o + 1]! - p[1]!, balls[o + 2]! - p[2]!];
      const deep = (bx * fx + by * fy + bz * fz) / l;
      const right = (-bx * fz + bz * fx) / h;
      const up = (by * h * h - fy * (bx * fx + bz * fz)) / (l * h);
      const tan = Math.tan(fov / 2);
      const aspect = innerWidth / innerHeight;
      const [sx, sy] = [right / (Math.abs(deep) * tan * aspect), up / (Math.abs(deep) * tan)];
      const seen = deep > 0 && Math.abs(sx) < 0.97 && Math.abs(sy) < 0.95;
      const off = seen || balls[o + 8]! < 0.5 || first < 0;
      if (arrow.hidden !== off) arrow.hidden = off;
      if (off) return;
      const k = 1 / Math.max(Math.abs(sx), Math.abs(sy), 0.001);
      const [ax, ay] = [Math.max(-1, Math.min(1, sx * k)) * 0.88, (deep < 0 ? -1 : Math.max(-1, Math.min(1, sy * k))) * 0.8]; // prettier-ignore
      arrow.style.transform = `translate(${(ax * innerWidth) / 2}px, ${(-ay * innerHeight) / 2}px) rotate(${Math.atan2(-ay * innerHeight, ax * innerWidth)}rad)`; // prettier-ignore
    },
  };
}
