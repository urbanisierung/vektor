/**
 * What the tool in the hand would do at a place, and doing it. Knows nothing of mouse or fingers: `hands.ts` says press, move,
 * release. Whatever it shows has gone through the sim's own preview.
 */
import {
  type Command,
  Fault,
  type FaultCode,
  PLOT,
  Plot,
  type Point,
  ROAD_WIDTHS,
  Stat,
} from "@vektor/wayleave-wasm";
import type { Setup } from "../game";
import { BAD, type Ghost, GOOD, type Ink, REACH, WAITING, zoneInk } from "./ghost";
import {
  along,
  apart,
  bendThrough,
  between,
  type Curve,
  curvesOf,
  gridOf,
  inBox,
  nearestOn,
  straight,
} from "./strokes";
import type { House, Things, Way } from "./things";

export type Tool =
  | { do: "look" }
  | { do: "road"; kind: number }
  | { do: "zone"; zone: number }
  | { do: "place"; item: number }
  | { do: "remove" }
  /** `how`: `Shape` of the sim. */
  | { do: "shape"; how: number }
  /** Stops of a new line, one after the other. `kind`: `Service`. */
  | { do: "line"; kind: number };

export type RoadWay = "straight" | "curve" | "free" | "grid";
export type ZoneWay = "brush" | "road" | "box";

/** A road whose ends lie nearer than this is a tap. */
const TAP = 8;
/** What costs more to build is only taken away after a second word. */
const COSTLY = 10_000;
const STROKE = 64;
/** Of an item, metres, until the sim says so in its preview. */
const UP: Ink = { color: [0.95, 0.62, 0.2], fill: 0.55, line: 0 };
const DOWN: Ink = { color: [0.2, 0.62, 0.9], fill: 0.55, line: 0 };

/** Where the sim's preview of a place puts things, after the cost. */
const Site = { xF: 1, backF: 3, wide: 5, deep: 6, reachF: 7 } as const;

