/** The bear: ice until the pit warms up, then very much awake. Rigid pieces that move against each other. */
import type { Foe } from "../core/world";
import { type Kit, Model } from "./kit";
import { crystals } from "./parts";
import { Chance } from "../core/chance";
import { lathe, lift, type P2 } from "./shapes";
import type { Stuff } from "./stuff";

export interface Bear {
  hide(): void;
  /** `out`: the ember has thawed it. */
  update(f: Foe, x: number, dt: number, time: number, awake: boolean, thawed: number): void;
}
const { sin, cos, max, min, exp } = Math;
export function createBear(kit: Kit, s: Stuff): Bear {
  /** An egg: along z, between two radii. */
  const egg = (
    m: Model,
    x: number,
    y: number,
    z: number,
    long: number,
    wide: number,
    high: number,
    tip = 0,
  ): void => {
    // prettier-ignore
    const profile: P2[] = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * Math.PI;
      return [-cos(a) * long, sin(a) * (1 + tip * cos(a))];
    });
    lathe(m.round(s.bearFur), profile, 18, ([a, b, c]) => [x + a * wide, y + c * high, z + b]);
  };
  const body = new Model();
  egg(body, 0, 1.02, -0.1, 0.98, 0.5, 0.53);
  egg(body, 0, 1.2, 0.45, 0.5, 0.43, 0.46);
  egg(body, 0, 1.06, -0.72, 0.5, 0.47, 0.5);
  const head = new Model();
  egg(head, 0, 0, 0.18, 0.33, 0.25, 0.26, 0.2);
  egg(head, 0, -0.07, 0.48, 0.23, 0.12, 0.115);
  egg(head, 0, 0.02, -0.2, 0.36, 0.3, 0.32);
  for (const k of [-1, 1]) {
    lathe(
      head.round(s.bearFur),
      [
        [0, 0.09],
        [0.1, 0.075],
        [0.13, 0],
      ],
      9,
      lift(k * 0.18, 0.19, 0.03),
    );
    lathe(
      head.round(s.eyeDark),
      [
        [-0.02, 0],
        [0, 0.022],
        [0.02, 0],
      ],
      8,
      lift(k * 0.11, 0.07, 0.4),
    );
  }
  lathe(
    head.round(s.eyeDark),
    [
      [-0.035, 0],
      [0, 0.055],
      [0.035, 0],
    ],
    9,
    lift(0, -0.02, 0.7),
  );
  const leg = new Model();
  lathe(leg.round(s.bearFur), [[-0.86, 0.15], [-0.78, 0.185], [-0.6, 0.15], [-0.3, 0.19], [0, 0.25], [0.12, 0.2], [0.2, 0]], 14, (p) => p); // prettier-ignore
  for (let i = -2; i <= 2; i++) lathe(leg.round(s.eyeDark), [[0, 0.018], [0.09, 0]], 6, ([a, b, c]) => [i * 0.05 + a, -0.84 + c, 0.16 + b]); // prettier-ignore
  const block = new Model();
  crystals(block, s.ice, new Chance(17), 0, 0, 0.2, 2.1, 16, 0.9);
  crystals(block, s.iceBright, new Chance(4), 0, 0, 0.7, 0.9, 14, 1.2);
  const slots = [kit.mover(body), kit.mover(head)] as const;
  const legs = kit.mover(leg, 4);
  const shell = kit.mover(block);
  let turned = 1;
  let rear = 0;
  let melted = 0;
  return {
    hide() {
      for (const i of slots) kit.hide(i);
      for (let i = 0; i < 4; i++) kit.hide(legs + i);
      kit.hide(shell);
      melted = rear = 0;
    },
    update(f, x, dt, time, awake, thawed) {
      const gone = f.doing === "gone";
      // What was in the ice sits still; whoever was thawed with care walks off.
      melted += ((awake || gone ? 1 : thawed * 0.4) - melted) * (1 - exp(-2 * dt));
      if (melted < 0.97) kit.put(shell, x, f.y - 0.05, -0.1, 0, 0, 0, 1, 1 - melted, 1);
      else kit.hide(shell);
      turned += (f.dir - turned) * (1 - exp(-6 * dt));
      const yaw = turned * 1.4;
      const blow = f.doing === "wind" ? min(1, f.t / 20) : f.doing === "strike" ? -0.4 : 0;
      rear += (blow - rear) * (1 - exp(-(f.doing === "strike" ? 26 : 9) * dt));
      const up = max(0, rear) * 0.62;
      const [sy, cy] = [sin(yaw), cos(yaw)];
      const breath = awake ? sin(time * 1.8) * 0.02 : 0;
      const place = (
        slot: number,
        ax: number,
        ay: number,
        az: number,
        pitch: number,
        own = 0,
      ): void => {
        // Everything turns about the hips when it rears.
        const z = az + 0.6;
        const [qy, qz] = [ay * cos(up) + z * sin(up), z * cos(up) - ay * sin(up) - 0.6];
        kit.put(
          slot,
          x + cy * ax + sy * qz,
          f.y + qy + breath,
          cy * qz - sy * ax,
          yaw + own,
          pitch - up,
        );
      };
      place(slots[0], 0, 0, 0, 0);
      const look = awake ? 0.08 * sin(time * 0.9) : 0;
      place(slots[1], 0, 1.34, 0.95, 0.15 + rear * 0.3 + look, look);
      const step = f.way * 4.2;
      for (let i = 0; i < 4; i++) {
        const [k, front] = [i % 2 ? 1 : -1, i < 2];
        const a = sin(step + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.36 * (awake ? 1 : 0);
        const raise = front ? -max(0, rear) * 0.9 - min(0, rear) * -1.4 : up;
        place(legs + i, k * 0.29, 0.88, front ? 0.55 : -0.62, a + raise);
      }
    },
  };
}
