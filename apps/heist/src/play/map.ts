/** The floor plan, drawn as SVG from the sim's solids: one drawing per storey. */
import {
  Door,
  Kind,
  Match,
  Role,
  Rover,
  ROVER_STRIDE,
  ROVERS,
  ROVERS_AT,
  Seat,
  SEAT_STRIDE,
  SEATS,
  TERMINALS,
  TERMINALS_AT,
  Turret,
  TURRET_STRIDE,
  TURRETS,
  TURRETS_AT,
} from "@vektor/heist-wasm";
import { type Sim, Solid, SOLID_STRIDE } from "@vektor/shell";
import { DroneState, droneState, LETTERS } from "./state";
import { ui } from "./ui";

/** Height where the upper storey starts. */
export const SPLIT = 4;
const PINGS = 6;
const NS = "http://www.w3.org/2000/svg";

export interface Bounds {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  top: number;
}

export function boundsOf(solids: Float32Array, count: number): Bounds {
  const b = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity, top: 0 };
  for (let i = 0; i < count; i++) {
    const at = i * SOLID_STRIDE;
    const x = solids[at + Solid.center]!;
    const y = solids[at + Solid.center + 1]!;
    const z = solids[at + Solid.center + 2]!;
    const hx = solids[at + Solid.half]!;
    const hz = solids[at + Solid.half + 2]!;
    b.minX = Math.min(b.minX, x - hx);
    b.maxX = Math.max(b.maxX, x + hx);
    b.minZ = Math.min(b.minZ, z - hz);
    b.maxZ = Math.max(b.maxZ, z + hz);
    b.top = Math.max(b.top, y + solids[at + Solid.half + 1]!);
  }
  if (count === 0) return { minX: -1, minZ: -1, maxX: 1, maxZ: 1, top: 1 };
  return b;
}

export interface Shape {
  /** 0 ground floor, 1 upper. */
  storey: number;
  kind: number;
  /** A floor of the upper storey rather than something standing on it. */
  plate: boolean;
  x: number;
  z: number;
  hx: number;
  hz: number;
  /** Degrees, as SVG turns. */
  turn: number;
  /** Which door or pane it is, -1 for neither. */
  part: number;
}

/** What to draw: walls on every storey they reach into; ground slabs and roofs not at all. */
export function planShapes(solids: Float32Array, count: number): Shape[] {
  const out: Shape[] = [];
  let doors = 0;
  let panes = 0;
  const { top } = boundsOf(solids, count);
  for (let i = 0; i < count; i++) {
    const at = i * SOLID_STRIDE;
    const kind = solids[at + Solid.kind]!;
    const part = kind === Kind.door ? doors++ : kind === Kind.pane ? panes++ : -1;
    const [x, y, z, hx, hy, hz] = [0, 1, 2, 3, 4, 5].map((k) => solids[at + k]!) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const qx = solids[at + Solid.rot]!;
    const qy = solids[at + Solid.rot + 1]!;
    const qz = solids[at + Solid.rot + 2]!;
    const qw = solids[at + Solid.rot + 3]!;
    const yaw = Math.atan2(2 * (qx * qz + qy * qw), 1 - 2 * (qx * qx + qy * qy));
    const shape = { kind, x, z, hx, hz, part, turn: (-yaw * 180) / Math.PI, plate: false };
    const low = y - hy;
    const high = y + hy;
    if (hy <= 0.35 && hx >= 1 && hz >= 1) {
      if (high > SPLIT - 0.6 && high <= SPLIT + 0.6 && high < top - 0.5)
        out.push({ ...shape, storey: 1, plate: true });
      continue;
    }
    if (low < SPLIT - 0.1) out.push({ ...shape, storey: 0 });
    if (high > SPLIT + 0.1) out.push({ ...shape, storey: 1 });
  }
  return out;
}

