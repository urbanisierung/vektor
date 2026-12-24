/**
 * Typed views over the memory of a game's Wasm module, the exports of `netplay::export!`
 * (crates/netplay/src/host.rs). No copies and no allocation after load.
 */

export const HOST_ABI = 1;
export const TICK_HZ = 60;
export const MAX_SEATS = 8;
/** Bytes per seat in `Sim.names`. */
export const NAME_BYTES = 16;

export const SOLID_STRIDE = 12;
/** Offsets into one solid. `kind` and `room` are the game's. */
export const Solid = { center: 0, half: 3, rot: 6, kind: 10, room: 11 } as const;

export const CUE_STRIDE = 9;
export const MAX_CUES = 64;
/** Offsets into one cue. `kind` is the game's. */
export const Cue = { kind: 0, seat: 1, pos: 2, dir: 5, strength: 8 } as const;

/** Bits of `Sim.status`. */
export const Status = { online: 1, outdated: 2, full: 4 } as const;

/** What the client was written for; checked at load. */
export interface Layout {
  /** The game's `Host::ABI`. */
  abi: number;
  floats: number;
  words: number;
}

interface Exports {
  /** A game's own large tables, made before any address is taken. */
  prepare?(): void;
  memory: WebAssembly.Memory;
  layout(): number;
  solids(): number;
  floats(): number;
  words(): number;
  cues(): number;
  rx(): number;
  tx(): number;
  names(): number;
  names_revision(): number;
  set_input(a: number, b: number): void;
  step(): void;
  view(alpha: number): void;
  take_cues(): number;
  seat(): number;
  status(): number;
  time_scale(): number;
  solo(bots: number, skill: number, seed: number, options: number): void;
  set_name(): void;
  receive(len: number): void;
  transmit(): number;
  disconnect(): void;
  soak_hash(ticks: number): number;
}

/** `x`, `y`: -1..1, right and forward. Angles in radians: yaw 0 looks along -Z and grows to the left. */
export interface Controls {
  x: number;
  y: number;
  buttons: number;
  yaw: number;
  pitch: number;
}

export interface Sim {
  /** For exports that only one game has. */
  readonly exports: WebAssembly.Exports;
  /** Seats this game has. */
  readonly seats: number;
  /** The game's own layout, as of the last `view`. */
  readonly floats: Float32Array<ArrayBuffer>;
  readonly words: Uint32Array<ArrayBuffer>;
  /** `solidCount * SOLID_STRIDE`, see `Solid`. Constant: the level as it collides. */
  readonly solids: Float32Array<ArrayBuffer>;
  readonly solidCount: number;
  /** See `Cue`. Only the first `takeCues()` entries are valid, until the next `step`. */
  readonly cues: Float32Array<ArrayBuffer>;
  /** `MAX_SEATS * NAME_BYTES`, UTF-8 and zero padded, all zeros for none. */
  readonly names: Uint8Array<ArrayBuffer>;
  /** Rises when `names` changes. */
  readonly namesRevision: number;
  /** The local player's. */
  readonly seat: number;
  /** See `Status`. `outdated` and `full` stay until a server accepts us. */
  readonly status: number;
  /** Multiply the frame time with this before counting ticks; 1 when offline. */
  readonly timeScale: number;
  /** A new offline match. `options` is the game's. Does nothing while online. */
  solo(bots: number, skill: number, options: number, seed?: number): void;
  /** For the following steps. */
  setControls(controls: Readonly<Controls>): void;
  step(): void;
  view(alpha: number): void;
  takeCues(): number;
  setName(name: string): void;
  receive(packet: Uint8Array): void;
  /** Next packet to send or null. The view is reused: send it before the next call. */
  transmit(): Uint8Array<ArrayBuffer> | null;
  disconnect(): void;
  /** For the test that server and browser compute the same bits. */
  soakHash(ticks: number): number;
}

const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/** `Input::from_words` in crates/netplay. */
export function packControls(c: Readonly<Controls>, out: Uint32Array): void {
  const x = Math.round(clamp(c.x) * 127) & 0xff;
  const y = Math.round(clamp(c.y) * 127) & 0xff;
  const yaw = Math.round((c.yaw / (2 * Math.PI)) * 65536) & 0xffff;
  const pitch = Math.round(clamp(c.pitch / (Math.PI / 2)) * 32767) & 0xffff;
  out[0] = x | (y << 8) | (c.buttons << 16);
  out[1] = yaw | (pitch << 16);
}

/** Everything a module makes before its first tick. Allocates on the first call only. */
function make(x: Exports) {
  x.prepare?.();
  // The first call allocates everything, so memory does not grow and detach views later.
  return addresses(x);
}

const addresses = (x: Exports) => ({
  layout: x.layout(),
  solids: x.solids(),
  floats: x.floats(),
  words: x.words(),
  cues: x.cues(),
  rx: x.rx(),
  tx: x.tx(),
  names: x.names(),
});

/**
 * A copy of the whole memory of a new instance that has run `prepare`, for `loadSim` of the same
 * module elsewhere. All of a module's state is in its memory (its one mutable global, the stack
 * pointer, is at rest between calls), and it imports nothing.
 */
