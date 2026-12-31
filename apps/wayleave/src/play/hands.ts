/**
 * Mouse, keys, fingers and gamepad, all doing the same things to `tools.ts` and the camera.
 * Mouse: left uses the tool or drags the land, right turns, a right click puts down, the wheel zooms, with Alt it sizes the brush.
 * Touch: one finger uses the tool, its end shown above the finger, or drags the land; two pan, zoom and turn at once; two that tap
 * undo; one that rests asks. Keys and gamepad: the tool works at the middle of the picture.
 */
import {
  type FaultCode,
  ITEMS,
  type Point,
  ROAD_WIDTHS,
  RoadKind,
  Stat,
  Zone,
} from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import type { CityCamera } from "../view/camera";
import { kindOf } from "./catalog";
import { SAYS } from "./faults";
import { CHOSEN, createGhost, WAITING } from "./ghost";
import { createPad } from "./pad";
import type { Selection } from "./ports";
import { between } from "./strokes";
import { createTag } from "./tag";
import { createThings, type House, type Way } from "./things";
import { createTools, type RoadWay, type ShowModel, type Tool, type ZoneWay } from "./tools";
import { floods, type Palette, ramp, View, viewOfTool } from "./views";

export type { RoadWay, Tool, ZoneWay } from "./tools";

export interface Vehicle {
  key: number;
  x: number;
  z: number;
  long: number;
}

export interface Hands extends Part {
  tool: Tool;
  /** How roads are drawn and zones painted. */
  roadWay: RoadWay;
  zoneWay: ZoneWay;
  /** Roads go over (1) or under (-1) whatever is in the way, 0 only where they must. */
  level: number;
  /** Radius of the brush for zones and land, metres. */
  brush: number;
  /** Of what lies under the pointer. */
  readonly fault: FaultCode;
  readonly cost: number;
  /** Data view that somebody asked for, -1 none; `shown` is the one on screen, which a tool may choose by itself. */
  view: number;
  readonly shown: number;
  palette: Palette;
  /** For the part that has the models of `ITEMS`: called with where one would stand, by the frame. */
  model: ShowModel | null;
  /** The vehicles that can be chosen, for the part that has them. */
  cars: (() => readonly Vehicle[]) | null;
  selection: Selection | null;
  /** Pans when the mouse rests at the edge of the window. */
  edges: boolean;
  /** Takes back the last build. */
  undo(): void;
  /** How often something was taken back. */
  readonly undone: number;
  /** The lesson has Enter; Space does the same. */
  lesson: boolean;
  /** For stills: the tool stands at places of the world, pressed at the first and moved to the others. `ask`: names the last. */
  pose(places: readonly Point[], ask: boolean): void;
}

/** CSS pixels: a finger covers what is under it. */
const ABOVE = 56;
const STILL = 10;
/** Seconds a finger rests before it asks. */
const LONG = 0.45;
/** Seconds between two looks at a view's values. */
const FRESH = 1;
const BRUSH = { least: 8, most: 160 } as const;

export const KEYS: Readonly<Record<string, Tool>> = {
  Digit1: { do: "road", kind: RoadKind.street },
  Digit2: { do: "road", kind: RoadKind.avenue },
  Digit3: { do: "zone", zone: Zone.houses },
  Digit4: { do: "zone", zone: Zone.flats },
  Digit5: { do: "zone", zone: Zone.shops },
  Digit6: { do: "zone", zone: Zone.offices },
  Digit7: { do: "zone", zone: Zone.industry },
  Digit8: { do: "place", item: ITEMS.indexOf("small-park") },
  Digit9: { do: "remove" },
};
const RING: readonly Tool[] = [{ do: "look" }, ...Object.values(KEYS)];
/** By `RoadKind`. */
const ROAD_NAMES = [
  "Street",
  "Avenue",
  "Highway",
  "Lane",
  "Street with trees",
  "Boulevard",
  "One-way street",
  "Path",
  "Railway",
  "Tram street",
  "Ramp",
] as const;

interface Finger {
  /** Where it is, where it came down, CSS pixels. */
  x: number;
  y: number;
  fromX: number;
  fromY: number;
}

