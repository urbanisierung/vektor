/**
 * The cockpit under the pilot's hands: point at an element and it says what it is, press or drag it and it moves.
 * Nothing of it lies over the picture but what is asked for: a card, rings around what a lesson marks, numbers.
 */
import type { Camera } from "@vektor/engine";
import { Aircraft, Flag, Plane } from "@vektor/hudson-wasm";
import { type Element, elementsOf } from "../aircraft/cockpit/elements";
import { type Craft, lampsLit } from "../aircraft/craft";
import { FEET, KNOTS } from "../school/seen";
import "./cockpit.css";
import { lever, touch } from "./touch";

/** Pixels from one end of a lever to the other, and for the whole of the stick. */
const TRAVEL = 150;
const FULL = 110;
/** Pixels around the middle that count at least, for a mouse and for a finger. */
const NEAR = 11;
const FINGER = 24;
/** A tap: seconds and pixels at most. */
const TAP = 0.35;
const SLIP = 12;
/** How far a pressed pedal goes. */
const FOOT = 0.7;
const RINGS = 4;

export interface CockpitHost {
  craft: Craft;
  camera: Camera;
  /** The key, the parking brake or the lights. */
  press(id: string): void;
  flaps(share: number): void;
  /** Something was looked up. */
  asked(id: string): void;
  /** A lesson waits for that. */
  asking(): boolean;
  paused(): boolean;
}

/** Where a place of the aircraft is on screen: `out` gets pixels and pixels per metre. False behind the eye. */
export function onScreen(
  out: Float64Array,
  { eye, forward: f, up: u }: Craft["view"],
  at: readonly number[],
  fov: number,
  width: number,
  height: number,
): boolean {
  const x = at[0]! - eye[0]!;
  const y = at[1]! - eye[1]!;
  const z = at[2]! - eye[2]!;
  const deep = x * f[0]! + y * f[1]! + z * f[2]!;
  if (deep < 0.05) return false;
  const rx = f[1]! * u[2]! - f[2]! * u[1]!;
  const ry = f[2]! * u[0]! - f[0]! * u[2]!;
  const rz = f[0]! * u[1]! - f[1]! * u[0]!;
  const scale = height / 2 / Math.tan(fov / 2) / deep;
  out[0] = width / 2 + (x * rx + y * ry + z * rz) * scale;
  out[1] = height / 2 - (x * u[0]! + y * u[1]! + z * u[2]!) * scale;
  out[2] = scale;
  return true;
}

const share = (v: number): string => `${Math.round(v * 100)} %`;

/** What an element says now, or "". */
export function reading(id: string, craft: Craft): string {
  const f = craft.floats;
  switch (id) {
    case "airspeed":
      return `${Math.round(f[Plane.indicated]! * KNOTS)} knots`;
    case "altimeter":
      return `${Math.round((craft.position[1]! * FEET) / 10) * 10} feet`;
    case "heading":
    case "compass":
      return `${String((Math.round((craft.heading * 180) / Math.PI + 359) % 360) + 1).padStart(3, "0")}°`;
    case "vsi":
      return `${Math.round((f[Plane.climb]! * FEET * 60) / 50) * 50} feet a minute`;
    case "throttle":
    case "collective":
      return share(lever.throttle);
    case "flaps":
      return share(craft.flaps);
    case "key":
      return craft.flags & Flag.engine ? "On" : "Off";
    case "brake":
      return craft.brake ? "Set" : "Off";
    case "lights":
      return lampsLit(craft) ? "On" : "Off";
    default:
      return "";
  }
}

const make = (tag: string, className: string, parent: HTMLElement): HTMLElement => {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
};
/** The picture, or a thumb's zone that lies over it. */
const free = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.id === "view" || target.classList.contains("thumb"));

