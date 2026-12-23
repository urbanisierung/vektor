/** What the head does beyond the walk itself: bobbing, breathing, a knock on landing, leaning over a table. */
import { createCollider } from "./collide";
import { Walk } from "./walk";

/** Metres walked per step. */
const STRIDE = 0.78;
const BOB = { up: 0.021, side: 0.012, roll: 0.0022 } as const;
const BREATH = 0.0035;
/** How far the head goes over a table, and the pitch at which it starts. */
const LEAN = 0.34;
const LOOK_DOWN = -0.3;
/** Per second. */
const FOLLOW = 7;

export interface Feel {
  /** After the walk's `view`: moves `position` and `target` alike. Does not allocate. Returns the roll. `still` is for
   *  people who get sick from it: only the leaning is left. */
  apply(
    dt: number,
    floats: Float32Array,
    yaw: number,
    pitch: number,
    position: Float32Array,
    target: Float32Array,
    still?: boolean,
  ): number;
}

export function createFeel(solids: Float32Array, passable?: Uint8Array): Feel {
  const collider = createCollider(solids, passable);
  let pace = 0;
  let lean = 0;
  let time = 0;
  let dip = 0;
  let sink = 0;
  let grounded = true;
  let height = 0;

  /** Something as high as a table in front, and nothing above it. */
  const tableAhead = (x: number, feet: number, z: number): boolean =>
    !collider.free(x, feet + 0.5, z, 0.65) && collider.free(x, feet + 1.25, z, 0.6);

  return {
    apply(dt, floats, yaw, pitch, position, target, still = false) {
      time += dt;
      const ease = 1 - Math.exp(-FOLLOW * dt);
      const down = floats[Walk.grounded]! > 0.5;
      const feet = floats[Walk.pos + 1]!;
      if (down && !grounded) sink = Math.min(0.09, Math.max(0, height - feet) * 0.12 + 0.02);
      if (down) height = feet;
      else height = Math.max(height, feet);
      grounded = down;
      sink *= Math.exp(-9 * dt);
      dip += (sink - dip) * (1 - Math.exp(-28 * dt));

      const speed = down ? Math.min(1.4, floats[Walk.speed]! / 3.2) : 0;
      pace += (speed - pace) * ease;
      const sin = -Math.sin(yaw);
      const cos = -Math.cos(yaw);
      let wanted = 0;
      if (pitch < LOOK_DOWN && down && speed < 0.4) {
        const [x, z] = [floats[Walk.pos]! + sin * 0.5, floats[Walk.pos + 2]! + cos * 0.5];
        if (tableAhead(x, feet, z)) wanted = LEAN * Math.min(1, (LOOK_DOWN - pitch) / 0.3);
      }
      lean += (wanted - lean) * ease;

      const phase = (floats[Walk.bob]! / STRIDE) * Math.PI;
      const on = still ? 0 : 1;
      const up =
        on *
          (pace * BOB.up * (Math.abs(Math.sin(phase)) - 0.6) +
            BREATH * Math.sin(time * 1.5) * (1 - Math.min(1, pace)) -
            dip) -
        lean * 0.12;
      const side = on * pace * BOB.side * Math.cos(phase);
      // Right of the look is (cos yaw, -sin yaw).
      const dx = sin * lean - cos * side;
      const dz = cos * lean + sin * side;
      position[0]! += dx;
      position[1]! += up;
      position[2]! += dz;
      target[0]! += dx;
      target[1]! += up;
      target[2]! += dz;
      return on * pace * BOB.roll * Math.cos(phase);
    },
  };
}
