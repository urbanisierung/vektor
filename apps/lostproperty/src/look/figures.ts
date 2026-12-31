/** People like in a picture book: a coat with somebody in it, a round head, two dots that can blink, and hands that say the rest. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { compose, type Kit, type Mat, Model, multiply, unitMat } from "./kit";
import { type Look, LOOKS } from "./looks";

/** What somebody does with the whole body for a moment. */
export type Gesture = "" | "give" | "bend" | "shake" | "stamp" | "reach" | "shrug" | "nod" | "laugh" | "jump" | "sad"; // prettier-ignore
export const LASTS: Readonly<Record<Exclude<Gesture, "">, number>> = { give: 0.9, bend: 0.9, shake: 1, stamp: 0.9, reach: 0.8, shrug: 1.1, nod: 0.9, laugh: 1.8, jump: 0.9, sad: 1.4 }; // prettier-ignore
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Steps gone, in radians, and how much of a walk it is, 0..1. */
  stride: number;
  pace: number;
  /** 0..1 */
  talk: number;
  sit: number;
  lie: number;
  /** Tips to the side, radians. */
  lean: number;
  /** Where the head turns, radians. */
  look: number;
  up: number;
  /** -1 worried, 0, 1 stern. */
  brow: number;
  gesture: Gesture;
  /** Seconds since it began. */
  since: number;
  /** How both arms hang when nothing happens: "" at the side, or what they hold. */
  arms: "" | "lap" | "hips" | "hold" | "raise" | "back" | "steer" | "write";
  asleep: boolean;
  seed: number;
  size: number;
}
export const poseOf = (seed: number): Pose => ({ x: 0, y: 0, z: 0, yaw: 0, stride: 0, pace: 0, talk: 0, sit: 0, lie: 0, lean: 0, look: 0, up: 0, brow: 0, gesture: "", since: 9, arms: "", asleep: false, seed, size: 1 }); // prettier-ignore

const UPPER = 0.25;
const LOWER = 0.24;
const enum P {
  body,
  head,
  eyes,
  brows,
  mouth,
  upL,
  lowL,
  upR,
  lowR,
  footL,
  footR,
}

export class Figure {
  private readonly slots: number[] = [];
  private readonly root = unitMat();
  private readonly part = unitMat();
  private readonly out = unitMat();
  private readonly arm = unitMat();
  private readonly headAt = unitMat();
  /** The right hand: what is held goes there. */
  readonly hand = unitMat();
  readonly look: Look;
  private readonly neck: number;
  private readonly side: number;
  private readonly shoulder: number;
  /** Radius of the head. */
  private readonly r: number;
  /** Something in the hand, and something on the head that can come and go. */
  private readonly held = new Map<string, number>();
  private readonly worn = new Map<string, number>();
  holds = "";
  wears = "";

