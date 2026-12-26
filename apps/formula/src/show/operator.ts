/** The hands behind a long lens: they follow with a human's lag, breathe, and look for the focus after a cut. */
import type { Shot } from "./types";

export interface Aim {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Metres across that should be in the picture. */
  wide: number;
}
export const createAim = (): Aim => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wide: 12 });

/** Half the height of 35 mm film, metres: turns an angle into a focal length. */
const FILM = 0.012;
/** A long lens is open so far, as its length divided by this; and no glass is wider. */
const [STOP, GLASS] = [3.2, 0.1];
export const NARROWEST = 0.05;
export const WIDEST = 0.95;

/** Vertical angle that shows so many metres at a distance. */
export const angleFor = (wide: number, far: number, aspect: number): number =>
  Math.min(WIDEST, Math.max(NARROWEST, 2 * Math.atan(wide / 2 / Math.max(1, far) / aspect)));

export interface Operator {
  /** After a cut: the camera is on the subject, nearly. */
  begin(aim: Aim, aspect: number): void;
  /** `shot.eye` is where the camera stands. `calm`: a steady head. */
  follow(aim: Aim, aspect: number, dt: number, calm: boolean): void;
}

export function createOperator(shot: Shot): Operator {
  const at = new Float64Array(3);
  const speed = new Float64Array(3);
  let clock = 0;
  let since = 0;
  let fov = 0.5;
  let focus = 10;
  const far = (): number =>
    Math.hypot(at[0]! - shot.eye[0]!, at[1]! - shot.eye[1]!, at[2]! - shot.eye[2]!);
  const write = (calm: boolean): void => {
    const long = far();
    // Never quite still: as a share of the picture, so that every lens trembles alike.
    const wander = calm ? 0 : long * Math.tan(fov / 2) * 0.05;
    const side = Math.sin(clock * 1.7) * 0.6 + Math.sin(clock * 3.9 + 1) * 0.3;
    const up = Math.sin(clock * 1.3 + 2) * 0.5 + Math.sin(clock * 4.7) * 0.25;
    const [dx, dz] = [at[0]! - shot.eye[0]!, at[2]! - shot.eye[2]!];
    const flat = Math.hypot(dx, dz) || 1;
    shot.at[0] = at[0]! - (dz / flat) * side * wander;
    shot.at[1] = at[1]! + up * wander * 0.6;
    shot.at[2] = at[2]! + (dx / flat) * side * wander;
    shot.fov = fov;
    shot.roll = 0;
    // Half a second of hunting: past it, back, there.
    const hunt = calm ? 0 : Math.exp(-since * 5) * Math.cos(since * 11) * 0.22;
    shot.focus = focus * (1 + hunt);
    shot.aperture = Math.min(GLASS, FILM / Math.tan(fov / 2) / STOP);
  };
  return {
    begin(aim, aspect) {
      at.set([aim.x + aim.vx * 0.06, aim.y, aim.z + aim.vz * 0.06]);
      speed.set([aim.vx * 0.9, aim.vy, aim.vz * 0.9]);
      since = 0;
      focus = far();
      fov = angleFor(aim.wide, focus, aspect);
      write(false);
    },
    follow(aim, aspect, dt, calm) {
      clock += dt;
      since += dt;
      const goal = [aim.x, aim.y, aim.z] as const;
      const way = [aim.vx, aim.vy, aim.vz] as const;
      // The hands know how fast it goes; what it does next they see late.
      for (let left = dt; left > 1e-5; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        for (let k = 0; k < 3; k++) {
          const ahead = goal[k]! - way[k]! * (left - h);
          speed[k] = speed[k]! + (70 * (ahead - at[k]!) + 15 * (way[k]! - speed[k]!)) * h;
          at[k] = at[k]! + speed[k]! * h;
        }
      }
      const long = far();
      fov += (angleFor(aim.wide, long, aspect) - fov) * (1 - Math.exp(-2.2 * dt));
      focus += (long - focus) * (1 - Math.exp(-9 * dt));
      write(calm);
    },
  };
}
