/** The camera: before the stage, a little above. It shows the whole town, or as near as one likes. */
import { type Engine, isLean } from "@vektor/engine";
import type { Level } from "../core/level";
import type { NightSim } from "../core/sim";
import { CELL } from "../look/ground";

const FOV = 0.42;
const PITCH = 0.07;
export interface Eye {
  /** Behind menus it drifts along the roofs. */
  home: boolean;
  /** 1: the whole stage. */
  zoom: number;
  /** Share of the picture at its lower edge that the dreams need: there the theatre shows its front. */
  foot: number;
  /** Middle of the picture, metres. */
  x: number;
  y: number;
  shake(strength: number): void;
  /** Turns the wheel or two fingers at a place in the picture, 0..1 across and down. */
  nearer(times: number, u: number, v: number): void;
  drag(du: number, dv: number): void;
  /** Keeps this place in sight when one is near. */
  follow(x: number, y: number): void;
  whole(): void;
  /** From the picture into the lane, and back. */
  lane(u: number, v: number, out: { x: number; y: number }): void;
  picture(x: number, y: number, out: { x: number; y: number }): void;
  update(dt: number, time: number, aspect: number): void;
}
export const MOST_ZOOM = 5;
/** Cells from the ground to a little above everything that one has to see: a wide screen need not show the empty sky. */
function reach({ w, h, cells, beds, doors, hands, storks, lifts }: Level): number {
  let top = cells.length - 1;
  while (top > 0 && cells[top] === 0) top--;
  let y = Math.floor(top / w) + 11;
  for (const b of [...beds, ...doors]) y = Math.max(y, b.y + 13);
  for (const c of hands) y = Math.max(y, c.y + c.len + 5);
  for (const s of storks) y = Math.max(y, s.y + 14, s.ty + 14);
  for (const l of lifts) y = Math.max(y, l.y1 + 10, l.y2 + 10);
  return Math.min(h, y);
}
export function createEye(engine: Engine, sim: NightSim): Eye {
  const { camera, lens } = engine;
  const lean = isLean(engine.context.quality.tier);
  let [shaking, home, aspect] = [0, 1, 1.6];
  // Where it is now; it eases to what is asked for.
  let [x, y, high] = [16, 9, 20];
  camera.near = 0.5;
  /** Height of the picture in the lane when all is in it. */
  let [round, used] = [-1, 0];
  const all = (): number => {
    const { level } = sim.night.world;
    if (round !== sim.round) {
      round = sim.round;
      used = reach(level);
    }
    const { w } = level;
    const h = used;
    return Math.max((h * CELL + 1) / (1 - eye.foot), (w * CELL + 1.2) / aspect);
  };
  const eye: Eye = {
    home: true,
    zoom: 1,
    foot: 0.03,
    x: 16,
    y: 9,
    shake(strength) {
      shaking = Math.max(shaking, strength);
    },
    nearer(times, u, v) {
      const before = all() / eye.zoom;
      eye.zoom = Math.min(MOST_ZOOM, Math.max(1, eye.zoom * times));
      const by = before - all() / eye.zoom;
      eye.x += (u - 0.5) * by * aspect;
      eye.y -= (v - 0.5) * by;
    },
    drag(du, dv) {
      const now = all() / eye.zoom;
      eye.x -= du * now * aspect;
      eye.y += dv * now;
    },
    follow(px, py) {
      const now = all() / eye.zoom;
      if (eye.zoom < 1.15 && now > sim.night.world.level.h * CELL) return;
      const [w, h] = [now * aspect * 0.3, now * 0.28];
      eye.x = Math.min(px + w, Math.max(px - w, eye.x));
      eye.y = Math.min(py + h, Math.max(py - h, eye.y));
    },
    whole() {
      eye.zoom = 1;
      eye.y = 0;
    },
    lane(u, v, out) {
      out.x = x + (u - 0.5) * high * aspect;
      out.y = y - (v - 0.5) * high;
    },
    picture(px, py, out) {
      out.x = (px - x) / (high * aspect) + 0.5;
      out.y = 0.5 - (py - y) / high;
    },
    update(dt, time, a) {
      aspect = a;
      const { w, h } = sim.night.world.level;
      const [wide, tall] = [w * CELL, h * CELL];
      const now = all() / eye.zoom;
      // The picture does not leave the stage; what is wider than it stands in the middle.
      const [rx, ry] = [(now * aspect) / 2, now / 2];
      const [x0, x1, y0, y1] = [
        -1.5 + rx,
        wide + 1.5 - rx,
        -0.4 - now * eye.foot + ry,
        tall + 0.7 - ry,
      ];
      eye.x = x0 > x1 ? wide / 2 : Math.min(x1, Math.max(x0, eye.x));
      if (eye.home) eye.y = tall / 2;
      eye.y = y0 > y1 ? (y0 + y1) / 2 : Math.min(y1, Math.max(y0, eye.y));
      home += ((eye.home ? 1 : 0) - home) * (1 - Math.exp(-2.2 * dt));
      const ease = 1 - Math.exp(-10 * dt);
      x += (eye.x - x) * ease;
      y += (eye.y - y) * ease;
      high += (now - high) * ease;
      shaking *= Math.exp(-7 * dt);
      const k = home * home * (3 - 2 * home);
      const view = high * (1 - 0.42 * k);
      const far = view / 2 / Math.tan(FOV / 2);
      const [tx, ty] = [x + k * (3.2 * Math.sin(time * 0.05) - 2.5), y - k * 1.6];
      const pitch = PITCH + 0.03 * k;
      const yaw = k * (0.2 + 0.07 * Math.sin(time * 0.07));
      const j = shaking * 0.12;
      camera.target[0] = tx + Math.sin(time * 47) * j;
      camera.target[1] = ty + Math.cos(time * 61) * j;
      camera.target[2] = 0;
      camera.position[0] = camera.target[0]! + Math.sin(yaw) * far;
      camera.position[1] = camera.target[1]! + Math.sin(pitch) * far;
      camera.position[2] = Math.cos(yaw) * Math.cos(pitch) * far;
      camera.fov = FOV;
      camera.roll = 0;
      lens.focus = far;
      lens.aperture = lean ? 0 : 0.12 + 0.2 * k;
    },
  };
  return eye;
}