export async function preparedMemory(module: WebAssembly.Module): Promise<ArrayBuffer> {
  const x = (await WebAssembly.instantiate(module)).exports as unknown as Exports;
  make(x);
  return (x.memory.buffer as ArrayBuffer).slice(0);
}

/** For a worker: answers a module with its `preparedMemory`, or null if that fails. */
export function serveMemory(scope: {
  addEventListener(type: "message", listener: (e: { data: WebAssembly.Module }) => void): void;
  postMessage(message: ArrayBuffer | null, transfer: Transferable[]): void;
}): void {
  // A worker's `postMessage` has no origin to name.
  const answer = (memory: ArrayBuffer | null): void =>
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    scope.postMessage(memory, memory ? [memory] : []);
  scope.addEventListener("message", ({ data }) => {
    void preparedMemory(data).then(answer, () => answer(null));
  });
}

/** `preparedMemory` in a worker running `serveMemory`; null where that does not work. */
export function memoryFromWorker(
  start: () => Worker,
): (module: WebAssembly.Module) => Promise<ArrayBuffer | null> {
  return (module) =>
    new Promise((resolve) => {
      try {
        const worker = start();
        const done = (memory: ArrayBuffer | null): void => {
          worker.terminate();
          resolve(memory);
        };
        worker.addEventListener("message", ({ data }) => done(data as ArrayBuffer | null));
        for (const failed of ["error", "messageerror"])
          worker.addEventListener(failed, () => done(null));
        // A worker's `postMessage` has no origin to name.
        // oxlint-disable-next-line unicorn/require-post-message-target-origin
        worker.postMessage(module);
      } catch {
        resolve(null);
      }
    });
}

/** `memory`: the `preparedMemory` of the module made elsewhere, or null to prepare here. */
export async function loadSim(
  source: Response | Promise<Response> | BufferSource,
  layout: Layout,
  memory?: (module: WebAssembly.Module) => Promise<ArrayBuffer | null>,
): Promise<Sim> {
  const { module, instance } =
    source instanceof ArrayBuffer || ArrayBuffer.isView(source)
      ? await WebAssembly.instantiate(source)
      : await WebAssembly.instantiateStreaming(source);
  const x = instance.exports as unknown as Exports;
  const copy = await memory?.(module);
  if (copy) {
    x.memory.grow((copy.byteLength - x.memory.buffer.byteLength) / 65536);
    new Uint8Array(x.memory.buffer).set(new Uint8Array(copy));
  }
  const at = copy ? addresses(x) : make(x);
  const buffer = x.memory.buffer as ArrayBuffer;
  const [host, abi, seats, floats, words, solidCount, packet] = new Uint32Array(
    buffer,
    at.layout,
    7,
  ) as unknown as [number, number, number, number, number, number, number];
  const found = [host, abi, floats, words].join();
  const wanted = [HOST_ABI, layout.abi, layout.floats, layout.words].join();
  if (found !== wanted) throw new Error(`sim.wasm layout ${found} does not match ${wanted}`);
  const rx = new Uint8Array(buffer, at.rx, packet);
  const tx = new Uint8Array(buffer, at.tx, packet);
  const packed = new Uint32Array(2);
  return {
    exports: instance.exports,
    seats,
    floats: new Float32Array(buffer, at.floats, floats),
    words: new Uint32Array(buffer, at.words, words),
    solids: new Float32Array(buffer, at.solids, solidCount * SOLID_STRIDE),
    solidCount,
    cues: new Float32Array(buffer, at.cues, MAX_CUES * CUE_STRIDE),
    names: new Uint8Array(buffer, at.names, MAX_SEATS * NAME_BYTES),
    get namesRevision() {
      return x.names_revision();
    },
    get seat() {
      return x.seat();
    },
    get status() {
      return x.status();
    },
    get timeScale() {
      return x.time_scale();
    },
    solo(bots, skill, options, seed = Math.random() * 2 ** 32) {
      x.solo(bots, skill, seed, options);
    },
    setControls(controls) {
      packControls(controls, packed);
      x.set_input(packed[0]!, packed[1]!);
    },
    step: x.step,
    view: x.view,
    takeCues: x.take_cues,
    setName(name) {
      rx.fill(0, 0, NAME_BYTES);
      new TextEncoder().encodeInto(name, rx.subarray(0, NAME_BYTES));
      x.set_name();
    },
    receive(bytes) {
      if (bytes.length > packet) return;
      rx.set(bytes);
      x.receive(bytes.length);
    },
    transmit() {
      const n = x.transmit();
      return n === 0 ? null : tx.subarray(0, n);
    },
    disconnect: x.disconnect,
    soakHash: (ticks) => x.soak_hash(ticks) >>> 0,
  };
}

const decoder = new TextDecoder();
/** Allocates: only when `namesRevision` changed. */
export function nameOf(sim: Pick<Sim, "names">, seat: number): string {
  const bytes = sim.names.subarray(seat * NAME_BYTES, (seat + 1) * NAME_BYTES);
  const end = bytes.indexOf(0);
  return decoder.decode(end < 0 ? bytes : bytes.subarray(0, end));
}
