/**
 * Physics beside the engine: things that fall, stack, hang together and are pushed. Rapier does the work, in
 * WebAssembly; `World.matrices` goes into the engine's `Transforms` as it is. The other side is crates/physics/src/lib.rs.
 */
export type Vec3 = ArrayLike<number>;
/** x, y, z, w; the same as in the engine's `compose`. */
export type Quat = ArrayLike<number>;

/** Sizes are half sizes, all around `at`. What is round stands upright, along y. */
export type Shape = (
  | { readonly box: Vec3; /** Radius of its edges, within the size. */ readonly round?: number }
  | { readonly ball: number }
  /** `half`: from the middle to where the round ends begin. */
  | { readonly capsule: { readonly half: number; readonly radius: number } }
  | { readonly cylinder: { readonly half: number; readonly radius: number } }
  /** The smallest shape without dents around these points, xyz after xyz. */
  | { readonly hull: ArrayLike<number> }
  /** Triangles, only for what is fixed: it is hollow. */
  | { readonly mesh: { readonly points: ArrayLike<number>; readonly indices: ArrayLike<number> } }
) & {
  /** In the space of the body. */
  readonly at?: Vec3;
  readonly turn?: Quat;
};

export interface BodyOptions {
  /** One shape, or several that hold together. */
  readonly shape: Shape | readonly Shape[];
  /**
   * `loose` (default) falls and is pushed. `fixed` never moves. `moved` goes where `go`, `place` and `walk` send it, and
   * pushes what is in its way: lifts, trains, whoever is played.
   */
  readonly kind?: "loose" | "fixed" | "moved";
  readonly at?: Vec3;
  readonly turn?: Quat;
  /** Mass per volume. Default 1: only the difference between things matters. */
  readonly density?: number;
  /** 0 ice, 1 rubber. Default 0.6. */
  readonly friction?: number;
  /** 0 (default) stays where it lands, 1 comes back up. */
  readonly bounce?: number;
  /** How fast it loses speed by itself, 1/s. Defaults 0 and 0.05. */
  readonly drag?: number;
  readonly spinDrag?: number;
  /** For small quick things: looks ahead, so that it cannot fly through a wall. Costs a little. */
  readonly fast?: boolean;
}

/** Number of a body: its row in `World.matrices`. Free again after `remove`. */
export type Body = number;

export interface Tie {
  /**
   * `weld` holds them as they stand. `ball` turns every way (a shoulder), `hinge` about `axis` (a door), `slider` moves
   * along `axis` (a drawer). `rope`: at most `length` apart. `spring`: wants to be `length` long.
   */
  readonly kind: "weld" | "ball" | "hinge" | "slider" | "rope" | "spring";
  readonly a: Body;
  readonly b: Body;
  /** Where it holds on, in the space of each body. Default: their middles. */
  readonly onA?: Vec3;
  readonly onB?: Vec3;
  /** In the space of both. Default: up. */
  readonly axis?: Vec3;
  /** From, to. Radians for `ball` and `hinge`, units for `slider`. Default: free. */
  readonly limits?: readonly [number, number];
  readonly length?: number;
  readonly stiffness?: number;
  readonly damping?: number;
}

/** The answer of `ray` and `sweep`; one object, written anew by each. */
export interface Seen {
  body: Body;
  distance: number;
  /** Of the surface that was met. */
  readonly normal: Float32Array;
}

export interface WorldOptions {
  /** Default `[0, -9.81, 0]`. */
  readonly gravity?: Vec3;
  /** Seconds of one step. Default 1/60. */
  readonly step?: number;
  /** Units to a metre, when a unit is none: 10 for ten centimetres. Default 1. */
  readonly unit?: number;
  /** Most bodies at a time, fixed ones too. Default 256. */
  readonly capacity?: number;
}

