/** Keys, two gamepads and touch into `Controls`, and what one feels of the match. */
import {
  About,
  Button,
  CueKind,
  Drill,
  Flag,
  Now,
  Phase,
  PLAYER_WORDS,
} from "@vektor/football-wasm";
import { type Controls, createPad, Cue, CUE_STRIDE } from "@vektor/shell";
import "@vektor/shell/pad.css";
import type { Stage } from "../../part";
import type { Device, Input } from "../api";
import { ACTIONS, type Settings } from "../settings";
import {
  attacking,
  captured,
  DEAD,
  keyBits,
  nearerMate,
  padBits,
  type Shot,
  steer,
  swipeShot,
  trickStick,
  turn,
} from "./logic";

/** A key tapped shorter than this stays down that long, so no frame misses it. Seconds. */
const TAP = 0.05;
const START = 9;
const PATH = 64;
const LABELS = {
  a: ["Shoot", "Tackle"],
  b: ["Pass", "Press"],
  c: ["Through", "Switch"],
  e: ["Lob", "Slide"],
} as const;
const NAMES = ["a", "b", "c", "e"] as const;

const allPads = (): (Gamepad | null)[] => navigator.getGamepads?.() ?? [];
const bitsOf = (pad: Gamepad): number => {
  let bits = 0;
  for (let i = 0; i < pad.buttons.length; i++) if (pad.buttons[i]!.pressed) bits |= 1 << i;
  return bits;
};
const rumble = (pad: Gamepad | null, strength: number, ms: number): void => {
  pad?.vibrationActuator
    ?.playEffect("dual-rumble", {
      duration: ms,
      strongMagnitude: strength,
      weakMagnitude: strength,
    })
    .catch(() => {});
};

