/** The shell from above, head up: to choose a plate or a place for a house, and to see how the load lies. */
import { BUILDINGS } from "../core/goods";
import { personOf } from "../core/people";
import { BERTHS, HEARTH, LONG, NAPE, PLATES, rim, RIMS, WIDE } from "../core/shell";
import type { World } from "../core/world";

const NS = "http://www.w3.org/2000/svg";
const make = (tag: string, props: Record<string, string | number>): SVGElement => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) node.setAttribute(k, String(v));
  return node;
};
export interface Marked {
  /** Plates or berths that can be chosen, and which one is. */
  what: "plates" | "berths";
  chosen: number;
  choose(n: number): void;
}
export function drawShell(world: World, marked: Marked): SVGSVGElement {
  const { s } = world;
  // Her left is left when she looks up the page.
  const svg = make("svg", { viewBox: `${-WIDE - 5} ${-LONG - 11} ${2 * WIDE + 10} ${2 * LONG + 19}`, class: "shell" }) as SVGSVGElement; // prettier-ignore
  const hide = { fill: "#8a8060", stroke: "#3a2a1c", "stroke-width": 0.5 };
  svg.append(
    make("path", {
      d: `M-5 ${-LONG + 3}C-7 ${-LONG - 11} 7 ${-LONG - 11} 5 ${-LONG + 3}Z`,
      ...hide,
    }),
    make("circle", { cx: -3, cy: -LONG - 4, r: 0.7, fill: "#1c1510" }),
    make("circle", { cx: 3, cy: -LONG - 4, r: 0.7, fill: "#1c1510" }),
    ...[-1, 1].flatMap((x) => [-0.62, 0.62].map((z) => make("ellipse", { cx: x * WIDE * 0.92, cy: z * LONG, rx: 5.5, ry: 4, ...hide }))), // prettier-ignore
    make("ellipse", { cx: 0, cy: 0, rx: WIDE, ry: LONG, fill: "#a5804a", stroke: "#3a2a1c", "stroke-width": 0.7 }), // prettier-ignore
  );
  for (let k = 0; k < RIMS; k++) {
    const { x, z } = rim(k, 0.9);
    svg.append(make("circle", { cx: -x, cy: -z, r: 2.7, fill: "#8fae5a", opacity: 0.55 }));
  }
  const label = (x: number, y: number, text: string, size: number): SVGElement => {
    const t = make("text", { x, y, "text-anchor": "middle", "font-size": size, fill: "#2c1e12" });
    t.textContent = text;
    return t;
  };
  const pressed = (g: SVGElement, n: number, name: string): void => {
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.setAttribute("aria-label", name);
    g.classList.add("free");
    g.classList.toggle("on", n === marked.chosen);
    g.addEventListener("click", () => marked.choose(n));
    g.addEventListener("keydown", (e) => {
      if ((e as KeyboardEvent).code !== "Enter" && (e as KeyboardEvent).code !== "Space") return;
      e.preventDefault();
      marked.choose(n);
    });
  };
  PLATES.forEach((p, i) => {
    const { open, kind } = s.plates[i]!;
    const [x, y] = [-p.x, -p.z];
    const [a, b] = [i > 7 ? 6.2 : 8, 5.3];
    const g = make("g", {});
    g.append(make("path", { d: `M${x - a} ${y}L${x - a / 2} ${y - b}H${x + a / 2}L${x + a} ${y}L${x + a / 2} ${y + b}H${x - a / 2}Z`, class: "plate", fill: !open ? "#8a7448" : kind ? "#c9b070" : "#9cbc62", stroke: "#5a4326", "stroke-width": 0.4 })); // prettier-ignore
    const name = i === NAPE ? "Map and trough" : i === HEARTH ? "Your hut" : !open ? "asleep" : kind ? BUILDINGS[kind].name : "free"; // prettier-ignore
    const words = name.length > 9 ? name.split(" ") : [name];
    words.forEach((w, k) => g.append(label(x, y + 0.7 + (k - (words.length - 1) / 2) * 2.4, w, 2.2))); // prettier-ignore
    if (marked.what === "plates" && i > HEARTH && open) pressed(g, i, `${p.name}: ${name}`);
    svg.append(g);
  });
  BERTHS.forEach((k, i) => {
    const { x, z } = rim(k, 0.9);
    const who = s.berths[i];
    const g = make("g", {});
    if (who || marked.what === "berths")
      g.append(make("path", { d: `M${-x - 2.1} ${-z + 2}v-2.500l2.100 -2.200 2.100 2.200v2.500Z`, class: "plate", fill: who ? "#c9583a" : "#e9dfc0", stroke: "#3a2a1c", "stroke-width": 0.4 })); // prettier-ignore
    if (who) {
      const t = make("title", {});
      t.textContent = personOf(who).name;
      g.append(t);
    } else if (marked.what === "berths") pressed(g, i, `Place ${i + 1}`);
    svg.append(g);
  });
  return svg;
}