/** Most hits that are kept between two calls of `hits`. */
export const MAX_HITS = 64;
/** After a pause at most this many steps are made up for: a slow computer runs slower, it does not choke. */
const CATCH_UP = 4;
const KINDS = { loose: 0, fixed: 1, moved: 2 } as const;
const TIES = { weld: 0, ball: 1, hinge: 2, slider: 3, rope: 4, spring: 5 } as const;
const ORIGIN = [0, 0, 0];
const UPRIGHT = [0, 0, 0, 1];
const UP = [0, 1, 0];

interface Exports {
  memory: WebAssembly.Memory;
  create(x: number, y: number, z: number, step: number, unit: number, capacity: number): void;
  numbers(n: number): number;
  matrices(): number;
  shape(kind: number, points: number, corners: number): number;
  add(
    kind: number,
    density: number,
    friction: number,
    bounce: number,
    drag: number,
    spinDrag: number,
    fast: number,
  ): number;
  remove(i: number): void;
  place(i: number): void;
  go(i: number): void;
  hold(i: number, speed: number): void;
  release(i: number): void;
  look(i: number): number;
  asleep(i: number): number;
  mass(i: number): number;
  set_velocity(i: number, x: number, y: number, z: number, a: number, b: number, c: number): void;
  push(i: number, x: number, y: number, z: number, px: number, py: number, pz: number): void;
  tie(kind: number, a: number, b: number): number;
  untie(i: number): void;
  ray(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    far: number,
    but: number,
  ): number;
  sweep(i: number, x: number, y: number, z: number, far: number): number;
  walk(i: number, x: number, y: number, z: number, step: number): number;
  step(): void;
  view(part: number): void;
  hits(): number;
}

/** The compiled library. Make as many worlds of it as you like; each has its own memory. */
export class Physics {
  constructor(private readonly module: WebAssembly.Module) {}
  async world(options: WorldOptions = {}): Promise<World> {
    const { exports } = await WebAssembly.instantiate(this.module);
    return new World(exports as unknown as Exports, options);
  }
}

/** `source`: a `fetch` of `physics.wasm`, or its bytes. */
export async function loadPhysics(
  source: Response | Promise<Response> | BufferSource,
): Promise<Physics> {
  return new Physics(
    source instanceof ArrayBuffer || ArrayBuffer.isView(source)
      ? await WebAssembly.compile(source as BufferSource)
      : await WebAssembly.compileStreaming(source),
  );
}

export class World {
  readonly capacity: number;
  /** Seconds of one step. */
  readonly dt: number;
  private rest = 0;
  private table: Float32Array<ArrayBuffer>;
  private buffer: Float32Array<ArrayBuffer>;
  private readonly seen: Seen = { body: 0, distance: 0, normal: new Float32Array(3) };

  /** Use `Physics.world`. */
  constructor(
    private readonly x: Exports,
    { gravity = [0, -9.81, 0], step = 1 / 60, unit = 1, capacity = 256 }: WorldOptions,
  ) {
    this.capacity = capacity;
    this.dt = step;
    x.create(gravity[0]!, gravity[1]!, gravity[2]!, step, unit, capacity);
    this.buffer = this.numbers(MAX_HITS * 6);
    this.table = this.matrices;
  }

  /** In the module's memory. A view dies whenever that memory grows, so it is looked up again. */
  private numbers(n: number): Float32Array<ArrayBuffer> {
    const { x } = this;
    if (!this.buffer || this.buffer.length < n || this.buffer.buffer !== x.memory.buffer) {
      const size = Math.max(n, MAX_HITS * 6);
      const at = x.numbers(size);
      this.buffer = new Float32Array(x.memory.buffer as ArrayBuffer, at, size);
    }
    return this.buffer;
  }
  private pose(at: Vec3 = ORIGIN, turn: Quat = UPRIGHT, more = 0): Float32Array<ArrayBuffer> {
    const n = this.numbers(7 + more);
    for (let k = 0; k < 3; k++) n[k] = at[k]!;
    for (let k = 0; k < 4; k++) n[3 + k] = turn[k]!;
    return n;
  }

