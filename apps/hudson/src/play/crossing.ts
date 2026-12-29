/** The picture between two stages of the way to Venice: a map, what lies in between, and a moment to stop it. */
import { KILOMETRES, ON_THE_WAY, STAGES } from "./route";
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

/** Degrees to the 480 by 300 of the picture; south lies to the right, so that the way runs along it. */
const point = (latitude: number, longitude: number): [number, number] => [
  54 + (48.93 - latitude) * 104,
  214 - (longitude - 8.28) * 37,
];
/** Peaks along the main ridge and north of it: latitude, longitude, size. */
const PEAKS: readonly (readonly [number, number, number])[] = [
  [47.42, 10.98, 13],
  [47.36, 10.45, 11],
  [47.1, 11.5, 13],
  [47.0, 10.7, 15],
  [47.07, 12.35, 16],
  [46.96, 11.7, 14],
  [47.3, 11.6, 11],
  [46.95, 9.9, 13],
  [46.62, 12.3, 13],
  [46.43, 11.85, 14],
  [46.4, 12.6, 11],
  [46.75, 11.2, 12],
  [46.5, 10.55, 16],
  [46.6, 13.1, 10],
];

function picture(next: number): SVGSVGElement {
  const map = document.createElementNS(SVG, "svg");
  map.setAttribute("viewBox", "0 0 480 260");
  map.setAttribute("preserveAspectRatio", "xMidYMid slice");
  map.setAttribute("aria-hidden", "true");
  for (const [latitude, longitude, size] of PEAKS) {
    const [x, y] = point(latitude, longitude);
    const top = y - size * 1.25;
    draw(map, "path", { class: "peak", d: `M${x - size} ${y}L${x} ${top}L${x + size} ${y}Z` });
    draw(map, "path", {
      class: "snow",
      d: `M${x - size * 0.36} ${top + size * 0.45}L${x} ${top}L${x + size * 0.36} ${top + size * 0.45}L${x} ${top + size * 0.3}Z`,
    });
  }
  const at = STAGES.map(({ clock }) => point(clock.latitude, clock.longitude));
  // The Adriatic, beyond Venice.
  const [seaX] = at.at(-1)!;
  draw(map, "path", {
    class: "sea",
    d: `M${seaX + 8} 0C${seaX - 26} 30 ${seaX - 10} 60 ${seaX + 2} 84S${seaX + 26} 140 ${seaX + 60} 160L480 150V0Z`,
  });
  at.slice(1).forEach(([x, y], i) => {
    const [fromX, fromY] = at[i]!;
    const line = draw(map, "line", { x1: fromX, y1: fromY, x2: x, y2: y, pathLength: 1 });
    line.setAttribute("class", i + 1 < next ? "way flown" : i + 1 === next ? "way now" : "way");
  });
  at.forEach(([x, y], i) => {
    draw(map, "circle", { class: i <= next ? "stop flown" : "stop", cx: x, cy: y, r: 5 });
    // Beside the way, not on it: the first two below it on the right, Venice before the sea.
    const last = i === at.length - 1;
    const place = {
      x: last ? x - 10 : x + 8,
      y: y + (last ? 24 : 20),
      "text-anchor": last ? "end" : "start",
    };
    draw(map, "text", place, STAGES[i]!.name);
    if (i > 0)
      draw(map, "text", { ...place, y: place.y + 15, class: "far" }, `${KILOMETRES[i]} km`);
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
  const open = (done: number): void => {
    const next = done + 1;
    const there = STAGES[next];
    const title = there
      ? `On to ${there.id === "venice" ? "" : "the "}${there.name}`
      : "Arrived in Venice";
    box.setAttribute("aria-label", title);
    const panel = document.createElement("div");
    panel.className = "hd-panel";
    const foot = document.createElement("footer");
    panel.append(words("h2", title), picture(there ? next : done));
    if (there) {
      const far = KILOMETRES[next]! - KILOMETRES[done]!;
      panel.append(words("p", `${ON_THE_WAY[next]} These ${far} km pass in a moment.`));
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
      panel.append(
        words(
          "p",
          `${KILOMETRES[done]} km from Karlsruhe, over the Alps, in a small aircraft. The whole lagoon is yours now.`,
        ),
      );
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
