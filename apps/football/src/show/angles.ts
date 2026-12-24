/** The cameras of a replay, and which three of them show a moment. */
import { About, Body, Flag, Match, Now, PLAYER_WORDS } from "@vektor/football-wasm";
import type { Places } from "../part";
import { createShot, ease, look, people, person, project, type Shot } from "./shot";
import type { Tape } from "./tape";

export type Angle =
  | "goal"
  | "net"
  | "line"
  | "spider"
  | "steadicam"
  | "bench"
  | "corner"
  | "gantry";
export interface Moment {
  kind: "goal" | "miss" | "save" | "foul";
  /** End of the pitch, sign of x. */
  side: 1 | -1;
  /** The person. */
  who: number;
  /** Where it happened: the ball at the line, or the foul. */
  x: number;
  y: number;
  z: number;
}
export interface Take {
  angle: Angle;
  /** Seconds after the moment, below 0 before it. */
  from: number;
  to: number;
  speed: number;
  /** From here to `to` it plays at `slow`: the contact. */
  slowFrom?: number;
  slow?: number;
}
export interface Angles {
  readonly shot: Shot;
  /** The first frame of a take; `update` every frame after it. */
  begin(
    take: Take,
    moment: Moment,
    floats: Float32Array,
    words: Uint32Array,
    places: Places,
    calm: boolean,
  ): void;
  update(dt: number, floats: Float32Array, words: Uint32Array): void;
}

const HALF_LENGTH = 52.5;
const HALF_WIDTH = 34;
/** Narrowest screen the framing counts on. */
const ASPECT = 1.5;
const MAX_FOV = 1.25;
/** Metres a second the eye may travel of its own will. */
const PACE = 9;
/** A person this near lifts the camera fully, this far not at all. */
const NEAR = 1.3;
const FAR = 4;

const clamp = (v: number, low: number, high: number): number =>
  v < low ? low : v > high ? high : v;

interface Lens {
  fov: number;
  blur: number;
  /** Share of the aim on the person, the rest on the ball. */
  who: number;
  /** Seconds the eye lags. */
  lag: number;
}
const LENS: Record<Angle, Lens> = {
  goal: { fov: 0.3, blur: 0.35, who: 0.2, lag: 0.8 },
  net: { fov: 0.95, blur: 0.3, who: 0.15, lag: 0.5 },
  line: { fov: 0.26, blur: 0.7, who: 0.35, lag: 1 },
  spider: { fov: 0.7, blur: 0.2, who: 0.3, lag: 0.8 },
  steadicam: { fov: 0.5, blur: 0.8, who: 1, lag: 0.3 },
  bench: { fov: 0.24, blur: 0.6, who: 0.4, lag: 1 },
  corner: { fov: 0.32, blur: 0.5, who: 0.35, lag: 0.8 },
  gantry: { fov: 0.2, blur: 0.15, who: 0.25, lag: 0.7 },
};

/** From the person to the camera on foot, level. */
const side = new Float32Array(2);
const spot = new Float32Array(3);
/** Of eight places around a person, `far` metres off, the one that sees the face and nobody in between. Writes the direction. */
export function facing(
  floats: Float32Array,
  who: number,
  far: number,
  free: { x: number; z: number },
  out: Float32Array,
): void {
  if (who >= people(floats)) return;
  const p = person(who);
  const yaw = floats[p + Body.yaw]!;
  let most = -Infinity;
  for (let k = 0; k < 8; k++) {
    // Straight ahead first, a little from the side is best.
    const off = ((k % 2 ? 1 : -1) * (k + 0.5) * Math.PI) / 8;
    const x = -Math.sin(yaw + off);
    const z = -Math.cos(yaw + off);
    spot[0] = floats[p]! + x * far;
    spot[1] = 1.7;
    spot[2] = floats[p + 2]! + z * far;
    let score = Math.cos(off - Math.sign(off) * 0.4) - hidden(spot, floats, p, 1.2, who);
    score -= Math.max(0, Math.abs(spot[0]) - free.x + 1, Math.abs(spot[2]) - free.z + 1);
    // Not in the goal, and nobody's elbow in the lens.
    if (Math.abs(spot[0]) > HALF_LENGTH - 1 && Math.abs(spot[2]) < 5) score -= 1;
    for (let i = 0; i < people(floats); i++)
      if (
        i !== who &&
        Math.hypot(floats[person(i)]! - spot[0], floats[person(i) + 2]! - spot[2]) < 2.5
      )
        score -= 1;
    if (score <= most) continue;
    most = score;
    out[0] = x;
    out[1] = z;
  }
}

