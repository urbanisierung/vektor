/**
 * Typed views over the simulation's linear memory. No copies and no allocation after load.
 * The layout mirrors crates/sim-wasm/src/lib.rs; `loadSim` throws when the two disagree.
 */

export const ABI_VERSION = 4;
export const TICK_HZ = 60;
export const MAX_CARS = 8;
/** Matrices per car: body, then wheels FL, FR, RL, RR. */
export const PARTS = 5;
export const TELEMETRY_STRIDE = 16;
export const BOX_STRIDE = 12;
export const EVENT_STRIDE = 9;
export const EVENT_CAP = 128;
export const MATCH_LEN = 24;
export const MAX_PACKET = 1200;
/** Bytes per slot in `Sim.names`. */
export const NAME_BYTES = 16;

/** Offsets into one car's telemetry. */
export const Tel = {
  active: 0,
  /** Forward speed, m/s, negative in reverse. */
  speed: 1,
  rpm: 2,
  gear: 3,
  /** Radians, positive when sliding right. */
  drift: 4,
  steer: 5,
  throttle: 6,
  brake: 7,
  handbrake: 8,
  boost: 9,
  /** Four wheels, 0 grip to 1 slide. */
  slip: 10,
  /** Bit per wheel. */
  grounded: 14,
} as const;

/** Offsets into one level box. */
export const Box = { center: 0, half: 3, rot: 6, kind: 10, deck: 11 } as const;
export const BoxKind = { slab: 0, ramp: 1, pillar: 2, parapet: 3 } as const;

/** Offsets into one contact event. */
export const Ev = { kind: 0, car: 1, pos: 2, normal: 5, strength: 8 } as const;
export const EventKind = { scrape: 0, crash: 1, land: 2 } as const;

/** Offsets into the match state. */
export const Match = {
  phase: 0,
  ticksLeft: 1,
  /** Bit per slot: the infected, the king, or the cops. */
  marked: 2,
  online: 3,
  /** One per slot. */
  scores: 4,
  /** See `Mode`. */
  mode: 12,
  /** Bit per slot: robbers who got away. */
  out: 13,
  /** The open exit in `Sim.exits`, plus one; 0 while all are shut. */
  exit: 14,
  /** How many got away, also counting those who have left since. */
  away: 15,
  /** Percent per slot: how close each robber is to being caught. */
  arrest: 16,
} as const;
export const Mode = { infected: 0, king: 1, escape: 2 } as const;
export const EXIT_COUNT = 3;
export const Phase = { lobby: 0, countdown: 1, playing: 2, results: 3 } as const;

/** Values of `Sim.rejected`. */
export const Rejected = { none: 0, version: 1, full: 2 } as const;

export const Button = { handbrake: 1, boost: 2, horn: 4, reset: 8 } as const;

/** Packs one input. `steer` is -1..1 (right positive), the pedals 0..1. */
export function packInput(steer: number, throttle: number, brake: number, buttons: number): number {
  const s = Math.round(Math.max(-1, Math.min(1, steer)) * 127) & 0xff;
  const t = Math.round(Math.max(0, Math.min(1, throttle)) * 255);
  const b = Math.round(Math.max(0, Math.min(1, brake)) * 255);
  return (s | (t << 8) | (b << 16) | (buttons << 24)) >>> 0;
}

interface Exports {
  memory: WebAssembly.Memory;
  layout(): number;
  set_input(bits: number): void;
  step(): void;
  view(alpha: number): void;
  local_slot(): number;
  transforms(): number;
  telemetry(): number;
  boxes(): number;
  box_count(): number;
  events(): number;
  take_events(): number;
  game(): number;
  set_mode(mode: number): void;
  exits(): number;
  rx(): number;
  receive(len: number): void;
  set_name(): void;
  names(): number;
  names_revision(): number;
  tx(): number;
  transmit(): number;
  time_scale(): number;
  disconnect(): void;
  rejected(): number;
  set_opponents(count: number, skill: number, seed: number): void;
  opponents(): number;
}

