/** A lap as lines along the road: what was lost, speed, feet, hands. This lap in violet over the best one in amber. */
import type { Compared } from "./trace";
import { behind, EVERY } from "./trace";

const WIDE = 600;
const LABEL = 8;

interface Panel {
  name: string;
  high: number;
  /** Value at the bottom and at the top; `line`: where nothing is. */
  from: number;
  to: number;
  line: number;
  of(it: Compared, best: boolean): ((i: number) => number) | null;
}

const panels = (it: Compared): Panel[] => {
  let loss = 0.1;
  for (let i = 0; i < it.lap.clock.length; i++) loss = Math.max(loss, Math.abs(behind(it, i)));
  let fast = 50;
  for (const lap of [it.lap, it.best]) for (const v of lap?.speed ?? []) fast = Math.max(fast, v);
  const all: Panel[] = [
    {
      name: "km/h",
      high: 92,
      from: 0,
      to: fast * 1.04,
      line: 0,
      of: ({ lap, best }, old) => {
        const from = old ? best : lap;
        return from && ((i) => from.speed[i]!);
      },
    },
    {
      name: "Throttle, brake",
      high: 46,
      from: -1.08,
      to: 1.08,
      line: 0,
      of: ({ lap, best }, old) => {
        const from = old ? best : lap;
        return from && ((i) => from.feet[i]!);
      },
    },
    {
      name: "Right, left",
      high: 40,
      from: -1.08,
      to: 1.08,
      line: 0,
      of: ({ lap, best }, old) => {
        const from = old ? best : lap;
        return from && ((i) => from.steer[i]!);
      },
    },
  ];
  if (it.best)
    all.unshift({
      name: `Behind the best, \u00b1${loss.toFixed(1)} s`,
      high: 46,
      from: -loss * 1.08,
      to: loss * 1.08,
      line: 0,
      of: (both, old) => (old ? null : (i) => behind(both, i)),
    });
  return all;
};

/** `cursor`: a place along the lap to mark, or -1. `bends`: metres, for the scale below. */
export function drawTrace(it: Compared, cursor = -1, bends: readonly number[] = []): SVGElement {
  const n = it.lap.clock.length;
  const x = (i: number): string => ((i / (n - 1)) * WIDE).toFixed(1);
  const parts: string[] = [];
  let top = 0;
  for (const panel of panels(it)) {
    const y = (v: number): string =>
      (top + panel.high * (1 - (v - panel.from) / (panel.to - panel.from))).toFixed(1);
    parts.push(
      `<path class="zero" d="M0 ${y(panel.line)}H${WIDE}"/>`,
      ...[true, false].map((old) => {
        const of = panel.of(it, old);
        if (!of) return "";
        let d = "";
        for (let i = 0; i < n; i++) d += `${i ? "L" : "M"}${x(i)} ${y(of(i))}`;
        return `<path class="${old ? "best" : "lap"}" d="${d}"/>`;
      }),
      `<text x="2" y="${top + LABEL + 2}">${panel.name}</text>`,
    );
    top += panel.high + 8;
  }
  const scale = bends.map((s, k) => {
    const at = ((s / (n * EVERY)) * WIDE).toFixed(1);
    return `<path class="bend" d="M${at} 0V${top - 4}"/><text class="bend" x="${at}" y="${top + 8}">${k + 1}</text>`;
  });
  const mark = cursor >= 0 ? `<path class="cursor" d="M${x(cursor)} 0V${top - 4}"/>` : "";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${WIDE} ${top + (bends.length ? 12 : 0)}`);
  svg.setAttribute("class", "ps-trace");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Your last lap along the road, against your best one");
  svg.innerHTML = scale.join("") + parts.join("") + mark;
  return svg;
}

const feet = (v: number): string =>
  v > 0.02
    ? `throttle ${Math.round(v * 100)} %`
    : v < -0.02
      ? `brake ${Math.round(-v * 100)} %`
      : "no pedal";
const hands = (v: number): string =>
  Math.abs(v) < 0.02
    ? "straight"
    : `${v > 0 ? "right" : "left"} ${Math.round(Math.abs(v) * 100)} %`;

/** The same in numbers, at one place: the chart's colours are not the only way to tell the two apart. */
export function readAt(it: Compared, i: number): string[] {
  const row = (name: string, lap: Compared["lap"]): string =>
    `${name}: ${Math.round(lap.speed[i]! * 3.6)} km/h, ${feet(lap.feet[i]!)}, ${hands(lap.steer[i]!)}`;
  const out = [row("This lap, violet", it.lap)];
  if (it.best) {
    const late = behind(it, i);
    out.push(row("Best, amber", it.best));
    out.push(`${Math.abs(late).toFixed(2)} s ${late > 0 ? "behind" : "ahead"} here`);
  }
  return out;
}