/** Where a camera wants to stand. `zs` is the side of the pitch the moment leans to. */
function stand(
  angle: Angle,
  s: number,
  zs: number,
  mx: number,
  floats: Float32Array,
  who: number,
  places: Places,
  out: Float32Array,
): void {
  const bx = floats[Match.pos]!;
  const bz = floats[Match.pos + 2]!;
  const p = who < people(floats) ? person(who) + Body.pos : Match.pos;
  switch (angle) {
    case "goal":
      out[0] = s * (HALF_LENGTH + 8);
      // Over the bar, or it hides the ball.
      out[1] = 7;
      out[2] = -zs * 5 + bz * 0.15;
      break;
    case "net":
      out[0] = s * (HALF_LENGTH + 1.05);
      out[1] = 2.1;
      out[2] = -zs * 3.2;
      break;
    case "line":
      out[0] = clamp(mx - s * 9 + (bx - mx) * 0.3, -50, 50);
      out[1] = 0.5;
      out[2] = zs * (HALF_WIDTH + 2.5);
      break;
    case "spider":
      out[0] = bx - s * 14;
      out[1] = 11.5;
      out[2] = bz * 0.5;
      break;
    case "steadicam":
      // Where the scorer's face is seen; `facing` found out where.
      out[0] = floats[p]! + side[0]! * 5;
      out[1] = 1.7;
      out[2] = floats[p + 2]! + side[1]! * 5;
      break;
    case "bench":
      out[0] = clamp(mx * 0.7, -40, 40);
      out[1] = 1.7;
      out[2] = -38;
      break;
    case "corner":
      out[0] = s * (HALF_LENGTH + 0.9);
      out[1] = 0.6;
      out[2] = zs * (HALF_WIDTH + 0.9);
      break;
    case "gantry": {
      // On the line from the main camera to the pitch, so nothing is in the way.
      const k = Math.min(1, (places.free.z - 0.3) / places.gantry[2]);
      out[0] = clamp(bx * 0.8, -40, 40);
      out[1] = places.gantry[1] * k;
      out[2] = places.gantry[2] * k;
      break;
    }
  }
  const { x, z, roof } = places.free;
  out[0] = clamp(out[0]!, 0.3 - x, x - 0.3);
  out[1] = clamp(out[1]!, 0.3, roof - 0.3);
  out[2] = clamp(out[2]!, 0.3 - z, z - 0.3);
}

/** How high the eye has to be here to stay clear of people and the goals. It only goes up, and gently. */
function lift(
  angle: Angle,
  eye: Float32Array,
  floats: Float32Array,
  words: Uint32Array,
  count: number,
): number {
  const x = eye[0]!;
  const y = eye[1]!;
  const z = eye[2]!;
  let high = y;
  for (let i = 0; i < count; i++) {
    if ((words[Now.players + i * PLAYER_WORDS + About.flags]! & Flag.gone) !== 0) continue;
    const p = person(i) + Body.pos;
    const d = Math.hypot(floats[p]! - x, floats[p + 2]! - z);
    if (d >= FAR) continue;
    const over = floats[p + 1]! + 1.85 + NEAR;
    if (over > high) high = Math.max(high, y + (over - y) * Math.min(1, (FAR - d) / (FAR - NEAR)));
  }
  if (angle !== "net") {
    const deep = Math.abs(x) - HALF_LENGTH;
    const d = Math.hypot(Math.max(0, -0.2 - deep, deep - 2.2), Math.max(0, Math.abs(z) - 3.9));
    if (d < 2) high = Math.max(high, y + (2.9 - y) * Math.min(1, (2 - d) / 2));
  }
  return high;
}