export interface Sim {
  /** `MAX_CARS * PARTS` column-major matrices. Inactive cars are all zeros. */
  readonly transforms: Float32Array<ArrayBuffer>;
  /** `MAX_CARS * TELEMETRY_STRIDE`, see `Tel`. */
  readonly telemetry: Float32Array<ArrayBuffer>;
  /** `boxCount * BOX_STRIDE`, see `Box`. Constant. */
  readonly boxes: Float32Array<ArrayBuffer>;
  readonly boxCount: number;
  /** See `Ev`. Only the first `takeEvents()` entries are valid, until the next `step`. */
  readonly events: Float32Array<ArrayBuffer>;
  /** See `Match`. */
  readonly match: Uint32Array<ArrayBuffer>;
  /** `MAX_CARS * NAME_BYTES`: each player's name, UTF-8 and zero padded, all zeros for none. */
  readonly names: Uint8Array<ArrayBuffer>;
  /** Rises when `names` changes. */
  readonly namesRevision: number;
  readonly localSlot: number;
  /** `EXIT_COUNT` points on the ground floor, xyz. Constant. */
  readonly exits: Float32Array<ArrayBuffer>;
  /** Multiply the frame time with this before counting ticks; 1 when offline. */
  readonly timeScale: number;
  /**
   * Why the server refused us, see `Rejected`. Stays set until a server accepts us. After
   * `version` no more joins are tried: close the transport and ask for a reload.
   */
  readonly rejected: number;
  /** AI cars in the world; 0 when online. They are named in `names`, and `match` runs as online. */
  readonly opponents: number;
  /**
   * Starts a fresh solo match against `count` AI cars (0..7, 0 is free drive) of `skill` 0 easy,
   * 1 normal or 2 hard: cars respawn, and the next step goes from lobby to countdown. `seed`
   * (default random) decides who starts infected. Does nothing while online.
   */
  setOpponents(count: number, skill: number, seed?: number): void;
  setInput(bits: number): void;
  /** The `Mode` to play offline. A change starts over; the server decides online. */
  setMode(mode: number): void;
  /** One 60 Hz tick. */
  step(): void;
  /** Refreshes transforms, telemetry and match; `alpha` is the fraction of the next tick. */
  view(alpha: number): void;
  takeEvents(): number;
  receive(packet: Uint8Array): void;
  /** Sent to the server when a connection starts and when it changes. Cut to 16 bytes of UTF-8. */
  setName(name: string): void;
  /**
   * Next packet to send or null. The view is reused: send it before the next call. Call it only
   * while the connection is open, or the first Hello is lost and joining takes longer.
   */
  transmit(): Uint8Array<ArrayBuffer> | null;
  /** The connection is gone: drive on offline and start a new session with the next `transmit`. */
  disconnect(): void;
}

export async function loadSim(source: Response | Promise<Response> | BufferSource): Promise<Sim> {
  const { instance } =
    source instanceof ArrayBuffer || ArrayBuffer.isView(source)
      ? await WebAssembly.instantiate(source)
      : await WebAssembly.instantiateStreaming(source);
  const x = instance.exports as unknown as Exports;

  // Everything the module needs is allocated by the first call, so memory does not grow (and
  // detach these views) afterwards. The crate allocates nothing per tick.
  const at = {
    transforms: x.transforms(),
    telemetry: x.telemetry(),
    boxes: x.boxes(),
    events: x.events(),
    game: x.game(),
    rx: x.rx(),
    tx: x.tx(),
    names: x.names(),
    exits: x.exits(),
  };
  const buffer = x.memory.buffer as ArrayBuffer;
  const layout = [...new Uint32Array(buffer, x.layout(), 9)];
  const expected = [
    ABI_VERSION,
    MAX_CARS,
    PARTS,
    TELEMETRY_STRIDE,
    BOX_STRIDE,
    EVENT_STRIDE,
    EVENT_CAP,
    MATCH_LEN,
    MAX_PACKET,
  ];
  if (layout.join() !== expected.join()) {
    throw new Error(`sim.wasm layout ${layout.join()} does not match ${expected.join()}`);
  }
  const boxCount = x.box_count();
  const rx = new Uint8Array(buffer, at.rx, MAX_PACKET);
  const tx = new Uint8Array(buffer, at.tx, MAX_PACKET);

  return {
    transforms: new Float32Array(buffer, at.transforms, MAX_CARS * PARTS * 16),
    telemetry: new Float32Array(buffer, at.telemetry, MAX_CARS * TELEMETRY_STRIDE),
    boxes: new Float32Array(buffer, at.boxes, boxCount * BOX_STRIDE),
    boxCount,
    names: new Uint8Array(buffer, at.names, MAX_CARS * NAME_BYTES),
    get namesRevision() {
      return x.names_revision();
    },
    events: new Float32Array(buffer, at.events, EVENT_CAP * EVENT_STRIDE),
    match: new Uint32Array(buffer, at.game, MATCH_LEN),
    exits: new Float32Array(buffer, at.exits, EXIT_COUNT * 3),
    get localSlot() {
      return x.local_slot();
    },
    get timeScale() {
      return x.time_scale();
    },
    get rejected() {
      return x.rejected();
    },
    get opponents() {
      return x.opponents();
    },
    setOpponents(count, skill, seed = Math.random() * 2 ** 32) {
      x.set_opponents(count, skill, seed);
    },
    setInput: x.set_input,
    setMode: x.set_mode,
    step: x.step,
    view: x.view,
    takeEvents: x.take_events,
    receive(packet) {
      if (packet.length > MAX_PACKET) return;
      rx.set(packet);
      x.receive(packet.length);
    },
    setName(name) {
      rx.fill(0, 0, 16);
      new TextEncoder().encodeInto(name, rx.subarray(0, 16));
      x.set_name();
    },
    transmit() {
      const len = x.transmit();
      return len === 0 ? null : tx.subarray(0, len);
    },
    disconnect: x.disconnect,
  };
}
