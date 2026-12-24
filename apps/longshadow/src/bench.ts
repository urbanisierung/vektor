/** `?bench`: a flight through the valley that measures, and a report to copy. */
import type { Engine, Stats } from "@vektor/engine";
import { CommandKind, Flag, Hour, Place, type Valley } from "@vektor/longshadow-wasm";
import { isPhone, type Overlay } from "@vektor/shell";
import { phoneReport } from "@vektor/shell/bench";
import { countedMemory } from "@vektor/shell/memory";

type Point = readonly [number, number, number];
interface Leg {
  name: string;
  place: number;
  hour: number;
  from: { eye: Point; at: Point };
  to: { eye: Point; at: Point };
}

const leg = (
  name: string,
  place: number,
  hour: number,
  from: [Point, Point],
  to: [Point, Point],
): Leg => ({
  name,
  place,
  hour,
  from: { eye: from[0], at: from[1] },
  to: { eye: to[0], at: to[1] },
});

export const LEGS: readonly Leg[] = [
  leg(
    "Haverley",
    Place.haverley,
    Hour.six,
    [
      [-350, 54, 500],
      [-425, 48, 420],
    ],
    [
      [-385, 50, 440],
      [-450, 46, 380],
    ],
  ),
  leg(
    "The Needle",
    Place.needle,
    Hour.nine,
    [
      [-180, 140, 280],
      [0, 150, 46],
    ],
    [
      [120, 150, 250],
      [0, 150, 46],
    ],
  ),
  leg(
    "The Glasswater",
    Place.glasswater,
    Hour.noon,
    [
      [-370, 47, 185],
      [-560, 30, 100],
    ],
    [
      [-430, 36, 100],
      [-640, 30, 90],
    ],
  ),
  leg(
    "Corrie Wood",
    Place.corrieWood,
    Hour.held,
    [
      [-500, 110, -420],
      [-580, 90, -500],
    ],
    [
      [-540, 110, -460],
      [-640, 90, -520],
    ],
  ),
  leg(
    "The Stair",
    Place.stair,
    Hour.noon,
    [
      [90, 262, -720],
      [-200, 60, 100],
    ],
    [
      [20, 256, -690],
      [-400, 40, 300],
    ],
  ),
  leg(
    "Sallow",
    Place.sallow,
    Hour.dusk,
    [
      [340, 120, 10],
      [450, 70, -140],
    ],
    [
      [380, 100, -40],
      [465, 70, -160],
    ],
  ),
  leg(
    "The Burn",
    Place.burn,
    Hour.nine,
    [
      [540, 128, 320],
      [650, 104, 400],
    ],
    [
      [600, 120, 350],
      [700, 104, 420],
    ],
  ),
  leg(
    "Saltreach",
    Place.saltreach,
    Hour.midnight,
    [
      [90, 58, 720],
      [180, 34, 800],
    ],
    [
      [190, 48, 740],
      [320, 10, 900],
    ],
  ),
];

const HOUR_NAMES = ["held", "six", "nine", "noon", "dusk", "midnight"];
const SECONDS = 40;
const WARM_UP = 3; // of SECONDS
const PASSES = 48;

/** Where the flight is `elapsed` seconds after its start: leg -1 is the warm-up, leg 8 the end. */
export function flightAt(elapsed: number, seconds: number, out = { leg: 0, t: 0 }) {
  const warmUp = (seconds * WARM_UP) / SECONDS;
  const at = ((elapsed - warmUp) / seconds) * LEGS.length;
  out.leg = at < 0 ? -1 : Math.min(LEGS.length, Math.floor(at));
  out.t = out.leg < 0 ? 0 : Math.min(1, at - Math.min(out.leg, LEGS.length - 1));
  return out;
}

export function poseAt({ from, to }: Leg, t: number, eye: Float32Array, at: Float32Array): void {
  const e = t * t * (3 - 2 * t);
  for (let c = 0; c < 3; c++) {
    eye[c] = from.eye[c]! + (to.eye[c]! - from.eye[c]!) * e;
    at[c] = from.at[c]! + (to.at[c]! - from.at[c]!) * e;
  }
}

