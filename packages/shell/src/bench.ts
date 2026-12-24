/** A speed test: a fixed flight that measures, tier after tier, and a report to copy. */
import type { Engine, Stats } from "@vektor/engine";
import { countedMemory, type Memory } from "./memory";
import { isPhone } from "./phone";
import type { Overlay } from "./stats";

type Vec = readonly [number, number, number];
/** Where the camera is at the start of a leg. The last one only ends the flight. */
export interface Point {
  name: string;
  eye: Vec;
  at: Vec;
  /** The leg goes straight from here to there, and the next begins with a cut. Without it: a curve through all points. */
  to?: { eye: Vec; at: Vec };
  /** Vertical angle of the lens in this leg, radians. */
  fov?: number;
}
/** One flight: the page loads again for each. */
export interface Run {
  tier: string;
  /** Of the output, such as "2560x1440". */
  size: string;
}

const WARM_UP = 3;
const PASSES = 48;

/** Where the flight is `elapsed` seconds after its start: leg -1 is the warm-up, leg `legs` the end. */
export function flightAt(
  elapsed: number,
  seconds: number,
  legs: number,
  warmUp: number,
  out = { leg: 0, t: 0 },
) {
  const at = ((elapsed - warmUp) / seconds) * legs;
  out.leg = at < 0 ? -1 : Math.min(legs, Math.floor(at));
  out.t = out.leg < 0 ? 0 : Math.min(1, at - Math.min(out.leg, legs - 1));
  return out;
}