  /**
   * `capacity * 16` floats: where each body is, for `Transforms.write` of an engine's `createTransforms(capacity)`. Row `i` is
   * body `i`, a row without a body is all zeros and draws nothing. Ask for it anew every frame; do not keep it.
   */
  get matrices(): Float32Array<ArrayBuffer> {
    const memory = this.x.memory.buffer as ArrayBuffer;
    if (this.table?.buffer !== memory)
      this.table = new Float32Array(memory, this.x.matrices(), this.capacity * 16);
    return this.table;
  }

  add(options: BodyOptions): Body {
    const { x } = this;
    const { kind = "loose", density = 1, friction = 0.6, bounce = 0 } = options;
    const { drag = 0, spinDrag = 0.05, fast = false } = options;
    for (const shape of "length" in options.shape ? options.shape : [options.shape])
      this.shape(shape, kind);
    this.pose(options.at, options.turn);
    const body = x.add(KINDS[kind], density, friction, bounce, drag, spinDrag, fast ? 1 : 0);
    if (body < 0)
      throw new Error(`no body: more than ${this.capacity}, no shape, or no real position`);
    return body;
  }
  private shape(shape: Shape, kind: keyof typeof KINDS): void {
    const { x } = this;
    let [type, points, corners] = [0, 0, 0];
    if ("hull" in shape) {
      [type, points] = [4, Math.floor(shape.hull.length / 3)];
      this.pose(shape.at, shape.turn, shape.hull.length).set(shape.hull, 7);
    } else if ("mesh" in shape) {
      if (kind !== "fixed") throw new Error("a mesh has no inside: use it for fixed bodies only");
      const { points: p, indices } = shape.mesh;
      [type, points, corners] = [5, Math.floor(p.length / 3), indices.length];
      const n = this.pose(shape.at, shape.turn, p.length + corners);
      n.set(p, 7);
      n.set(indices, 7 + points * 3);
    } else {
      const n = this.pose(shape.at, shape.turn, 4);
      n[10] = 0;
      if ("box" in shape) {
        n.set(shape.box, 7);
        n[10] = shape.round ?? 0;
      } else if ("ball" in shape) {
        type = 1;
        n[7] = shape.ball;
      } else {
        type = "capsule" in shape ? 2 : 3;
        const { half, radius } = "capsule" in shape ? shape.capsule : shape.cylinder;
        n[7] = half;
        n[8] = radius;
      }
    }
    if (!x.shape(type, points, corners)) throw new Error("these points make no shape");
  }
  /** Takes its ties with it. */
  remove(body: Body): void {
    this.x.remove(body);
  }

  /** There at once and at rest, whatever is in the way. */
  place(body: Body, at: Vec3, turn: Quat = UPRIGHT): void {
    this.pose(at, turn);
    this.x.place(body);
  }
  /** Sends a `moved` body: it is there after the next step, and pushes on its way. */
  go(body: Body, at: Vec3, turn: Quat = UPRIGHT): void {
    this.pose(at, turn);
    this.x.go(body);
  }
  /**
   * Walks a `moved` body by `by` in the next step: along walls, up steps as high as `step`. True: it stands on something.
   * Falling is yours: add to `by` what gravity makes of it, and set that back to a little when this says true.
   */
  walk(body: Body, by: Vec3, step = 0): boolean {
    return this.x.walk(body, by[0]!, by[1]!, by[2]!, step) === 1;
  }
  /** Draws a loose body along like a hand, no faster than `speed`, until `release`. Call it again to lead it on. */
  hold(body: Body, at: Vec3, turn: Quat = UPRIGHT, speed = 20): void {
    this.pose(at, turn);
    this.x.hold(body, speed);
  }
  /** Lets go. It keeps its speed. */
  release(body: Body): void {
    this.x.release(body);
  }
  /** A knock: mass times speed. `at`: where in the world. */
  push(body: Body, knock: Vec3, at: Vec3): void {
    this.x.push(body, knock[0]!, knock[1]!, knock[2]!, at[0]!, at[1]!, at[2]!);
  }
  setVelocity(body: Body, along: Vec3, turning: Vec3 = ORIGIN): void {
    this.x.set_velocity(
      body,
      along[0]!,
      along[1]!,
      along[2]!,
      turning[0]!,
      turning[1]!,
      turning[2]!,
    );
  }
  /**
   * Writes 13 floats from `offset`: place xyz, turn xyzw, speed xyz, turning xyz. As of the last step, not between two.
   * False: there is no such body.
   */
  read(body: Body, out: Float32Array, offset = 0): boolean {
    if (!this.x.look(body)) return false;
    const n = this.numbers(13);
    for (let k = 0; k < 13; k++) out[offset + k] = n[k]!;
    return true;
  }
  mass(body: Body): number {
    return this.x.mass(body);
  }
  /** It lies still and costs nothing until something touches it. */
  asleep(body: Body): boolean {
    return this.x.asleep(body) === 1;
  }