export function createAngles(): Angles {
  const shot = createShot();
  const probe = createShot();
  const want = new Float32Array(3);
  const home = new Float32Array(3);
  const eye = new Float32Array(3);
  const eyeSpeed = new Float32Array(3);
  const aim = new Float32Array(3);
  const aimSpeed = new Float32Array(3);
  const lens = new Float32Array(1);
  const lensSpeed = new Float32Array(1);
  const seen = new Float32Array(3);
  let angle: Angle = "gantry";
  let places: Places;
  let calm = false;
  let s = 1;
  let zs = 1;
  let mx = 0;
  let who = 0;

  /** Half the height of the picture, as a tangent, that holds this place from where the shot looks. */
  const need = (x: number, y: number, z: number): number => {
    probe.eye.set(shot.eye);
    probe.at.set(shot.at);
    probe.fov = Math.PI / 2;
    project(probe, 1, x, y, z, seen);
    if (seen[2]! < 0.2) return Infinity;
    return Math.max(Math.abs(seen[0]!) / ASPECT, Math.abs(seen[1]!)) / 0.72;
  };

  const frame = (dt: number, floats: Float32Array, words: Uint32Array, cut: boolean): void => {
    const l = LENS[angle];
    const count = people(floats);
    const close = angle === "steadicam";
    if (close && cut) facing(floats, who, 5, places.free, side);
    else if (close && !calm && who < count) {
      // Walks round to the face when the person turns.
      const now = Math.atan2(-side[0]!, -side[1]!);
      const off = floats[person(who) + Body.yaw]! - now;
      const turn = off - 2 * Math.PI * Math.round(off / (2 * Math.PI));
      const free = Math.max(0, Math.abs(turn) - 0.5) * Math.sign(turn);
      const to = now + clamp(free * 2, -0.9, 0.9) * dt;
      side[0] = -Math.sin(to);
      side[1] = -Math.cos(to);
    }
    stand(angle, s, zs, mx, floats, who, places, want);
    if (cut) {
      home.set(want);
      eye.set(want);
      eyeSpeed.fill(0);
      aimSpeed.fill(0);
      lensSpeed.fill(0);
    } else {
      if (calm && (angle === "spider" || angle === "steadicam")) {
        for (let k = 0; k < 3; k++) want[k] = home[k]! + (want[k]! - home[k]!) * 0.5;
      }
      const pace = close ? 12 : PACE;
      const ox = eye[0]!;
      const oy = eye[1]!;
      const oz = eye[2]!;
      for (let k = 0; k < 3; k++) ease(eye, eyeSpeed, k, want[k]!, l.lag, dt);
      const moved = Math.hypot(eye[0]! - ox, eye[1]! - oy, eye[2]! - oz);
      if (moved > pace * dt) {
        const keep = (pace * dt) / moved;
        eye[0] = ox + (eye[0]! - ox) * keep;
        eye[1] = oy + (eye[1]! - oy) * keep;
        eye[2] = oz + (eye[2]! - oz) * keep;
      }
    }

    const bx = floats[Match.pos]!;
    const by = floats[Match.pos + 1]!;
    const bz = floats[Match.pos + 2]!;
    const p = who < count ? person(who) + Body.pos : Match.pos;
    const wx = floats[p]!;
    const wy = floats[p + 1]! + (who < count ? 1.1 : 0);
    const wz = floats[p + 2]!;
    const tx = bx + (wx - bx) * l.who;
    const ty = by + (wy - by) * l.who;
    const tz = bz + (wz - bz) * l.who;
    if (cut) {
      aim[0] = tx;
      aim[1] = ty;
      aim[2] = tz;
      if (close && who < count)
        for (let k = 0; k < 3; k += 2) aimSpeed[k] = floats[p + Body.vel + k]!;
    } else {
      // A spring lags behind a runner by its own time.
      const lead = close && who < count ? 0.25 : 0;
      ease(aim, aimSpeed, 0, tx + lead * floats[p + Body.vel]!, 0.25, dt);
      ease(aim, aimSpeed, 1, ty, 0.25, dt);
      ease(aim, aimSpeed, 2, tz + lead * floats[p + Body.vel + 2]!, 0.25, dt);
    }

    look(shot, eye[0]!, 0, eye[2]!, aim[0]!, aim[1]!, aim[2]!, l.fov);
    shot.eye[1] = eye[1]!;
    shot.eye[1] = lift(angle, shot.eye, floats, words, count);

    // Turn to the ball as far as the widest lens needs it.
    const widest = Math.tan(MAX_FOV / 2);
    // The camera on foot is there for the person alone.
    let ball = close ? 0 : need(bx, by, bz);
    for (let i = 0; i < 10 && ball > widest; i++) {
      const k = 1 / (10 - i);
      shot.at[0] = shot.at[0]! + (bx - shot.at[0]!) * k;
      shot.at[1] = shot.at[1]! + (by - shot.at[1]!) * k;
      shot.at[2] = shot.at[2]! + (bz - shot.at[2]!) * k;
      ball = need(bx, by, bz);
    }
    const theirs = need(wx, wy, wz);
    const least = Math.max(ball, theirs <= widest ? theirs : 0);
    const to = Math.max(l.fov, Math.min(MAX_FOV, 2 * Math.atan(least)));
    if (cut) lens[0] = to;
    else ease(lens, lensSpeed, 0, to, 0.4, dt);
    // Widening may not wait for the spring.
    shot.fov = Math.max(lens[0]!, Math.min(MAX_FOV, 2 * Math.atan(ball)));

    shot.focus = Math.hypot(
      (close ? wx : bx) - shot.eye[0]!,
      (close ? wy : by) - shot.eye[1]!,
      (close ? wz : bz) - shot.eye[2]!,
    );
    shot.blur = l.blur;
    shot.smear = 0.5;
    shot.roll = angle === "spider" && !calm ? clamp(eyeSpeed[2]! * 0.008, -0.05, 0.05) : 0;
  };

  return {
    shot,
    begin(take, moment, floats, words, around, quiet) {
      angle = take.angle;
      places = around;
      calm = quiet;
      s = moment.side;
      zs = moment.z < 0 ? -1 : 1;
      mx = moment.x;
      who = moment.who;
      frame(0, floats, words, true);
    },
    update(dt, floats, words) {
      frame(dt, floats, words, false);
    },
  };
}

