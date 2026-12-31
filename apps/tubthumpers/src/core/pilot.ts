/** Somebody who can do every drill: the proof that its medals can be won, and the hands of the play-through in a browser. */
import { Mind } from "./bot";
import type { Drill, Mark } from "./drills";
import { BOAT, FALL } from "./tuning";
import type { Boat, World } from "./world";

const clamp = (v: number, low = -1, high = 1): number => (v < low ? low : v > high ? high : v);

/** Steers to a place on the water or on a wall; how far it still is. */
export function sail(b: Boat, x: number, y: number, z: number, speed = 40): number {
  const { input } = b;
  const [dx, dy, dz] = [x - b.x, b.wall > 0.45 ? y - b.y : 0, z - b.z];
  const [rx, ry, rz] = [b.fy * b.uz - b.fz * b.uy, b.fz * b.ux - b.fx * b.uz, b.fx * b.uy - b.fy * b.ux]; // prettier-ignore
  const ahead = dx * b.fx + dy * b.fy + dz * b.fz;
  const aside = dx * rx + dy * ry + dz * rz;
  const far = Math.sqrt(ahead * ahead + aside * aside) || 0.01;
  const [c, s] = [ahead / far, aside / far];
  input.x = c < 0 ? (s > 0 ? 1 : -1) : clamp(s * 3);
  input.y = b.speed > speed ? 0 : c < 0.2 && b.speed > 9 ? 0.2 : 1;
  input.skid = c < 0.4 && b.speed > 7;
  input.boost = c > 0.93 && far > 7 && b.speed < speed && b.foam > 4;
  return far;
}
/** Turns the bow to a direction in the air. */
function point(b: Boat, x: number, y: number, z: number): number {
  const [ex, ey, ez] = [b.fy * z - b.fz * y, b.fz * x - b.fx * z, b.fx * y - b.fy * x];
  const [rx, ry, rz] = [b.fy * b.uz - b.fz * b.uy, b.fz * b.ux - b.fx * b.uz, b.fx * b.uy - b.fy * b.ux]; // prettier-ignore
  b.input.y = clamp(-3 * (ex * rx + ey * ry + ez * rz));
  b.input.x = clamp(-3 * (ex * b.ux + ey * b.uy + ez * b.uz));
  return x * b.fx + y * b.fy + z * b.fz;
}

export class Pilot {
  private readonly mind: Mind;
  private hold = 0;
  constructor(readonly drill: Drill) {
    this.mind = new Mind(drill.world.boats[0]!, 3, 5);
  }
  think(world: World): void {
    const { drill, mind } = this;
    const b = world.boats[0]!;
    const { input } = b;
    const { id } = drill.kind;
    if (id === "shots" || id === "keeper") return mind.think(world);
    input.x = input.y = 0;
    input.hop = input.thump = input.boost = input.skid = false;
    const ball = world.balls[0]!;
    const next = drill.marks.find((m) => m.state === 1);
    if (this.hold > 0) {
      this.hold--;
      input.hop = true;
    }
    if (id === "waves") return this.waves(b, ball);
    if (id === "whirls") return this.whirls(world, b, ball);
    if (id === "crests") return this.crests(world, b);
    if (!next) return;
    if (id === "dives") return this.dives(b, next);
    if (id === "flight") return this.flight(b, next);
    if (!b.held) return;
    if (id === "walls") {
      // First to the foot of the wall beside the hoop, then up and along.
      const near = Math.abs(b.x - next.x) < 6 || b.wall > 0.4;
      sail(b, near ? next.x : next.x - Math.sign(next.x - b.x) * 3, next.y, next.z, 15);
      return;
    }
    // Aims through a hoop to where the one after it is.
    const after = drill.marks[drill.marks.indexOf(next) + 1];
    const far = Math.hypot(next.x - b.x, next.z - b.z);
    const k = after && far < 5 ? 0.22 : 0;
    sail(b, next.x + ((after?.x ?? 0) - next.x) * k, 0, next.z + ((after?.z ?? 0) - next.z) * k, id === "buoys" ? 15 : 40); // prettier-ignore
  }