/** The samples, in arrays made once. `frame` does not allocate after a pass label's first time. */
export function createRecorder(capacity: number) {
  const floats = () => new Float32Array(capacity);
  const interval = floats();
  const main = floats();
  const ticks = floats();
  const triangles = floats();
  const draws = floats();
  const legs = new Uint8Array(capacity);
  const gpuSpan = floats();
  const gpuSum = floats();
  const gpuLegs = new Uint8Array(capacity);
  const passes = new Map<string, { values: Float32Array; count: number }>();
  let frames = 0;
  let timed = 0;
  let seen = 0; // `gpuFrames` last looked at
  let pending = 0;
  let sum = 0;
  const pass = (ms: number, label: string): void => {
    sum += ms;
    let samples = passes.get(label);
    if (!samples) {
      if (passes.size === PASSES) return;
      passes.set(label, (samples = { values: floats(), count: 0 }));
    }
    if (samples.count < capacity) samples.values[samples.count++] = ms;
  };
  return {
    ticks(ms: number): void {
      pending += ms;
    },
    /** Once per frame, leg -1 does not count. */
    frame(at: number, intervalMs: number, mainMs: number, stats: Stats): void {
      const fresh = stats.gpuFrames !== seen;
      seen = stats.gpuFrames;
      const simMs = pending;
      pending = 0;
      if (at < 0) return;
      if (frames < capacity) {
        interval[frames] = intervalMs;
        main[frames] = mainMs;
        ticks[frames] = simMs;
        triangles[frames] = stats.triangles;
        draws[frames] = stats.drawCalls;
        legs[frames++] = at;
      }
      if (fresh && timed < capacity) {
        sum = 0;
        stats.gpuFrame.forEach(pass);
        gpuSpan[timed] = stats.gpuSpan;
        gpuSum[timed] = sum;
        gpuLegs[timed++] = at;
      }
    },
    data() {
      return {
        interval: interval.subarray(0, frames),
        main: main.subarray(0, frames),
        ticks: ticks.subarray(0, frames),
        triangles: triangles.subarray(0, frames),
        draws: draws.subarray(0, frames),
        legs: legs.subarray(0, frames),
        gpuSpan: gpuSpan.subarray(0, timed),
        gpuSum: gpuSum.subarray(0, timed),
        gpuLegs: gpuLegs.subarray(0, timed),
        passes: new Map(
          [...passes].map(([label, s]) => [label, s.values.subarray(0, s.count)] as const),
        ),
      };
    },
  };
}

export type Data = ReturnType<ReturnType<typeof createRecorder>["data"]>;

export interface Info {
  date: string;
  gpu: string;
  browser: string;
  tier: string;
  width: number;
  height: number;
  scale: number;
  dpr: number;
  hidden: boolean;
}

export function summary(values: Float32Array) {
  const sorted = values.toSorted();
  const at = (share: number): number =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? NaN;
  const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
  return { mean, median: at(0.5), p95: at(0.95), worst: at(1) };
}

const num = (v: number, digits = 2): string => (Number.isFinite(v) ? v.toFixed(digits) : "-");
const row = (label: string, width: number, cells: readonly string[], cell = 10): string =>
  label.padEnd(width) + cells.map((c) => c.padStart(cell)).join("");

const wrap = (line: string): string[] =>
  line.length <= 78 ? [line] : [line.slice(0, 78), ...wrap(`         ${line.slice(78)}`)];

/** Chrome rounds timestamps to 0.1 ms unless a flag is set. */
function rounded(data: Data): boolean {
  let any = false;
  for (const values of [data.gpuSpan, ...data.passes.values()])
    for (const v of values) {
      if (Math.abs(v * 10 - Math.round(v * 10)) > 1e-3) return false;
      any ||= v > 0;
    }
  return any;
}

