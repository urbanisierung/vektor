/** The picture between two stages of a long way: a map, what lies in between, and a moment to stop it. */
import { type Degrees, ISLANDS, PEAKS, projection, SEAS } from "./crossing-map";
import { called, type Route } from "./route";
import "./crossing.css";

const SVG = "http://www.w3.org/2000/svg";
/** Seconds until it goes on by itself. */
const WAIT = 10;

const draw = (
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

function picture({ stages, kilometres }: Route, next: number): SVGSVGElement {
  const map = document.createElementNS(SVG, "svg");
  map.setAttribute("viewBox", "0 0 480 260");
  map.setAttribute("preserveAspectRatio", "xMidYMid slice");
  map.setAttribute("aria-hidden", "true");
  const point = projection(stages.map(({ clock }) => [clock.latitude, clock.longitude]));
  const outline = (line: readonly Degrees[]): string =>
    `M${line.map((p) => point(p).map(Math.round).join(" ")).join("L")}Z`;
  for (const sea of SEAS) draw(map, "path", { class: "sea", d: outline(sea) });
  for (const island of ISLANDS) draw(map, "path", { class: "island", d: outline(island) });
  const at = stages.map(({ clock }) => point([clock.latitude, clock.longitude]));
  for (const [latitude, longitude, size] of PEAKS) {
    const [x, y] = point([latitude, longitude]);
    // Not behind a name.
    if (
      at.some(([p, q], i) => Math.abs(x - p) < 56 && Math.abs(y - 6 - q - (i % 2 ? -24 : 28)) < 24)
    )
      continue;
    const top = y - size * 1.25;
    draw(map, "path", { class: "peak", d: `M${x - size} ${y}L${x} ${top}L${x + size} ${y}Z` });
    draw(map, "path", {
      class: "snow",
      d: `M${x - size * 0.36} ${top + size * 0.45}L${x} ${top}L${x + size * 0.36} ${top + size * 0.45}L${x} ${top + size * 0.3}Z`,
    });
  }
  at.slice(1).forEach(([x, y], i) => {
    const [fromX, fromY] = at[i]!;
    const line = draw(map, "line", { x1: fromX, y1: fromY, x2: x, y2: y, pathLength: 1 });
    line.setAttribute("class", i + 1 < next ? "way flown" : i + 1 === next ? "way now" : "way");
  });
  at.forEach(([x, y], i) => {
    draw(map, "circle", { class: i <= next ? "stop flown" : "stop", cx: x, cy: y, r: 5 });
    // Above and below the way in turn, so that two that lie close do not meet.
    const place = {
      x: i === 0 ? x - 8 : i === at.length - 1 ? x + 30 : x,
      y: y + (i % 2 ? -27 : 24),
      "text-anchor": i === 0 ? "start" : i === at.length - 1 ? "end" : "middle",
    };
    draw(map, "text", place, stages[i]!.name);
    if (i > 0)
      draw(map, "text", { ...place, y: place.y + 14, class: "far" }, `${kilometres[i]} km`);
  });
  return map;
}

const button = (label: string, press: () => void): HTMLButtonElement => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.addEventListener("click", press);
  return b;
};
const words = (tag: string, text: string): HTMLElement => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};

export interface CrossingHost {
  /** On to the next place. */
  go(): void;
  /** Stay and fly here. */
  stay(): void;
  /** All of it anew. */
  again(): void;
}

export function createCrossing(root: HTMLElement, host: CrossingHost) {
  const box = document.createElement("div");
  box.className = "hd-menu hd-crossing";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  root.append(box);
  let timer = 0;

  const close = (): void => {
    clearInterval(timer);
    box.hidden = true;
  };
  const stay = (): void => {
    close();
    host.stay();
  };

  /** After stage `done`, from 0. After the last it is the arrival. */
  const open = (way: Route, done: number): void => {
    const { stages, kilometres } = way;
    const next = done + 1;
    const there = stages[next];
    const title = there ? `On to ${called(there)}` : `Arrived in ${way.name}`;
    box.setAttribute("aria-label", title);
    const panel = document.createElement("div");
    panel.className = "hd-panel";
    const foot = document.createElement("footer");
    panel.append(words("h2", title), picture(way, there ? next : done));
    if (there) {
      const far = kilometres[next]! - kilometres[done]!;
      panel.append(words("p", `${way.onTheWay[next]} These ${far} km pass in a moment.`));
      let left = WAIT;
      const go = button(`Fly on (${left})`, () => {
        close();
        host.go();
      });
      foot.append(go, button("Stay here", stay));
      // Not behind one's back: a hidden page waits.
      timer = window.setInterval(() => {
        if (document.hidden) return;
        go.textContent = `Fly on (${--left})`;
        if (left <= 0) go.click();
      }, 1000);
    } else {
      panel.append(words("p", `${kilometres[done]} km from Karlsruhe, ${way.arrived}`));
      foot.append(button("Look around", stay), button("Once more from Karlsruhe", host.again));
    }
    panel.append(foot);
    box.replaceChildren(panel);
    box.hidden = false;
    (foot.firstElementChild as HTMLElement).focus();
  };
  box.addEventListener("keydown", (e) => {
    const all = [...box.querySelectorAll("button")];
    const by = { Tab: e.shiftKey ? -1 : 1, ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    all[(all.indexOf(e.target as HTMLButtonElement) + by + all.length) % all.length]!.focus();
  });

  return {
    open,
    /** As the button "Stay here". */
    leave: stay,
    get isOpen(): boolean {
      return !box.hidden;
    },
  };
}