  private dives(b: Boat, m: Mark): void {
    const { input } = b;
    const [dx, dz] = [m.x - b.x, m.z - b.z];
    const d = Math.sqrt(dx * dx + dz * dz);
    if (b.held) {
      sail(b, m.x, 0, m.z, 11);
      const c = (dx * b.vx + dz * b.vz) / (d * (b.speed + 0.01));
      if (b.rest === 0 && c > 0.93 && d < b.speed * 0.52 + 0.6 && this.hold === 0) {
        input.hop = true;
        this.hold = 3;
      }
      return;
    }
    // The dive takes the way along: down when what is left of it fits.
    if (b.air > 9 && d < 1.4 + b.speed * 0.1) input.thump = true;
  }
  private waves(b: Boat, ball: World["balls"][number]): void {
    if (ball.away) return void sail(b, 2, 0, 0, 10);
    const goal = b.x < ball.x ? 24 : 24;
    let [gx, gz] = [goal - ball.x, -ball.z];
    const l = Math.sqrt(gx * gx + gz * gz);
    gx /= l;
    gz /= l;
    const [dx, dz] = [ball.x - b.x, ball.z - b.z];
    const along = dx * gx + dz * gz;
    const side = -dx * gz + dz * gx;
    const line = b.fx * gx + b.fz * gz;
    if (along < 4.4) {
      // Too near: back, or round it.
      if (along > 0 && line > 0.5) b.input.y = -1;
      else sail(b, ball.x - gx * 8, 0, ball.z - gz * 8 + (side > 0 ? -6 : 6), 14);
      return;
    }
    const quiet = Math.abs(side) < 1.1 && line > 0.985;
    if (quiet && along < 7.5 && b.rest === 0) {
      b.input.thump = true;
      return;
    }
    const want = along > 7 ? 14 : 4 + Math.max(0, ball.vx);
    sail(b, ball.x - gx * Math.max(4, along - 5), 0, ball.z - gz * Math.max(4, along - 5), want);
    b.input.boost = false;
  }
  private whirls(world: World, b: Boat, ball: World["balls"][number]): void {
    if (ball.away) return void sail(b, -5, 0, 0, 9);
    const { input } = b;
    if (b.held) {
      if (b.x > ball.x - 1) return void sail(b, -6, 0, 0, 14);
      // When it is down again at the height of a hop, and how fast one has to be to meet it there.
      const up = ball.y - 3.4;
      const root = ball.vy * ball.vy + 2 * world.fall * up;
      const t = root > 0 ? (ball.vy + Math.sqrt(root)) / world.fall : 0;
      const x = ball.x + ball.vx * t - 2.6;
      const far = Math.max(0, x - b.x);
      sail(b, ball.x, 0, ball.z + ball.vz * t, t > 0.1 ? far / t : 14);
      if (t > 0.3) input.boost = false;
      if (up > -1 && t < 0.42 && far < 5 && this.hold === 0) {
        input.hop = true;
        this.hold = 7;
      }
      return;
    }
    const [ox, oy, oz] = [ball.x - b.x, ball.y - b.y, ball.z - b.z];
    if (this.hold > 0 || b.whirled || b.air < 8) return;
    if (Math.sqrt(ox * ox + oy * oy + oz * oz) > 4.4) return;
    const l = Math.sqrt(b.fx * b.fx + b.fz * b.fz) || 1;
    const n = Math.sqrt(ox * ox + oz * oz) || 1;
    input.y = clamp((ox * b.fx + oz * b.fz) / (l * n));
    input.x = clamp((oz * b.fx - ox * b.fz) / (l * n));
    input.hop = true;
  }
  /** Lies bow to the swell, sails up it and hops as it is on top. */
  private crests(world: World, b: Boat): void {
    const { input } = b;
    const h = world.water.at(b.x, b.z);
    if (!b.held) return;
    if (b.x > 2 || b.x < -9 || Math.abs(b.z) > 6) return void sail(b, -5, 0, 0, 8);
    input.x = clamp(b.fz * 3);
    if (b.fx > 0) input.x = 1;
    input.y = clamp((b.x + 5) * 0.4 + b.vx * 0.4);
    if (h > 0.5) input.hop = true;
  }
  private flight(b: Boat, m: Mark): void {
    const { input } = b;
    const [dx, dy, dz] = [m.x - b.x, m.y - b.y, m.z - b.z];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (b.held) {
      if (sail(b, m.x, m.y, m.z, 14) < 11 && this.hold === 0) {
        input.hop = true;
        this.hold = BOAT.hold;
      }
      input.boost = false;
      return;
    }
    // The push that takes it there in t seconds, against what pulls it down.
    const t = Math.max(0.55, d / 9);
    const k = 2 / (t * t);
    const [ax, ay, az] = [k * (dx - b.vx * t), k * (dy + 0.4 - b.vy * t) + FALL, k * (dz - b.vz * t)]; // prettier-ignore
    const n = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
    const on = point(b, ax / n, ay / n, az / n);
    input.boost = on > 0.75 && n > BOAT.foamGain * 0.45;
  }
}