export function createTools({ city }: Setup, ghost: Ghost, things: Things, heading: () => number) {
  const { plan } = ghost;
  let start: Point | null = null;
  let bend: Point | null = null;
  /** The road goes on from the last one. */
  let chained = false;
  let down = false;
  let trail: Point[] = [];
  /** Waits for a yes: a finger's road, a costly removal. */
  let waiting = false;
  let agreed = false;
  let at: Point = [0, 0];
  let doomed: House | Way | null = null;
  let stops: Point[] = [];

  const state = {
    tool: { do: "look" } as Tool,
    roadWay: "straight" as RoadWay,
    zoneWay: "brush" as ZoneWay,
    /** Radius of the brush for zones and land, metres. */
    brush: 40,
    /** Up or down at once, metres. */
    lift: 3,
    fault: Fault.none as FaultCode,
    cost: 0,
    /** Beside cost and reason: length, size. */
    note: "",
    get start() {
      return start;
    },
    get bend() {
      return bend;
    },
    get waiting() {
      return waiting;
    },
    get busy() {
      return down;
    },
    get end() {
      return at;
    },
  };

  const gridYaw = (from: Point): number => things.roadAt(from, 30)?.yaw ?? -heading();

  const roads = (): Curve[] => {
    if (!start) return [];
    switch (state.roadWay) {
      case "free":
        return curvesOf([...trail, at]);
      case "grid":
        return gridOf(start, at, gridYaw(start));
      default:
        return [bend ? [start, bendThrough(start, bend, at), at] : straight(start, at)];
    }
  };
  /** Middles of the plots that the tool would paint. */
  const plots = (): Point[] => {
    const { words, floats } = city.plots();
    const road = state.zoneWay === "road" ? things.roadAt(at, 6 * PLOT)?.way : null;
    if (state.zoneWay === "road" && !road) return [];
    const yaw = start ? gridYaw(start) : 0;
    const reach = road ? ROAD_WIDTHS[road.kind]! / 2 + 5.6 * PLOT : 0;
    const found: Point[] = [];
    for (let o = 0; o < words.length; o += Plot.words) {
      const p: Point = [floats[o + Plot.xF]!, floats[o + Plot.zF]!];
      if (road ? nearestOn(road.curve, p).away < reach : start !== null && inBox(p, start, at, yaw))
        found.push(p);
    }
    return found;
  };
  const zoning = (places: readonly Point[], zone: number): Command => ({
    do: "zone",
    zone,
    radius: state.zoneWay === "brush" ? state.brush : 1,
    places,
  });
  const commands = (): Command[] => {
    const { tool } = state;
    switch (tool.do) {
      case "road":
        return roads().map((curve) => ({ do: "road", kind: tool.kind, curve }));
      case "zone": {
        const places = state.zoneWay === "brush" ? [at] : plots();
        return places.length > 0 ? [zoning(places, tool.zone)] : [];
      }
      case "place":
        return [{ do: "place", item: tool.item, at }];
      case "remove":
        return [{ do: "remove", at }];
      case "shape": {
        const every = Math.max(1, Math.ceil((trail.length + 1) / STROKE));
        const stroke = [...trail.filter((_, i) => i % every === 0).slice(0, STROKE - 1), at];
        return [{ do: "shape", how: tool.how, radius: state.brush, metres: state.lift, stroke }];
      }
      case "line":
        return stops.length > 0
          ? [{ do: "line", kind: tool.kind, vehicles: 3, fare: 2, stops: [...stops, at] }]
          : [];
      default:
        return [];
    }
  };

  const clear = (): void => {
    state.fault = Fault.none;
    state.cost = 0;
    state.note = "";
    doomed = null;
    plan.begin();
  };
  /** Draws what one command would do, and adds up what it says. */
  const draw = (wish: Command): void => {
    const { fault, floats: f, words: w } = city.preview(wish);
    const ink = fault ? BAD : GOOD;
    if (fault && !state.fault) state.fault = fault;
    if (!fault) state.cost += f[0] ?? 0;
    switch (wish.do) {
      case "road": {
        const curve: Curve =
          f.length >= 7
            ? [
                [f[1]!, f[2]!],
                [f[3]!, f[4]!],
                [f[5]!, f[6]!],
              ]
            : wish.curve;
        plan.road(curve, ROAD_WIDTHS[wish.kind]!, ink);
        break;
      }
      case "zone":
        for (let o = 1; o + 1 < (fault ? 0 : f.length); o += 2) {
          const [x, z] = [f[o]!, f[o + 1]!];
          const yaw = things.roadAt([x, z], 6 * PLOT)?.yaw ?? 0;
          plan.plate(
            [x, z],
            [Math.cos(yaw), Math.sin(yaw)],
            [PLOT / 2, PLOT / 2],
            zoneInk(wish.zone, true),
            0.2,
          );
        }
        break;
      case "place":
        if (fault) plan.disc(wish.at, 10, BAD);
        else {
          const [x, z] = [f[Site.xF]!, f[Site.xF + 1]!];
          const [bx, bz] = [f[Site.backF]!, f[Site.backF + 1]!];
          const halves: Point = [(w[Site.wide]! * PLOT) / 2, (w[Site.deep]! * PLOT) / 2];
          if (f[Site.reachF]! > 0) plan.disc([x, z], f[Site.reachF]!, REACH);
          plan.plate([x, z], [-bz, bx], halves, GOOD);
        }
        break;
      case "remove": {
        const house = things.houseAt(...wish.at);
        const road = house ? null : things.roadAt(wish.at, 2)?.way;
        doomed = house ?? road ?? null;
        if (house) plan.house(house, BAD);
        else if (road) plan.road(road.curve, ROAD_WIDTHS[road.kind]!, BAD);
        break;
      }
      case "shape": {
        if (fault || wish.stroke.length === 1) plan.disc(at, state.brush, fault ? BAD : REACH);
        const cells = fault ? 0 : (f.length - 3) / 3;
        const step = Math.max(1, Math.ceil(cells / 900));
        for (let i = 0; i < cells; i += step) {
          const o = 3 + i * 3;
          const cell = w[o]!;
          const by = f[o + 2]! - f[o + 1]!;
          if (Math.abs(by) < 0.05) continue;
          plan.plate(
            [(cell % 1025) * 8 - 4096, Math.floor(cell / 1025) * 8 - 4096],
            [1, 0],
            [4, 4],
            by > 0 ? UP : DOWN,
            0.1,
          );
        }
        if (!fault) state.note = `cut ${Math.round(f[1]!)} m³, fill ${Math.round(f[2]!)} m³`;
        break;
      }
      default:
        break;
    }
  };

  /** Computes and draws the plan for the place under the pointer. */
  const show = (): void => {
    clear();
    const { tool } = state;
    if (tool.do === "look") {
      plan.end();
      return;
    }
    if (tool.do === "road" && !start) plan.disc(at, ROAD_WIDTHS[tool.kind]! / 2, WAITING);
    if (tool.do === "zone") {
      if (state.zoneWay === "brush") plan.disc(at, state.brush, zoneInk(tool.zone));
      else if (state.zoneWay === "box" && start) boxLines(start, at);
    }
    if (tool.do === "line") {
      const way = [...stops, at];
      for (let i = 1; i < way.length; i++) plan.thread(straight(way[i - 1]!, way[i]!), 2, 3, GOOD);
      for (const p of way) plan.disc(p, 7, WAITING);
    }
    if (tool.do === "road" && start && apart(start, at) < TAP && state.roadWay !== "free") {
      plan.disc(start, ROAD_WIDTHS[tool.kind]! / 2, WAITING);
      plan.end();
      return;
    }
    const wishes = commands();
    for (const wish of wishes) draw(wish);
    // Nothing to paint where all is painted, or where no road is yet: no fault, the brush says enough.
    if (tool.do === "zone" && state.fault === Fault.nothing) {
      state.fault = things.roadAt(at, state.brush + 6 * PLOT) ? Fault.none : Fault.noRoad;
    }
    if (state.cost > city.stats[Stat.money]! && !state.fault) state.fault = Fault.money;
    if (tool.do === "road" && start) {
      const long = wishes.reduce(
        (sum, c) => sum + (c.do === "road" ? apart(c.curve[0], c.curve[2]) : 0),
        0,
      );
      state.note = `${Math.round(long)} m`;
      if (waiting) {
        plan.disc(start, 9, WAITING);
        plan.disc(at, 9, WAITING);
        if (state.roadWay === "straight" || state.roadWay === "curve")
          plan.disc(bend ?? between(start, at), 7, WAITING);
      }
    }
    plan.end();
  };
  const boxLines = (a: Point, b: Point): void => {
    const yaw = gridYaw(a);
    const middle = between(a, b);
    const [ux, uz] = [Math.cos(yaw), Math.sin(yaw)];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const halves: Point = [Math.abs(dx * ux + dz * uz) / 2, Math.abs(-dx * uz + dz * ux) / 2];
    plan.plate(middle, [ux, uz], halves, WAITING, 0.1);
  };

  const reset = (): void => {
    start = bend = null;
    trail = [];
    chained = waiting = agreed = down = false;
    stops = [];
  };
  /** Does it. True: at least one thing was done. */
  const act = (): boolean => {
    const { tool } = state;
    const wishes = commands();
    if (wishes.length === 0) return false;
    if (tool.do === "remove" && !agreed) {
      const { fault, floats } = city.preview(wishes[0]!);
      const costly = !fault && (floats[0]! > COSTLY || (doomed && "item" in doomed && doomed.item));
      if (costly) {
        waiting = true;
        return false;
      }
    }
    // The curve as it was snapped, for the road that goes on from it.
    let end: Point | null = null;
    if (tool.do === "road") {
      const { floats: f } = city.preview(wishes.at(-1)!);
      if (f.length >= 7) end = [f[5]!, f[6]!];
    }
    let done = 0;
    let fault: FaultCode = Fault.none;
    for (const wish of wishes) {
      const said = city.act(wish);
      if (said) fault = said;
      else done++;
    }
    if (done === 0) {
      state.fault = fault;
      return false;
    }
    // A brush paints on until it is lifted.
    if (tool.do === "zone") return true;
    const goOn = tool.do === "road" && !waiting && state.roadWay !== "grid" ? end : null;
    reset();
    if (goOn) {
      start = goOn;
      chained = true;
      if (state.roadWay === "free") trail = [goOn];
    }
    return true;
  };

  return Object.assign(state, {
    show,
    act,
    reset,
    pick(tool: Tool): void {
      state.tool = tool;
      reset();
      clear();
      plan.end();
    },
    /** `held`: a finger, whose roads wait for a yes. */
    press(p: Point): void {
      at = p;
      down = true;
      const { tool } = state;
      if (tool.do === "road") {
        if (!start) {
          start = p;
          trail = [p];
        } else if (state.roadWay === "curve" && !bend && !waiting) bend = p;
      } else if (tool.do === "zone") {
        if (state.zoneWay === "brush") act();
        else start = p;
      } else if (tool.do === "shape") trail = [p];
      else if (tool.do === "remove" && waiting) reset();
    },
    move(p: Point): void {
      if (waiting && !down) return;
      const from = at;
      at = p;
      const { tool } = state;
      if (!down) return;
      if (tool.do === "zone" && state.zoneWay === "brush") {
        // No gaps, however fast the hand.
        const way = along(from, p, Math.max(8, state.brush * 0.7));
        city.act(zoning(way, tool.zone));
      } else if (
        (tool.do === "shape" || (tool.do === "road" && state.roadWay === "free")) &&
        apart(trail.at(-1) ?? p, p) > 6
      )
        trail.push(p);
    },
    release(p: Point, finger: boolean): void {
      if (!down) return;
      down = false;
      at = p;
      const { tool } = state;
      switch (tool.do) {
        case "road": {
          if (!start) return;
          const long = apart(start, p) >= TAP;
          if (finger) {
            waiting = long;
            if (!long) reset();
          } else if (!long) {
            // The first click of two, or the end of a chain.
            if (chained) reset();
          } else if (state.roadWay === "curve" && !bend) bend = p;
          else if (bend && apart(bend, p) < TAP) return;
          else act();
          return;
        }
        case "zone":
          if (state.zoneWay !== "brush") act();
          start = null;
          return;
        case "line":
          if (stops.length > 0 && apart(stops.at(-1)!, p) < TAP * 2) {
            stops.pop();
            if (stops.length > 0) {
              at = p;
              act();
            }
          } else stops = [...stops, p];
          waiting = finger && stops.length > 1;
          return;
        case "place":
        case "remove":
          if (finger && tool.do === "place") waiting = true;
          else act();
          return;
        case "shape":
          act();
          trail = [];
          return;
        default:
      }
    },
    /** A yes to what waits. */
    confirm(): boolean {
      if (state.tool.do === "line") {
        const last = stops.pop();
        if (last) at = last;
      }
      agreed = true;
      const done = act();
      agreed = false;
      return done;
    },
    /** Moves a handle of the road that waits: 0 start, 1 bend, 2 end. */
    grip(handle: number, p: Point): void {
      if (handle === 0) start = p;
      else if (handle === 1) bend = p;
      else at = p;
    },
    /** Gives up what was begun. False: nothing was, the tool itself can go. */
    cancel(): boolean {
      const begun = start !== null || waiting || down || stops.length > 0;
      reset();
      clear();
      plan.end();
      return begun;
    },
    /** The place shown lies there, whatever the hand does. */
    aim(p: Point): void {
      at = p;
    },
  });
}
export type Tools = ReturnType<typeof createTools>;