const svg = <K extends keyof SVGElementTagNameMap>(
  parent: Element,
  tag: K,
  attributes: Record<string, string | number> = {},
): SVGElementTagNameMap[K] => {
  const node = parent.ownerDocument.createElementNS(NS, tag);
  for (const key in attributes) node.setAttribute(key, String(attributes[key]));
  parent.append(node);
  return node;
};

/** A marker that writes its place, turn and visibility only when they change. */
function mover(node: SVGElement) {
  let x = NaN;
  let z = NaN;
  let turn = NaN;
  let shown = true;
  return (on: boolean, px = 0, pz = 0, yaw = 0): void => {
    if (on !== shown) {
      shown = on;
      node.style.display = on ? "" : "none";
    }
    if (!on) return;
    const a = Math.round(px * 10);
    const b = Math.round(pz * 10);
    const c = Math.round((-yaw * 180) / Math.PI / 3) * 3;
    if (a === x && b === z && c === turn) return;
    x = a;
    z = b;
    turn = c;
    node.setAttribute("transform", `translate(${a / 10} ${b / 10})`);
    node.firstElementChild?.setAttribute("transform", `rotate(${c})`);
  };
}

export function createMap(root: HTMLElement, sim: Sim) {
  const doc = root.ownerDocument;
  const el = doc.createElement("div");
  el.className = "plan";
  el.hidden = true;
  root.append(el);
  const head = el.appendChild(doc.createElement("div"));
  head.className = "head";
  head.innerHTML = `<b>Floor plan</b><span></span><button type="button">Close</button>`;
  const help = head.querySelector("span")!;
  head.querySelector("button")!.addEventListener("click", () => (ui.map = false));
  const floors = el.appendChild(doc.createElement("div"));
  floors.className = "floors";

  const b = boundsOf(sim.solids, sim.solidCount);
  const storeys = b.top > SPLIT + 0.5 ? 2 : 1;
  const shapes = planShapes(sim.solids, sim.solidCount);
  const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
  /** Metres per marker unit, so that markers keep their size in bigger buildings. */
  const unit = span / 34;
  const storeyOf = (y: number): number => (storeys > 1 && y >= SPLIT ? 1 : 0);

  const doorNodes: { node: SVGElement; part: number; shown: number }[] = [];
  const paneNodes: { node: SVGElement; part: number; shown: number }[] = [];

  const drawings = Array.from({ length: storeys }, (_, storey) => {
    const figure = floors.appendChild(doc.createElement("figure"));
    figure.appendChild(doc.createElement("figcaption")).textContent =
      storeys === 1 ? "Ground floor" : storey === 0 ? "Ground floor" : "Upper floor";
    const drawing = svg(figure, "svg", {
      viewBox: `${b.minX - 0.6} ${b.minZ - 0.6} ${b.maxX - b.minX + 1.2} ${b.maxZ - b.minZ + 1.2}`,
      role: "img",
      "aria-label": storey === 0 ? "Ground floor" : "Upper floor",
    });
    for (const s of shapes) {
      if (s.storey !== storey) continue;
      // Thin walls stay visible at any scale.
      const hx = Math.max(s.hx, 0.1 * unit);
      const hz = Math.max(s.hz, 0.1 * unit);
      const rect = svg(drawing, "rect", {
        x: s.x - hx,
        y: s.z - hz,
        width: hx * 2,
        height: hz * 2,
        class: s.plate ? "plate" : `k${s.kind}`,
      });
      if (s.turn) rect.setAttribute("transform", `rotate(${s.turn} ${s.x} ${s.z})`);
      if (s.plate) continue;
      if (s.kind === Kind.door) doorNodes.push({ node: rect, part: s.part, shown: -1 });
      if (s.kind === Kind.pane) paneNodes.push({ node: rect, part: s.part, shown: -1 });
    }

    const marker = (cls: string, label: string) => {
      const g = svg(drawing, "g", { class: cls });
      const turning = svg(g, "g");
      const text = svg(g, "text", { "font-size": 1.15 * unit, dy: "0.36em" });
      text.textContent = label;
      return { g, turning, text };
    };
    const turrets = Array.from({ length: TURRETS }, (_t, i) => {
      const { g, turning } = marker("turret", String(i + 1));
      svg(turning, "path", {
        class: "cone",
        d: `M0 0 L${-2.6 * unit} ${-4.5 * unit} Q0 ${-5.8 * unit} ${2.6 * unit} ${-4.5 * unit} Z`,
      });
      svg(turning, "circle", { class: "body", r: 1.05 * unit });
      svg(turning, "circle", { class: "hit", r: 1.7 * unit });
      g.addEventListener("click", () => (ui.node = 1 + i));
      return { g, move: mover(g), state: -1 };
    });
    const rovers = Array.from({ length: ROVERS }, (_r, i) => {
      const { g, turning } = marker("rover", `R${i + 1}`);
      svg(turning, "rect", {
        class: "body",
        x: -1.1 * unit,
        y: -1.35 * unit,
        width: 2.2 * unit,
        height: 2.7 * unit,
        rx: 0.4 * unit,
      });
      svg(turning, "path", {
        class: "nose",
        d: `M${-0.6 * unit} ${-1.6 * unit} L0 ${-2.4 * unit} L${0.6 * unit} ${-1.6 * unit}`,
      });
      svg(turning, "circle", { class: "hit", r: 1.9 * unit });
      g.addEventListener("click", () => (ui.node = 1 + TURRETS + i));
      return { g, move: mover(g), state: -1 };
    });
    const terminals = Array.from({ length: TERMINALS }, (_e, i) => {
      const { g, turning } = marker("terminal", LETTERS[i]!);
      const size = 2 * unit;
      svg(turning, "rect", {
        class: "body",
        x: -size / 2,
        y: -size / 2,
        width: size,
        height: size,
      });
      const bar = svg(turning, "rect", {
        class: "progress",
        x: -size / 2,
        y: size / 2 + 0.25 * unit,
        width: 0,
        height: 0.4 * unit,
      });
      return { g, bar, move: mover(g), percent: -1 };
    });
    const drones = Array.from({ length: SEATS }, () => {
      const g = svg(drawing, "g", { class: "drone" });
      const turning = svg(g, "g");
      svg(turning, "path", {
        d: `M0 ${-1.2 * unit} L${0.8 * unit} ${0.8 * unit} L0 ${0.35 * unit} L${-0.8 * unit} ${0.8 * unit} Z`,
      });
      return { g, move: mover(g), own: false };
    });
    const pings = Array.from({ length: PINGS }, () =>
      svg(drawing, "circle", { class: "ping", r: 4 * unit }),
    );
    return { figure, turrets, rovers, terminals, drones, pings, shown: true };
  });

  let nextPing = 0;
  let shownFull = -1;
  let shownRole = -1;
  let shownDoors = -1;
  let panesLow = -1;
  let panesHigh = -1;

  return {
    el,
    ping(x: number, y: number, z: number): void {
      const circle = drawings[storeyOf(y)]!.pings[nextPing]!;
      nextPing = (nextPing + 1) % PINGS;
      circle.setAttribute("cx", String(x));
      circle.setAttribute("cy", String(z));
      circle.classList.remove("go");
      void circle.getBoundingClientRect(); // restarts the animation
      circle.classList.add("go");
    },
    /** Once per frame. `on`: in a match. */
    update(on: boolean): void {
      const { floats, words } = sim;
      const own = sim.seat * SEAT_STRIDE;
      const role = floats[own + Seat.role]!;
      const full = ui.map;
      const visible = on && (full || role === Role.drone);
      if (el.hidden === visible) el.hidden = !visible;
      if (!visible) return;
      if (+full !== shownFull) {
        shownFull = +full;
        el.classList.toggle("full", full);
      }
      if (role !== shownRole) {
        shownRole = role;
        help.textContent = role === Role.security ? "Choose a turret or rover to take over." : "";
      }
      // The corner map shows the storey the drone is on.
      const mine = storeyOf(floats[own + Seat.pos + 1]!);
      for (let s = 0; s < storeys; s++) {
        const d = drawings[s]!;
        const shown = full || s === mine;
        if (d.shown !== shown) {
          d.shown = shown;
          d.figure.hidden = !shown;
        }
        if (!shown) continue;
        for (let i = 0; i < TURRETS; i++) {
          const at = TURRETS_AT + i * TURRET_STRIDE;
          const t = d.turrets[i]!;
          const here = storeyOf(floats[at + Turret.pos + 1]!) === s;
          t.move(here, floats[at]!, floats[at + 2]!, floats[at + Turret.yaw]!);
          const operator = floats[at + Turret.operator]!;
          const state = role !== Role.security || !operator ? 0 : operator === sim.seat + 1 ? 1 : 2;
          if (state !== t.state) {
            t.state = state;
            t.g.classList.toggle("own", state === 1);
            t.g.classList.toggle("taken", state === 2);
          }
        }
        for (let i = 0; i < ROVERS; i++) {
          const at = ROVERS_AT + i * ROVER_STRIDE;
          const r = d.rovers[i]!;
          const x = floats[at + Rover.rot]!;
          const y = floats[at + Rover.rot + 1]!;
          const z = floats[at + Rover.rot + 2]!;
          const w = floats[at + Rover.rot + 3]!;
          const yaw = Math.atan2(2 * (x * z + y * w), 1 - 2 * (x * x + y * y));
          const here = storeyOf(floats[at + Rover.pos + 1]!) === s;
          r.move(here, floats[at]!, floats[at + 2]!, yaw);
          const operator = floats[at + Rover.operator]!;
          const state = role !== Role.security || !operator ? 0 : operator === sim.seat + 1 ? 1 : 2;
          if (state !== r.state) {
            r.state = state;
            r.g.classList.toggle("own", state === 1);
            r.g.classList.toggle("taken", state === 2);
          }
        }
        for (let i = 0; i < TERMINALS; i++) {
          const at = TERMINALS_AT + i * 3;
          const t = d.terminals[i]!;
          t.move(storeyOf(floats[at + 1]!) === s, floats[at]!, floats[at + 2]!);
          const percent = words[Match.terminals + i]!;
          if (percent !== t.percent) {
            t.percent = percent;
            t.bar.setAttribute("width", String((percent / 100) * 2 * unit));
            t.g.classList.toggle("done", percent >= 100);
            t.g.classList.toggle("busy", percent > 0 && percent < 100);
          }
        }
        for (let i = 0; i < SEATS; i++) {
          const at = i * SEAT_STRIDE;
          const drone = d.drones[i]!;
          const here =
            role === Role.drone &&
            droneState(floats, words, i) === DroneState.alive &&
            storeyOf(floats[at + Seat.pos + 1]!) === s;
          drone.move(
            here,
            floats[at + Seat.pos]!,
            floats[at + Seat.pos + 2]!,
            floats[at + Seat.yaw]!,
          );
          if (drone.own !== (i === sim.seat)) {
            drone.own = i === sim.seat;
            drone.g.classList.toggle("own", drone.own);
          }
        }
      }
      const doors = words[Match.doors]!;
      if (doors !== shownDoors) {
        shownDoors = doors;
        for (const d of doorNodes) {
          const state = (doors >>> (2 * d.part)) & 3;
          if (state === d.shown) continue;
          d.shown = state;
          d.node.classList.toggle("open", state === Door.open);
          d.node.classList.toggle("locked", state === Door.locked);
        }
      }
      const low = words[Match.panes]!;
      const high = words[Match.panes + 1]!;
      if (low !== panesLow || high !== panesHigh) {
        panesLow = low;
        panesHigh = high;
        for (const p of paneNodes) {
          const broken = ((p.part < 32 ? low : high) >>> (p.part % 32)) & 1;
          if (broken === p.shown) continue;
          p.shown = broken;
          p.node.classList.toggle("open", broken === 1);
        }
      }
    },
    destroy: () => el.remove(),
  };
}
