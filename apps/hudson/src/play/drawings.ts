/** What the menu and the crossing draw: places, aircraft, the sky, awards, and the map of the long ways. All of it is SVG by hand. */
import { type Place, PLACES } from "../places";
import type { SkyKind } from "../weather";
import { type Degrees, ISLANDS, PEAKS, SEAS } from "./crossing-map";
import type { Award } from "./jobs/logbook";
import type { Route } from "./route";

const SVG = "http://www.w3.org/2000/svg";
export const draw = (
  parent: Element,
  tag: string,
  of: Readonly<Record<string, string | number>>,
  text = "",
): SVGElement => {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(of)) node.setAttribute(k, String(v));
  node.textContent = text;
  parent.append(node);
  return node;
};
/** An empty picture; who reads the page with the ears is told in words beside it. */
export const sheet = (width: number, height: number, name: string): SVGSVGElement => {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("class", name);
  svg.setAttribute("aria-hidden", "true");
  return svg;
};

/** Where the names of a place lie, for a place without an outline: `width` by `height`, north is up. */
export function plotted(
  labels: Place["labels"],
  width: number,
  height: number,
): { x: number; y: number; water: boolean }[] {
  const xs = labels.map((l) => l.x);
  const zs = labels.map((l) => l.z);
  const [west, east] = [Math.min(...xs), Math.max(...xs)];
  const [north, south] = [Math.min(...zs), Math.max(...zs)];
  const edge = 14;
  const scale = Math.min(
    (width - 2 * edge) / Math.max(east - west, 1),
    (height - 2 * edge) / Math.max(south - north, 1),
  );
  return labels.map(({ x, z, water }) => ({
    x: width / 2 + (x - (west + east) / 2) * scale,
    y: height / 2 + (z - (north + south) / 2) * scale,
    water,
  }));
}
/** A place in lines: its outline, or where its names lie. */
export function placePicture(place: Place): SVGSVGElement {
  const svg = sheet(520, 180, "hd-outline");
  if (place.outline) draw(svg, "path", { d: place.outline });
  else
    for (const { x, y, water } of plotted(place.labels, 520, 180))
      draw(svg, "circle", { cx: x, cy: y, r: water ? 9 : 4, class: water ? "water" : "town" });
  return svg;
}

const WING = "M10 24Q7 24 7 28V33Q7 36 11 36H109Q113 36 113 33V28Q113 24 110 24Z";
const BODY = "M60 8C64 10 66 18 65 27L62 70H58L55 27C54 18 56 10 60 8Z";
const TAIL = "M45 62H75Q78 62 78 66V68H42V66Q42 62 45 62Z";
/** From above, by `Aircraft`. */
const MACHINES: readonly (readonly string[])[] = [
  [WING, BODY, TAIL, "M47 8H73"],
  ["M41 10Q45 4 48 10L47 54H43ZM79 10Q75 4 72 10L73 54H77Z", WING, BODY, TAIL, "M47 8H73"],
  [
    "M46 16V46M74 16V46",
    "M60 12C70 12 71 24 70 32C69 42 64 46 60 46C56 46 51 42 50 32C49 24 50 12 60 12Z",
    "M58 45L59 73H61L62 45ZM51 65H69V68H51ZM66 66V78",
    "M17 15L103 45",
  ],
];
export function aircraftPicture(aircraft: number): SVGSVGElement {
  const svg = sheet(120, 84, "hd-machine");
  for (const d of MACHINES[aircraft]!) draw(svg, "path", { d });
  return svg;
}

/** Top and bottom of the sky by the hour; between two lines it is mixed. */
const SKIES: readonly (readonly [number, string, string])[] = [
  [0, "#070c18", "#131e36"],
  [5, "#121b36", "#3b3a5c"],
  [6.5, "#3d5a8a", "#eda877"],
  [8.5, "#4a86bd", "#b9d6e6"],
  [16, "#4a86bd", "#c3dae4"],
  [18.5, "#41557f", "#f0a566"],
  [20.5, "#16203c", "#57496a"],
  [22, "#070c18", "#131e36"],
  [24, "#070c18", "#131e36"],
];
const mix = (a: string, b: string, t: number): string =>
  `rgb(${[1, 3, 5]
    .map((i) => {
      const [p, q] = [parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16)];
      return Math.round(p + (q - p) * t);
    })
    .join(" ")})`;
