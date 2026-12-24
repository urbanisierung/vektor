/** The floor plan: an evacuation plan as it hangs in every office, two floors and the roof. */
import type { Place } from "@vektor/incidents";
import {
  type Area,
  type AreaId,
  DOORS,
  HALL_PLAN,
  PLACE_PLAN,
  STATIONS,
} from "../../building/plan";
import { el } from "../../dom";
import { type Content, problemsOf } from "../content";
import type { StoryView } from "../view";
import { dialog } from "./dialog";
import "./map.css";

/** 0 ground, 1 upstairs, 2 roof. Works for feet and for eyes. */
export const floorOf = (y: number): 0 | 1 | 2 =>
  Math.min(2, Math.max(0, Math.floor((y + 2) / 4))) as 0 | 1 | 2;

/** Seen from above: right stays right, the front of the building (+z) is down. In metres. */
export const mapPoint = (x: number, z: number): [number, number] => [x, z];

/** Degrees to turn an arrow that points up. A yaw of 0 looks up and grows to the left. */
export const arrowTurn = (yaw: number): number => (-yaw * 180) / Math.PI;

/** What the rooms are in Kubernetes, or at least what is in them. */
const IS: Readonly<Partial<Record<AreaId, string>>> = {
  lobby: "Ingress",
  console: "namespace console",
  customers: "loaf-* namespaces",
  operator: "loaf-system, argocd",
  platform: "platform, cert-manager",
  storage: "volumes",
  vault: "Secrets",
  nodes: "the nodes",
  controlplane: "API, etcd",
  noc: "monitoring",
  security: "RBAC, policies",
  legacy: "legacy",
  desk: "your laptop",
  kitchen: "donuts",
  warroom: "whiteboard",
  rooftop: "the uplink",
};

/** Names on the plan where the building's own are too long for their room. */
const SHORT: Readonly<Partial<Record<AreaId, string>>> = {
  lobby: "Lobby",
  noc: "Operations Center",
  controlplane: "Control Plane",
  legacy: "Legacy",
  stairs: "Stairs",
  deadend: "to Legacy",
};

/** How far to pan a floor `drawn` px wide in a window `view` px wide, so that `x` is in the middle. */
export function panOf(x: number, viewBox: string, drawn: number, view: number): number {
  const [left = 0, , width = 1] = viewBox.split(" ").map(Number);
  const at = ((x - left) / width) * drawn - view / 2;
  return Math.max(0, Math.min(drawn - view, at));
}

export interface Label {
  /** Written from bottom to top, for narrow ways. */
  upright: boolean;
  /** Sizes in metres. */
  lines: { text: string; size: number; small: boolean }[];
}

/** A letter is about this wide, in font sizes. */
const LETTER = 0.6;

function wrap(text: string, letters: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length < letters)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

export function labelOf(area: Pick<Area, "id" | "title" | "min" | "max">): Label {
  const [width, height] = [area.max[0] - area.min[0], area.max[2] - area.min[2]];
  const upright = height > 2 * width && width < 6;
  const [long, short] = upright ? [height, width] : [width, height];
  const name = SHORT[area.id] ?? area.title;
  const is = IS[area.id];
  // As large as fits, the small line a bit smaller.
  for (let size = 1.5; ; size -= 0.05) {
    const small = size * 0.72;
    const set = (text: string, s: number, isSmall: boolean) =>
      wrap(text, Math.floor((long - 0.4) / (s * LETTER))).map((t) => ({
        text: t,
        size: s,
        small: isSmall,
      }));
    const lines = [...set(name, size, false), ...(is ? set(is, small, true) : [])];
    const fits =
      lines.every((l) => l.text.length * l.size * LETTER <= long - 0.4) &&
      lines.reduce((sum, l) => sum + l.size * 1.2, 0) <= short - 0.4;
    if (fits || size < 0.5) return { upright, lines };
  }
}

export interface FloorMap {
  readonly element: HTMLElement;
  open(view: StoryView, at: { x: number; y: number; z: number; yaw: number }): void;
  close(): void;
}

const SVG = "http://www.w3.org/2000/svg";

function svg(tag: string, attributes: Record<string, string | number>, text?: string): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  if (text !== undefined) node.textContent = text;
  return node;
}

const FLOORS = [
  { name: "Ground floor", box: "-30.5 -23 61 46" },
  { name: "First floor", box: "-30.5 -23 61 46" },
  { name: "Roof", box: "-13 -15 34 14" },
] as const;

const onFloor = (area: Area, floor: number): boolean =>
  area.id === "stairs" || floorOf(area.min[1]) === floor;

const legendKey = (className: string, text: string): HTMLElement =>
  el("li", "", el("i", `map-sample ${className}`), text);

