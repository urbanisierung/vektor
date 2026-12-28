/**
 * How fast the graphics card is, in one number: 1 is the shared Apple M1 on which all games were measured. Work like the
 * lighting of a surface (texture reads and arithmetic) goes out in bursts that start tiny and never aim above
 * `BURST` milliseconds, with a pause after each, so the rest of the computer stays usable even on a weak card.
 */
const BURST = 7; // milliseconds that a burst aims at
const GROWTH = 4; // at most, from one burst to the next
const BURSTS = 40; // ...that count: under a second in all, a card needs some of it to wake up
const MOST = 80; // bursts in all
const LONG = 2; // a burst this long can be measured
const PATIENCE = 2000; // milliseconds without an answer: the card hangs
/** Groups of 8 x 8 points a millisecond on the reference. Measured with `?check`, `docs/plan/ability.md`. */
export const REFERENCE = 100;

const SIZE = 1024;
const ACROSS = SIZE / 8; // groups in a row
const ROWS = 65_535; // what every card takes at once

const WGSL = /* wgsl */ `
@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var smooth_: sampler;
@group(0) @binding(2) var target_: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let at = vec2f(id.xy % ${SIZE}u) / ${SIZE}.0;
  var uv = at + f32(id.y / ${SIZE}u) * 0.13;
  var light = vec3f(0.0);
  for (var i = 0u; i < 48u; i++) {
    let s = textureSampleLevel(source, smooth_, uv, 0.0);
    let n = normalize(s.xyz * 2.0 - 0.9);
    let h = normalize(n + vec3f(0.3, 0.8, 0.2 + s.w));
    let d = max(dot(n, h), 0.0);
    let a = 0.05 + s.x * 0.5;
    let k = d * d * (a * a - 1.0) + 1.0;
    light += s.rgb * (a * a / (3.14159 * k * k)) * pow(1.0 - d, 5.0) + exp(-light * 0.1) * 0.01;
    uv = fract(uv * 1.07 + n.xy * 0.03 + 0.017);
  }
  textureStore(target_, id.xy % ${SIZE}u, vec4f(light, 1.0));
}`;

/** Sends work for so many rows of groups and says how many milliseconds the card had to do. */
export type Burst = (rows: number) => Promise<number>;

export class Stopped extends Error {}

const nextFrame = (): Promise<void> =>
  new Promise((done) => {
    // A hidden page gets no frames.
    const late = setTimeout(done, 100);
    requestAnimationFrame(() => {
      clearTimeout(late);
      done();
    });
  });

/** Settles as `work` does, but at once when the player stops and with an error when the card gives no answer. */
export function within<T>(work: Promise<T>, signal: AbortSignal, ms = PATIENCE): Promise<T> {
  return new Promise((done, fail) => {
    const stop = (): void => end(() => fail(new Stopped()));
    const late = setTimeout(() => end(() => fail(new Error("no answer"))), ms);
    const end = (settle: () => void): void => {
      clearTimeout(late);
      signal.removeEventListener("abort", stop);
      settle();
    };
    if (signal.aborted) return stop();
    signal.addEventListener("abort", stop);
    work.then(
      (value) => end(() => done(value)),
      (error: unknown) => end(() => fail(error)),
    );
  });
}

/**
 * Groups a millisecond. The fast bursts count: a card that was idle runs slowly at first, and other programs only ever
 * make a burst longer. Not the fastest one, that may be an error of the clock.
 */
export async function speedOf(
  burst: Burst,
  progress: (part: number) => void,
  signal: AbortSignal,
  pause = nextFrame,
): Promise<number> {
  let rows = 1;
  const rates: number[] = [];
  for (let i = 0; i < MOST && rates.length < BURSTS; i++) {
    const ms = Math.max(await within(burst(rows), signal), 0.01);
    if (ms >= LONG || rows === ROWS || (i === MOST - 1 && rates.length === 0))
      rates.push((rows * ACROSS) / ms);
    progress(Math.min(1, Math.max(rates.length / BURSTS, (i + 1) / MOST)));
    rows = Math.min(ROWS, Math.max(1, Math.floor(rows * Math.min(GROWTH, BURST / ms))));
    await within(pause(), signal);
  }
  rates.sort((a, b) => b - a);
  return rates[Math.floor(rates.length / 10)]!;
}

/** Bursts on a real device. */
export async function createBurst(device: GPUDevice): Promise<Burst> {
  const texture = (usage: number): GPUTexture =>
    device.createTexture({ size: [SIZE, SIZE], format: "rgba16float", usage });
  const both = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING;
  const pipeline = await device.createComputePipelineAsync({
    layout: "auto",
    compute: { module: device.createShaderModule({ code: WGSL }) },
  });
  const sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  const group = (from: GPUTexture, to: GPUTexture): GPUBindGroup =>
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: from.createView() },
        { binding: 1, resource: sampler },
        { binding: 2, resource: to.createView() },
      ],
    });
  const a = texture(both);
  const b = texture(both);
  const groups = [group(a, b), group(b, a)] as const;

  const timed = device.features.has("timestamp-query");
  const set = timed ? device.createQuerySet({ type: "timestamp", count: 2 }) : undefined;
  const { QUERY_RESOLVE, COPY_SRC, COPY_DST, MAP_READ } = GPUBufferUsage;
  const resolved = device.createBuffer({ size: 16, usage: QUERY_RESOLVE | COPY_SRC });
  const read = device.createBuffer({ size: 16, usage: COPY_DST | MAP_READ });
  let turn = 0;
  let quick = Infinity; // the way there and back, without work

  return async (rows) => {
    const send = async (count: number): Promise<number> => {
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginComputePass(
        set && {
          timestampWrites: {
            querySet: set,
            beginningOfPassWriteIndex: 0,
            endOfPassWriteIndex: 1,
          },
        },
      );
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, groups[turn++ % 2]!);
      if (count > 0) pass.dispatchWorkgroups(ACROSS, count);
      pass.end();
      if (set) {
        encoder.resolveQuerySet(set, 0, 2, resolved, 0);
        encoder.copyBufferToBuffer(resolved, 0, read, 0, 16);
      }
      const start = performance.now();
      device.queue.submit([encoder.finish()]);
      await device.queue.onSubmittedWorkDone();
      const waited = performance.now() - start;
      if (!set) return waited;
      await read.mapAsync(GPUMapMode.READ);
      const [begin = 0n, end = 0n] = new BigUint64Array(read.getMappedRange());
      read.unmap();
      const ms = Number(end - begin) / 1e6;
      // Some cards report zeros.
      return ms > 0 && ms < waited ? ms : waited;
    };
    if (!set) quick = Math.min(quick, await send(0));
    const ms = await send(rows);
    return set ? ms : ms - quick;
  };
}
