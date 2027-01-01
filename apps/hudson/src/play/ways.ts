/** The long ways in the menu: a small map with all of them, a card each, and the stages of the one that is chosen. */
import { HERE } from "../places";
import { type Degrees, ISLANDS, PEAKS, SEAS } from "./crossing-map";
import { colourOf, draw, sheet } from "./drawings";
import { type Route, ROUTES, stageOf } from "./route";
import { HIGH, overview, WIDE } from "./ways-map";
import "./ways.css";

const make = (tag: string, text = "", name = ""): HTMLElement => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = name;
  return node;
};
const button = (press: () => void, name = "", text = ""): HTMLButtonElement => {
  const b = make("button", text, name) as HTMLButtonElement;
  b.type = "button";
  b.addEventListener("click", press);
  return b;
};
const minutesText = (minutes: number): string => `${minutes} min`;

/** Sea, islands and mountains. */
function ground(name: string): SVGSVGElement {
  const map = sheet(WIDE, HIGH, name);
  const point = overview(ROUTES);
  const outline = (line: readonly Degrees[]): string =>
    `M${line.map((p) => point(p).map(Math.round).join(" ")).join("L")}Z`;
  for (const sea of SEAS) draw(map, "path", { class: "sea", d: outline(sea) });
  for (const island of ISLANDS) draw(map, "path", { class: "island", d: outline(island) });
  for (const [latitude, longitude, size] of PEAKS) {
    const [x, y] = point([latitude, longitude]);
    const r = size * 0.42;
    draw(map, "path", { class: "peak", d: `M${x - r} ${y}L${x} ${y - r * 1.3}L${x + r} ${y}Z` });
  }
  return map;
}
const lineOf = (way: Route, point: ReturnType<typeof overview>): string =>
  `M${way.stages
    .map(({ clock }) => point([clock.latitude, clock.longitude]))
    .map((p) => p.map((v) => Math.round(v * 10) / 10).join(" "))
    .join("L")}`;
/** All of them at a glance, for the menu's first page. */
export function waysPicture(): SVGSVGElement {
  const map = ground("hd-ways-map hd-ways-small");
  // Its foot lies under the ticket's words, so the north must not be cut.
  map.setAttribute("preserveAspectRatio", "xMidYMin slice");
  const point = overview(ROUTES);
  ROUTES.forEach((way, i) =>
    draw(map, "path", { class: "line", d: lineOf(way, point), stroke: colourOf(i) }),
  );
  return map;
}

/** All ways from Karlsruhe; a click on one chooses it, as its card does. */
function picture(chosen: Route, choose: (way: Route) => void): SVGSVGElement {
  // The cards say the same in words.
  const map = ground("hd-ways-map");
  const point = overview(ROUTES);
  // The chosen one last, over the others.
  for (const way of [...ROUTES.filter((w) => w !== chosen), chosen]) {
    const at = way.stages.map(({ clock }) => point([clock.latitude, clock.longitude]));
    const d = lineOf(way, point);
    const group = draw(map, "g", { class: way === chosen ? "way chosen" : "way" });
    draw(group, "path", { class: "touch", d });
    draw(group, "path", { class: "line", d, stroke: colourOf(ROUTES.indexOf(way)) });
    at.forEach(([x, y], i) => {
      draw(group, "circle", { cx: x, cy: y, r: way === chosen ? 4 : 2.5 });
      const last = i === at.length - 1;
      if (i === 0 || (!last && way !== chosen)) return;
      // The end's name stands under it, the others beside the way; all of them inside the picture.
      const left = last ? x > WIDE / 2 : x > 90 && (x <= WIDE / 2 || x > WIDE - 90);
      const [dx, dy] = last ? [-8, 19] : [9, 4];
      draw(
        group,
        "text",
        { x: x + (left ? -dx : dx), y: y + dy, "text-anchor": left ? "end" : "start" },
        way.stages[i]!.name,
      );
    });
    group.addEventListener("click", () => choose(way));
  }
  const [x, y] = point([
    ROUTES[0]!.stages[0]!.clock.latitude,
    ROUTES[0]!.stages[0]!.clock.longitude,
  ]);
  draw(map, "circle", { class: "home", cx: x, cy: y, r: 5 });
  draw(map, "text", { class: "home", x: x + 10, y: y - 2 }, "Karlsruhe");
  return map;
}

/** `start`: flies a stage, from 0. */
export function createWays(start: (way: Route, stage: number) => void) {
  let chosen = ROUTES.find((way) => stageOf(way, HERE) > 0) ?? ROUTES[0]!;
  const box = make("div", "", "hd-ways");

  const fill = (focus = false): void => {
    const choose = (way: Route): void => {
      chosen = way;
      fill(true);
    };
    const list = make("div", "", "hd-ways-list");
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", "Long flights from Karlsruhe");
    for (const way of ROUTES) {
      const card = button(() => choose(way), "hd-way");
      card.append(
        make("b", way.name.replace(/^the /, "The ")),
        make("small", `${way.kilometres.at(-1)} km, ${minutesText(way.minutes)}`),
        make("span", way.character),
      );
      card.style.setProperty("--way", colourOf(ROUTES.indexOf(way)));
      card.setAttribute("aria-pressed", String(way === chosen));
      list.append(card);
    }
    const go = button(() => start(chosen, 0), "hd-way-go", `Fly from Karlsruhe to ${chosen.name}`);
    const stages = make("div", "", "hd-way-stages");
    chosen.stages.forEach((place, i) => {
      const b = button(() => start(chosen, i), "", `${i + 1}. ${place.name}`);
      // Karlsruhe stands in every list.
      b.setAttribute("aria-label", `To ${chosen.name}, stage ${i + 1}: ${place.name}`);
      stages.append(b);
    });
    const both = make("div", "", "hd-ways-both");
    both.append(picture(chosen, choose), list);
    box.replaceChildren(
      make("h3", "Long flights from Karlsruhe"),
      both,
      make("p", chosen.about),
      go,
      make(
        "p",
        "It flies by itself until you touch the stick. Or begin with a stage:",
        "hd-way-or",
      ),
      stages,
    );
    if (focus)
      box.querySelector<HTMLElement>('[aria-pressed="true"]')!.focus({ preventScroll: true });
  };

  return (): HTMLElement => {
    fill();
    return box;
  };
}
