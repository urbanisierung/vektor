/** What group 0 binds for the sun, the sky and the bounce light (daylight.wgsl), bindings 10 to 14, and the floodlights (floods.ts), 15. */

// Words of `Daylight` in daylight.wgsl.
export const Day = {
  sunDirection: 0,
  sunOn: 3,
  sunColor: 4,
  sky: 7,
  /** Three rows of four per cascade: x, y, depth. */
  rows: 8,
  /** Four words per cascade: texel and depth range in metres. */
  scales: 56,
  cascades: 72,
  taps: 73,
  search: 74,
  glass: 75,
  volumeMin: 76,
  volumeOn: 79,
  volumeStep: 80,
  skyLod: 83,
  volumeCount: 84,
  volumeColumns: 87,
  landCentre: 88,
  landAxis: 90,
  landSize: 92,
  night: 93,
  /** Where the haze begins, metres from the camera. */
  hazeFrom: 94,
  haze: 95,
  /** Density, height, depth. */
  mist: 96,
  hazeDepth: 99,
  /** Words from here on: `Environment.air` only, see suncity.ts and clouds.ts. */
  nearCentre: 100,
  nearSize: 102,
  airOn: 103,
  cloudCentre: 104,
  cloudSize: 106,
  cloudMean: 107,
  cloudBase: 108,
  cloudTop: 109,
  lying: 110,
  glow: 111,
  hills: 112,
  dome: 113,
  vista: 114,
} as const;
export const MAX_CASCADES = 4;
const WORDS = 116;

export type Daylight = ReturnType<typeof createDaylight>;

/** Stand-ins until a feature brings its texture, so that a scene without daylight pays no memory. */
export function createDaylight(device: GPUDevice) {
  const buffer = device.createBuffer({
    label: "daylight",
    size: WORDS * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const blank = (format: GPUTextureFormat, layers: number): GPUTexture =>
    device.createTexture({
      label: "no daylight",
      format,
      size: [1, 1, layers],
      usage: GPUTextureUsage.TEXTURE_BINDING,
    });
  const blanks = {
    maps: blank("depth16unorm", 1),
    glass: blank("rgba16float", 1),
    sky: blank("rgba16float", 6),
    volume: blank("rgba16float", 1),
  };
  const empty: Record<keyof typeof blanks, GPUTextureView> = {
    maps: blanks.maps.createView({ dimension: "2d-array" }),
    glass: blanks.glass.createView({ dimension: "2d-array" }),
    sky: blanks.sky.createView({ dimension: "cube" }),
    volume: blanks.volume.createView({ dimension: "2d-array" }),
  };
  const views = { ...empty };
  const data = new Float32Array(WORDS);
  let version = 0;
  return {
    data,
    /** Set by floods.ts before group 0 is made. */
    floods: undefined as GPUBuffer | undefined,
    /** Light of a city on the sky where there is no `Environment.air`. */
    glow: (): number => 0,
    words: new Uint32Array(data.buffer),
    /** Counts up when a texture is replaced: group 0 is then bound again. */
    get version(): number {
      return version;
    },
    set(which: keyof typeof blanks, view: GPUTextureView | null): void {
      views[which] = view ?? empty[which];
      version++;
    },
    get entries(): GPUBindGroupEntry[] {
      return [
        { binding: 10, resource: { buffer } },
        { binding: 11, resource: views.maps },
        { binding: 12, resource: views.glass },
        { binding: 13, resource: views.sky },
        { binding: 14, resource: views.volume },
        { binding: 15, resource: { buffer: this.floods! } },
      ];
    },
    /** Once per frame, before the submit that uses it. */
    upload: (): void => device.queue.writeBuffer(buffer, 0, data),
    destroy(): void {
      buffer.destroy();
      for (const t of Object.values(blanks)) t.destroy();
    },
  };
}

export const daylightLayoutEntries = (visibility: number): GPUBindGroupLayoutEntry[] => [
  { binding: 10, visibility, buffer: { type: "uniform" } },
  { binding: 11, visibility, texture: { sampleType: "depth", viewDimension: "2d-array" } },
  { binding: 12, visibility, texture: { viewDimension: "2d-array" } },
  { binding: 13, visibility, texture: { viewDimension: "cube" } },
  { binding: 14, visibility, texture: { viewDimension: "2d-array" } },
  { binding: 15, visibility, buffer: { type: "uniform" } },
];