  /** Joins two bodies; what is joined does not collide with each other, except on ropes and springs. Returns its number. */
  tie(tie: Tie): number {
    const n = this.numbers(13);
    const { onA = ORIGIN, onB = ORIGIN, axis = UP, limits = [0, 0], length = 1 } = tie;
    const by = tie.kind === "rope" ? [0, length] : tie.kind === "spring" ? [length, 0] : limits;
    for (let k = 0; k < 3; k++) {
      n[k] = onA[k]!;
      n[3 + k] = onB[k]!;
      n[6 + k] = axis[k]!;
    }
    n[9] = by[0]!;
    n[10] = by[1]!;
    n[11] = tie.stiffness ?? 100;
    n[12] = tie.damping ?? 5;
    const i = this.x.tie(TIES[tie.kind], tie.a, tie.b);
    if (i < 0) throw new Error("one of these bodies does not exist");
    return i;
  }
  untie(tie: number): void {
    this.x.untie(tie);
  }

  /**
   * The first thing on the way, or null. `but`: a body it goes through. New bodies are seen after the next step.
   * With a ray from the camera through a finger: what the finger touches.
   */
  ray(from: Vec3, way: Vec3, far = Infinity, but: Body = -1): Seen | null {
    const [a, b, c] = [way[0]!, way[1]!, way[2]!];
    const { x } = this;
    return this.answer(x.ray(from[0]!, from[1]!, from[2]!, a, b, c, Math.min(far, 1e9), but));
  }
  /** The same with a whole body, as if it set out at `from`; it does not see itself. How far down may it be let go? */
  sweep(body: Body, from: Vec3, turn: Quat, way: Vec3, far = Infinity): Seen | null {
    this.pose(from, turn);
    return this.answer(this.x.sweep(body, way[0]!, way[1]!, way[2]!, Math.min(far, 1e9)));
  }
  private answer(found: number): Seen | null {
    if (!found) return null;
    const { seen } = this;
    const n = this.numbers(5);
    seen.body = n[0]!;
    seen.distance = n[1]!;
    for (let k = 0; k < 3; k++) seen.normal[k] = n[2 + k]!;
    return seen;
  }

  /** Calls for everything that has begun to touch since the last call, with the speed at which it met. For sounds. */
  hits(call: (a: Body, b: Body, speed: number, x: number, y: number, z: number) => void): void {
    const count = this.x.hits();
    if (count === 0) return;
    // A copy: `call` may ask the world something.
    const n = this.numbers(count * 6).slice(0, count * 6);
    for (let i = 0; i < n.length; i += 6)
      call(n[i]!, n[i + 1]!, n[i + 2]!, n[i + 3]!, n[i + 4]!, n[i + 5]!);
  }

  /** One step, and `matrices` as of now. For games that count their own steps. */
  tick(): void {
    this.x.step();
    this.x.view(1);
  }
  /** Once per frame: as many steps as fit into `dt` seconds, and `matrices` between the last two, so that all moves evenly. */
  update(dt: number): void {
    this.rest = Math.min(this.rest + Math.max(0, dt), this.dt * CATCH_UP);
    while (this.rest >= this.dt) {
      this.rest -= this.dt;
      this.x.step();
    }
    this.x.view(this.rest / this.dt);
  }
}
