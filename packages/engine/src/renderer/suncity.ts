/**
 * The sun's shade over a whole city, for a flight: a height map of a square around the camera and one of the whole
 * land, both seen from above and swept along the sun (suncity.wgsl). What is beyond the shadow maps looks here.
 */
import { createSteps, LOADED, SAMPLED, SAMPLER, UNIFORM } from "../gpu/steps";
import { type EngineContext, type Frame } from "../api";
import { type Ground } from "../outdoor/terrain";
import { Day, type Daylight } from "./daylight";
import shader from "./suncity.wgsl?raw";
import { limbs, TOP_FORMAT } from "./sunland";
import { createStrips, snap, STRIPS } from "./sunplan";

/** Texels a side of the layers, metres a side of the fine square, texels a side of the pictures from above. */
const TIERS = {
  phone: { side: 448, near: 5120, top: 768 },
  low: { side: 1024, near: 6144, top: 1024 },
  medium: { side: 1024, near: 6144, top: 1536 },
  high: { side: 1536, near: 8192, top: 2048 },
  ultra: { side: 2048, near: 8192, top: 3072 },
} as const;
/** Metres above the sea between which everything stands. */
const LOW = -40;
const RANGE = 700;
/** The same where there are mountains. */
const HIGH = 3400;
const PARAMS = 20;

export type SunCity = ReturnType<typeof createSunCity>;