export function skyColours(hour: number): [top: string, bottom: string] {
  const i = Math.max(
    1,
    SKIES.findIndex(([from]) => from > hour),
  );
  const [a, b] = [SKIES[i - 1]!, SKIES[i]!];
  const t = (hour - a[0]) / (b[0] - a[0]);
  return [mix(a[1], b[1], t), mix(a[2], b[2], t)];
}
const CLOUD = "q-9 0 -9 -7t9 -7q3 -10 14 -9t13 9q11 -1 11 7t-10 7Z";
/** The sky at a glance: the hour by its colours and where the sun or the moon stands, the weather by what is in it. */
export function skyPicture(sky: SkyKind, hour: number): SVGSVGElement {
  const svg = sheet(160, 84, "hd-sky");
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  const [top, bottom] = skyColours(hour);
  const defs = draw(svg, "defs", {});
  // Of the same hour it is the same, so that two of them may share the name.
  const id = `hd-sky-${Math.round(hour * 100)}`;
  const fill = draw(defs, "linearGradient", { id, x1: 0, y1: 0, x2: 0, y2: 1 });
  draw(fill, "stop", { offset: 0, "stop-color": top });
  draw(fill, "stop", { offset: 1, "stop-color": bottom });
  draw(svg, "rect", { width: 160, height: 84, fill: `url(#${id})` });
  const day = hour > 6 && hour < 19.5;
  const way = day ? (hour - 6) / 13.5 : ((hour + 4.5) % 24) / 10.5;
  const [x, y] = [14 + 132 * way, 74 - 56 * Math.sin(Math.PI * way)];
  const grey = sky === "overcast" || sky === "rain" || sky === "snow";
  draw(svg, "circle", {
    cx: x,
    cy: y,
    r: day ? 8 : 5,
    fill: day ? "#ffe7b0" : "#dfe6ee",
    opacity: grey ? 0.25 : 1,
  });
  const clouds = { clear: 0, scattered: 3, overcast: 6, fog: 0, rain: 6, snow: 6 }[sky];
  const paint = grey ? "#8b97a5" : "#f4f1ea";
  for (let i = 0; i < clouds; i++)
    draw(svg, "path", {
      d: `M${grey ? 10 + i * 24 : 22 + i * 50} ${grey ? 30 + (i % 2) * 6 : 30 + ((i * 17) % 26)}${CLOUD}`,
      fill: paint,
      opacity: day ? 0.92 : 0.45,
    });
  if (sky === "fog")
    for (let i = 0; i < 4; i++)
      draw(svg, "path", {
        d: `M${i % 2 ? 0 : 14} ${52 + i * 9}H${i % 2 ? 140 : 160}`,
        stroke: "#eef1f3",
        "stroke-width": 6,
        opacity: 0.25 + i * 0.13,
      });
  if (sky === "rain" || sky === "snow")
    for (let i = 0; i < 14; i++) {
      const [a, b] = [8 + i * 11, 46 + ((i * 13) % 30)];
      if (sky === "rain") draw(svg, "path", { d: `M${a} ${b}l-3 9`, stroke: "#cfe2ee" });
      else draw(svg, "circle", { cx: a, cy: b, r: 1.8, fill: "#fff" });
    }
  return svg;
}

/** What stands on each badge, 24 by 24. */
const BADGES: Readonly<Record<Award, string>> = {
  first: "M8 20L10 4M16 20L14 4M12 6V8M12 11V13M12 16V19",
  feather: "M5 19C7 10 12 5 19 5C19 12 14 17 7 17M5 19L14 10",
  three: "M6 13L9 7L12 13ZM12 13L15 7L18 13ZM9 19L12 13L15 19Z",
  across: "M4 9H15A2.5 2.5 0 1 0 12.5 6.5M4 13H19M4 17H12A2 2 0 1 1 10 19",
  night: "M15 5A8 8 0 1 0 19 15A7 7 0 0 1 15 5Z",
  skies: "M7 14A3 3 0 0 1 7 8A5 5 0 0 1 16 8A3 3 0 0 1 17 14ZM8 17V20M12 17V20M16 17V20",
  buzzard: "M3 10Q8 6 12 11Q16 6 21 10Q16 10 12 15Q8 10 3 10Z",
  places:
    "M12 21C7 14 6 12 6 9A6 6 0 0 1 18 9C18 12 17 14 12 21ZM12 7A2 2 0 1 0 12 11A2 2 0 1 0 12 7Z",
  mail: "M4 7H20V18H4ZM4 7L12 13L20 7",
  gold: "M12 4L14.4 9.3L20 10L15.8 13.8L17 19.5L12 16.6L7 19.5L8.2 13.8L4 10L9.6 9.3Z",
  week: "M5 6H19V19H5ZM5 10H19M9 4V7M15 4V7",
  hours: "M12 4A8 8 0 1 0 12 20A8 8 0 1 0 12 4ZM12 8V12L15 14",
};
export function badge(award: Award): SVGSVGElement {
  const svg = sheet(40, 46, "hd-badge");
  draw(svg, "path", { class: "ribbon", d: "M13 28L10 45L20 39L30 45L27 28Z" });
  draw(svg, "circle", { cx: 20, cy: 19, r: 17 });
  draw(svg, "path", { class: "sign", d: BADGES[award], transform: "translate(8 7)" });
  return svg;
}