export function createMap(content: Content, out: { close(): void }): FloorMap {
  const modal = dialog("map-screen", "Floor plan", () => out.close());
  const close = el("button", "map-close", "Close");
  close.type = "button";
  close.append(el("kbd", "map-key", "Esc"));
  close.addEventListener("click", () => out.close());

  const marks = FLOORS.map(() => svg("g", {}));
  const rooms = new Map<AreaId, SVGElement[]>();

  /** Names lie above the terminals. */
  function room(area: Area, floor: number, names: SVGElement): SVGElement {
    const [x, z] = mapPoint(area.min[0], area.min[2]);
    const [width, height] = [area.max[0] - area.min[0], area.max[2] - area.min[2]];
    const hall = HALL_PLAN.some((h) => h.id === area.id);
    const group = svg("g", { class: hall ? "map-room map-hall" : "map-room" });
    group.append(svg("rect", { x, y: z, width, height }));
    rooms.set(area.id, [...(rooms.get(area.id) ?? []), group]);
    if (area.id === "stairs") {
      for (let step = z + 1; step < z + height - 1; step += 0.8)
        group.append(svg("line", { x1: x + 0.5, x2: x + width - 0.5, y1: step, y2: step }));
    }
    if (floor === 2 && area.id === "stairs") return group;
    const label = labelOf(area);
    const [cx, middle] = [x + width / 2, z + height / 2];
    // A terminal in the middle of the room pushes the name up.
    const inTheWay = STATIONS.some(
      (s) => s.area === area.id && Math.hypot(s.screen[0] - cx, s.screen[2] - middle) < 2.5,
    );
    const cy = inTheWay ? middle - 1.8 : middle;
    const text = svg("g", label.upright ? { transform: `rotate(-90 ${cx} ${cy})` } : {});
    let top = cy - label.lines.reduce((sum, l) => sum + l.size * 1.2, 0) / 2;
    for (const line of label.lines) {
      top += line.size * 1.2;
      text.append(
        svg(
          "text",
          {
            x: cx,
            y: top - line.size * 0.3,
            "font-size": line.size,
            class: line.small ? "map-is" : "map-name",
          },
          line.text,
        ),
      );
    }
    names.append(text);
    return group;
  }

  const sheets = FLOORS.map((floor, level) => {
    const drawing = svg("svg", { viewBox: floor.box, role: "img", "aria-label": floor.name });
    // Halls that are two storeys high show from above as a hole.
    if (level === 1) {
      for (const area of [...PLACE_PLAN].filter((a) => a.id === "lobby" || a.id === "nodes")) {
        const [x, z] = mapPoint(area.min[0], area.min[2]);
        const [width, height] = [area.max[0] - area.min[0], area.max[2] - area.min[2]];
        drawing.append(
          svg("rect", { class: "map-void", x, y: z, width, height }),
          svg(
            "text",
            { class: "map-is", x: x + width / 2, y: z + height / 2, "font-size": 1.1 },
            "open to below",
          ),
        );
      }
    }
    const areas = [...PLACE_PLAN, ...HALL_PLAN].filter((a) => onFloor(a, level));
    const names = svg("g", { class: "map-names" });
    drawing.append(...areas.map((a) => room(a, level, names)));
    for (const door of DOORS) {
      if (floorOf(door.at[1]) !== level) continue;
      const [x, z] = mapPoint(door.at[0], door.at[2]);
      const sideways = door.between.some((id) => {
        const a = areas.find((area) => area.id === id);
        return (
          a && (Math.abs(a.min[0] - door.at[0]) < 0.3 || Math.abs(a.max[0] - door.at[0]) < 0.3)
        );
      });
      const [width, height] = sideways ? [0.5, door.width] : [door.width, 0.5];
      drawing.append(
        svg("rect", { class: "map-door", x: x - width / 2, y: z - height / 2, width, height }),
      );
    }
    for (const station of STATIONS) {
      if (floorOf(station.screen[1] - 1) !== level) continue;
      const [x, z] = mapPoint(station.screen[0], station.screen[2]);
      drawing.append(
        svg("rect", {
          class: "map-terminal",
          x: x - 0.55,
          y: z - 0.4,
          width: 1.1,
          height: 0.8,
          rx: 0.1,
        }),
      );
    }
    drawing.append(names, marks[level]!);
    return el("figure", `map-floor map-floor-${level}`, el("figcaption", "", floor.name), drawing);
  });

  const legend = el(
    "ul",
    "map-legend",
    legendKey("map-sample-you", "You are here. Emotionally as well."),
    legendKey("map-sample-trouble", "Where it hurts"),
    legendKey("map-sample-terminal", "Terminal. Wash hands after legacy."),
    legendKey("map-sample-door", "Door"),
    el("li", "", "Assembly point: kitchen"),
    el("li", "", "In case of fire: do not delete the namespace"),
    el("li", "", "Lifts: none. They were decommissioned."),
  );
  modal.element.append(
    el(
      "div",
      "map-poster",
      el("header", "map-head", el("h1", "", "Evacuation plan"), close),
      el("div", "map-floors", ...sheets, legend),
    ),
  );

  return {
    element: modal.element,
    open(view, at) {
      const problem =
        view.phase === "broken" || view.phase === "breaking" || view.phase === "solved"
          ? content.incidents.find((i) => i.id === view.incident)
          : undefined;
      // While it breaks, nobody knows yet where.
      const place: Place | undefined =
        view.phase === "breaking" ? undefined : problem && problemsOf(problem)[view.problem]?.place;
      for (const [id, groups] of rooms)
        for (const group of groups) group.classList.toggle("map-trouble", id === place);
      const you = floorOf(at.y);
      const [x, z] = mapPoint(at.x, at.z);
      marks.forEach((mark, level) => {
        mark.replaceChildren();
        if (level !== you) return;
        const player = svg("g", {
          class: "map-you",
          transform: `translate(${x} ${z}) rotate(${arrowTurn(at.yaw)})`,
        });
        player.append(
          svg("circle", { r: 1.6 }),
          svg("path", { d: "M0 -1.5 L1.05 1.1 L0 0.55 L-1.05 1.1 Z" }),
        );
        mark.append(player);
      });
      modal.open(close);
      // On a phone a floor is wider than the screen: show where one is.
      const figure = sheets[you]!;
      const drawing = figure.querySelector("svg")!;
      figure.scrollLeft = panOf(
        x,
        FLOORS[you].box,
        drawing.getBoundingClientRect().width,
        figure.clientWidth,
      );
    },
    close: modal.close,
  };
}