/** Monospace, at most 78 columns. */
export function report(info: Info, data: Data): string {
  const timed = data.gpuSpan.length > 0;
  const out = [
    `Longshadow speed test ${info.date}`,
    `GPU      ${info.gpu}`,
    `Browser  ${info.browser}`,
    `Tier ${info.tier}, output ${info.width}x${info.height}, render scale ${info.scale}, ` +
      `pixel ratio ${info.dpr}`,
    `Frames   ${data.interval.length}`,
  ];
  if (info.hidden) out.push("The window was in the background for a while: please run it again.");
  if (rounded(data))
    out.push(
      "Chrome rounds these GPU times to 0.1 ms. For exact ones enable",
      "chrome://flags/#enable-webgpu-developer-features",
    );
  if (!timed) out.push("No GPU timing (timestamp-query) in this browser.");

  out.push("", row("whole frame, ms", 26, ["mean", "median", "95 %", "worst"]));
  const whole: [string, Float32Array][] = [
    ["frame interval", data.interval],
    ["main thread (with sim)", data.main],
    ["sim ticks", data.ticks],
  ];
  if (timed)
    whole.push(["GPU, first to last pass", data.gpuSpan], ["GPU, sum of passes", data.gpuSum]);
  for (const [label, values] of whole) {
    const s = summary(values);
    out.push(
      row(
        label,
        26,
        [s.mean, s.median, s.p95, s.worst].map((v) => num(v)),
      ),
    );
  }

  if (timed) {
    out.push("", row("per pass, ms", 26, ["mean", "median", "95 %", "of frames"]));
    const passes = [...data.passes].map(([label, v]) => [label, summary(v)] as const);
    for (const [label, s] of passes.toSorted((a, b) => b[1].mean - a[1].mean))
      out.push(
        row(label.slice(0, 25), 26, [
          ...[s.mean, s.median, s.p95].map((v) => num(v)),
          // The times are of frames with the pass; some passes take turns.
          `${num((100 * data.passes.get(label)!.length) / data.gpuSpan.length, 0)} %`,
        ]),
      );
  }

  const heads = timed ? ["GPU med", "GPU 95%"] : ["int med"];
  out.push("", row("leg, ms", 24, [...heads, "int 95%", "main", "ktris", "draws"], 9));
  for (const [i, { name, hour }] of LEGS.entries()) {
    const of = (values: Float32Array, legs = data.legs) =>
      summary(values.filter((_, k) => legs[k] === i));
    const gpu = of(data.gpuSpan, data.gpuLegs);
    const interval = of(data.interval);
    const times = timed ? [gpu.median, gpu.p95] : [interval.median];
    out.push(
      row(
        name.padEnd(16) + HOUR_NAMES[hour]!,
        24,
        [
          ...[...times, interval.p95, of(data.main).median].map((v) => num(v)),
          num(of(data.triangles).median / 1000, 0),
          num(of(data.draws).median, 0),
        ],
        9,
      ),
    );
  }
  return out.flatMap(wrap).join("\n");
}

function gpuName(device: GPUDevice): string {
  const gl = document.createElement("canvas").getContext("webgl");
  const debug = gl?.getExtension("WEBGL_debug_renderer_info");
  const renderer: unknown = debug && gl!.getParameter(debug.UNMASKED_RENDERER_WEBGL);
  if (typeof renderer === "string" && renderer) return renderer;
  const { vendor, architecture, description } = device.adapterInfo;
  return [vendor, architecture, description].filter(Boolean).join(" ") || "unknown";
}

function browserName(agent: string): string {
  const found = ["Edg", "OPR", "Firefox", "Chrome", "Version"]
    .map((name) => new RegExp(`${name}/(\\d+)`).exec(agent)?.[0])
    .find(Boolean);
  const system = /\(([^)]*)\)/.exec(agent)?.[1];
  return found ? `${found} (${system})` : agent;
}

const PANEL =
  "position:fixed;z-index:30;left:50%;top:50%;translate:-50% -50%;max-width:calc(100% - 1rem);" +
  "max-height:calc(100% - 1rem);box-sizing:border-box;overflow:auto;padding:0.75rem 1rem;" +
  "background:#0b0f16;color:#eef3f8;border:1px solid #5b6b80;border-radius:8px";

const button = (label: string, press: () => void): HTMLButtonElement => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.style.cssText = "font:inherit;padding:0.3rem 1.2rem;margin-right:0.5rem;cursor:pointer";
  b.addEventListener("click", press);
  return b;
};