/** For judging only; the real ones come with `begin`. */
const USUAL: Places = {
  gantry: [0, 24, 82],
  tunnel: [0, 0, -43],
  benches: [
    [-14, 0, -39.5],
    [14, 0, -39.5],
  ],
  free: { x: 61, z: 42, roof: 26 },
  top: 30,
  radius: 110,
};

/** How well each angle suits the build-up, the contact and the close look. */
const ROLES: readonly Partial<Record<Angle, number>>[] = [
  { gantry: 3, spider: 3, goal: 1.5, bench: 1 },
  { line: 3, goal: 2.5, corner: 2, bench: 1.5, gantry: 1 },
  { steadicam: 3, net: 2.5, corner: 2, line: 1.5, goal: 1 },
];

/** 0 when nobody stands in the way from the eye to the place, more the nearer to the lens they are. */
export function hidden(
  eye: Float32Array,
  floats: Float32Array,
  at: number,
  height: number,
  who: number,
) {
  const dx = floats[at]! - eye[0]!;
  const dy = floats[at + 1]! + height - eye[1]!;
  const dz = floats[at + 2]! - eye[2]!;
  const flat = dx * dx + dz * dz || 1;
  let sum = 0;
  for (let i = 0; i < people(floats); i++) {
    if (i === who) continue;
    const p = person(i) + Body.pos;
    const t = ((floats[p]! - eye[0]!) * dx + (floats[p + 2]! - eye[2]!) * dz) / flat;
    if (t <= 0 || t >= 0.95) continue;
    const off = Math.hypot(floats[p]! - eye[0]! - dx * t, floats[p + 2]! - eye[2]! - dz * t);
    const y = eye[1]! + dy * t - floats[p + 1]!;
    if (off < 0.5 && y > 0 && y < 1.9) sum += 2 - t;
  }
  return sum;
}