/** By the order of the ways. */
export const WAY_COLOURS = ["#f3b765", "#8fc7de", "#ec9a86", "#a8d79f", "#c9b2ea"] as const;
export const colourOf = (way: number): string => WAY_COLOURS[way % WAY_COLOURS.length]!;

/** Degrees to a picture with north up that holds all of `points`, with `edge` around them. */
export function northUp(
  points: readonly Degrees[],
  width: number,
  height: number,
  edge: number,
): (at: Degrees) => [number, number] {
  const lats = points.map(([lat]) => lat);
  const lons = points.map(([, lon]) => lon);
  const [lat, lon] = [
    (Math.min(...lats) + Math.max(...lats)) / 2,
    (Math.min(...lons) + Math.max(...lons)) / 2,
  ];
  const narrow = Math.cos((lat * Math.PI) / 180);
  const wide = (Math.max(...lons) - Math.min(...lons)) * narrow;
  const tall = Math.max(...lats) - Math.min(...lats);
  const scale = Math.min(
    (width - 2 * edge) / Math.max(wide, 0.1),
    (height - 2 * edge) / Math.max(tall, 0.1),
  );
  return ([a, b]) => [width / 2 + (b - lon) * narrow * scale, height / 2 - (a - lat) * scale];
}
const degrees = ({ clock }: Place): Degrees => [clock.latitude, clock.longitude];

/** The long ways on one map, `picked` in full colour. `pick` is called when a line is pressed; without it there are no names. */
export function waysMap(
  ways: readonly Route[],
  picked: number,
  pick?: (way: number) => void,
): SVGSVGElement {
  const [width, height] = pick ? [480, 270] : [160, 84];
  const svg = sheet(width, height, "hd-ways");
  const stops = new Set(ways.flatMap((way) => way.stages));
  const point = northUp([...stops].map(degrees), width, height, pick ? 34 : 12);
  const outline = (line: readonly Degrees[]): string =>
    `M${line.map((p) => point(p).map(Math.round).join(" ")).join("L")}Z`;
  for (const sea of SEAS) draw(svg, "path", { class: "sea", d: outline(sea) });
  for (const island of ISLANDS) draw(svg, "path", { class: "island", d: outline(island) });
  const size = pick ? 0.62 : 0.3;
  for (const [latitude, longitude, tall] of PEAKS) {
    const [x, y] = point([latitude, longitude]);
    const s = tall * size;
    draw(svg, "path", { class: "peak", d: `M${x - s} ${y}L${x} ${y - s * 1.25}L${x + s} ${y}Z` });
  }
  const order = ways.map((_, i) => i).filter((i) => i !== picked);
  if (ways[picked]) order.push(picked);
  for (const i of order) {
    const d = `M${ways[i]!.stages.map((p) => point(degrees(p)).map(Math.round).join(" ")).join("L")}`;
    draw(svg, "path", { class: i === picked ? "way on" : "way", d, stroke: colourOf(i) });
    if (pick)
      draw(svg, "path", { class: "grip", d }).addEventListener("click", () => {
        pick(i);
      });
  }
  if (!pick) return svg;
  const shown = ways[picked]?.stages ?? [];
  // Other places of the menu are on it, too, as far as it reaches.
  for (const place of PLACES) {
    const [x, y] = point(degrees(place));
    if (x < 0 || y < 0 || x > width || y > height) continue;
    const at = shown.indexOf(place);
    draw(svg, "circle", { class: at < 0 ? "stop" : "stop on", cx: x, cy: y, r: at < 0 ? 3 : 5 });
    if (at < 0) continue;
    const left = x > width * 0.6;
    draw(
      svg,
      "text",
      { x: x + (left ? -10 : 10), y: y + 5, "text-anchor": left ? "end" : "start" },
      place.name,
    );
  }
  return svg;
}