export function createSunCity(ctx: EngineContext, daylight: Daylight, ground: Ground) {
  const { device } = ctx;
  const { data } = daylight;
  const { side, near, top } = TIERS[ctx.quality.tier];
  const { min, spacing, side: samples } = ground.terrain;
  const extent = (samples - 1) * spacing;
  const range = ground.terrain.streets?.peaks ? HIGH : RANGE;
  const { TEXTURE_BINDING, STORAGE_BINDING, RENDER_ATTACHMENT } = GPUTextureUsage;
  const made: { destroy(): void }[] = [];
  const texture = (
    label: string,
    format: GPUTextureFormat,
    size: number[],
    usage: number,
  ): GPUTexture => {
    const t = device.createTexture({ label, format, size, usage: usage | TEXTURE_BINDING });
    made.push(t);
    return t;
  };
  const map = texture("city shade", "rgba16float", [side, side, 4], STORAGE_BINDING);
  const layer = (baseArrayLayer: number): GPUTextureView =>
    map.createView({ dimension: "2d", baseArrayLayer, arrayLayerCount: 1 });
  const module = device.createShaderModule({ label: "city shade", code: shader });
  const sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  const steps = createSteps(device, "city", module, {
    0: UNIFORM,
    1: LOADED,
    2: { texture: { sampleType: "depth" } },
    3: SAMPLED,
    4: SAMPLER,
    5: { storageTexture: { format: "rgba16float" } },
  });
  const known = new Map<string, ReturnType<typeof steps.step>>();
  const job = (entryPoint: string, entries: [number, GPUBindingResource][]) => {
    const step =
      known.get(entryPoint) ??
      steps.step(
        entryPoint,
        entries.map(([binding]) => binding),
      );
    known.set(entryPoint, step);
    const { pipeline } = step;
    const group = step.group(entries);
    return (pass: GPUComputePassEncoder, x: number, y: number): void => {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, steps.none);
      pass.setBindGroup(1, group);
      pass.dispatchWorkgroups(x, y);
    };
  };

  /** One square: the heights in it, its shade, and how open the sky is over it. */
  const createSquare = (
    label: string,
    /** Metres a side of the picture from above and of the two results. */
    reach: number,
    sweepSize: number,
    calmSize: number,
    shade: GPUTextureView,
    calm: GPUTextureView,
    calmTexels: number,
    first: number,
    /** Whether `calm` stands still in the world while the square moves: texels then wrap around. */
    wraps: boolean,
    strips: ReturnType<typeof createStrips>,
  ) => {
    const picture = texture(`${label} from above`, TOP_FORMAT, [top, top], RENDER_ATTACHMENT);
    // The pass that draws the last strip must not disturb what is being read: heights are kept apart.
    const heights = texture(`${label} heights`, "rgba16float", [top, top], STORAGE_BINDING);
    const uniform = () => {
      const buffer = device.createBuffer({
        label: `${label} shade`,
        size: PARAMS * 4,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      made.push(buffer);
      return { buffer, values: new Float32Array(PARAMS) };
    };
    const forSweep = uniform();
    const forCalm = uniform();
    for (const { values } of [forSweep, forCalm]) {
      values[2] = 1;
      values[7] = reach;
      values[8] = min[0];
      values[9] = min[1];
      values[10] = extent;
      values[11] = LOW;
      values[12] = range;
      values[13] = first;
    }
    forSweep.values[4] = sweepSize;
    forCalm.values[4] = calmSize;
    forCalm.values[15] = calmTexels;
    forCalm.values[16] = wraps ? 1 : 0;
    const both = heights.createView();
    return {
      strips,
      reach,
      calmTexels,
      /** The centre of what the results show. */
      centre: [min[0] + extent / 2, min[1] + extent / 2] as [number, number],
      /** What `drawView` in sun.ts needs for one strip. */
      picture: picture.createView(),
      forSweep,
      forCalm,
      stack: job("stack", [
        [0, { buffer: forCalm.buffer }],
        [1, ground.heights],
        [2, picture.createView()],
        [5, heights.createView()],
      ]),
      canyons: job("canyons", [
        [0, { buffer: forCalm.buffer }],
        [3, both],
        [4, sampler],
        [5, calm],
      ]),
      sweep: job("sweep", [
        [0, { buffer: forSweep.buffer }],
        [3, both],
        [4, sampler],
        [5, shade],
      ]),
    };
  };
  const whole = createSquare(
    "land",
    extent,
    extent * Math.SQRT2,
    // `city_open` and `land_sample` look for the whole land here.
    extent,
    layer(0),
    layer(1),
    side / 2,
    30,
    false,
    createStrips(Infinity, 90),
  );
  const fine = createSquare(
    "city",
    near * Math.SQRT2,
    near,
    near,
    layer(2),
    layer(3),
    side,
    8,
    true,
    createStrips(near / 16, 0),
  );
  const squares = [fine, whole] as const;
  const swept = new Float32Array(3).fill(Number.NaN);
  const desc: GPUComputePassDescriptor = { label: "city shade" };
  /** Metres: the pictures' texels stay where they are when the square moves on. */
  const grid = (4 * fine.reach) / top;

  return {
    map: map.createView({ dimension: "2d-array" }),
    /** Where the clouds write their shade: the quarter from (side / 2, 0) on. */
    clouds: layer(1),
    side,
    squares,
    top,
    /** Once per frame: which strips of which square are to be drawn now, see `Strips`. */
    plan(eye: ArrayLike<number>, version: number): void {
      fine.strips.next(snap(eye[0]!, grid), snap(eye[2]!, grid), version);
      whole.strips.next(whole.centre[0], whole.centre[1], version);
    },
    /** `SunView` rows that look straight down on this frame's strips of a square. */
    rows(out: Float32Array, { reach, strips }: (typeof squares)[number]): void {
      const scale = 2 / reach;
      out.set([scale, 0, 0, -scale * strips.x]);
      // Strips run along x, from the least z on; the picture's v grows with z.
      const share = strips.count / STRIPS;
      const middle = strips.z + (strips.from / STRIPS + 0.5 * share - 0.5) * reach;
      out.set([0, 0, -scale / share, (scale / share) * middle], 4);
      out.set([0, 1 / range, 0, -LOW / range], 8);
    },
    /** After the frame's strips: heights, openness, and the shade when the sun has moved or a square is new. */
    record(frame: Frame, sun: ArrayLike<number>): void {
      let again = false;
      for (let c = 0; c < 3; c++) {
        if (swept[c] !== sun[c]) again = true;
        swept[c] = sun[c]!;
      }
      let busy = again;
      for (const s of squares) busy ||= s.strips.after >= 0;
      if (!busy) return;
      const flat = Math.hypot(sun[0]!, sun[2]!);
      const length = Math.hypot(flat, sun[1]!) || 1;
      const [dark, lit] = limbs(sun[1]! / length);
      Object.assign(desc, frame.timestamps("city shade"));
      const pass = frame.encoder.beginComputePass(desc);
      for (const s of squares) {
        const { strips, forSweep, forCalm, calmTexels } = s;
        const { values } = forCalm;
        if (strips.finished) {
          s.centre[0] = strips.x;
          s.centre[1] = strips.z;
        }
        if (strips.finished || again) {
          const v = forSweep.values;
          v[0] = s.centre[0];
          v[1] = s.centre[1];
          v[2] = flat > 1e-4 ? sun[0]! / flat : 1;
          v[3] = flat > 1e-4 ? sun[2]! / flat : 0;
          v[5] = dark;
          v[6] = lit;
          device.queue.writeBuffer(forSweep.buffer, 0, v);
        }
        // The look at the sky takes long: a band of rows per frame, all of them the first time.
        if (strips.after >= 0) {
          const all = strips.after === STRIPS;
          const rows = Math.ceil(calmTexels / STRIPS / 8) * 8;
          values[0] = s.centre[0];
          values[1] = s.centre[1];
          values[14] = all ? 0 : strips.after * rows;
          device.queue.writeBuffer(forCalm.buffer, 0, values);
          if (strips.finished) s.stack(pass, Math.ceil(top / 8), Math.ceil(top / 8));
          s.canyons(pass, Math.ceil(calmTexels / 8), (all ? calmTexels : rows) / 8);
        }
        if (strips.finished || again) s.sweep(pass, Math.ceil(side / 64), 1);
      }
      pass.end();
      data[Day.landCentre] = whole.centre[0];
      data[Day.landCentre + 1] = whole.centre[1];
      data[Day.landAxis] = fine.forSweep.values[2]!;
      data[Day.landAxis + 1] = fine.forSweep.values[3]!;
      data[Day.landSize] = extent * Math.SQRT2;
      data[Day.nearCentre] = fine.centre[0];
      data[Day.nearCentre + 1] = fine.centre[1];
      data[Day.nearSize] = near;
      data[Day.hills] = ground.terrain.streets?.natural ? 1 : 0;
    },
    destroy(): void {
      for (const m of made) m.destroy();
    },
  };
}
