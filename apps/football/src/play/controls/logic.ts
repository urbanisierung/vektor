/** The pure part of the controls: sticks, buttons, swipes, whom to switch to. */
import {
  About,
  Body,
  Button,
  Flag,
  Match,
  NONE,
  Now,
  Phase,
  PLAYER_FLOATS,
  PLAYER_WORDS,
} from "@vektor/football-wasm";
import type { Controls } from "@vektor/shell";
import { type Action, ACTIONS, type Settings } from "../settings";

export const DEAD = 0.2;
const DIRECTIONS: readonly Action[] = ["up", "down", "left", "right"];

/** A stick as seen on screen (`y` forward) onto the pitch, by the camera's yaw. */
export function turn(out: Controls, x: number, y: number, yaw: number): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  out.x = x * c - y * s;
  out.y = x * s + y * c;
}

/** The right stick: where it points on the pitch, and how far it is out. */
export function trickStick(out: Controls, x: number, y: number, yaw: number): void {
  const push = Math.min(1, Math.hypot(x, y));
  const idle = push < DEAD;
  out.yaw = idle ? 0 : Math.atan2(-x, y) + yaw;
  out.pitch = idle ? 0 : (push * Math.PI) / 2;
}

/** A key or pad button that was pressed to be assigned. Those that pause the match cancel. */
export function captured<T extends string | number>(kind: "key" | "pad", value: T): T | null {
  const pauses: (string | number)[] = kind === "key" ? ["Escape", "KeyP"] : [9];
  return pauses.includes(value) ? null : value;
}

export function keyBits(held: ReadonlySet<string>, keys: Settings["keys"]): number {
  let bits = 0;
  for (const action of ACTIONS)
    if (!DIRECTIONS.includes(action) && held.has(keys[action]))
      bits |= Button[action as keyof typeof Button];
  return bits;
}

export function padBits(
  buttons: readonly { readonly pressed: boolean }[],
  map: Settings["pad"],
): number {
  let bits = 0;
  for (const action of ACTIONS)
    if (!DIRECTIONS.includes(action) && buttons[map[action]]?.pressed)
      bits |= Button[action as keyof typeof Button];
  return bits;
}

/** The direction keys into `into` as [x, y forward], never longer than 1. */
export function steer(into: number[], held: ReadonlySet<string>, keys: Settings["keys"]): void {
  const x = Number(held.has(keys.right)) - Number(held.has(keys.left));
  const y = Number(held.has(keys.up)) - Number(held.has(keys.down));
  const size = Math.max(1, Math.hypot(x, y));
  into[0] = x / size;
  into[1] = y / size;
}

/** Shorter than this, in CSS pixels, a touch is no swipe. */
const SWIPE = 40;
/** Ticks of the longest hold: full power in crates/football/src/pad.rs. */
const FULL = 42;

export interface Shot {
  /** Direction on screen, `y` forward, length 1. */
  x: number;
  y: number;
  ticks: number;
  curved: boolean;
}

/** `path`: x, y pairs in screen pixels, `points` of them. */
export function swipeShot(path: ArrayLike<number>, points: number): Shot | null {
  const ax = path[0]!;
  const ay = path[1]!;
  const dx = path[points * 2 - 2]! - ax;
  const dy = path[points * 2 - 1]! - ay;
  const length = Math.hypot(dx, dy);
  if (length < SWIPE) return null;
  let off = 0;
  for (let i = 1; i < points - 1; i++)
    off = Math.max(off, Math.abs((path[i * 2]! - ax) * dy - (path[i * 2 + 1]! - ay) * dx) / length);
  return {
    x: dx / length,
    y: -dy / length,
    ticks: Math.min(FULL, Math.round(8 + (length - SWIPE) / 5)),
    curved: off > length * 0.15,
  };
}

/** Whether `team` plays with the ball: the restart's taker, else who has or last had it. */
export function attacking(words: Uint32Array, team: number): boolean {
  const phase = words[Now.phase]!;
  if (phase !== Phase.play) return words[Now.taking] === team;
  const owner = words[Now.owner]!;
  const by = owner === NONE ? words[Now.last]! : owner;
  return by === NONE || Math.floor(by / 11) === team;
}

function toBall(floats: Float32Array, player: number): number {
  const at = Match.players + player * PLAYER_FLOATS + Body.pos;
  return Math.hypot(
    floats[at]! - floats[Match.pos]! - floats[Match.vel]! * 0.5,
    floats[at + 2]! - floats[Match.pos + 2]! - floats[Match.vel + 2]! * 0.5,
  );
}

/** Another outfield player of `team` is clearly nearer to the ball than `led`. */
export function nearerMate(
  floats: Float32Array,
  words: Uint32Array,
  team: number,
  led: number,
): boolean {
  const mine = toBall(floats, led);
  for (let p = team * 11 + 1; p < team * 11 + 11; p++) {
    if (p === led || words[Now.players + p * PLAYER_WORDS + About.flags]! & Flag.gone) continue;
    const far = toBall(floats, p);
    if (far + 5 < mine && far < mine * 0.7) return true;
  }
  return false;
}