  constructor(
    private readonly kit: Kit,
    readonly who: string,
  ) {
    const l = (this.look = LOOKS[who] ?? LOOKS["me"]!);
    this.r = 0.235 * (l.head ?? 1) * (l.tall < 1.3 ? 0.96 : 1);
    this.neck = l.tall - this.r * 2 + 0.03;
    this.shoulder = this.neck * 0.89;
    this.side = l.chest * 0.98;
    for (const m of build(kit, who, l, this.r, this.neck)) this.slots.push(kit.mover(m));
  }
  /** Gives the figure something it can hold; `holds` says when. The hand is the zero, z ahead. */
  hold(name: string, model: Model): void {
    this.held.set(name, this.kit.mover(model));
  }
  /** Something on the head; its zero is the chin. */
  wear(name: string, model: Model): void {
    this.worn.set(name, this.kit.mover(model));
  }
  /** Radius of the head, for what is put on it. */
  get round(): number {
    return this.r;
  }
  hide(): void {
    for (const s of this.slots) this.kit.hide(s);
    for (const s of this.held.values()) this.kit.hide(s);
    for (const s of this.worn.values()) this.kit.hide(s);
  }
  private set(slot: number, on: Mat): void {
    multiply(this.out, on, this.part);
    this.kit.set(this.slots[slot]!, this.out);
  }
  /** One arm: how far ahead and out it is raised, how much the elbow is bent. */
  private reach(
    side: 1 | -1,
    ahead: number,
    wide: number,
    elbow: number,
    dy: number,
    dz: number,
    inward = 0,
  ): void {
    // prettier-ignore
    compose(this.part, 0, side * this.side, this.shoulder + dy, dz, 0, -ahead, side * wide);
    multiply(this.arm, this.root, this.part);
    this.kit.set(this.slots[side > 0 ? P.upL : P.upR]!, this.arm);
    compose(this.part, 0, 0, -UPPER, 0, 0, -elbow, side * -inward);
    multiply(this.out, this.arm, this.part);
    this.kit.set(this.slots[side > 0 ? P.lowL : P.lowR]!, this.out);
    if (side > 0) return;
    this.hand.set(this.out);
    for (let r = 0; r < 3; r++) this.hand[12 + r] = this.out[12 + r]! - LOWER * this.out[4 + r]!;
  }
  show(p: Pose, time: number): void {
    const { kit, look: l, neck } = this;
    const t = time + p.seed * 1.7;
    const step = Math.sin(p.stride);
    let hop = Math.abs(Math.cos(p.stride)) * 0.05 * p.pace;
    let tip = 0.05 * p.pace;
    let roll = p.lean + step * 0.05 * p.pace;
    let nod = 0;
    let shake = 0;
    let [ahead, wide, elbow, inward] = [0.05, 0.16, 0.25, 0]; // both arms
    let [rAhead, rWide, rElbow] = [0.05, 0.16, 0.25];
    const swing = step * 0.6 * p.pace;
    let brow = p.brow;
    let squash = 1 + 0.008 * Math.sin(t * 1.9) + 0.02 * hop;
    switch (p.arms) {
      case "lap":
        [ahead, wide, elbow, inward] = [0.55, 0.1, 1.15, 0.5];
        break;
      case "hips":
        [ahead, wide, elbow, inward] = [-0.25, 0.95, 0.35, 1.5];
        break;
      case "hold":
        [ahead, wide, elbow, inward] = [0.35, 0.12, 1.45, 0.45];
        break;
      case "raise":
        [ahead, wide, elbow] = [0.35, 0.3, 0.8];
        break;
      case "back":
        [ahead, wide, elbow, inward] = [-0.45, 0.2, 0.3, 0.7];
        break;
      case "steer":
        [ahead, wide, elbow] = [1.1, 0.15, 0.35];
        break;
      case "write":
        [ahead, wide, elbow, inward] = [0.75, 0.25, 0.9, 0.4];
    }
    [rAhead, rWide, rElbow] = [ahead, wide, elbow];
    if (p.arms === "raise") [rAhead, rWide, rElbow] = [2.3, 0.25, 0.5];
    if (p.arms === "write") rAhead += 0.05 * Math.sin(t * 7);
    if (p.talk > 0) {
      // Hands speak in turns, and never quite the same way.
      const a = Math.sin(t * 2.1) * Math.sin(t * 0.83 + 1);
      const b = Math.sin(t * 1.7 + 2) * Math.sin(t * 0.61);
      const k = p.talk;
      ahead += k * (0.35 + 0.45 * Math.max(0, a));
      elbow += k * (0.55 + 0.6 * Math.max(0, a));
      rAhead += k * (0.35 + 0.55 * Math.max(0, b));
      rElbow += k * (0.55 + 0.6 * Math.max(0, b));
      rWide += k * 0.2 * b;
      nod += k * 0.07 * Math.sin(t * 6.1);
      roll += k * 0.02 * Math.sin(t * 2.7);
    }
    if (p.gesture !== "") {
      const long = LASTS[p.gesture];
      const u = Math.min(1, p.since / long);
      const k = u >= 1 ? 0 : Math.min(1, u * 5, (1 - u) * 5);
      const q = p.since;
      switch (p.gesture) {
        case "give":
          rAhead += k * (1.35 - rAhead);
          rElbow += k * (0.15 - rElbow);
          tip += k * 0.1;
          break;
        case "bend":
          tip += k * 0.75;
          rAhead += k * 0.9;
          break;
        case "reach":
          rAhead += k * (2.5 - rAhead);
          rElbow += k * (0.1 - rElbow);
          hop += k * 0.05;
          break;
        case "shake":
          shake = k * 0.45 * Math.sin(q * 13);
          break;
        case "nod":
          nod += k * 0.28 * Math.sin(q * 11);
          break;
        case "stamp":
          hop += k * 0.07 * Math.abs(Math.sin(q * 12));
          [ahead, elbow, rAhead, rElbow] = [0.1, 1.2 * k, 0.1, 1.2 * k];
          brow = 1;
          break;
        case "shrug":
          wide += k * 0.55;
          rWide += k * 0.55;
          elbow += k * 1.1;
          rElbow += k * 1.1;
          roll += k * 0.06;
          brow = -1;
          break;
        case "laugh":
          tip -= k * 0.16;
          hop += k * 0.035 * Math.abs(Math.sin(q * 15));
          nod -= k * 0.25;
          break;
        case "jump":
          hop += 0.42 * Math.max(0, Math.sin(Math.min(1, u * 1.15) * Math.PI));
          ahead += k * 2.4;
          rAhead += k * 2.4;
          wide += k * 0.4;
          rWide += k * 0.4;
          break;
        case "sad":
          tip += k * 0.2;
          nod += k * 0.4;
          brow = -1;
      }
    }
    if (p.asleep) nod = 0.12 + 0.05 * Math.sin(t * 1.1);
    const low = p.sit * (this.neck * 0.27);
    const s = p.size;
    if (p.lie > 0) {
      // On the back, the head to the left, the face to the ceiling.
      compose(this.root, 0, p.x, p.y + l.belly * 0.8, p.z, p.yaw, -Math.PI / 2 + 0.12, 0, s, s * (1 + 0.02 * Math.sin(t * 1.1)), s * (1 + 0.035 * Math.sin(t * 1.1))); // prettier-ignore
      hop = 0;
      tip = 0;
    } else compose(this.root, 0, p.x, p.y + hop - low, p.z, p.yaw, 0, 0, s);
    // From the hem up everything leans.
    const [sn, cs] = [Math.sin(tip), Math.cos(tip)];
    compose(this.part, 0, 0, 0, 0, 0, tip, roll, 1, squash, 1);
    this.set(P.body, this.root);
    const top = neck * squash;
    const [hx, hy, hz] = [-Math.sin(roll) * top, Math.cos(roll) * cs * top, sn * top];
    const wander = p.talk > 0 || p.asleep ? 0 : 0.12 * Math.sin(t * 0.37) * Math.sin(t * 0.21 + 1);
    compose(this.part, 0, hx, hy - 0.02, hz, p.look + shake + wander, tip * 0.3 + nod - p.up, roll * 0.5 + 0.03 * Math.sin(t * 0.53)); // prettier-ignore
    multiply(this.headAt, this.root, this.part);
    kit.set(this.slots[P.head]!, this.headAt);
    const blink = p.asleep || (t % 3.7 < 0.12 && !l.bronze) || (p.gesture === "laugh" && p.since < 1.7); // prettier-ignore
    const { r } = this;
    compose(this.part, 0, 0, r * 1.06, 0, 0, 0, 0, 1, blink ? 0.12 : 1, 1);
    this.set(P.eyes, this.headAt);
    compose(this.part, 0, 0, r * (1.36 + 0.05 * Math.max(0, -brow)) + (p.talk > 0 ? 0.012 * Math.sin(t * 3.3) : 0), 0, 0, 0, 0, 1, 1, 1); // prettier-ignore
    this.set(brow < 0 ? P.brows : P.brows, this.headAt);
    const laugh = p.gesture === "laugh" && p.since < 1.7;
    const open = laugh ? 1.1 : p.talk * Math.max(0.12, 0.55 + 0.6 * Math.sin(t * 13) * Math.sin(t * 7.7 + 1)); // prettier-ignore
    compose(this.part, 0, 0, r * 0.52, 0, 0, 0, 0, open > 0.02 ? 0.75 + 0.3 * open : 0.001, Math.max(0.001, open), open > 0.02 ? 1 : 0.001); // prettier-ignore
    this.set(P.mouth, this.headAt);
    const [ay, az] = [
      (cs - 1) * this.shoulder - Math.abs(roll) * 0.05 + (squash - 1) * 0.8,
      sn * this.shoulder,
    ]; // prettier-ignore
    const shift = -Math.sin(roll) * this.shoulder;
    // Both shoulders move with the body when it leans.
    const root = this.root[12]!;
    this.root[12] = root + this.root[0]! * shift;
    const rootZ = this.root[14]!;
    this.root[14] = rootZ + this.root[2]! * shift;
    this.reach(1, ahead - swing, wide, elbow + 0.3 * p.pace, ay, az, inward);
    this.reach(-1, rAhead + swing, rWide, rElbow + 0.3 * p.pace, ay, az, inward);
    this.root[12] = root;
    this.root[14] = rootZ;
    for (const [i, a] of [[P.footL, 0], [P.footR, Math.PI]] as const) {
      const f = Math.sin(p.stride + a);
      const u = Math.max(0, Math.cos(p.stride + a));
      const x = (i === P.footL ? 1 : -1) * Math.min(0.13, l.hemWide * 0.42);
      if (p.sit > 0.5) compose(this.part, 0, x, low, 0.3 + l.hemWide * 0.35, 0, 0); // prettier-ignore
      else compose(this.part, 0, x, u * 0.1 * p.pace - (p.lie > 0 ? 0 : hop * 0.6), f * 0.19 * p.pace, 0, u * 0.45 * p.pace); // prettier-ignore
      this.set(i, this.root);
    } // prettier-ignore
    for (const [name, slot] of this.held) {
      if (name === this.holds) kit.set(slot, this.hand);
      else kit.hide(slot);
    }
    for (const [name, slot] of this.worn) {
      if (name === this.wears) kit.set(slot, this.headAt);
      else kit.hide(slot);
    }
  }
}

