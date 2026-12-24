/**
 * What the tool in the hand would do at a place, and doing it. Knows nothing of mouse or fingers: `hands.ts` says press, move,
 * release. Whatever it shows has gone through the sim's own preview.
 */
import {
  type Command,
  Draft,
  DraftGuide,
  DraftPiece,
  DraftPlot,
  Fault,
  type FaultCode,
  Form,
  Hint,
  PLOT,
  type Point,
  type Preview,
  ROAD_WIDTHS,
  RoadKind,
  through,
  Wish,
} from "@vektor/wayleave-wasm";
import type { Setup } from "../game";
import {
  BAD,
  BRIDGE,
  type Ghost,
  GOOD,
  GUIDE,
  type Ink,
  OPENED,
  REACH,
  TUNNEL,
  WAITING,
  zoneInk,
} from "./ghost";
import { along, apart, between, inBox, nearestOn, straight, within } from "./strokes";
import type { House, Things, Way } from "./things";

export type Tool =
  | { do: "look" }
  | { do: "road"; kind: number }
  /** The road under the pointer becomes this kind; dragged, every road on the way. */
  | { do: "upgrade"; kind: number }
  /** A roundabout where roads meet. */
  | { do: "circle" }
  | { do: "zone"; zone: number }
  | { do: "place"; item: number }
  | { do: "remove" }
  /** `how`: `Shape` of the sim. */
  | { do: "shape"; how: number }
  /** Stops of a new line, one after the other. `kind`: `Service`. */
  | { do: "line"; kind: number };

export type RoadWay = "straight" | "curve" | "free" | "grid";
export type ZoneWay = "brush" | "road" | "box";

/** Shows the model of an item where it would stand; without a site it goes away. */
export type ShowModel = (
  item: number,
  site: { at: Point; back: Point; fits: boolean } | null,
) => void;

/** A road whose ends lie nearer than this is a tap. */
const TAP = 8;
/** What costs more to build is only taken away after a second word. */
const COSTLY = 10_000;
const STROKE = 64;
const UP: Ink = { color: [0.95, 0.62, 0.2], fill: 0.55, line: 0 };
const DOWN: Ink = { color: [0.2, 0.62, 0.9], fill: 0.55, line: 0 };

/** Where the sim's preview of a place puts things, after the cost. */
const Site = { xF: 1, backF: 3, wide: 5, deep: 6 } as const;
/** Between two streets of a grid, metres: ten plots. */
const BLOCK = 10 * PLOT;
/** Places a hand may go through, as many as the sim takes. */
const HAND = 256;
const RING = { least: 14, most: 60 } as const;