function showReport(text: string): void {
  const panel = document.createElement("div");
  panel.style.cssText = PANEL;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Speed test result");
  const pre = document.createElement("pre");
  pre.textContent = text;
  pre.tabIndex = 0;
  pre.style.cssText = "margin:0.75rem 0 0;font:12px/1.35 ui-monospace,Menlo,Consolas,monospace";
  const select = (): void => getSelection()?.selectAllChildren(pre);
  const copy = button("Copy", () => {
    if (!navigator.clipboard) return select();
    navigator.clipboard.writeText(text).then(() => (copy.textContent = "Copied"), select);
  });
  panel.append(
    copy,
    button("Run again", () => location.reload()),
    pre,
  );
  document.body.append(panel);
  copy.focus();
}

/** The flight and what it measures: `fly` moves the camera each frame, `overlay` goes to the shell. */
export function createBench(
  engine: Engine,
  valley: Pick<Valley, "command">,
  params: URLSearchParams,
) {
  const seconds = Number(params.get("bench")) || SECONDS;
  const [width = 2560, height = 1440] = (params.get("size") ?? "")
    .split("x")
    .map(Number)
    .filter(Boolean);
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  // A phone is measured as it is played.
  const phone = isPhone();
  const own = phone && !params.has("size");
  if (!own) canvas.style.objectFit = "contain";
  const recorder = createRecorder(Math.ceil(Math.max(seconds, 60) * 240));
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  status.style.cssText =
    "position:fixed;z-index:30;left:1rem;bottom:1rem;padding:0.3rem 0.6rem;" +
    "background:rgb(5 8 12 / 82%)";
  document.body.append(status);

  const now = { leg: -1, t: 0 };
  let start = 0;
  let current = -2; // the leg whose start has been done
  let last = 0; // time of the previous frame
  let left = -1;
  let done = false;
  let hidden = document.hidden;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !done) hidden = true;
  });
  // What the canvas became the last time: the device may allow less than asked.
  let sized = [0, 0];

  const finish = (): void => {
    done = true;
    status.remove();
    const { device, quality } = engine.context;
    const info: Info = {
      date: new Date().toISOString(),
      gpu: gpuName(device),
      browser: browserName(navigator.userAgent),
      tier: quality.tier,
      width: canvas.width,
      height: canvas.height,
      scale: quality.renderScale,
      dpr: devicePixelRatio,
      hidden,
    };
    const data = recorder.data();
    const text = phone
      ? phoneReport(
          {
            ...info,
            title: "Longshadow",
            legs: LEGS.map(({ name }) => name),
            memory: countedMemory(),
            features: [...device.features],
            limits: device.limits,
          },
          data,
        )
      : report(info, data);
    console.log(text);
    try {
      // The settings menu shows the last one.
      localStorage.setItem("longshadow.bench", text);
    } catch {
      // Without storage it is only shown here.
    }
    showReport(text);
    document.documentElement.dataset["bench"] = "done";
  };

  const overlay: Overlay = {
    ticks: (ms) => recorder.ticks(ms),
    packet() {},
    frame(time, mainMs, stats) {
      if (done) return;
      if (now.leg === LEGS.length) return finish();
      recorder.frame(now.leg, time - last, mainMs, stats);
      last = time;
    },
  };

  return {
    overlay,
    fly(): void {
      if (!own && (canvas.width !== sized[0] || canvas.height !== sized[1])) {
        engine.resize(width, height);
        sized = [canvas.width, canvas.height];
      }
      const time = performance.now() / 1000;
      start ||= time;
      flightAt(time - start, seconds, now);
      const flown = LEGS[Math.max(0, Math.min(now.leg, LEGS.length - 1))]!;
      if (now.leg !== current && now.leg < LEGS.length) {
        current = now.leg;
        valley.command(CommandKind.warp, flown.place);
        // The warm-up keeps the light as it is, so that the first turn is measured.
        if (current >= 0) {
          valley.command(CommandKind.setFlag, Flag.HOURS + flown.hour);
          valley.command(CommandKind.turnTo, flown.hour);
        }
      }
      const { camera } = engine;
      poseAt(flown, now.t, camera.position, camera.target);
      camera.roll = 0;
      const remaining = Math.ceil(start + seconds * (1 + WARM_UP / SECONDS) - time);
      if (!done && remaining !== left) {
        left = remaining;
        status.textContent = `Speed test, ${Math.max(0, left)} s left. Keep this window in front.`;
      }
    },
  };
}