export function createInput(stage: Stage, settings: Settings): Input {
  const { seen, sim, fixture, board, view } = stage;
  const two = fixture.pads[1] !== "none";
  const teams = fixture.pads.map((side) => (side === "away" ? 1 : 0));
  let active = true;
  // A phone says so before the first touch; everything else until its first press has keys.
  let device: Device = matchMedia("(hover: none) and (pointer: coarse)").matches ? "touch" : "keys";
  let clock = 0;
  /** Keys that are down, with when they came down, and when a tapped one is let go. */
  const held = new Set<string>();
  const since = new Map<string, number>();
  const ending = new Map<string, number>();
  /** With two people and one gamepad: the keys are in use, so the gamepad is the second one's. */
  let keyboardPlays = false;
  let capturing: { kind: "key" | "pad"; got: (value: string | number | null) => void } | null =
    null;
  /** Gamepad buttons pressed at the last frame, as bits, by gamepad index. */
  const before = [0, 0, 0, 0];
  const pads: (Gamepad | null)[] = [null, null];
  const stick = [0, 0];
  /** What the first player pressed last, the stick as on screen. */
  const pressed = { x: 0, y: 0, buttons: 0 };
  const other: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  /** Per pad: seconds for which auto switch holds its button, and until it may again. */
  const switching = [0, 0];
  const resting = [0, 0];

  // Touch.
  const root = document.createElement("div");
  document.getElementById("hud")!.append(root);
  const touch = createPad(root, {
    stick: "Move",
    holds: [
      { name: "a", label: "Shoot", bit: Button.shoot },
      { name: "b", label: "Pass", bit: Button.pass },
      { name: "c", label: "Through", bit: Button.through },
      { name: "d", label: "Sprint", bit: Button.sprint },
      { name: "e", label: "Lob", bit: Button.loft },
    ],
    taps: [{ name: "pause", label: "Pause", run: () => active && api.onPause() }],
  });
  const buttons = NAMES.map((name) => root.querySelector<HTMLElement>(`.pad-hold.${name}`)!);
  let shownAttack = true;
  /** What the third button meant when it came down. */
  let third = 0;
  let tackleDown = false;
  let tackled = -1;
  let slides = false;

  const path = new Float32Array(PATH * 2);
  let points = 0;
  let finger = -1;
  let shot: Shot | null = null;
  let shooting = 0;

  /** Who holds which gamepad, into `pads`. */
  const assign = (): void => {
    let first: Gamepad | null = null;
    let second: Gamepad | null = null;
    for (const pad of allPads()) {
      if (!pad?.connected) continue;
      if (!first) first = pad;
      else second ??= pad;
    }
    const lone = two && !second && keyboardPlays;
    pads[0] = lone ? null : first;
    pads[1] = lone ? first : second;
  };

  const releaseAll = (): void => {
    held.clear();
    since.clear();
    ending.clear();
    touch.release();
    finger = -1;
    shot = null;
    shooting = 0;
    switching.fill(0);
  };

  addEventListener(
    "keydown",
    (e) => {
      if (capturing) {
        // While a pad button is awaited, keys can only cancel.
        const value = captured("key", e.code);
        if (e.repeat || (capturing.kind === "pad" && value !== null)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const { got } = capturing;
        capturing = null;
        got(value);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      device = "keys";
      if (e.code === "Escape" || e.code === "KeyP") {
        if (!e.repeat) api.onPause();
        return;
      }
      if (!active) return;
      for (const action of ACTIONS) {
        if (settings.keys[action] !== e.code) continue;
        e.preventDefault();
        keyboardPlays = true;
        ending.delete(e.code);
        if (!held.has(e.code)) since.set(e.code, clock);
        held.add(e.code);
        return;
      }
    },
    true,
  );
  addEventListener("keyup", (e) => {
    if (!held.has(e.code)) return;
    const until = since.get(e.code)! + TAP;
    if (clock < until) ending.set(e.code, until);
    else held.delete(e.code);
  });
  addEventListener("blur", releaseAll);

  const canvas = document.querySelector("canvas");
  if (canvas) {
    canvas.style.touchAction = "none";
    canvas.style.userSelect = "none";
    canvas.style.setProperty("-webkit-touch-callout", "none");
  }
  const trace = (e: PointerEvent): void => {
    // A full path keeps its last place current.
    const at = Math.min(points, PATH - 1);
    path[at * 2] = e.clientX;
    path[at * 2 + 1] = e.clientY;
    points = at + 1;
  };
  addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    device = "touch";
    if (!active || finger !== -1 || e.clientX < innerWidth / 2) return;
    if (!(e.target instanceof HTMLCanvasElement)) return;
    finger = e.pointerId;
    points = 0;
    trace(e);
  });
  addEventListener("pointermove", (e) => {
    if (e.pointerId === finger) trace(e);
  });
  addEventListener("pointerup", (e) => {
    if (e.pointerId !== finger) return;
    finger = -1;
    trace(e);
    // Not while the others have the ball: it would be a tackle.
    if (!attacking(seen.words, teams[0]!)) return;
    shot = swipeShot(path, points);
    if (shot) shooting = shot.ticks / 60;
  });
  addEventListener("pointercancel", (e) => {
    if (e.pointerId === finger) finger = -1;
  });

  /** One person's controls. `who` 0 has the keys and the touch screen too. */
  const fill = (out: Controls, who: 0 | 1): void => {
    out.x = out.y = out.buttons = out.yaw = out.pitch = 0;
    if (who === 0) pressed.x = pressed.y = pressed.buttons = 0;
    if (!active || seen.replay) return;
    let x = 0;
    let y = 0;
    if (who === 0) {
      steer(stick, held, settings.keys);
      x = stick[0]!;
      y = stick[1]!;
      out.buttons = keyBits(held, settings.keys);
      if (touch.shown) {
        if (touch.x || touch.y) {
          x = touch.x;
          y = touch.y;
        }
        out.buttons |= touchBits(Math.hypot(x, y));
      }
    }
    const pad = pads[who];
    if (pad) {
      const { axes } = pad;
      const lx = axes[0] ?? 0;
      const ly = -(axes[1] ?? 0);
      const map = settings.pad;
      const dx = Number(pad.buttons[map.right]?.pressed) - Number(pad.buttons[map.left]?.pressed);
      const dy = Number(pad.buttons[map.up]?.pressed) - Number(pad.buttons[map.down]?.pressed);
      const push = Math.hypot(lx, ly);
      if (push > DEAD) {
        const scale = Math.min(1, (push - DEAD) / (0.95 - DEAD)) / push;
        x = lx * scale;
        y = ly * scale;
      } else if (dx || dy) {
        x = dx;
        y = dy;
      }
      out.buttons |= padBits(pad.buttons, map);
      trickStick(out, axes[2] ?? 0, -(axes[3] ?? 0), view.yaw);
    }
    if (who === 0 && shot) {
      x = shot.x;
      y = shot.y;
      if (shooting > 0) out.buttons |= Button.shoot;
      if (shot.curved) out.buttons |= Button.finesse;
    }
    if (settings.autoSprint && Math.hypot(x, y) > 0.95) out.buttons |= Button.sprint;
    if (who === 0) {
      pressed.x = x;
      pressed.y = y;
      pressed.buttons = out.buttons;
    }
    if (switching[who]! > 0) {
      // Without the stick the sim takes the nearest, not the one pointed at.
      x = y = 0;
      out.buttons |= Button.switch;
    }
    turn(out, x, y, view.yaw);
  };

  /** The touch buttons, with what they mean without the ball. */
  const touchBits = (push: number): number => {
    let bits = touch.buttons;
    if (bits & Button.through) {
      third ||= shownAttack ? Button.through : Button.switch;
      bits = (bits & ~Button.through) | third;
    } else third = 0;
    const tackle = !shownAttack && (bits & Button.shoot) !== 0;
    if (tackle && !tackleDown) {
      // A second tap at speed slides.
      slides = clock - tackled < 0.4 && push > 0.9;
      tackled = clock;
    }
    tackleDown = tackle;
    return tackle && slides ? bits | Button.loft : bits;
  };

  const feel = (cues: number): void => {
    for (let i = 0; i < cues; i++) {
      const at = i * CUE_STRIDE;
      const kind = sim.cues[at + Cue.kind]!;
      const seat = sim.cues[at + Cue.seat]!;
      const goal = kind === CueKind.phase && sim.cues[at + Cue.strength] === Phase.goal;
      const all = goal || kind === CueKind.frame;
      if (!all && kind !== CueKind.kick && kind !== CueKind.tackle) continue;
      const strength = goal ? 1 : all ? 0.8 : kind === CueKind.tackle ? 0.6 : 0.3;
      const ms = goal ? 500 : all ? 200 : kind === CueKind.tackle ? 120 : 50;
      for (let who = 0; who < (two ? 2 : 1); who++) {
        if (!all && seat !== seen.words[Now.leads + who]) continue;
        rumble(pads[who]!, strength, ms);
        if (who === 0 && device === "touch") navigator.vibrate?.(ms);
      }
    }
  };

  /** Start, capture, and which device is in use. */
  const poll = (): void => {
    let start = false;
    let got = -1;
    for (const pad of allPads()) {
      if (!pad?.connected) continue;
      const bits = bitsOf(pad);
      const fresh = bits & ~(before[pad.index] ?? 0);
      before[pad.index] = bits;
      if (bits || Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > 0.5) device = "pad";
      if (fresh & (1 << START)) start = true;
      if (fresh && got < 0) got = 31 - Math.clz32(fresh & -fresh);
    }
    if (capturing) {
      if (capturing.kind !== "pad" || got < 0) return;
      const done = capturing.got;
      capturing = null;
      done(captured("pad", got));
    } else if (start) api.onPause();
  };

  const autoSwitch = (dt: number): void => {
    for (let who = 0; who < (two ? 2 : 1); who++) {
      switching[who] = Math.max(0, switching[who]! - dt);
      resting[who] = Math.max(0, resting[who]! - dt);
      const led = seen.words[Now.leads + who]!;
      const team = teams[who]!;
      if (
        !settings.autoSwitch ||
        fixture.drill === Drill.school ||
        !active ||
        seen.replay ||
        resting[who]! > 0
      )
        continue;
      if (led >= 22 || seen.words[Now.phase] !== Phase.play || attacking(seen.words, team))
        continue;
      if (seen.words[Now.players + led * PLAYER_WORDS + About.flags]! & Flag.gone) continue;
      if (!nearerMate(seen.floats, seen.words, team, led)) continue;
      switching[who] = TAP;
      resting[who] = 1;
    }
  };

  const api: Input = {
    get device() {
      return device;
    },
    onPause: () => {},
    setActive(on) {
      if (on === active) return;
      active = on;
      root.hidden = !on;
      releaseAll();
    },
    controls(out) {
      assign();
      fill(out, 0);
      if (!two) return;
      fill(other, 1);
      board.second(other);
    },
    now(action) {
      if (action === "up") return pressed.y > 0.35;
      if (action === "down") return pressed.y < -0.35;
      if (action === "left") return pressed.x < -0.35;
      if (action === "right") return pressed.x > 0.35;
      return (pressed.buttons & Button[action]) !== 0;
    },
    capture(kind, got) {
      capturing = { kind, got };
      // What is down now does not count.
      for (const pad of allPads()) if (pad) before[pad.index] = bitsOf(pad);
    },
    update(dt, _time, cues) {
      clock += dt;
      for (const [code, until] of ending) {
        if (clock < until) continue;
        ending.delete(code);
        held.delete(code);
      }
      poll();
      assign();
      if (shot) {
        // One more moment with the direction, then the sim has seen the release.
        shooting -= dt;
        if (shooting < -TAP * 2) shot = null;
      }
      autoSwitch(dt);
      feel(cues);
      root.hidden = !active || seen.replay;
      touch.sync(!active, pads[0]!);
      const attack = attacking(seen.words, teams[0]!);
      if (attack === shownAttack) return;
      shownAttack = attack;
      NAMES.forEach((name, i) => {
        const label = LABELS[name][attack ? 0 : 1];
        buttons[i]!.textContent = label;
        buttons[i]!.setAttribute("aria-label", label);
      });
    },
  };
  return api;
}
