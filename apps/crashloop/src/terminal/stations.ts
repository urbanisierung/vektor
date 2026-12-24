/** Which screen the player stands at, and the camera's way to it. */
import { type Station, STATIONS } from "../building/plan";

/** Metres from the eye to the screen. */
const NEAR = 1.9;
/** Cosine between the look and the way to the screen. */
const FACING = 0.75;
/** The eye stops this far in front of the screen. */
const CLOSE = 0.62;
const GLIDE = 0.55;

export function stationAt(
  eye: ArrayLike<number>,
  yaw: number,
  pitch: number,
  stations: readonly Station[] = STATIONS,
): Station | null {
  const flat = Math.cos(pitch);
  const [lx, ly, lz] = [-Math.sin(yaw) * flat, Math.sin(pitch), -Math.cos(yaw) * flat];
  let best: Station | null = null;
  let most = FACING;
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i]!;
    const dx = s.screen[0] - eye[0]!;
    const dy = s.screen[1] - eye[1]!;
    const dz = s.screen[2] - eye[2]!;
    const distance = Math.hypot(dx, dy, dz);
    if (distance > NEAR) continue;
    // Not from behind: the screen faces against the look of its spot.
    if (dx * -Math.sin(s.spot.yaw) + dz * -Math.cos(s.spot.yaw) <= 0) continue;
    const facing = (dx * lx + dy * ly + dz * lz) / distance;
    if (facing > most) {
      most = facing;
      best = s;
    }
  }
  return best;
}

/** Moves the camera between the player's eye and a screen. */
export class Glide {
  /** 0 at the eye, 1 at the screen. */
  private t = 0;
  private station: Station | null = null;
  private going = false;

  to(station: Station): void {
    this.station = station;
    this.going = true;
  }

  back(): void {
    this.going = false;
  }

  /** At the screen. */
  get there(): boolean {
    return this.going && this.t === 1;
  }

  /** Bends `position` and `target` (one metre ahead) towards the screen. */
  update(dt: number, position: Float32Array, target: Float32Array): void {
    const { station } = this;
    if (!station) return;
    this.t = Math.max(0, Math.min(1, this.t + (this.going ? dt : -dt) / GLIDE));
    const k = this.t * this.t * (3 - 2 * this.t);
    const { yaw } = station.spot;
    const back = [Math.sin(yaw) * CLOSE, 0, Math.cos(yaw) * CLOSE] as const;
    for (let i = 0; i < 3; i++) {
      const screen = station.screen[i]!;
      position[i]! += (screen + back[i]! - position[i]!) * k;
      target[i]! += (screen - target[i]!) * k;
    }
    if (this.t === 0 && !this.going) this.station = null;
  }
}
