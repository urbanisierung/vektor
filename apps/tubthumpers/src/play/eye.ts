/** The camera: behind the boat with an eye on the ball, one for two players, one that circles behind the menu, one for goals. */
import type { Engine } from "@vektor/engine";
import type { TubSim } from "../core/sim";
import { BF, LF, type Shown } from "../core/tape";
import { hit, probe } from "../core/tub";

export type View = "home" | "chase" | "both" | "goal";
export interface Eye {
  view: View;
  /** Looks at the ball; else ahead. */
  ball: boolean;
  /** Looks behind for as long as it is held. */
  back: boolean;
  /** Which goal is shown again: 1 at +x, -1. */
  side: number;
  cutNow(): void;
  shake(force: number): void;
  update(dt: number, time: number, aspect: number, shown: Shown): void;
  /** The way that is up in the picture, seen from above, for the second way to steer. */
  yaw: number;
}
export function createEye(engine: Engine, sim: TubSim): Eye {
  const { camera, lens } = engine;
  let [px, py, pz] = [0, 8, 18];
  let [tx, ty, tz] = [0, 1, 0];
  let [dx, dy, dz] = [1, 0, 0];
  let fresh = true;
  let trauma = 0;
  let wide = 0.95;
  let span = 26;
  const eye: Eye = {
    view: "home",
    ball: true,
    back: false,
    side: 1,
    yaw: 0,
    cutNow() {
      fresh = true;
      lens.cut = true;
    },
    shake(force) {
      trauma = Math.min(1, Math.max(trauma, force));
    },
    update(dt, time, aspect, shown) {
      const { shape } = sim.world.tub;
      const { boats, balls } = shown;
      const far = fresh ? 1 : 0;
      const ease = (rate: number): number => Math.max(far, 1 - Math.exp(-rate * dt));
      let [wx, wy, wz] = [0, 0, 0];
      let [lx, ly, lz] = [0, 0, 0];
      let fov = 0.95;
      lens.aperture = 0.05;
      lens.rush = 0;
      const seat = Math.max(0, sim.first);
      // The ball that is meant: the nearer one.
      let b = 0;
      if (sim.world.balls.length > 1) {
        const o = seat * BF;
        const d = (i: number): number => (balls[i * LF + 8]! > 0.5 ? Math.hypot(balls[i * LF]! - boats[o]!, balls[i * LF + 2]! - boats[o + 2]!) : 1e9); // prettier-ignore
        b = d(1) < d(0) ? LF : 0;
      }
      const there = balls[b + 8]! > 0.5;
      const [bx, by, bz] = [balls[b]!, balls[b + 1]!, balls[b + 2]!];
      if (eye.view === "home") {
        const a = 0.6 + time * 0.045;
        [wx, wy, wz] = [Math.cos(a) * shape.long * 0.62, 7.4 + Math.sin(time * 0.11) * 1.4, Math.sin(a) * shape.wide * 0.72]; // prettier-ignore
        [lx, ly, lz] = [-Math.cos(a) * 7, 2.2, -Math.sin(a) * 5];
        lens.aperture = 0.14;
      } else if (eye.view === "goal") {
        const s = eye.side;
        [wx, wy, wz] = [s * (shape.long - 13), 5.6, -shape.wide * 0.62];
        [lx, ly, lz] = there ? [bx * 0.75 + s * shape.long * 0.25, by * 0.6 + 0.9, bz * 0.75] : [s * shape.long, 1, 0]; // prettier-ignore
        fov = 0.82;
        lens.aperture = 0.12;
      } else if (eye.view === "both") {
        // All that matters fits in: both boats and the ball, which looks as far back as it is high.
        let [x0, x1, z0, z1] = [bx, bx, bz - Math.max(0, by), bz];
        for (const i of [sim.first, sim.second]) {
          if (i < 0) continue;
          const [x, z] = [boats[i * BF]!, boats[i * BF + 2]!];
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          z0 = Math.min(z0, z);
          z1 = Math.max(z1, z);
        }
        const want = Math.max(17, (x1 - x0) / Math.min(1.7, aspect) + 9, (z1 - z0) * 1.15 + 9);
        span += (want - span) * ease(2);
        [lx, ly, lz] = [(x0 + x1) / 2, 0.8, (z0 + z1) / 2];
        [wx, wy, wz] = [lx * 0.92, span * 0.78, lz + span * 0.72];
        fov = 0.8;
        lens.aperture = 0.03;
      } else {
        const o = seat * BF;
        const [x, y, z] = [boats[o]!, boats[o + 1]!, boats[o + 2]!];
        const speed = boats[o + 13]!;
        let [ax, ay, az] = [boats[o + 3]!, boats[o + 4]! * 0.35, boats[o + 5]!];
        const looks = eye.ball && there;
        if (looks) {
          [ax, ay, az] = [bx - x, (by - y) * 0.55, bz - z];
          const l = Math.hypot(ax, az);
          // Right under the ball it keeps the way it had.
          if (l < 2.5) [ax, az] = [dx * 2.5, dz * 2.5];
        }
        let l = Math.hypot(ax, ay, az) || 1;
        [ax, ay, az] = [ax / l, Math.max(-0.35, Math.min(0.5, ay / l)), az / l];
        const k = ease(looks ? 6.5 : 4.2);
        dx += (ax - dx) * k;
        dy += (ay - dy) * k;
        dz += (az - dz) * k;
        l = Math.hypot(dx, dz) || 1;
        const s = eye.back ? -1 : 1;
        const back = 6.6 + speed * 0.075;
        const [ux, uz] = [(dx / l) * s, (dz / l) * s];
        [wx, wy, wz] = [x - ux * back, y + 2.75 - dy * 4.2, z - uz * back];
        [lx, ly, lz] = [x + ux * 5, y + 1.25 + dy * 4.4, z + uz * 5];
        if (boats[o + 9]! > 0.5) {
          fov = 1.05;
          lens.rush = 0.28;
        }
        lens.aperture = 0.028;
      }
      const follow = ease(eye.view === "chase" ? 11 : 3);
      px += (wx - px) * follow;
      py += (wy - py) * follow;
      pz += (wz - pz) * follow;
      const turn = ease(eye.view === "chase" ? 14 : 4);
      tx += (lx - tx) * turn;
      ty += (ly - ty) * turn;
      tz += (lz - tz) * turn;
      wide += (fov - wide) * ease(5);
      fresh = false;
      // Never in the wall, never under water.
      if (eye.view === "chase" || eye.view === "goal") {
        for (let i = 0; i < 3; i++) {
          const d = probe(shape, px, Math.min(py, shape.top - 3), pz);
          if (d >= 0.9) break;
          px += hit.x * (0.9 - d);
          py += hit.y * (0.9 - d);
          pz += hit.z * (0.9 - d);
        }
        py = Math.max(py, sim.world.water.at(px, pz) + 0.95);
        // Squeezed between boat and wall it looks down from above.
        const o = seat * BF;
        const flat = Math.hypot(px - boats[o]!, pz - boats[o + 2]!);
        if (eye.view === "chase" && flat < 5) py = Math.max(py, boats[o + 1]! + 2.75 + (5 - flat) * 0.7); // prettier-ignore
      }
      trauma = Math.max(0, trauma - dt * 1.7);
      const q = trauma * trauma * 0.35;
      const [jx, jy] = [Math.sin(time * 61) * q, Math.sin(time * 47 + 1) * q];
      camera.position.set([px + jx, py + jy, pz]);
      camera.target.set([tx + jx * 0.5, ty + jy * 0.5, tz]);
      // Upright phones see enough to both sides.
      camera.fov = aspect < 1 ? Math.min(1.5, 2 * Math.atan(Math.tan(wide / 2) / Math.max(0.55, aspect))) : wide; // prettier-ignore
      camera.near = 0.15;
      lens.focus = Math.hypot(tx - px, ty - py, tz - pz) * (eye.view === "chase" ? 1.25 : 1);
      eye.yaw = Math.atan2(tz - pz, tx - px);
    },
  };
  return eye;
}