export function createCockpit(root: HTMLElement, host: CockpitHost) {
  const { craft, camera } = host;
  const box = make("div", "cp", root);
  box.hidden = true;
  const rings = Array.from({ length: RINGS }, () => make("div", "cp-ring", box));
  const focus = make("div", "cp-ring cp-focus", box);
  const list = make("ol", "cp-list", box);
  const tip = make("div", "cp-tip", box);
  const tipName = make("b", "", tip);
  const tipState = make("span", "", tip);
  const tipText = make("p", "", tip);
  const tipKeys = make("small", "", tip);
  const badges: HTMLElement[] = [];
  /** Of the list: pedals and dials that come twice have one row. */
  let rows: Element[] = [];
  let listed = -1;
  let names = false;
  let marked: readonly string[] = [];
  let hovered: Element | null = null;
  /** Chosen by a click, a tap or in the list: stays until something else is. */
  let pinned: Element | null = null;
  let pinnedFor = 0;
  let mouse: { x: number; y: number } | null = null;
  let said: Element | null = null;
  let state = "";
  let wait = 0;
  const at = new Float64Array(3);
  const place = [0, 0, 0];
  /** What was last written per node, so that nothing is written twice. */
  const shown = new WeakMap<HTMLElement, Float64Array>();

  const project = (e: Element): boolean => {
    const { way } = e;
    let gone = 0;
    if (way) {
      if (e.use === "flaps") gone = craft.flaps;
      else if (e.id === "brake") gone = Number(craft.brake);
      else gone = craft.kind === Aircraft.heli ? lever.throttle : craft.power;
    }
    for (let c = 0; c < 3; c++) place[c] = e.at[c]! + (way ? way[c]! * gone : 0);
    return onScreen(at, craft.view, place, camera.fov, innerWidth, innerHeight);
  };
  const find = (x: number, y: number, least: number): Element | null => {
    let best: Element | null = null;
    let nearest = 1;
    for (const e of elementsOf(craft.kind)) {
      if (!project(e)) continue;
      const far = Math.hypot(at[0]! - x, at[1]! - y) / Math.max(least, e.radius * at[2]!);
      // What can be used comes before the panel behind it.
      const rank = e.use === "read" ? far : far * 0.8;
      if (far <= 1 && rank < nearest) [best, nearest] = [e, rank];
    }
    return best;
  };
  const active = (): boolean => craft.view.inside && !host.paused();

  const choose = (e: Element): void => {
    pinned = e;
    pinnedFor = 6;
    host.asked(e.id);
  };

  // ---- hands ----

  let held: { id: number; e: Element; x: number; y: number; from: number; moved: boolean } | null =
    null;
  let tapped: { id: number; x: number; y: number; at: number } | null = null;
  const letGo = (): void => {
    if (!held) return;
    const { use } = held.e;
    if (use === "stick") touch.roll = touch.pitch = 0;
    else if (use === "pedal") touch.rudder = 0;
    else if (use === "throttle") lever.held = false;
    held = null;
    document.body.classList.remove("cp-holds");
  };
  addEventListener(
    "pointerdown",
    (e) => {
      if (!active() || !free(e.target)) return;
      if (e.pointerType === "touch") {
        tapped = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
        return;
      }
      if (e.button !== 0) return;
      const hit = find(e.clientX, e.clientY, NEAR);
      if (!hit) return void (pinned = null);
      if (hit.use === "read") {
        // Seen as a click when it is let go; dragged, it turns the head.
        tapped = { id: e.pointerId, x: e.clientX, y: e.clientY, at: Infinity };
        return;
      }
      e.stopImmediatePropagation();
      choose(hit);
      if (hit.use === "press") return host.press(hit.id);
      const from = hit.use === "flaps" ? craft.flaps : lever.throttle;
      held = { id: e.pointerId, e: hit, x: e.clientX, y: e.clientY, from, moved: false };
      document.body.classList.add("cp-holds");
      if (hit.use === "pedal") touch.rudder = hit.side! * FOOT;
      if (hit.use === "throttle") lever.held = true;
    },
    { capture: true },
  );
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    mouse = free(e.target) ? { x: e.clientX, y: e.clientY } : null;
    if (e.pointerId !== held?.id) return;
    const [dx, dy] = [e.clientX - held.x, e.clientY - held.y];
    const more = Math.max(0, Math.min(1, held.from + (held.e.down ? dy : -dy) / TRAVEL));
    if (held.e.use === "throttle") touch.throttle = more;
    else if (held.e.use === "flaps") host.flaps(more);
    else if (held.e.use === "stick") {
      touch.roll = Math.max(-1, Math.min(1, dx / FULL));
      touch.pitch = Math.max(-1, Math.min(1, dy / FULL));
    }
  });
  addEventListener("pointerup", (e) => {
    if (e.pointerId === held?.id) letGo();
    if (e.pointerId !== tapped?.id) return;
    const { x, y, at: since } = tapped;
    tapped = null;
    if (!active() || Math.hypot(e.clientX - x, e.clientY - y) > SLIP) return;
    const finger = e.pointerType === "touch";
    if (finger && e.timeStamp - since > TAP * 1000) return;
    const hit = find(x, y, finger ? FINGER : NEAR);
    if (!hit) return;
    // A thumb that flies taps, too: dials answer it only when asked for, and in the air it cannot stop the engine.
    if (finger && hit.use !== "press" && !names && !host.asking()) return;
    choose(hit);
    const flying = !(craft.flags & (Flag.touches | Flag.floats));
    const stops = hit.id === "key" && (craft.flags & Flag.engine) !== 0;
    if (finger && hit.use === "press" && !(flying && stops)) host.press(hit.id);
  });
  addEventListener("pointercancel", (e) => {
    if (e.pointerId === held?.id) letGo();
    if (e.pointerId === tapped?.id) tapped = null;
  });
  addEventListener("blur", letGo);

  // ---- picture ----

  const put = (node: HTMLElement, e: Element, grow: number): void => {
    const visible = project(e);
    node.hidden = !visible;
    if (!visible) return;
    const size = grow === 0 ? 0 : Math.max(34, e.radius * at[2]! * 2 + grow);
    let was = shown.get(node);
    if (!was) shown.set(node, (was = new Float64Array([NaN, NaN, NaN])));
    if (Math.abs(was[0]! - at[0]!) < 0.6 && Math.abs(was[1]! - at[1]!) < 0.6 && was[2] === size)
      return;
    was[0] = at[0]!;
    was[1] = at[1]!;
    was[2] = size;
    node.style.transform = `translate(${at[0]!.toFixed(1)}px, ${at[1]!.toFixed(1)}px) translate(-50%, -50%)`;
    if (size) node.style.width = node.style.height = `${size.toFixed(0)}px`;
  };
  /** The rows and numbers of this machine. */
  const relist = (): void => {
    listed = craft.kind;
    pinned = hovered = said = null;
    const once = new Set<string>();
    rows = elementsOf(craft.kind).filter((e) => !once.has(e.name) && once.add(e.name));
    list.replaceChildren(
      ...rows.map((e) => {
        const row = document.createElement("li");
        const b = document.createElement("button");
        b.type = "button";
        b.tabIndex = -1;
        b.textContent = e.name;
        b.addEventListener("click", () => {
          b.blur();
          choose(e);
        });
        row.append(b);
        return row;
      }),
    );
    while (badges.length < rows.length) {
      const badge = make("div", "cp-badge", box);
      badge.textContent = String(badges.length + 1);
      badges.push(badge);
    }
  };

  return {
    /** What a lesson points at, by id. */
    mark(ids: readonly string[]): void {
      marked = ids;
    },
    get named(): boolean {
      return names;
    },
    /** N: all names, or none. */
    names(on = !names): void {
      names = on;
      if (!on) pinned = null;
    },
    /** Once per frame, after the camera. */
    update(dt: number): void {
      const on = active();
      if (box.hidden === on) box.hidden = !on;
      if (!on) {
        letGo();
        return;
      }
      if (listed !== craft.kind) relist();
      const all = elementsOf(craft.kind);
      let used = 0;
      for (let i = 0; i < all.length && used < RINGS; i++)
        if (marked.includes(all[i]!.id)) put(rings[used++]!, all[i]!, 10);
      while (used < RINGS) rings[used++]!.hidden = true;

      if (list.hidden === names) list.hidden = !names;
      for (let i = 0; i < badges.length; i++) {
        if (names && i < rows.length) put(badges[i]!, rows[i]!, 0);
        else badges[i]!.hidden = true;
      }

      if (pinned && !names && (pinnedFor -= dt) <= 0) pinned = null;
      hovered = held ? held.e : mouse && !touch.active ? find(mouse.x, mouse.y, NEAR) : null;
      document.body.classList.toggle("cp-uses", !!hovered && hovered.use !== "read");
      const now = hovered ?? pinned;
      tip.hidden = focus.hidden = !now;
      if (!now) {
        said = null;
        return;
      }
      if (now !== said) {
        said = now;
        tipName.textContent = now.name;
        tipText.textContent = now.text;
        tipKeys.textContent = touch.active ? "" : now.keys;
        state = "";
        wait = 0;
      }
      if ((wait -= dt) <= 0) {
        wait = 0.2;
        const next = reading(now.id, craft);
        if (next !== state) tipState.textContent = state = next;
      }
      put(focus, now, 6);
      // Beside it, on the side with more room, never over what a lesson says at the top.
      const side = at[0]! < innerWidth / 2 ? 1 : 0;
      const x = Math.round(at[0]! + (side ? 1 : -1) * (now.radius * at[2]! + 16));
      const y = Math.round(Math.min(innerHeight - 130, Math.max(60, at[1]! - 20)));
      const next = `translate(${x}px, ${y}px) translateX(${side ? 0 : -100}%)`;
      if (tip.style.transform !== next) tip.style.transform = next;
    },
  };
}
export type Cockpit = ReturnType<typeof createCockpit>;