const thin = (places: readonly Point[], most: number): Point[] => {
  const every = Math.max(1, Math.ceil(places.length / most));
  return places.filter((_, i) => i % every === 0);
};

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
  let modelled = false;
  let stops: Point[] = [];
  /** Metres along streets by item, 0: as far as roads go. */
  let reaches: number[] | null = null;
  const reachOf = (item: number): number =>
    (reaches ??= city.facts().items.map((i) => i.reach))[item] ?? 0;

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
    /** Set by whoever has the models; null: a plate must do. */
    model: null as ShowModel | null,
    /** Deeds of the sim that the last gesture made. */
    deeds: 0,
    /** Roads snap to nothing. */
    free: false,
    /** Roads go over (1) or under (-1) whatever is in the way. */
    level: 0,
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

  const laying = (kind: number, from: Point): Command => {
    const wish =
      (state.free ? Wish.free : 0) |
      (state.level > 0 ? Wish.over : 0) |
      (state.level < 0 ? Wish.under : 0);
    if (state.roadWay === "grid") {
      const size = BLOCK + ROAD_WIDTHS[kind]!;
      return { do: "grid", kind, wish, from, to: at, turn: gridYaw(from), size: [size, size] };
    }
    if (state.roadWay === "free")
      return {
        do: "path",
        kind,
        wish: wish | Wish.hand,
        places: [...thin(trail, HAND - 1), at],
      };
    return {
      do: "path",
      kind,
      wish,
      places: bend ? [from, through(from, bend, at), at] : [from, at],
    };
  };
  /** Middles of the plots that the tool would paint. */
  const plots = (): Point[] => {
    const road = state.zoneWay === "road" ? things.roadAt(at, 6 * PLOT)?.way : null;
    if (state.zoneWay === "road" && !road) return [];
    const yaw = start ? gridYaw(start) : 0;
    const reach = road ? ROAD_WIDTHS[road.kind]! / 2 + 5.6 * PLOT : 0;
    return things
      .lots()
      .filter((p) =>
        road
          ? within(road.curve, p, reach) && nearestOn(road.curve, p).away < reach
          : start !== null && inBox(p, start, at, yaw),
      );
  };
  const zoning = (places: readonly Point[], zone: number): Command => ({
    do: "zone",
    zone,
    radius: state.zoneWay === "brush" ? state.brush : 1,
    places,
  });
  const command = (): Command | null => {
    const { tool } = state;
    switch (tool.do) {
      case "road":
        return start ? laying(tool.kind, start) : null;
      case "upgrade":
        return { do: "upgrade", kind: tool.kind, at };
      case "circle": {
        const radius = Math.min(RING.most, Math.max(RING.least, state.brush / 2));
        return { do: "circle", at, radius };
      }
      case "zone": {
        const places = state.zoneWay === "brush" ? [...trail, at] : plots();
        return places.length > 0 ? zoning(places, tool.zone) : null;
      }
      case "place":
        return { do: "place", item: tool.item, at };
      case "remove":
        return { do: "remove", at };
      case "shape": {
        const stroke = [...thin(trail, STROKE - 1), at];
        return { do: "shape", how: tool.how, radius: state.brush, metres: state.lift, stroke };
      }
      case "line":
        return stops.length > 0
          ? { do: "line", kind: tool.kind, vehicles: 3, fare: 2, stops: [...stops, at] }
          : null;
      default:
        return null;
    }
  };

  /** The pointer has gone: so does the model. */
  const leave = (): void => {
    if (modelled) state.model?.(0, null);
    modelled = false;
  };
  const clear = (): void => {
    state.fault = Fault.none;
    state.cost = 0;
    state.note = "";
    doomed = null;
    leave();
    plan.begin();
  };
  /** What a command that makes roads would do: also shown when it can't be done. */
  const draft = (
    kind: number,
    { fault, words: w, floats: f }: Pick<Preview, "fault" | "words" | "floats">,
  ): void => {
    if (w.length < Draft.words) return;
    state.cost = f[Draft.costF]!;
    const width = ROAD_WIDTHS[kind]!;
    let [o, long, high, low] = [Draft.words as number, 0, 0, 0];
    for (let i = w[Draft.pieces]!; i > 0; i--, o += DraftPiece.words) {
      const c = o + DraftPiece.curveF;
      const form = (w[o + DraftPiece.look]! >> 8) & 0xff;
      const metres = f[o + DraftPiece.lengthF]!;
      long += metres;
      if (form === Form.bridge) high += metres;
      else if (form === Form.tunnel) low += metres;
      const ink = form === Form.bridge ? BRIDGE : form === Form.tunnel ? TUNNEL : GOOD;
      plan.road(
        [
          [f[c]!, f[c + 1]!],
          [f[c + 2]!, f[c + 3]!],
          [f[c + 4]!, f[c + 5]!],
        ],
        width,
        fault ? BAD : ink,
      );
    }
    const note = [`${Math.round(long)} m`];
    for (let i = w[Draft.guides]!; i > 0; i--, o += DraftGuide.words) {
      const [a, b] = [o + DraftGuide.fromF, o + DraftGuide.toF];
      const line = straight([f[a]!, f[a + 1]!], [f[b]!, f[b + 1]!]);
      if (apart(line[0], line[2]) > 1) plan.thread(line, 1, 2, GUIDE);
      if (w[o + DraftGuide.hint] === Hint.angle)
        note.push(`${Math.round(f[o + DraftGuide.valueF]!)}°`);
    }
    if (high > 0) note.push(`bridge ${Math.round(high)} m`);
    if (low > 0) note.push(`tunnel ${Math.round(low)} m`);
    const torn = w[Draft.houses]!;
    if (torn > 0) note.push(torn === 1 ? "one building goes" : `${torn} buildings go`);
    const ids = new Set(w.subarray(o, o + torn));
    o += torn;
    const open = w[Draft.opened]!;
    if (open > 0) note.push(`${open} new plots`);
    for (let i = w[Draft.plots]!; i > 0; i--, o += DraftPlot.words) {
      const yaw = f[o + DraftPlot.bearingF]!;
      plan.plate(
        [f[o + DraftPlot.xF]!, f[o + DraftPlot.zF]!],
        [Math.cos(yaw), Math.sin(yaw)],
        [PLOT / 2, PLOT / 2],
        OPENED,
        0.2,
      );
    }
    const trouble: Point = [f[Draft.troubleF]!, f[Draft.troubleF + 1]!];
    if (fault && (trouble[0] !== 0 || trouble[1] !== 0)) plan.disc(trouble, width * 0.8, BAD);
    // Last: this reads buildings from the sim, and the answer above is gone.
    if (ids.size > 0) for (const house of things.houses(ids, at)) plan.house(house, BAD);
    state.note = note.join(" · ");
  };
  /** Draws what the command would do, and says what it costs. */
  const draw = (wish: Command): void => {
    const { fault, floats: f, words: w } = city.preview(wish);
    state.fault = fault;
    state.cost = fault ? 0 : (f[0] ?? 0);
    switch (wish.do) {
      case "path":
      case "grid":
      case "upgrade":
        draft(wish.kind, { fault, floats: f, words: w });
        break;
      case "circle":
        if (fault) plan.disc(wish.at, wish.radius, BAD);
        else draft(RoadKind.oneWay, { fault, floats: f, words: w });
        break;
      case "zone": {
        // Its own copy: asking for a bearing may ask the sim.
        const found = fault ? [] : f.slice();
        for (let o = 1; o + 1 < found.length; o += 2) {
          const [x, z] = [found[o]!, found[o + 1]!];
          const yaw = things.bearing([x, z]);
          plan.plate(
            [x, z],
            [Math.cos(yaw), Math.sin(yaw)],
            [PLOT / 2, PLOT / 2],
            zoneInk(wish.zone, true),
            0.2,
          );
        }
        break;
      }
      case "place":
        modelled = state.model !== null;
        if (fault) {
          plan.disc(wish.at, 10, BAD);
          state.model?.(wish.item, { at: wish.at, back: [0, 1], fits: false });
        } else {
          const [x, z] = [f[Site.xF]!, f[Site.xF + 1]!];
          const [bx, bz] = [f[Site.backF]!, f[Site.backF + 1]!];
          const halves: Point = [(w[Site.wide]! * PLOT) / 2, (w[Site.deep]! * PLOT) / 2];
          plan.plate([x, z], [-bz, bx], halves, GOOD);
          state.model?.(wish.item, { at: [x, z], back: [bx, bz], fits: true });
          const reach = reachOf(wish.item);
          // To the street that it stands at, then along streets.
          const door: Point = [x - bx * halves[1], z - bz * halves[1]];
          if (reach > 0)
            for (const [curve, width] of things.reach(door, reach)) plan.road(curve, width, REACH);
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
    const wish = command();
    if (wish) draw(wish);
    // Nothing to paint where all is painted, or where no road is yet: no fault, the brush says enough.
    if (tool.do === "zone" && state.fault === Fault.nothing) {
      state.fault = things.roadAt(at, state.brush + 6 * PLOT) ? Fault.none : Fault.noRoad;
    }
    if (tool.do === "road" && start) {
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
    const wish = command();
    if (!wish) return false;
    if (tool.do === "remove" && !agreed) {
      const { fault, floats } = city.preview(wish);
      const costly = !fault && (floats[0]! > COSTLY || (doomed && "item" in doomed && doomed.item));
      if (costly) {
        waiting = true;
        return false;
      }
    }
    // Where the road ends once it has snapped, for the one that goes on from it.
    let end: Point | null = null;
    if (tool.do === "road" && state.roadWay !== "grid") {
      const { floats: f, words: w } = city.preview(wish);
      if (w.length >= Draft.words && w[Draft.pieces]! > 0) {
        const last = Draft.words + (w[Draft.pieces]! - 1) * DraftPiece.words + DraftPiece.curveF;
        end = [f[last + 4]!, f[last + 5]!];
      }
    }
    const fault = city.act(wish);
    if (fault) {
      state.fault = fault;
      return false;
    }
    // A brush paints on until it is lifted.
    state.deeds = 1;
    if (tool.do === "zone" || tool.do === "upgrade") return true;
    const goOn = waiting ? null : end;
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
    leave,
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
        if (state.zoneWay === "brush") trail = [p];
        else start = p;
      } else if (tool.do === "upgrade") {
        state.deeds = 0;
        if (!city.act({ do: "upgrade", kind: tool.kind, at: p })) state.deeds++;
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
        // No gaps, however fast the hand; painted when it lifts, so that one undo takes back one stroke.
        const step = Math.max(8, state.brush * 0.7);
        const last = trail.at(-1) ?? p;
        if (apart(last, p) >= step) trail.push(...along(last, p, step));
      } else if (tool.do === "upgrade") {
        // Every road once; what can't be is passed over.
        for (const q of along(from, p, 8))
          if (!city.act({ do: "upgrade", kind: tool.kind, at: q })) state.deeds++;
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
          act();
          start = null;
          trail = [];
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
        case "circle":
        case "remove":
          if (finger && tool.do !== "remove") waiting = true;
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
      if (handle === 0) start = trail[0] = p;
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