function build(kit: Kit, who: string, l: Look, r: number, neck: number): Model[] {
  const bronze = l.bronze ? kit.material({ baseColor: [0.2, 0.33, 0.25], roughness: 0.55, metallic: 0.35 }) : null; // prettier-ignore
  const patina = l.bronze ? kit.material({ baseColor: [0.3, 0.44, 0.34], roughness: 0.6, metallic: 0.25 }) : null; // prettier-ignore
  const glowing = who === "light";
  const cloth = (hex: number, more = {}): MaterialId => bronze ?? (glowing ? kit.glow(hex, 0.55) : kit.of("cloth", hex, more)); // prettier-ignore
  const skin = patina ?? (glowing ? kit.glow(l.skin, 0.75) : kit.of("skin", l.skin, { roughness: 0.95 })); // prettier-ignore
  const rosy = patina ?? (glowing ? kit.glow(0xffd890, 0.8) : kit.plain(blush(l.skin), 0.6));
  const dark = bronze ?? kit.plain(0x1a1210, 0.22);
  const trim = bronze ?? (glowing ? kit.glow(l.trim, 0.5) : kit.of("cloth", l.trim));
  const gold = bronze ?? kit.brass(l.trim === 0xffffff ? 0xffffff : 0xe0b050);
  const body = new Model();
  const h = l.hem;
  const at = (k: number): number => h + (neck - h) * k;
  const { belly: b, chest: c, hemWide: w } = l;
  const coat = cloth(l.coat);
  body.turned(coat, 0, 0, 0, [[h + 0.05, 0.03], [h, w * 0.86], [h, w], [h + 0.03, w * 1.015], [at(0.2), w * 0.45 + b * 0.56], [at(0.42), b * 1.02], [at(0.62), b * 0.42 + c * 0.6], [at(0.82), c], [at(0.93), c * 0.74], [at(1), 0.075], [at(1.03), 0.06]], 22); // prettier-ignore
  body.turned(trim, 0, 0, 0, [[h - 0.005, w * 0.9], [h - 0.005, w * 1.02], [h + 0.045, w * 1.02], [h + 0.05, w * 0.95]], 22); // prettier-ignore
  const front = (k: number): number => {
    const rings = [[0, w], [0.2, w * 0.45 + b * 0.56], [0.42, b * 1.02], [0.62, b * 0.42 + c * 0.6], [0.82, c], [0.93, c * 0.74], [1, 0.075]] as const; // prettier-ignore
    for (let i = 1; i < rings.length; i++) if (k <= rings[i]![0]) return rings[i - 1]![1] + ((rings[i]![1] - rings[i - 1]![1]) * (k - rings[i - 1]![0])) / (rings[i]![0] - rings[i - 1]![0]); // prettier-ignore
    return 0.07;
  };
  if (l.buttons) for (let i = 0; i < 4; i++) for (let s = 0; s < l.buttons; s++) body.ball(gold, l.buttons === 1 ? 0 : (s - 0.5) * 0.15, at(0.3 + i * 0.16), front(0.3 + i * 0.16) * 0.985, 0.021, [1, 1, 0.6], 8); // prettier-ignore
  const band = (m: MaterialId, k0: number, k1: number, more: number): void => {
    body.turned(m, 0, 0, 0, [[at(k0), front(k0) - 0.01], [at(k0), front(k0) + more], [at(k1), front(k1) + more], [at(k1), front(k1) - 0.01]], 22); // prettier-ignore
  };
  /** A patch of cloth that lies on the front of the coat. */
  const patch = (m: MaterialId, k0: number, k1: number, a0: number, a1: number, off: number): void => {
    body.sheet(m, Array.from({ length: 7 }, (__, i) => {
      const k = k0 + ((k1 - k0) * i) / 6;
      const a = a0 + ((a1 - a0) * i) / 6;
      return Array.from({ length: 9 }, (_, j): V3 => {
        const t = (j / 8 - 0.5) * 2 * a;
        return [Math.sin(t) * (front(k) + off), at(k), Math.cos(t) * (front(k) + off)];
      });
    }));
  }; // prettier-ignore
  if (l.apron) {
    patch(cloth(l.apron), 0.06, 0.78, 1.05, 0.5, 0.013);
    band(cloth(l.apron), 0.45, 0.5, 0.016);
  }
  if (l.collar) {
    body.turned(cloth(l.collar), 0, 0, 0, [[at(0.9), c * 0.82 + 0.012], [at(0.955), c * 0.5 + 0.03], [at(1.03), 0.085], [at(1.03), 0.06]], 18); // prettier-ignore
    if (l.tie) patch(cloth(l.collar), 0.6, 0.93, 0.06, 0.5, 0.01);
  }
  if (l.tie) {
    const m = cloth(l.tie);
    if (who === "nil" || who === "jonty" || who === "edgar")
      for (const s of [-1, 1]) body.ball(m, s * 0.045, at(0.985), c * 0.32 + 0.05, 0.042, [1.2, 0.8, 0.6], 9); // prettier-ignore
    else patch(m, 0.45, 0.95, 0.13, 0.12, 0.02);
  }
  if (l.scarf) {
    const m = cloth(l.scarf);
    body.turned(m, 0, 0, 0, [[at(0.91), 0.1], [at(0.92), c * 0.78 + 0.03], [at(0.98), c * 0.62 + 0.06], [at(1.05), 0.13], [at(1.05), 0.08]], 18); // prettier-ignore
    body.sheet(m, Array.from({ length: 5 }, (_, i): V3[] => {
      const k = 0.95 - i * 0.1;
      return [0.06, 0.16].map((x): V3 => [x + i * 0.008, at(k), Math.sqrt(Math.max(0.001, front(k) ** 2 - x * x)) + 0.028]);
    })); // prettier-ignore
  }
  if (l.cape) {
    const m = cloth(l.cape);
    body.sheet(m, Array.from({ length: 7 }, (__, i) => {
      const k = i / 6;
      const y = at(0.97) - k * (at(0.97) - Math.max(0.1, h - 0.3));
      return Array.from({ length: 15 }, (_, j): V3 => {
        const a = Math.PI + (j / 14 - 0.5) * (2.7 + 0.5 * k);
        const q = c * 0.78 + 0.05 + k * 0.2 + 0.025 * k * Math.sin(j * 2.3);
        return [Math.sin(a) * q, y, Math.cos(a) * q];
      });
    })); // prettier-ignore
  }

  const head = new Model();
  if (who === "idea") {
    head.ball(kit.glass(0xfff4d0, 0.34), 0, r * 1.12, 0, r * 1.06, [1, 1.08, 1], 22);
    head.turned(kit.brass(), 0, -0.02, 0, [[0, 0.02], [0, 0.1], [0.03, 0.115], [0.06, 0.1], [0.09, 0.115], [0.12, 0.09]], 16); // prettier-ignore
  } else head.ball(skin, 0, r * 0.98, 0, r, [1, 1.03, 0.97], 24);
  head.ball(rosy, 0, r * 0.86, r * 0.99, r * 0.185, [1, 0.9, 1], 10);
  if (!l.bronze && who !== "idea") for (const s of [-1, 1]) head.ball(rosy, s * r * 0.6, r * 0.7, r * 0.72, r * 0.18, [1, 0.72, 0.42], 9); // prettier-ignore
  if (who !== "idea") for (const s of [-1, 1]) head.ball(skin, s * r * 0.99, r * 0.95, 0, r * 0.2, [0.55, 1, 0.8], 8); // prettier-ignore
  head.pipe(l.bronze ? bronze! : kit.plain(0x7a3428, 0.7), [[-r * 0.24, r * 0.56, r * 0.86], [-r * 0.1, r * 0.49, r * 0.905], [r * 0.1, r * 0.49, r * 0.905], [r * 0.24, r * 0.56, r * 0.86]], 0.0085, 5); // prettier-ignore
  const hair = cloth(l.hair);
  hairOn(head, hair, l, r);
  if (l.glasses) {
    const m = kit.brass(l.glasses, 0.4);
    for (const s of [-1, 1]) head.ring(m, s * r * 0.37, r * 1.05, r * 0.99, r * 0.27, 0.008, 18);
    head.pipe(m, [[-r * 0.1, r * 1.08, r * 1.02], [r * 0.1, r * 1.08, r * 1.02]], 0.007, 5); // prettier-ignore
  }
  hatOn(kit, head, l, r, bronze);

  const eyes = new Model();
  const [ex, ez] = [r * 0.36, r * 0.9];
  for (const s of [-1, 1]) {
    eyes.ball(dark, s * ex, 0, ez, r * 0.105, [1, 1.45, 0.55], 10);
    if (!l.bronze) eyes.ball(kit.plain(0xffffff, 0.3), s * ex + r * 0.035, r * 0.06, ez + r * 0.05, r * 0.032, [1, 1, 0.5], 6); // prettier-ignore
  }
  const brows = new Model();
  const browed = l.hairs === "none" && l.hair === 0 ? kit.brass() : l.bronze ? bronze! : kit.plain(shaded(l.hair), 0.9); // prettier-ignore
  const thick = who === "halt" || who === "founder" || who === "grote" || who === "heavy" ? 0.022 : 0.012; // prettier-ignore
  for (const s of [-1, 1]) brows.pipe(browed, [[s * r * 0.2, 0, r * 0.95], [s * r * 0.38, r * 0.05, r * 0.92], [s * r * 0.54, 0, r * 0.84]], thick, 6); // prettier-ignore
  const mouth = new Model();
  mouth.ball(kit.plain(0x5a1a18, 0.5), 0, 0, r * 0.85, r * 0.19, [1, 0.8, 0.45], 12);
  mouth.ball(kit.plain(0xc8605a, 0.5), 0, -r * 0.07, r * 0.89, r * 0.1, [1, 0.5, 0.4], 9);

  const fat = who === "grote" || who === "heavy" ? 1.35 : 1;
  const up = new Model();
  up.turned(coat, 0, 0, 0, [[-UPPER - 0.03, 0.02], [-UPPER - 0.02, 0.066 * fat], [-0.1, 0.072 * fat], [0.0, 0.07 * fat], [0.05, 0.045], [0.065, 0.005]], 12); // prettier-ignore
  const low = new Model();
  low.turned(coat, 0, 0, 0, [[-LOWER + 0.04, 0.02], [-LOWER + 0.04, 0.078 * fat], [-0.08, 0.066 * fat], [0.02, 0.066 * fat], [0.06, 0.02]], 12); // prettier-ignore
  low.turned(trim, 0, 0, 0, [[-LOWER + 0.03, 0.05], [-LOWER + 0.03, 0.082 * fat], [-LOWER + 0.075, 0.08 * fat], [-LOWER + 0.075, 0.05]], 12); // prettier-ignore
  if (who === "pell") low.turned(cloth(0x2a2a30), 0, 0, 0, [[-LOWER + 0.06, 0.05], [-LOWER + 0.06, 0.084], [0.03, 0.075], [0.03, 0.05]], 12); // prettier-ignore
  low.ball(skin, 0, -LOWER - 0.012, 0, 0.062 * fat, [0.85, 1.05, 1], 10);
  low.ball(skin, 0.035 * fat, -LOWER + 0.01, 0.045, 0.026 * fat, [1, 1.3, 1], 7);
  const foot = new Model();
  const legs = cloth(l.legs);
  foot.turned(legs, 0, 0, 0, [[0.06, 0.02], [0.06, 0.07 * fat], [h * 0.6, 0.078 * fat], [h + 0.16, 0.09 * fat], [h + 0.18, 0.01]], 11); // prettier-ignore
  const shoe = bronze ?? (glowing ? kit.glow(l.shoes, 0.6) : kit.plain(l.shoes, 0.42));
  foot.ball(shoe, 0, 0.062, 0.055, 0.095 * fat, [0.88, 0.72, 1.5], 12);
  return [body, head, eyes, brows, mouth, up, low, up, low, foot, foot];
}
function hairOn(m: Model, hair: MaterialId, l: Look, r: number): void {
  if (l.hairs !== "none") {
    // A cap of hair that leaves the face free.
    m.ball(hair, 0, r * 1.14, -r * 0.16, r * 1.035, [1.03, 0.97, 0.97], 20);
  }
  switch (l.hairs) {
    case "bun":
      m.ball(hair, 0, r * 1.95, -r * 0.62, r * 0.46, [1, 0.95, 1], 14);
      for (const s of [-1, 1]) m.ball(hair, s * r * 0.55, r * 1.62, r * 0.5, r * 0.42, [1.2, 0.62, 0.9], 12); // prettier-ignore
      break;
    case "plaits":
      for (const s of [-1, 1]) {
        for (let i = 0; i < 5; i++) m.ball(hair, s * (r * 1.02 + i * 0.02), r * 0.92 - i * 0.075, -0.01, 0.05 - i * 0.004, [1, 1.05, 1], 9); // prettier-ignore
        m.ball(hair, s * r * 0.5, r * 1.6, r * 0.52, r * 0.42, [1.2, 0.62, 0.9], 12);
      }
      break;
    case "long":
      m.turned(hair, 0, 0, -r * 0.3, [[-0.2, 0.05], [-0.18, r * 0.7], [r * 0.8, r * 0.98], [r * 1.2, r * 0.9]], 16); // prettier-ignore
      break;
    case "wild":
      for (let i = 0; i < 17; i++) {
        const a = Math.PI + ((i % 9) / 8 - 0.5) * 4.4;
        const y = i < 9 ? 1.15 : 1.62;
        m.ball(hair, Math.sin(a) * r * (i < 9 ? 1 : 0.68), r * y, Math.cos(a) * r * (i < 9 ? 0.95 : 0.65), r * (0.3 + 0.07 * (i % 3)), [1, 1, 1], 8); // prettier-ignore
      }
      break;
    case "curls":
      for (let i = 0; i < 22; i++) {
        const a = Math.PI + ((i % 11) / 10 - 0.5) * 4.7;
        const y = i < 11 ? 1.0 : 1.5;
        m.ball(hair, Math.sin(a) * r * (i < 11 ? 0.99 : 0.75), r * y, Math.cos(a) * r * (i < 11 ? 0.93 : 0.72), r * 0.25, [1, 1, 1], 9); // prettier-ignore
      }
      break;
    case "side":
      for (const s of [-1, 1]) m.ball(hair, s * r * 0.95, r * 0.95, -r * 0.1, r * 0.3, [0.5, 1.15, 0.9], 10); // prettier-ignore
      m.ball(hair, r * 0.2, r * 1.72, r * 0.42, r * 0.5, [1.25, 0.5, 0.85], 12);
      break;
    case "tower":
      for (let i = 0; i < 4; i++) m.ball(hair, Math.sin(i * 2) * 0.02, r * (1.7 + i * 0.36), -r * 0.12, r * (0.88 - i * 0.14), [1, 0.66, 1], 16); // prettier-ignore
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.ball(hair, s * r * 1.0, r * (0.9 - i * 0.3), -r * 0.1, r * 0.2, [1, 1, 1], 8); // prettier-ignore
      break;
    case "tuft":
      for (const [x, y, z, k] of [[0.1, 1.95, 0.25, 0.3], [-0.2, 1.88, 0.35, 0.28], [0.35, 1.8, 0.35, 0.26], [0, 1.6, 0.72, 0.28], [-0.4, 1.62, 0.6, 0.26], [0.45, 1.55, 0.6, 0.24]] as const) m.ball(hair, x * r, y * r, z * r, k * r, [1.2, 0.9, 1], 9); // prettier-ignore
      break;
    case "short":
      for (const s of [-1, 1]) m.ball(hair, s * r * 0.92, r * 1.05, r * 0.12, r * 0.24, [0.5, 1.2, 0.9], 9); // prettier-ignore
  }
  if (l.beard === "full" || l.beard === "long") {
    const long = l.beard === "long" ? 1.7 : 1;
    m.ball(
      hair,
      0,
      r * (0.42 - 0.22 * (long - 1)),
      r * 0.44,
      r * 0.72,
      [1.06, 0.82 * long, 0.72],
      16,
    );
    for (const s of [-1, 1]) m.ball(hair, s * r * 0.8, r * 0.7, r * 0.2, r * 0.34, [0.6, 1.2, 0.9], 10); // prettier-ignore
    m.ball(hair, 0, r * 0.68, r * 0.96, r * 0.2, [1.9, 0.5, 0.6], 10);
  }
  if (l.beard === "stubble") m.ball(hair, 0, r * 0.36, r * 0.3, r * 0.68, [1.05, 0.62, 0.86], 14);
  if (l.moustache) {
    const w = l.moustache === "small" ? 0.26 : 0.62;
    for (const s of [-1, 1]) {
      const path: V3[] = [[s * r * 0.04, r * 0.72, r * 1.02], [s * r * w * 0.6, r * 0.68, r * 1.0], [s * r * w, r * (l.moustache === "wide" ? 0.56 : 0.7), r * 0.86]]; // prettier-ignore
      if (l.moustache === "curled") path.push([s * r * 0.8, r * 0.86, r * 0.84], [s * r * 0.7, r * 0.98, r * 0.88]); // prettier-ignore
      m.pipe(
        hair,
        path,
        l.moustache === "wide" ? 0.034 : l.moustache === "small" ? 0.013 : 0.02,
        7,
      );
    }
  }
}
function hatOn(kit: Kit, m: Model, l: Look, r: number, bronze: MaterialId | null): void {
  if (l.hat === "none") return;
  const felt = bronze ?? (l.hat === "night" && l.hatTint === 0xfff0c0 ? kit.glow(l.hatTint, 0.55) : kit.of("cloth", l.hatTint)); // prettier-ignore
  const trim = kit.of("cloth", l.trim);
  const y = r * 1.62;
  const turn = (rings: (readonly [number, number])[], dy = 0, material = felt): void => void m.turned(material, 0, y + dy, -r * 0.08, rings, 24); // prettier-ignore
  switch (l.hat) {
    case "cap": {
      turn([[-0.06, r * 0.9], [-0.06, r * 0.98], [0.035, r * 1.0], [0.09, r * 1.16], [0.125, r * 1.1], [0.14, 0.01]]); // prettier-ignore
      turn([[-0.045, r * 0.99], [-0.045, r * 1.015], [0.02, r * 1.02], [0.02, r * 0.98]], 0, trim); // prettier-ignore
      const rows: V3[][] = [0, 1, 2].map((i) => Array.from({ length: 11 }, (_, j): V3 => {
        const a = (j / 10 - 0.5) * 2.3;
        const k = r * 0.95 + (i / 2) * r * 0.42 * Math.cos(a * 1.1);
        return [Math.sin(a) * k, y - 0.05 - (i / 2) * 0.035, Math.cos(a) * k - r * 0.08];
      })); // prettier-ignore
      m.sheet(kit.plain(0x17151a, 0.3), rows);
      m.ball(kit.brass(), 0, y + 0.03, r * 0.96, 0.034, [1, 1.1, 0.5], 9);
      break;
    }
    case "bowler":
      turn([[-0.02, r * 0.9], [-0.005, r * 1.42], [0.02, r * 1.44], [0.015, r * 1.0], [0.12, r * 0.98], [0.2, r * 0.62], [0.225, 0.01]]); // prettier-ignore
      turn([[0.01, r * 0.99], [0.01, r * 1.03], [0.06, r * 1.02], [0.06, r * 0.98]], 0, trim); // prettier-ignore
      break;
    case "brim":
    case "lady":
      turn([[-0.03, r * 0.9], [-0.04, r * 1.4], [-0.02, r * 1.42], [0.01, r * 0.98], [0.09, r * 0.9], [0.12, r * 0.7], [0.12, 0.01]]); // prettier-ignore
      turn([[0.0, r * 0.97], [0.0, r * 1.02], [0.045, r * 0.97], [0.045, r * 0.92]], 0, trim); // prettier-ignore
      break;
    case "feather": {
      turn([[-0.03, r * 0.9], [-0.05, r * 1.35], [-0.03, r * 1.37], [0.01, r * 0.9], [0.1, r * 0.8], [0.12, 0.01]]); // prettier-ignore
      turn(
        [
          [0.0, r * 0.9],
          [0.0, r * 0.96],
          [0.045, r * 0.9],
          [0.045, r * 0.86],
        ],
        0,
        trim,
      );
      const rows: V3[][] = Array.from({ length: 9 }, (_, i): V3[] => {
        const t = i / 8;
        const wide = 0.055 * Math.sin(Math.min(1, t * 1.15 + 0.08) * Math.PI);
        const [fx, fy, fz] = [r * 0.8 + t * 0.06, y + 0.02 + t * 0.34 - t * t * 0.08, 0.05 - t * t * 0.3]; // prettier-ignore
        return [[fx - wide * 0.3, fy, fz - wide], [fx, fy, fz], [fx + wide * 0.3, fy, fz + wide]];
      }); // prettier-ignore
      m.sheet(kit.of("cloth", 0xf0c040), rows);
      break;
    }
    case "fur": {
      turn([[-0.1, r * 1.0], [-0.08, r * 1.16], [0.02, r * 1.2], [0.06, r * 1.0], [0.17, r * 0.8], [0.22, 0.01]], 0, kit.of("cloth", 0x9a6a3e)); // prettier-ignore
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.2832;
        m.ball(felt, Math.sin(a) * r * 1.08, y - 0.03, Math.cos(a) * r * 1.08 - r * 0.08, 0.075, [1, 0.95, 1], 8); // prettier-ignore
      }
      for (const s of [-1, 1]) m.ball(felt, s * r * 1.08, r * 0.95, -0.02, r * 0.36, [0.6, 1.5, 0.9], 10); // prettier-ignore
      break;
    }
    case "pot":
      m.turned(kit.brass(0xb8c0c8, 0.3), 0, y - 0.03, 0, [[-0.03, r * 0.96], [-0.03, r * 1.06], [0, r * 1.0], [0.2, r * 1.02], [0.215, r * 0.95], [0.215, 0.01]], 24); // prettier-ignore
      m.pipe(kit.plain(0x3a2a20, 0.5), [[r, y + 0.1, 0], [r + 0.16, y + 0.12, 0], [r + 0.34, y + 0.1, 0]], 0.02, 8); // prettier-ignore
      break;
    case "boater":
      turn([[-0.02, r * 0.9], [-0.02, r * 1.5], [0.005, r * 1.5], [0.005, r * 1.0], [0.12, r * 1.0], [0.12, 0.01]], 0, kit.of("cloth", l.hatTint, { tiling: 3 })); // prettier-ignore
      turn([[0.02, r], [0.02, r * 1.03], [0.075, r * 1.03], [0.075, r]], 0, kit.of("cloth", 0x2f5d8c)); // prettier-ignore
      break;
    case "page":
      m.turned(felt, r * 0.2, y + 0.05, 0, [[-0.02, r * 0.5], [-0.02, r * 0.62], [0.13, r * 0.6], [0.14, 0.01]], 18); // prettier-ignore
      m.turned(kit.brass(), r * 0.2, y + 0.05, 0, [[0.0, r * 0.6], [0.0, r * 0.65], [0.03, r * 0.65], [0.03, r * 0.6]], 18); // prettier-ignore
      break;
    case "goggles":
      turn([
        [-0.04, r * 0.98],
        [-0.04, r * 1.05],
        [0.02, r * 1.03],
        [0.02, r * 0.95],
      ]);
      for (const s of [-1, 1]) {
        m.disc(kit.brass(), s * r * 0.4, y + 0.0, r * 0.86, r * 0.34, 0.07, 18);
        m.disc(kit.plain(0x8fd0d8, 0.08), s * r * 0.4, y + 0.0, r * 0.9, r * 0.25, 0.05, 16);
      }
      break;
    case "tall":
      turn([[-0.01, r * 0.9], [-0.01, r * 1.4], [0.01, r * 1.4], [0.02, r * 0.95], [0.3, r * 1.0], [0.31, 0.01]]); // prettier-ignore
      break;
    case "night": {
      turn([[-0.07, r * 0.98], [-0.07, r * 1.1], [0.0, r * 1.1], [0.0, r * 0.95]], 0, l.hatTint === 0xfff0c0 ? kit.glow(0xffffff, 0.6) : trim); // prettier-ignore
      m.pipe(
        felt,
        [
          [0, y + 0.02, -0.02],
          [0, y + 0.12, -0.03],
        ],
        r * 0.86,
        16,
      );
      m.pipe(felt, [[0, y + 0.1, -0.03], [r * 0.5, y + 0.2, -0.05], [r * 1.2, y + 0.1, -0.05], [r * 1.5, y - 0.06, -0.03]], r * 0.34, 10); // prettier-ignore
      m.ball(l.hatTint === 0xfff0c0 ? kit.glow(0xffffff, 0.9) : trim, r * 1.55, y - 0.12, -0.03, 0.065, [1, 1, 1], 10); // prettier-ignore
      break;
    }
    case "beret":
      m.ball(felt, r * 0.2, y + 0.06, -r * 0.1, r * 1.1, [1.1, 0.4, 1.05], 18);
  }
}
const mixed = (hex: number, r: number, g: number, b: number): number => (Math.min(255, Math.round(((hex >> 16) & 255) * r)) << 16) | (Math.min(255, Math.round(((hex >> 8) & 255) * g)) << 8) | Math.min(255, Math.round((hex & 255) * b)); // prettier-ignore
const blush = (hex: number): number => mixed(hex, 1.04, 0.84, 0.82);
const shaded = (hex: number): number => mixed(hex, 0.75, 0.75, 0.75);