const smooth = (a: number, b: number, c: number, d: number, t: number): number =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/** The camera on its curve through the points (Catmull-Rom), `t` of the way from point `leg` to the next. */
export function poseAt(
  points: readonly Point[],
  leg: number,
  t: number,
  eye: Float32Array,
  at: Float32Array,
): void {
  const { eye: from, at: aim, to } = points[leg]!;
  if (to) {
    for (let k = 0; k < 3; k++) {
      eye[k] = from[k]! + (to.eye[k]! - from[k]!) * t;
      at[k] = aim[k]! + (to.at[k]! - aim[k]!) * t;
    }
    return;
  }
  const last = points.length - 1;
  const a = points[Math.max(leg - 1, 0)]!;
  const b = points[leg]!;
  const c = points[Math.min(leg + 1, last)]!;
  const d = points[Math.min(leg + 2, last)]!;
  for (let k = 0; k < 3; k++) {
    eye[k] = smooth(a.eye[k]!, b.eye[k]!, c.eye[k]!, d.eye[k]!, t);
    at[k] = smooth(a.at[k]!, b.at[k]!, c.at[k]!, d.at[k]!, t);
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
  /** The game. */
  title: string;
  /** Names of the legs. */
  legs: readonly string[];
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
    `${info.title} speed test ${info.date}`,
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
  for (const [i, name] of info.legs.entries()) {
    const of = (values: Float32Array, legs = data.legs) =>
      summary(values.filter((_, k) => legs[k] === i));
    const gpu = of(data.gpuSpan, data.gpuLegs);
    const interval = of(data.interval);
    const times = timed ? [gpu.median, gpu.p95] : [interval.median];
    out.push(
      row(
        name,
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

export interface PhoneInfo extends Info {
  memory?: Memory | undefined;
  features: readonly string[];
  limits: Pick<
    GPUSupportedLimits,
    "maxStorageBufferBindingSize" | "maxBufferSize" | "maxTextureDimension2D"
  >;
}

const mb = (bytes: number): string => (bytes / 1e6).toFixed(0);

/** The same in short, for a phone's screen: at most 46 columns. */
export function phoneReport(info: PhoneInfo, data: Data): string {
  const timed = data.gpuSpan.length > 0;
  const late = data.interval.filter((ms) => ms > 20).length / Math.max(data.interval.length, 1);
  const out = [
    `${info.title} phone test ${info.date.slice(0, 16)}`,
    `Tier ${info.tier}, ${info.width}x${info.height}, scale ${num(info.scale)}, ratio ${info.dpr}`,
    info.gpu,
    info.browser,
  ];
  if (info.hidden) out.push("The page was hidden for a while: run it again.");
  if (info.memory)
    out.push(`GPU memory ${mb(info.memory.now)} MB, at most ${mb(info.memory.peak)} MB`);
  out.push("", row("ms", 13, ["median", "95 %", "worst"], 9));
  const lines: [string, Float32Array][] = [
    ["frame", data.interval],
    ["main thread", data.main],
  ];
  if (timed) lines.push(["GPU", data.gpuSpan]);
  for (const [label, values] of lines) {
    const s = summary(values);
    out.push(
      row(
        label,
        13,
        [s.median, s.p95, s.worst].map((v) => num(v, 1)),
        9,
      ),
    );
  }
  out.push(`${num(100 * late, 1)} % of ${data.interval.length} frames took over 20 ms`);
  out.push("", row("place", 18, ["95 %", ...(timed ? ["GPU"] : []), "ktris", "draws"], 7));
  for (const [i, name] of info.legs.entries()) {
    const of = (values: Float32Array, legs = data.legs) =>
      summary(values.filter((_, k) => legs[k] === i));
    out.push(
      row(
        name.slice(0, 17),
        18,
        [
          num(of(data.interval).p95, 1),
          ...(timed ? [num(of(data.gpuSpan, data.gpuLegs).median, 1)] : []),
          num(of(data.triangles).median / 1000, 0),
          num(of(data.draws).median, 0),
        ],
        7,
      ),
    );
  }
  if (timed) {
    const passes = [...data.passes].map(([label, v]) => [label, summary(v).mean] as const);
    out.push("", "Slowest passes, ms");
    for (const [label, mean] of passes.toSorted((a, b) => b[1] - a[1]).slice(0, 8))
      out.push(row(label.slice(0, 25), 26, [num(mean)], 8));
  }
  const { maxStorageBufferBindingSize, maxBufferSize, maxTextureDimension2D } = info.limits;
  out.push(
    "",
    `Limits: binding ${mb(maxStorageBufferBindingSize)} MB, buffer ${mb(maxBufferSize)} MB, ` +
      `texture ${maxTextureDimension2D}`,
    `Features: ${info.features.join(", ") || "none"}`,
  );
  return out.flatMap((line) => folded(line, 46)).join("\n");
}

/** Breaks a line between words. */
function folded(line: string, most: number): string[] {
  if (line.length <= most) return [line];
  const at = line.lastIndexOf(" ", most);
  const cut = at > 2 ? at : most;
  return [line.slice(0, cut), ...folded(`  ${line.slice(cut).trimStart()}`, most)];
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
  "touch-action:auto;user-select:text;-webkit-user-select:text;" +
  "position:fixed;z-index:50;left:50%;top:50%;translate:-50% -50%;max-width:calc(100% - 1rem);" +
  "max-height:calc(100% - 1rem);box-sizing:border-box;overflow:auto;padding:0.75rem 1rem;" +
  "background:#0b0f16;color:#eef3f8;border:1px solid #5b6b80;border-radius:8px";

const button = (label: string, press: () => void): HTMLButtonElement => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.style.cssText =
    "font:inherit;min-height:44px;padding:0.3rem 1.2rem;margin-right:0.5rem;cursor:pointer";
  b.addEventListener("click", press);
  return b;
};

function showReport(text: string, again: () => void): void {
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
    button("Run again", () => again()),
    pre,
  );
  document.body.append(panel);
  copy.focus();
}

export interface BenchSetup {
  title: string;
  points: readonly Point[];
  /** Of one flight, without the warm-up. `?bench=<n>` overrides it. */
  seconds: number;
  /** One after the other. `?tier=` flies only that one, `?size=` overrides the size. */
  runs: readonly Run[];
  /** The camera stands at each point and looks around, instead of flying from one to the next: for rooms. */
  stand?: boolean;
}

/** Looks from `eye` to `at`, turned a little to the left and then to the right. */
export function lookAround(point: Point, t: number, eye: Float32Array, at: Float32Array): void {
  const turn = (t - 0.5) * 0.7;
  const x = point.at[0] - point.eye[0];
  const z = point.at[2] - point.eye[2];
  eye.set(point.eye);
  at.set([
    point.eye[0] + x * Math.cos(turn) - z * Math.sin(turn),
    point.at[1],
    point.eye[2] + x * Math.sin(turn) + z * Math.cos(turn),
  ]);
}

const FEW = 6;
/** The speed test of a game that has no flight of its own: some seconds at each of its views. */
export function createTour(
  engine: Engine,
  title: string,
  views: Readonly<Record<string, { eye: Vec; at: Vec }>>,
) {
  const all = Object.entries(views).map(([name, pose]) => ({ name, eye: pose.eye, at: pose.at }));
  const every = Math.max(1, all.length / FEW);
  const points = Array.from(
    { length: Math.min(FEW, all.length) },
    (_, i) => all[Math.floor(i * every)]!,
  );
  return createBench(engine, {
    title,
    points: [...points, points[0]!],
    seconds: points.length * 5,
    runs: [
      { tier: "high", size: "1920x1080" },
      { tier: "medium", size: "1920x1080" },
    ],
    stand: true,
  });
}

/** The flight and what it measures: `fly` moves the camera each frame, `overlay` goes to the shell. */
export function createBench(engine: Engine, setup: BenchSetup) {
  const { title, points, runs } = setup;
  const phone = isPhone();
  const legs = points.length - 1;
  const params = new URLSearchParams(location.search);
  const { quality } = engine.context;
  const step = params.get("run");
  // `run` counts through the runs; without it a tier in the address means this one alone.
  const alone = phone || (step === null && params.has("tier"));
  const run = Number(step ?? 0);
  const store = `${title}.bench`;
  const visit = (n: number): void => {
    params.set("run", String(n));
    params.set("tier", runs[n]!.tier);
    location.replace(`?${params}`);
  };
  const leaving = !alone && step === null;
  if (leaving) {
    sessionStorage.removeItem(store);
    visit(0);
  }
  const seconds = Number(params.get("bench")) || setup.seconds;
  const warmUp = Math.min(WARM_UP, seconds / 10);
  const [width = 1920, height = 1080] = (params.get("size") ?? runs[run]?.size ?? "")
    .split("x")
    .map(Number)
    .filter(Boolean);
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  // A phone is measured as it is played.
  const own = phone && !params.has("size");
  if (!own) canvas.style.objectFit = "contain";
  const recorder = createRecorder(Math.ceil(seconds * 240));
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  status.style.cssText =
    "position:fixed;z-index:30;left:1rem;top:1rem;padding:0.3rem 0.6rem;" +
    "background:rgb(5 8 12 / 82%);color:#eef3f8";
  status.textContent = "Speed test, loading";
  document.body.append(status);

  const now = { leg: -1, t: 0 };
  let start = 0;
  let last = 0; // time of the previous frame
  let left = -1;
  let done = leaving;
  let hidden = document.hidden;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !done) hidden = true;
  });
  // What the canvas became the last time: the device may allow less than asked.
  let sized = [0, 0];

  const finish = (): void => {
    done = true;
    const { device } = engine.context;
    const info = {
      title,
      legs: points.slice(0, legs).map(({ name }) => name),
      date: new Date().toISOString(),
      gpu: gpuName(engine.context.device),
      browser: browserName(navigator.userAgent),
      tier: quality.tier,
      width: canvas.width,
      height: canvas.height,
      scale: quality.renderScale,
      dpr: devicePixelRatio,
      hidden,
      memory: countedMemory(),
      features: [...device.features],
      limits: device.limits,
    };
    const data = recorder.data();
    const mine = phone ? phoneReport(info, data) : report(info, data);
    const before = alone || run === 0 ? "" : (sessionStorage.getItem(store) ?? "");
    const text = before ? `${before}\n\n${mine}` : mine;
    if (!alone && run + 1 < runs.length) {
      sessionStorage.setItem(store, text);
      return visit(run + 1);
    }
    status.remove();
    console.log(text);
    showReport(text, () => (alone ? location.reload() : visit(0)));
    document.documentElement.dataset["bench"] = "done";
  };

  const overlay: Overlay = {
    ticks: (ms) => recorder.ticks(ms),
    packet() {},
    frame(time, mainMs, stats) {
      if (done) return;
      if (now.leg === legs) return finish();
      recorder.frame(now.leg, time - last, mainMs, stats);
      last = time;
    },
  };

  return {
    overlay,
    /** The leg the camera is on: -1 during the warm-up. */
    get leg(): number {
      return now.leg;
    },
    /** The clock starts now, not at the first `fly`: call it when everything is loaded. */
    begin(): void {
      start = 0;
      left = -1;
    },
    fly(): void {
      if (!own && (canvas.width !== sized[0] || canvas.height !== sized[1])) {
        engine.resize(width, height);
        sized = [canvas.width, canvas.height];
      }
      const time = performance.now() / 1000;
      start ||= time;
      flightAt(time - start, seconds, legs, warmUp, now);
      const { camera } = engine;
      const leg = Math.max(0, Math.min(now.leg, legs - 1));
      if (setup.stand) lookAround(points[leg]!, now.t, camera.position, camera.target);
      else poseAt(points, leg, now.t, camera.position, camera.target);
      camera.roll = 0;
      camera.fov = points[leg]!.fov ?? camera.fov;
      const remaining = Math.ceil(start + seconds + warmUp - time);
      if (!done && remaining !== left) {
        left = remaining;
        const part = alone ? "" : ` ${run + 1} of ${runs.length}`;
        status.textContent = `Speed test${part}, ${Math.max(0, left)} s left. Keep this window in front.`;
      }
    },
  };
}