/** Best three for a moment, never the same twice in a row; `n` counts replays for variety. */
export function choose(moment: Moment, tape: Tape, momentAgo: number, n: number): readonly Take[] {
  const floats = new Float32Array(tape.floats);
  const words = new Uint32Array(tape.words);
  const eye = new Float32Array(3);
  const zs = moment.z < 0 ? -1 : 1;
  const before = Math.max(0, tape.length - momentAgo);

  // The contact: the last time the ball was at the person's feet or head.
  let contact = -0.6;
  if (moment.kind !== "foul" && moment.who < people(floats)) {
    for (let t = 0; t <= Math.min(3, before); t += 1 / 30) {
      tape.read(momentAgo + t, floats, words);
      const p = person(moment.who) + Body.pos;
      if (Math.hypot(floats[p]! - floats[0]!, floats[p + 2]! - floats[2]!) < 1.2) {
        contact = -t;
        break;
      }
    }
  }
  contact = clamp(contact, -2, 0);

  const goal = moment.kind === "goal";
  const slowEnd = Math.max(contact + (goal ? 0.8 : 0.45), goal ? 0.15 : 0.05);
  const slowSpan = goal ? 1.23 : 0.7;
  const buildEnd = Math.max(contact + 0.5, 0.3);
  const spans = [
    [buildEnd - (goal ? 3.2 : 2), buildEnd, 0.8],
    [slowEnd - slowSpan, slowEnd, 0.35],
    goal ? [-0.5, 1, 0.6] : [-0.4, 0.5, 0.6],
  ];

  const takes: Take[] = [];
  for (let role = 0; role < 3; role++) {
    const [start, end, speed] = spans[role]!;
    const to = Math.min(end!, momentAgo);
    const from = Math.max(-before, Math.min(start!, to));
    let best: Angle = "gantry";
    let most = -Infinity;
    let k = 0;
    for (const name in ROLES[role]) {
      const angle = name as Angle;
      k++;
      if (takes.some((t) => t.angle === angle)) continue;
      // Turns the order round from one replay to the next.
      let score = ROLES[role]![angle]! + ((n * 5 + k * 3 + role) % 7) * 0.25;
      for (let i = 0; i < 4; i++) {
        tape.read(momentAgo - (from + ((to - from) * i) / 3), floats, words);
        if (angle === "steadicam") facing(floats, moment.who, 5, USUAL.free, side);
        stand(angle, moment.side, zs, moment.x, floats, moment.who, USUAL, eye);
        eye[1] = lift(angle, eye, floats, words, people(floats));
        if (angle !== "steadicam") score -= 0.3 * hidden(eye, floats, Match.pos, 0, moment.who);
        if (moment.who >= people(floats)) continue;
        const p = person(moment.who) + Body.pos;
        score -= 0.2 * hidden(eye, floats, p, 1.2, moment.who);
        const far = Math.hypot(floats[p]! - eye[0]!, floats[p + 2]! - eye[2]!);
        score -= Math.max(0, far - 30) * 0.01;
      }
      if (score > most) {
        most = score;
        best = angle;
      }
    }
    const take: Take = { angle: best, from, to, speed: speed! };
    if (role === 0 && contact - 0.3 > from && contact - 0.3 < to) {
      take.slowFrom = contact - 0.3;
      take.slow = 0.5;
    }
    takes.push(take);
  }
  return takes;
}
