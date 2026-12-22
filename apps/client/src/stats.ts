/** The `?stats` overlay. Loaded only when asked for. */
import type { Stats } from "@vektor/engine";

export interface Line {
  text: string;
  over: boolean;
}

const REFRESH = 500; // ms
const MAIN_LIMIT = 2;
const TOTAL_LIMIT = 8.3;

/** The budgets of docs/plan/README.md and the pass labels that count towards each. */
const GROUPS: readonly (readonly [string, number, readonly string[]])[] = [
  ["shadow", 1.2, ["shadow", "shadowmap"]],
  [
    "prepass",
    0.6,
    ["cull", "cull glass", "cull late", "prepass", "prepass late", "pyramid", "pyramid late"],
  ],
  ["screen", 2.0, ["hiz", "occlusion", "reflections"]],
  ["opaque", 2.2, ["lightgrid", "opaque", "glass"]],
  ["fog", 0.6, ["fog", "fog composite"]],
  ["particles", 0.7, ["particles", "particles add", "particles oit", "skid marks"]],
  ["post", 1.0, ["bloom", "meter", "grade", "taa"]],
];
const GROUP_OF = new Map(GROUPS.flatMap(([, , labels], i) => labels.map((l) => [l, i] as const)));
const OTHER = GROUPS.length;

const line = (label: string, value: string, over = false): Line => ({
  text: `${label.padEnd(14)}${value}`,
  over,
});

export function createStats(show: (lines: readonly Line[]) => void) {
  let since: number | undefined;
  let frames = 0;
  let main = 0;
  let ticks = 0;
  let tickPeak = 0;
  let tickFrame = 0;
  let packets = 0;
  let packetPeak = 0;
  let packetFrame = 0;
  let drawCalls = 0;
  let culled = 0;
  let timed = 0; // frames with GPU times
  const gpu = new Float64Array(OTHER + 1);
  const add = (ms: number, label: string): void => {
    const i = GROUP_OF.get(label) ?? OTHER;
    gpu[i] = gpu[i]! + ms;
  };
  const reset = (): void => {
    frames = main = ticks = tickPeak = packets = packetPeak = drawCalls = culled = timed = 0;
    gpu.fill(0);
  };

  const lines = (elapsed: number, scale: number): Line[] => {
    const mean = (sum: number): number => sum / frames;
    const fps = (frames * 1000) / elapsed;
    const out = [
      line("fps", fps.toFixed(fps < 10 ? 1 : 0)),
      line(
        "main",
        `${mean(main).toFixed(2)} / ${MAIN_LIMIT.toFixed(1)} ms`,
        mean(main) > MAIN_LIMIT,
      ),
      line("sim ticks", `${mean(ticks).toFixed(2)} ms, peak ${tickPeak.toFixed(2)}`),
      line("packets", `${mean(packets).toFixed(2)} ms, peak ${packetPeak.toFixed(2)}`),
      line("draw calls", mean(drawCalls).toFixed(0)),
      line("culled", mean(culled).toFixed(0)),
      line("render scale", scale.toFixed(2)),
    ];
    if (timed === 0)
      return [...out, { text: "GPU timing not available in this browser", over: false }];
    let total = 0;
    for (let i = 0; i <= OTHER; i++) {
      const ms = gpu[i]! / timed;
      total += ms;
      const [name, limit] = GROUPS[i] ?? ["other", Infinity];
      const budget = limit === Infinity ? "" : ` / ${limit.toFixed(1)}`;
      out.push(line(`gpu ${name}`, `${ms.toFixed(2)}${budget} ms`, ms > limit));
    }
    out.push(line("gpu total", `${total.toFixed(2)} / ${TOTAL_LIMIT} ms`, total > TOTAL_LIMIT));
    return out;
  };

  return {
    /** Time spent in this frame's sim ticks. */
    ticks(ms: number): void {
      tickFrame += ms;
    },
    /** Time spent taking in one packet. */
    packet(ms: number): void {
      packetFrame += ms;
    },
    /** Once per frame. `mainMs` is the frame callback; packets arrive outside it and are added. */
    frame(now: number, mainMs: number, stats: Stats, scale: number): void {
      frames++;
      main += mainMs + packetFrame;
      ticks += tickFrame;
      tickPeak = Math.max(tickPeak, tickFrame);
      packets += packetFrame;
      packetPeak = Math.max(packetPeak, packetFrame);
      tickFrame = packetFrame = 0;
      drawCalls += stats.drawCalls;
      culled += stats.culled;
      if (stats.gpu.size > 0) {
        timed++;
        stats.gpu.forEach(add);
      }
      if (since === undefined) {
        since = now;
        reset();
      } else if (now - since >= REFRESH) {
        show(lines(now - since, scale));
        since = now;
        reset();
      }
    },
  };
}

export type Overlay = ReturnType<typeof createStats>;

/** The overlay on the page, top right under the feed. */
export function showStats(): Overlay {
  const box = document.createElement("div");
  box.style.cssText =
    "position:fixed;top:min(11rem,calc(100% - 17rem));right:1rem;z-index:20;pointer-events:none;" +
    "white-space:pre;font:11px/1.3 ui-monospace,Menlo,Consolas,monospace;color:#dfe7ef;" +
    "background:rgb(5 8 12 / 82%);padding:0.4rem 0.6rem";
  document.body.append(box);
  const rows: HTMLDivElement[] = [];
  return createStats((lines) => {
    while (rows.length < lines.length) rows.push(box.appendChild(document.createElement("div")));
    rows.forEach((row, i) => {
      const { text = "", over = false } = lines[i] ?? {};
      row.textContent = text;
      row.style.color = over ? "#ff5147" : "";
    });
  });
}
