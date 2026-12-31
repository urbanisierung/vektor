/** One scene on screen: it is built from its place, lit, and kept moving. Another one takes its room. */
import { addLight, type Engine, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import { breathe, inTurn } from "@vektor/shell";
import type { Place, Spot3 } from "../core/places";
import { Kit, Model, rgb } from "./kit";

export interface Now {
  dt: number;
  time: number;
  fact(name: string): boolean;
  /** Seconds since something was shown, far away if it never was. */
  since(fx: string): number;
}
export interface Light {
  at: readonly [number, number, number];
  hex: number;
  power: number;
  range: number;
  /** For a spot: where it points. */
  to?: readonly [number, number, number];
  wide?: number;
  shadow?: boolean;
  /** Only things, not the air. */
  dry?: boolean;
}
export interface Air {
  sun: readonly [number, number, number];
  sunHex: number;
  sunPower: number;
  sky: number;
  ambient: number;
  ambientPower: number;
  fog: number;
  fogDensity: number;
  night: number;
  exposure: number;
  clouds: number;
}
const AIR: Air = { sun: [-0.4, 0.8, 0.45], sunHex: 0xbfd0ff, sunPower: 0.2, sky: 0, ambient: 0x8090b0, ambientPower: 0.25, fog: 0x101624, fogDensity: 0, night: 1, exposure: 1, clouds: 0.2 }; // prettier-ignore

interface Puff {
  slot: number;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}
/** What a scene's builder works with. */
export class Set {
  /** Everything that stands still and is always there. */
  readonly m = new Model();
  readonly parts: { slot: number; when: (now: Now) => boolean; x: number; y: number; z: number }[] =
    []; // prettier-ignore
  readonly ticks: ((now: Now) => void)[] = [];
  /** Things that move: where the hand has to go. */
  readonly moved = new Map<string, readonly [number, number, number]>();
  constructor(
    readonly kit: Kit,
    readonly engine: Engine,
    readonly place: Place,
  ) {}
  at(id: string): Spot3 {
    const spot = this.place.things[id];
    if (!spot) throw new Error(`${id} has no place`);
    return spot;
  }
  /** Where something is on a wall, also in the scene that looks the same but has no such thing. */
  at2(id: string, x: number, y: number): readonly [number, number] {
    const spot = this.place.things[id];
    return spot ? [spot[0], spot[1]] : [x, y];
  }
  /** Something that is only there while a condition holds. Its zero is x, y, z. */
  part(model: Model, x: number, y: number, z: number, when: (now: Now) => boolean): number {
    const slot = this.kit.mover(model);
    this.parts.push({ slot, when, x, y, z });
    return slot;
  }
  tick(run: (now: Now) => void): void {
    this.ticks.push(run);
  }
  private readonly puffs: Puff[] = [];
  private next = 0;
  /** Steam and snow dust: round white puffs that grow, rise and are gone, like in a picture book. `amount` is a number, or a chance below one. */
  puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, amount = 1): void {
    for (let n = amount; n > 0; n--) {
      if (n < 1 && Math.random() > n) return;
      const p = this.puffs[this.next++ % Math.max(1, this.puffs.length)];
      if (!p) return;
      p.age = 0;
      p.life = 0.9 + Math.random() * 0.9;
      p.x = x + (Math.random() - 0.5) * 0.12;
      p.y = y;
      p.z = z + (Math.random() - 0.5) * 0.12;
      p.vx = vx + (Math.random() - 0.5) * 0.3;
      p.vy = vy * (0.8 + Math.random() * 0.4);
      p.vz = vz + (Math.random() - 0.5) * 0.3;
    }
  }
  steam(): void {
    const look = this.kit.material({ baseColor: [0.86, 0.88, 0.92], roughness: 1, opacity: 0.5 });
    for (let i = 0; i < 34; i++) this.puffs.push({ slot: this.kit.mover(new Model().ball(look, 0, 0, 0, 0.17, [1, 1, 1], 9), false), age: 9, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }); // prettier-ignore
    this.tick(({ dt }) => {
      for (const p of this.puffs) {
        p.age += dt;
        const t = p.age / p.life;
        if (t >= 1) {
          this.kit.hide(p.slot);
          continue;
        }
        const drag = Math.exp(-dt * 1.4);
        p.vx *= drag;
        p.vy *= drag;
        p.vz *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        this.kit.put(
          p.slot,
          p.x,
          p.y,
          p.z,
          0,
          0,
          0,
          Math.sin(Math.min(1, 0.12 + t) ** 0.7 * Math.PI) * (0.6 + t),
        );
      }
    });
  }
  air(more: Partial<Air>): void {
    const a = { ...AIR, ...more };
    const { environment: e } = this.engine;
    const n = Math.hypot(...a.sun);
    e.sun = { direction: [a.sun[0] / n, a.sun[1] / n, a.sun[2] / n], color: rgb(a.sunHex, a.sunPower) }; // prettier-ignore
    e.sky = a.sky;
    e.ambient = rgb(a.ambient, a.ambientPower);
    e.fogColor = rgb(a.fog);
    e.fogDensity = a.fogDensity;
    e.night = a.night;
    e.lamps = 1;
    e.exposure = a.exposure;
    e.clouds = a.clouds;
  }
  /** Returns a function that says how bright it is, as a share. */
  light(l: Light): (share: number) => void {
    const { lights } = this.engine;
    const d = l.to ? [l.to[0] - l.at[0], l.to[1] - l.at[1], l.to[2] - l.at[2]] : [0, -1, 0];
    const n = Math.hypot(d[0]!, d[1]!, d[2]!);
    const color = rgb(l.hex, l.power);
    const at = addLight(lights, {
      kind: l.to ? LightKind.spot : LightKind.point,
      position: [...l.at],
      direction: [d[0]! / n, d[1]! / n, d[2]! / n],
      color: [...color],
      range: l.range,
      ...(l.to && { inner: (l.wide ?? 0.6) * 0.55, outer: l.wide ?? 0.6 }),
      castsShadow: l.shadow ?? false,
      noAir: l.dry ?? false,
    }) * LIGHT_FLOATS; // prettier-ignore
    return (share) => {
      for (let i = 0; i < 3; i++) lights.data[at + 4 + i] = color[i]! * share;
    };
  }
}
export type Build = (s: Set) => void | Promise<void>;

export class Stage {
  now: Set | null = null;
  constructor(
    readonly kit: Kit,
    readonly engine: Engine,
  ) {}
  async show(
    scene: string,
    place: Place,
    build: Build,
    more?: (s: Set) => void | Promise<void>,
  ): Promise<void> {
    this.kit.clear(scene);
    this.engine.lights.count = 0;
    const s = new Set(this.kit, this.engine, place);
    s.air({});
    await build(s);
    s.steam();
    await breathe();
    await inTurn(() => this.kit.place(s.m));
    await more?.(s);
    this.now = s;
    this.engine.lens.cut = true;
  }
  update(now: Now): void {
    if (!this.now) return;
    const { kit } = this;
    for (const p of this.now.parts) {
      if (p.when(now)) kit.put(p.slot, p.x, p.y, p.z);
      else kit.hide(p.slot);
    }
    for (const t of this.now.ticks) t(now);
  }
}
