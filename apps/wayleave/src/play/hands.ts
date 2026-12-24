/**
 * What the player does with mouse, keys and fingers. Mouse: left uses the tool or pans without one, right turns, wheel zooms.
 * Touch: one finger uses the tool or pans, two fingers pan, zoom and turn. A road needs two places: press, move, let go.
 */
import {
  type Command,
  Fault,
  type FaultCode,
  type Point,
  ROAD_WIDTHS,
} from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import type { CityCamera } from "../view/camera";
import { createGhost } from "./ghost";

export type Tool =
  | { do: "look" }
  | { do: "road"; kind: number }
  | { do: "zone"; zone: number }
  | { do: "place"; item: number }
  | { do: "remove" };

export interface Hands extends Part {
  tool: Tool;
  /** Radius of the zone brush, metres. */
  brush: number;
  /** Of what lies under the pointer. */
  readonly fault: FaultCode;
  readonly cost: number;
}

export function createHands(setup: Setup, camera: CityCamera): Hands {
  const { city } = setup;
  const view = document.getElementById("view")!;
  view.style.touchAction = "none";
  const ghost = createGhost(setup);
  const fingers = new Map<number, { u: number; v: number }>();
  const keys = new Set<string>();
  const spot = { x: 0, z: 0 };
  let start: Point | null = null;
  let hover = false;
  let turning = false;
  let stale = true;
  let fault: FaultCode = Fault.none;
  let cost = 0;

  const place = (e: PointerEvent | WheelEvent): [number, number] => [
    e.clientX / view.clientWidth,
    e.clientY / view.clientHeight,
  ];
  const command = (): Command | null => {
    const at: Point = [spot.x, spot.z];
    const { tool } = hands;
    switch (tool.do) {
      case "road": {
        const from = start ?? at;
        const mid: Point = [(from[0] + at[0]) / 2, (from[1] + at[1]) / 2];
        return { do: "road", kind: tool.kind, curve: [from, mid, at] };
      }
      case "zone":
        return { do: "zone", zone: tool.zone, radius: hands.brush, places: [at] };
      case "place":
        return { do: "place", item: tool.item, at };
      case "remove":
        return { do: "remove", at };
      default:
        return null;
    }
  };
  const act = (): void => {
    const wish = command();
    if (wish) fault = city.act(wish);
    stale = true;
  };

  view.addEventListener("contextmenu", (e) => e.preventDefault());
  view.addEventListener("pointerdown", (e) => {
    view.setPointerCapture(e.pointerId);
    const [u, v] = place(e);
    fingers.set(e.pointerId, { u, v });
    turning = e.button === 2;
    if (fingers.size > 1) {
      start = null; // two fingers move the camera
      return;
    }
    if (turning || e.button === 1 || !camera.pick(u, v, spot)) return;
    hover = true;
    stale = true;
    if (hands.tool.do === "road") start = [spot.x, spot.z];
    else if (hands.tool.do === "zone") act();
  });
  view.addEventListener("pointermove", (e) => {
    const [u, v] = place(e);
    const own = fingers.get(e.pointerId);
    if (fingers.size === 2 && own) {
      const other = [...fingers.entries()].find(([id]) => id !== e.pointerId)![1];
      const wide = view.clientWidth / view.clientHeight;
      const apart = (p: { u: number; v: number }) =>
        [(p.u - other.u) * wide, p.v - other.v] as const;
      const [ax, ay] = apart(own);
      const [bx, by] = apart({ u, v });
      camera.zoom(
        Math.hypot(ax, ay) / Math.max(Math.hypot(bx, by), 0.01),
        (u + other.u) / 2,
        (v + other.v) / 2,
      );
      camera.turn(Math.atan2(ax * by - ay * bx, ax * bx + ay * by), 0);
      camera.drag(
        (own.u + other.u) / 2,
        (own.v + other.v) / 2,
        (u + other.u) / 2,
        (v + other.v) / 2,
      );
    } else if (own && turning) camera.turn((own.u - u) * 4, (v - own.v) * 2);
    else if (own && (hands.tool.do === "look" || e.buttons === 4)) camera.drag(own.u, own.v, u, v);
    else if (camera.pick(u, v, spot)) {
      hover = true;
      stale = true;
      if (own && hands.tool.do === "zone") act();
    }
    if (own) {
      own.u = u;
      own.v = v;
    }
  });
  const release = (e: PointerEvent): void => {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size === 0 && !turning && e.type === "pointerup" && e.button === 0) {
      const { tool } = hands;
      if ((tool.do === "road" && start) || tool.do === "place" || tool.do === "remove") act();
    }
    start = null;
    if (e.pointerType === "touch") hover = false;
  };
  view.addEventListener("pointerup", release);
  view.addEventListener("pointercancel", release);
  view.addEventListener("pointerleave", () => (hover = fingers.size > 0));
  view.addEventListener("wheel", (e) => {
    e.preventDefault();
    camera.zoom(Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)), ...place(e));
  });
  addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.code === "Escape") {
      if (start) start = null;
      else hands.tool = { do: "look" };
      stale = true;
    }
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());

  const held = (a: string, b: string): number => Number(keys.has(a) || keys.has(b));
  const hands: Hands = {
    tool: { do: "look" },
    brush: 40,
    get fault() {
      return fault;
    },
    get cost() {
      return cost;
    },
    update(dt) {
      if (keys.size > 0) {
        const right = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
        const ahead = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
        const far = camera.distance * 0.9 * dt;
        const { position: p, target: t } = setup.engine.camera;
        const [fx, fz] = [t[0]! - p[0]!, t[2]! - p[2]!];
        const k = far / (Math.hypot(fx, fz) || 1);
        camera.pan((fx * ahead - fz * right) * k, (fz * ahead + fx * right) * k);
        camera.turn((Number(keys.has("KeyQ")) - Number(keys.has("KeyE"))) * 1.6 * dt, 0);
      }
      const wish = hover ? command() : null;
      if (!wish) {
        ghost.clear();
        fault = Fault.none;
        cost = 0;
      } else if (stale) {
        stale = false;
        if (wish.do === "road" && !start) {
          ghost.ring(spot.x, spot.z, ROAD_WIDTHS[wish.kind]! / 2, true);
          fault = Fault.none;
        } else {
          const seen = city.preview(wish);
          fault = seen.fault;
          cost = seen.floats.length > 0 && !fault ? seen.floats[0]! : 0;
          ghost.show(wish, seen);
        }
      }
      ghost.draw();
    },
  };
  return hands;
}
