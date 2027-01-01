/** What stands over the picture while one rides: the goal, the hats, the clock, the points, and now and then a word. */
import type { Engine } from "@vektor/engine";
import type { World } from "../core/world";
import { el } from "./dom";
import { counted } from "./words";

export interface Hud {
  show(on: boolean): void;
  /** A line for a few seconds. */
  say(text: string): void;
  /** Points that rise where they were made; metres. */
  rise(text: string, x: number, y: number, z: number, kind?: string): void;
  /** Once per frame; writes only what has changed. */
  update(world: World, dt: number): void;
}
const RISING = 10;
export function createHud(root: HTMLElement, engine: Engine, pause: () => void): Hud {
  const fill = el("i");
  const task = el("span");
  const hats = el("div", { cls: "hats" });
  const hidden = el("div", { cls: "pill", hidden: true });
  const time = el("div", { cls: "time", hidden: true });
  const score = el("b");
  const chain = el("span", { cls: "chain" });
  const line = el("p", { cls: "hint", hidden: true, aria: { live: "polite" } });
  const all = el(
    "div",
    { cls: "play-hud", hidden: true },
    el("div", { cls: "left" }, el("div", { cls: "task" }, task, el("div", { cls: "bar" }, fill)), hats, hidden), // prettier-ignore
    time,
    el(
      "div",
      { cls: "right" },
      el("div", { cls: "score" }, score, chain),
      el("button", { type: "button", cls: "round pause", onclick: pause, title: "Pause (Esc)", aria: { label: "Pause" } }), // prettier-ignore
    ),
    line,
  );
  const risers = Array.from({ length: RISING }, () => ({ node: el("span", { cls: "riser", hidden: true }), age: 9, x: 0, y: 0, z: 0 })); // prettier-ignore
  const floats = el("div", { cls: "risers", hidden: true, aria: { hidden: "true" } }, ...risers.map((r) => r.node)); // prettier-ignore
  const red = el("div", { cls: "red", hidden: true });
  root.append(red, floats, all);
  const was = { task: "", fill: -1, hats: "", time: "", score: -1, chain: -1, hidden: "", red: false }; // prettier-ignore
  let [shown, saying, next] = [0, 0, 0];
  /** Where a point of the garden is on the screen. */
  const spot = (x: number, y: number, z: number): [number, number] | null => {
    const { position: p, target: t, fov } = engine.camera;
    const gx = t[0]! - p[0]!;
    const gy = t[1]! - p[1]!;
    const gz = t[2]! - p[2]!;
    const far = Math.hypot(gx, gy, gz);
    const fx = gx / far;
    const fy = gy / far;
    const fz = gz / far;
    const flat = Math.hypot(fx, fz) || 1;
    const rx = -fz / flat;
    const rz = fx / flat;
    const ux = -rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy;
    const dx = x - p[0]!;
    const dy = y - p[1]!;
    const dz = z - p[2]!;
    const depth = dx * fx + dy * fy + dz * fz;
    if (depth < 0.5) return null;
    const k = innerHeight / 2 / Math.tan(fov / 2) / depth;
    return [innerWidth / 2 + (dx * rx + dz * rz) * k, innerHeight / 2 - (dx * ux + dy * uy + dz * uz) * k]; // prettier-ignore
  };
  return {
    show(on) {
      all.hidden = floats.hidden = !on;
      if (on) return;
      red.hidden = true;
      was.red = false;
    },
    say(text) {
      line.textContent = text;
      line.hidden = false;
      saying = 2.2 + text.length * 0.045;
    },
    rise(text, x, y, z, kind = "") {
      const r = risers[next++ % RISING]!;
      Object.assign(r, { age: 0, x, y, z });
      r.node.textContent = text;
      r.node.className = `riser ${kind}`;
      r.node.hidden = false;
    },
    update(world, dt) {
      const words = counted(world);
      if (words !== was.task) task.textContent = was.task = words;
      const share = Math.round(Math.min(1, Math.max(0, world.done)) * 100);
      if (share !== was.fill) fill.style.width = `${(was.fill = share)}%`;
      const left = world.lives - world.catches;
      const h = `${left}/${world.lives}`;
      if (h !== was.hats) {
        was.hats = h;
        hats.replaceChildren(...Array.from({ length: Math.max(3, world.lives) }, (_, i) => el("i", { cls: i < left ? "" : "gone" }))); // prettier-ignore
        hats.setAttribute("role", "img");
        hats.setAttribute("aria-label", `${left} hats left`);
      }
      const s = world.left;
      const clock = Number.isFinite(s) ? `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}` : ""; // prettier-ignore
      if (clock !== was.time) {
        time.hidden = !clock;
        time.textContent = was.time = clock;
        time.classList.toggle("soon", s < 20);
      }
      shown += (world.points - shown) * Math.min(1, dt * 9);
      if (world.points < shown - 400) shown = world.points;
      const points = Math.round(shown);
      if (points !== was.score) score.textContent = (was.score = points).toLocaleString("en");
      if (world.chain !== was.chain) {
        was.chain = world.chain;
        chain.textContent = world.chain > 1 ? `×${world.chain}` : "";
        chain.style.setProperty("--n", String(world.chain));
        chain.classList.remove("jump");
        void chain.offsetWidth;
        if (world.chain > 1) chain.classList.add("jump");
      }
      const m = world.mowers[0]!;
      const cover = world.phase !== "ride" || world.beasts.length === 0 || world.beasts[0]!.led ? "" : m.deep ? "Hidden" : m.watched ? (m.exposed > 0 ? "It coughed" : "Too close, it sees you") : m.hidden ? "Out of sight" : ""; // prettier-ignore
      if (cover !== was.hidden) {
        was.hidden = cover;
        hidden.hidden = !cover;
        hidden.textContent = cover;
        hidden.className = `pill ${m.deep ? "deep" : m.watched ? "seen" : ""}`;
      }
      const hurt = world.phase === "caught";
      if (hurt !== was.red) red.hidden = !(was.red = hurt);
      if (saying > 0 && (saying -= dt) <= 0) line.hidden = true;
      for (const r of risers) {
        if (r.age > 1.1) continue;
        r.age += dt;
        const at = r.age > 1.1 ? null : spot(r.x, r.y + 1 + r.age * 1.3, r.z);
        if (!at) {
          r.node.hidden = true;
          continue;
        }
        r.node.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px) translate(-50%, -50%) scale(${(r.age < 0.12 ? 0.6 + r.age * 5 : 1.2 - Math.min(0.2, r.age - 0.12)).toFixed(3)})`; // prettier-ignore
        r.node.style.opacity = String(Math.min(1, (1.1 - r.age) * 3));
      }
    },
  };
}