const isHouse = (thing: House | Way): thing is House => "backX" in thing;
const nameOf = (thing: House | Way): string =>
  isHouse(thing) ? kindOf(thing.zone, thing.item) : ROAD_NAMES[thing.kind]!;
const typing = (e: KeyboardEvent): boolean =>
  e.target instanceof HTMLElement &&
  e.target.closest("input, select, textarea, button, [role=dialog], [role=tablist]") !== null;

export function createHands(setup: Setup, camera: CityCamera): Hands {
  const { city, engine } = setup;
  const view = document.getElementById("view")!;
  view.style.touchAction = "none";
  const ghost = createGhost(setup);
  const things = createThings(city);
  camera.roof = things.roof;
  camera.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tools = createTools(setup, ghost, things, () => camera.yaw);
  const pad = createPad(() => navigator.getGamepads());
  const fingers = new Map<number, Finger>();
  const keys = new Set<string>();
  const spot = { x: 0, z: 0 };
  const place = { u: 0, v: 0 };

  /** Where the tool points, CSS pixels. */
  let [px, py] = [0, 0];
  let hover = false;
  /** The tool works at the middle of the picture: keys or a gamepad. */
  let centred = false;
  let stale = true;
  let mode: "none" | "tool" | "pan" | "turn" | "two" = "none";
  let touch = false;
  let rests = 0;
  let asked = false;
  let painting = false;
  let grip = -1;
  let twoTap = 0;
  // Speed of the gesture, for the way it runs out: metres, radians, e-folds a second.
  const run = { x: 0, z: 0, yaw: 0, zoom: 0, at: 0 };

  let named: House | Way | null = null;
  let selection: Selection | null = null;
  let chosen: House | Way | null = null;
  let marked = "";
  let [asks, shown] = [-1, -1];
  let fresh = 0;
  /** Somebody asked for the view on screen. */
  let loud = false;
  let zones = -1;
  let painted = "";
  /** Seconds until what is chosen is looked up again. */
  let since = FRESH;
  /** Where the eye was in the last frame. */
  const from = new Float32Array(3);
  /** Land that the view of floods was made for. */
  let flooded = -1;
  let posed = false;
  /** Something to say for a moment, seconds. */
  let [notice, told] = ["", 0];
  let undone = 0;
  const says = (what: string): void => {
    [notice, told] = [what, 2];
  };

  const pick = (x: number, y: number): Point | null =>
    camera.pick(x / view.clientWidth, y / view.clientHeight, spot) ? [spot.x, spot.z] : null;
  const thingAt = (x: number, y: number): House | Way | null => {
    const p = pick(x, y);
    if (!p) return null;
    const house = things.seen(engine.camera.position, p[0], city.height(...p), p[1]);
    return house ?? things.roadAt(p, 3)?.way ?? null;
  };

  /** The vehicle that is chosen, as it is now. */
  const ridden = (): Vehicle | null =>
    (selection?.kind === "vehicle" && hands.cars?.().find((c) => c.key === selection!.id)) || null;
  /** A vehicle under the pointer: chosen, and followed until the player moves the land. */
  const ride = (x: number, y: number): boolean => {
    const p = pick(x, y);
    if (!p || !hands.cars) return false;
    let best: Vehicle | null = null;
    let near = touch ? 6 : 3.5;
    for (const c of hands.cars()) {
      const away = Math.hypot(c.x - p[0], c.z - p[1]) - c.long / 3;
      if (away < near) [best, near] = [c, away];
    }
    if (!best) return false;
    hands.selection = { kind: "vehicle", id: best.key, x: best.x, z: best.z };
    camera.follow((out) => {
      const now = ridden();
      if (now) [out.x, out.z] = [now.x, now.z];
      return now !== null;
    });
    return true;
  };

  const choose = (x: number, y: number): void => {
    if (ride(x, y)) return;
    const thing = thingAt(x, y);
    const p = pick(x, y);
    chosen = thing;
    if (!p) selection = null;
    else if (!thing)
      selection = city.height(...p) < 0 ? { kind: "water", id: 0, x: p[0], z: p[1] } : null;
    else if (isHouse(thing)) selection = { kind: "building", id: thing.id, x: thing.x, z: thing.z };
    else selection = { kind: "road", id: thing.id, x: p[0], z: p[1] };
    marked = "";
  };

  const use = {
    press(p: Point): void {
      tools.press(p);
      stale = true;
    },
    release(p: Point, finger: boolean): void {
      tools.release(p, finger);
      stale = true;
    },
  };
  const yes = (): void => {
    tools.confirm();
    stale = true;
  };
  const no = (): void => {
    tools.cancel();
    stale = true;
    if (touch) hover = false;
  };
  const tag = createTag(yes, no);
  const putDown = (): void => {
    if (!tools.cancel()) hands.tool = { do: "look" };
    stale = true;
  };
  const size = (by: number): void => {
    tools.brush = Math.min(BRUSH.most, Math.max(BRUSH.least, tools.brush * by));
    stale = true;
  };

  /** The handle of a waiting road under a finger, -1 none. */
  const handleAt = (x: number, y: number): number => {
    if (!tools.waiting || tools.tool.do !== "road" || !tools.start) return -1;
    const middle = tools.bend ?? between(tools.start, tools.end);
    const bends = tools.roadWay === "straight" || tools.roadWay === "curve";
    const spots = [tools.start, bends ? middle : null, tools.end];
    let [best, near] = [-1, 44];
    spots.forEach((p, i) => {
      if (!p || !camera.project(p[0], city.height(...p), p[1], place)) return;
      const off = Math.hypot(place.u * view.clientWidth - x, place.v * view.clientHeight - y);
      if (off < near) [best, near] = [i, off];
    });
    return best;
  };

  view.addEventListener("contextmenu", (e) => e.preventDefault());
  view.addEventListener("pointerdown", (e) => {
    view.setPointerCapture(e.pointerId);
    centred = false;
    endStroke();
    touch = e.pointerType === "touch";
    const [x, y] = [e.offsetX, e.offsetY];
    fingers.set(e.pointerId, { x, y, fromX: x, fromY: y });
    camera.fling(0, 0, 0, 0);
    run.x = run.z = run.yaw = run.zoom = 0;
    run.at = e.timeStamp;
    if (fingers.size === 2) {
      // What the first finger had begun was the camera's.
      if (mode === "tool" && tools.busy && !tools.waiting) tools.cancel();
      mode = "two";
      twoTap = e.timeStamp;
      return;
    }
    if (fingers.size > 2) {
      twoTap = 0;
      return;
    }
    asked = false;
    rests = touch ? LONG : Infinity;
    if (e.button === 2) mode = "turn";
    else if (e.button === 1 || hands.tool.do === "look") mode = "pan";
    else {
      mode = "tool";
      if (touch) {
        // It only begins once the finger moves: it may be the first of two, or want to ask.
        grip = handleAt(x, y);
        if (grip >= 0) rests = Infinity;
        return;
      }
      const p = pick(x, y);
      if (!p) return;
      [px, py] = [x, y];
      hover = true;
      use.press(p);
    }
  });
  const twoMove = (own: Finger, x: number, y: number, dt: number): void => {
    let other = own;
    for (const f of fingers.values()) if (f !== own) other = f;
    const [w, h] = [view.clientWidth, view.clientHeight];
    const [ax, ay, bx, by] = [own.x - other.x, own.y - other.y, x - other.x, y - other.y];
    const factor = Math.hypot(ax, ay) / Math.max(Math.hypot(bx, by), 8);
    const angle = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    const [u0, v0] = [(own.x + other.x) / 2 / w, (own.y + other.y) / 2 / h];
    const [u1, v1] = [(x + other.x) / 2 / w, (y + other.y) / 2 / h];
    camera.zoom(factor, u0, v0);
    camera.turn(angle, 0);
    sweep(u0, v0, u1, v1, dt);
    const k = Math.min(1, dt * 12);
    run.yaw += (angle / dt - run.yaw) * k;
    run.zoom += (Math.log(factor) / dt - run.zoom) * k;
  };
  /** Drags the land and remembers how fast. */
  const sweep = (u0: number, v0: number, u1: number, v1: number, dt: number): void => {
    const { target } = engine.camera;
    const [x, z] = [target[0]!, target[2]!];
    camera.drag(u0, v0, u1, v1);
    const k = Math.min(1, dt * 20);
    run.x += ((target[0]! - x) / dt - run.x) * k;
    run.z += ((target[2]! - z) / dt - run.z) * k;
  };
  view.addEventListener("pointermove", (e) => {
    const [x, y] = [e.offsetX, e.offsetY];
    const own = fingers.get(e.pointerId);
    const dt = Math.max(0.004, (e.timeStamp - run.at) / 1000);
    if (own) run.at = e.timeStamp;
    if (own && Math.hypot(x - own.fromX, y - own.fromY) > STILL) {
      rests = Infinity;
      twoTap = 0;
    }
    const [w, h] = [view.clientWidth, view.clientHeight];
    if (own && mode === "two") {
      if (fingers.size === 2) twoMove(own, x, y, dt);
    } else if (own && mode === "turn") camera.turn(((own.x - x) / w) * 4, ((y - own.y) / h) * 2);
    else if (own && mode === "pan") sweep(own.x / w, own.y / h, x / w, y / h, dt);
    else if (!asked && (mode === "none" || mode === "tool")) {
      centred = false;
      hover = true;
      [px, py] = [x, touch ? y - ABOVE : y];
      if (own && touch && rests !== Infinity) return;
      const p = pick(px, py);
      if (p) {
        if (own && grip >= 0) tools.grip(grip, p);
        else if (own && touch && !tools.busy) {
          if (tools.waiting) tools.cancel();
          tools.press(p);
        } else {
          tools.move(p);
          const paints = hands.tool.do === "zone" && tools.zoneWay === "brush";
          if (e.shiftKey && !own && paints && !painting) {
            painting = true;
            tools.press(p);
          }
        }
        stale = true;
      }
    }
    if (own) {
      own.x = x;
      own.y = y;
    }
  });
  const release = (e: PointerEvent): void => {
    const own = fingers.get(e.pointerId);
    if (!own) return;
    fingers.delete(e.pointerId);
    const good = e.type === "pointerup";
    const tapped = Math.hypot(own.x - own.fromX, own.y - own.fromY) <= STILL;
    if (mode === "two") {
      if (good && twoTap && e.timeStamp - twoTap < 300 && fingers.size === 0) hands.undo();
      else if (fingers.size === 1) camera.fling(run.x, run.z, run.yaw, run.zoom);
    } else if (mode === "turn") {
      if (good && tapped) putDown();
    } else if (mode === "pan") {
      if (good && tapped && !asked) choose(own.x, own.y);
      else if (e.timeStamp - run.at < 60) camera.fling(run.x, run.z, 0, 0);
    } else if (mode === "tool" && good && !asked) {
      if (grip >= 0) grip = -1;
      else {
        // A tap has no offset: it points where it lands.
        if (touch && !tools.busy) {
          [px, py] = [own.x, own.y];
          const p = pick(px, py);
          if (p) {
            hover = true;
            if (tools.waiting) tools.cancel();
            use.press(p);
          }
        }
        const p = pick(px, py);
        if (p) use.release(p, touch);
      }
    } else if (mode === "tool" && tools.busy) tools.cancel();
    if (fingers.size > 0) return;
    mode = "none";
    grip = -1;
    if (touch && !tools.waiting && !tools.start) hover = false;
    stale = true;
  };
  view.addEventListener("pointerup", release);
  view.addEventListener("pointercancel", release);
  view.addEventListener("pointerleave", () => {
    if (fingers.size === 0 && !tools.waiting) hover = false;
  });
  view.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const by = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 33 : 1);
      if (e.altKey) size(Math.exp(-by * 0.0012));
      else
        camera.zoom(
          Math.exp(by * (e.ctrlKey ? 0.01 : 0.0015)),
          e.offsetX / view.clientWidth,
          e.offsetY / view.clientHeight,
        );
    },
    { passive: false },
  );
  /** Ends a stroke that Shift held without a button. */
  const endStroke = (): void => {
    if (!painting) return;
    painting = false;
    tools.release(tools.end, false);
    stale = true;
  };
  /** Shift: roads snap to nothing. */
  const loose = (e: KeyboardEvent): void => {
    if (!e.code.startsWith("Shift")) return;
    tools.free = e.type === "keydown";
    if (!tools.free) endStroke();
    stale = true;
  };
  const uses = (code: string): boolean =>
    code === "Space" || code === "NumpadEnter" || (code === "Enter" && !hands.lesson);
  addEventListener("keydown", (e) => {
    if (e.code === "Escape" && !e.defaultPrevented) {
      if (hands.tool.do !== "look") putDown();
      else choose(-1e4, -1e4);
      return;
    }
    if (typing(e) && (uses(e.code) || e.target instanceof HTMLInputElement)) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.code === "KeyZ" && !e.shiftKey) {
        e.preventDefault();
        hands.undo();
      }
      return;
    }
    keys.add(e.code);
    if (e.repeat) return;
    loose(e);
    const tool = KEYS[e.code];
    if (tool)
      hands.tool = JSON.stringify(tool) === JSON.stringify(hands.tool) ? { do: "look" } : tool;
    else if (uses(e.code)) {
      e.preventDefault();
      middle(true);
    } else if (e.code === "BracketLeft") size(0.8);
    else if (e.code === "BracketRight") size(1.25);
    else if (e.code === "PageUp" && hands.tool.do === "road")
      hands.level = Math.min(1, hands.level + 1);
    else if (e.code === "PageDown" && hands.tool.do === "road")
      hands.level = Math.max(-1, hands.level - 1);
  });
  addEventListener("keyup", (e) => {
    keys.delete(e.code);
    loose(e);
    if (uses(e.code) && !typing(e)) middle(false);
  });
  addEventListener("blur", () => {
    keys.clear();
    tools.free = false;
    endStroke();
  });

  /** The tool's button at the middle of the picture. */
  const middle = (pressed: boolean): void => {
    centred = hover = true;
    touch = false;
    [px, py] = [view.clientWidth / 2, view.clientHeight / 2];
    if (hands.tool.do === "look") {
      if (pressed) choose(px, py);
      return;
    }
    if (tools.waiting) {
      if (pressed) yes();
      return;
    }
    const p = pick(px, py);
    if (!p) return;
    if (pressed) use.press(p);
    else use.release(p, false);
  };

  const held = (a: string, b: string): number => Number(keys.has(a) || keys.has(b));
  /** Keys, gamepad and edges of the window. */
  const steer = (dt: number): void => {
    const p = pad.poll(dt);
    let right = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
    let ahead = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
    let turn = held("KeyQ", "") - held("KeyE", "");
    let lift = held("KeyR", "") - held("KeyF", "");
    let nearer = held("Equal", "NumpadAdd") - held("Minus", "NumpadSubtract");
    if (p.active) {
      right += p.panX;
      ahead -= p.panY;
      turn -= p.turn;
      lift += p.tilt;
      nearer -= p.zoom;
      if (p.useStarted) middle(true);
      if (p.useEnded) middle(false);
      if (p.back) putDown();
      if (p.undo) hands.undo();
      if (p.next || p.previous) {
        const now = JSON.stringify(hands.tool);
        const i = RING.findIndex((t) => JSON.stringify(t) === now);
        hands.tool = RING[(i + (p.next ? 1 : -1) + RING.length) % RING.length]!;
        centred = hover = true;
      }
      const speed = city.stats[Stat.speed]!;
      if (p.pause) city.act({ do: "speed", speed: speed > 0 ? 0 : 1 });
      if (p.faster) city.act({ do: "speed", speed: (speed % 3) + 1 });
    }
    if (hands.edges && hover && !touch && !centred && fingers.size === 0) {
      right += Number(px > view.clientWidth - 6) - Number(px < 6);
      ahead += Number(py < 6) - Number(py > view.clientHeight - 6);
    }
    if (right !== 0 || ahead !== 0) {
      const far = camera.distance * 0.9 * dt;
      const [sin, cos] = [Math.sin(camera.yaw), Math.cos(camera.yaw)];
      camera.pan((cos * right - sin * ahead) * far, (-sin * right - cos * ahead) * far);
      // Without a mouse in the picture the keys play alone.
      if (!hover && hands.tool.do !== "look") centred = hover = true;
      stale = true;
    }
    if (turn !== 0 || lift !== 0) {
      camera.turn(turn * 1.6 * dt, lift * 0.9 * dt);
      stale = true;
    }
    if (nearer !== 0) {
      camera.zoom(Math.exp(-nearer * 1.6 * dt), 0.5, 0.5);
      stale = true;
    }
  };

  /** The view on screen: the one asked for, else the tool's own. */
  const see = (dt: number): void => {
    const wanted = hands.view >= 0 ? hands.view : viewOfTool(tools.tool);
    fresh -= dt;
    if (wanted !== asks || hands.view >= 0 !== loud || (wanted >= 0 && fresh <= 0)) {
      fresh = FRESH;
      asks = wanted;
      loud = hands.view >= 0;
      const { field } = ghost;
      const known = wanted >= 0;
      if (known) {
        if (wanted !== View.flood) field.values.set(city.view(wanted));
        else if (flooded !== city.stats[Stat.land])
          floods((level) => city.flood(level), field.values);
        flooded = wanted === View.flood ? city.stats[Stat.land]! : -1;
        field.ramp.set(ramp(wanted, hands.palette));
        // One that the tool brought along stays in the background: the tool's own marks and the model come first.
        if (hands.view < 0)
          for (let i = 3; i < field.ramp.length; i += 4) field.ramp[i] = field.ramp[i]! * 0.55;
        field.changed();
      }
      field.visible = known && wanted !== View.traffic;
      ghost.showRoads(wanted === View.traffic);
      if (wanted === View.traffic) ghost.paintRoads(things.roads(), ramp(wanted, hands.palette));
      shown = wanted;
    }
    const zoning = tools.tool.do === "zone";
    ghost.showZones(zoning);
    if (zoning) {
      // Plots change with roads, zones and what is built: the sum of all chunks' versions tells.
      let sum = city.stats[Stat.roads]!;
      for (const v of city.versions) sum += v;
      if (sum !== zones && (fresh > 0.9 || !painted)) {
        zones = sum;
        const { target } = engine.camera;
        ghost.paintZones(target[0]!, target[2]!);
        painted = "yes";
      }
    }
  };

  /** Outlines what is chosen and what the pointer names. */
  const mark = (): void => {
    const vehicle = ridden();
    if (vehicle) {
      marked = "vehicle";
      ghost.marks.begin();
      ghost.marks.disc([vehicle.x, vehicle.z], vehicle.long * 0.75, CHOSEN);
      ghost.marks.end();
      return;
    }
    // It has driven away, or home.
    if (selection?.kind === "vehicle") hands.selection = null;
    const key = `${chosen ? chosen.id : ""}|${named ? named.id : ""}|${chosen && isHouse(chosen)}|${named && isHouse(named)}`;
    if (key === marked) return;
    marked = key;
    ghost.marks.begin();
    for (const [thing, ink] of [
      [named, WAITING],
      [chosen, CHOSEN],
    ] as const) {
      if (!thing) continue;
      if (isHouse(thing)) ghost.marks.house(thing, { ...ink, fill: thing === chosen ? 0.12 : 0 });
      else ghost.marks.thread(thing.curve, ROAD_WIDTHS[thing.kind]!, 4, ink);
    }
    ghost.marks.end();
  };

  const hands: Hands = {
    get tool() {
      return tools.tool;
    },
    set tool(tool) {
      if (tool === tools.tool) return;
      painting = false;
      tools.pick(tool);
      named = null;
      stale = true;
    },
    get roadWay() {
      return tools.roadWay;
    },
    set roadWay(way) {
      tools.cancel();
      tools.roadWay = way;
      stale = true;
    },
    get zoneWay() {
      return tools.zoneWay;
    },
    set zoneWay(way) {
      tools.cancel();
      tools.zoneWay = way;
      stale = true;
    },
    get level() {
      return tools.level;
    },
    set level(level) {
      tools.level = level;
      stale = true;
    },
    get model() {
      return tools.model;
    },
    set model(model) {
      tools.model = model;
    },
    get brush() {
      return tools.brush;
    },
    set brush(metres) {
      tools.brush = metres;
      stale = true;
    },
    get fault() {
      return hover ? tools.fault : 0;
    },
    get cost() {
      return hover && !tools.fault ? tools.cost : 0;
    },
    view: -1,
    get shown() {
      return shown;
    },
    palette: "standard",
    get selection() {
      return selection;
    },
    set selection(wanted) {
      selection = wanted;
      chosen = null;
      if (wanted?.kind === "building") chosen = things.houseAt(wanted.x, wanted.z);
      else if (wanted?.kind === "road")
        chosen = things.roads().find((w) => w.id === wanted.id) ?? null;
      marked = "";
    },
    cars: null,
    edges: false,
    lesson: false,
    get undone() {
      return undone;
    },
    undo() {
      // A drag may have been many deeds, and is one to the hand.
      let done = 0;
      while (done < Math.max(1, tools.deeds) && !city.act({ do: "undo" })) done++;
      tools.deeds = 1;
      tools.reset();
      if (done === 0) says("Nothing left to take back");
      else undone++;
      stale = true;
    },
    pose(places, ask) {
      hover = true;
      const last = places.at(-1)!;
      if (places.length > 1) tools.press(places[0]!);
      for (const p of places.slice(1)) tools.move(p);
      if (places.length === 1) tools.move(last);
      if (ask) {
        hands.selection = { kind: "building", id: 0, x: last[0], z: last[1] };
        if (chosen) selection!.id = chosen.id;
      }
      posed = true;
      stale = true;
    },
    update(dt) {
      if (!posed) steer(dt);
      if (rests !== Infinity && fingers.size === 1 && (rests -= dt) <= 0) {
        rests = Infinity;
        asked = true;
        const [only] = fingers.values();
        choose(only!.x, only!.y);
        if (mode === "tool" && tools.busy) tools.cancel();
        navigator.vibrate?.(12);
      }
      see(dt);
      if (posed) {
        // For a still the pointer is where the tool is.
        const { end } = tools;
        if (camera.project(end[0], city.height(...end), end[1], place))
          [px, py] = [place.u * view.clientWidth, place.v * view.clientHeight];
      }
      const looking = tools.tool.do === "look";
      const { position } = engine.camera;
      if (position.some((v, i) => Math.abs(v - from[i]!) > 0.01)) {
        from.set(position);
        // The wheel or a glide moves the land under a mouse that rests.
        if (hover && !touch && !centred && mode === "none") {
          const p = pick(px, py);
          if (p) tools.move(p);
          stale = true;
        }
      }
      // What was chosen may be gone, or lie elsewhere now.
      if (selection && (since -= dt) <= 0) {
        since = FRESH;
        const known = chosen;
        hands.selection = selection;
        if (known && !chosen) selection = null;
      }
      // The land moves under a pointer that rests.
      if (centred && stale) [px, py] = [view.clientWidth / 2, view.clientHeight / 2];
      if (stale) {
        stale = false;
        if (looking) {
          named = hover && !touch && mode === "none" ? thingAt(px, py) : null;
        } else {
          if (centred) {
            const p = pick(px, py);
            if (p) tools.move(p);
          }
          if (hover || tools.waiting) {
            ghost.show();
            tools.show();
          }
        }
      }
      if (looking || !(hover || tools.waiting)) {
        ghost.hide();
        tools.leave();
      }
      mark();
      told -= dt;
      if (told > 0) tag.show(px + 16, py + 18, "", notice, true, false);
      else if (looking) {
        if (named) tag.show(px + 16, py + 18, nameOf(named), "", false, false);
        else tag.hide();
      } else if (hover || tools.waiting) {
        const words =
          SAYS[tools.fault] ??
          (tools.cost > 0 ? `${Math.round(tools.cost).toLocaleString("en")} coins` : "");
        let [x, y] = [px + 16, py + 18];
        const { end } = tools;
        if (tools.waiting && camera.project(end[0], city.height(...end), end[1], place)) {
          [x, y] = [place.u * view.clientWidth + 28, place.v * view.clientHeight - 90];
        } else if (touch) y = py - 60;
        tag.show(x, y, words, tools.note, tools.fault !== 0, tools.waiting);
      } else tag.hide();
    },
  };
  return hands;
}
