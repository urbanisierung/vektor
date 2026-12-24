/**
 * Plays Longshadow with keys and commands only, for tests: walks, fights, talks. The same routes run on the bare sim with
 * the real story (`whole.test.ts`) and in the page (`scripts/play.mjs`).
 */
import {
  Act,
  Button,
  Flag,
  Foe,
  FoeAct,
  FOE_STRIDE,
  FOES_AT,
  Hero,
  HeroBit,
  LIGHT_AT,
  MAX_FOES,
  UseKind,
  Light,
  World,
} from "@vektor/longshadow-wasm";
import type { Controls } from "@vektor/shell";
import type { Nav } from "./nav";

export interface Host {
  readonly floats: Float32Array;
  readonly words: Uint32Array;
  has(flag: number): boolean;
  /** One tick of the world and the story with these controls. */
  step(controls: Readonly<Controls>): Promise<void>;
  /** The hour key: 0 is twenty to five. */
  turn(hour: number): void;
  /** What `use` offers in the story, "" for nothing. */
  near(): string;
  busy(): boolean;
  choices(): readonly string[];
  /** The use key, for the story. */
  use(): void;
  next(choice?: number): void;
  /** The plain fighter's keys against warden `i`. */
  fight(i: number, tick: number): Controls;
  say(what: string): void;
  /** A picture, where there is one to take. */
  shot?(name: string): Promise<void>;
}

/** Ticks between two lines about a fight; 0 for silence. `TRACE=120 npx vp test run src/whole/routes`. */
const ENV = (globalThis as { process?: { env: Record<string, string> } }).process?.env;
export const LOUD = Number(ENV?.["TRACE"] ?? 0);
/** `LONG=1`: also the games that take minutes to test. */
export const LONG = ENV?.["LONG"] === "1";
const BYE = "I must go on.";
const TURN = 2 * Math.PI;
export const seconds = (s: number): number => Math.round(s * 60);

export function createPilot(host: Host, nav: Nav) {
  const f = host.floats;
  let ticks = 0;
  /** Choices taken, by person. */
  const said = new Set<string>();
  const heard = new Set<string>();
  let falls = 0;
  const idle: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };

  const pos = (): [number, number, number] => [f[0]!, f[1]!, f[2]!];
  const act = (): number => f[Hero.act]!;
  const off = (x: number, z: number): number => Math.hypot(f[0]! - x, f[2]! - z);
  const step = async (c: Partial<Controls> = idle): Promise<void> => {
    ticks++;
    const was = act();
    await host.step({ ...idle, yaw: f[Hero.yaw]!, ...c });
    if (act() === Act.down && was !== Act.down) falls++;
  };
  const wait = async (n: number, buttons = 0): Promise<void> => {
    for (let i = 0; i < n; i++) await step({ buttons });
  };
  const until = async (what: string, most: number, done: () => boolean, c?: Partial<Controls>) => {
    for (let i = 0; i < most; i++) {
      if (done()) return;
      await step(c);
    }
    if (!done())
      throw new Error(`${what}: never, at ${pos().map((v) => v.toFixed(1))}, act ${act()}`);
  };
  const press = async (buttons: number, rest = 25): Promise<void> => {
    await step({ buttons });
    await step({ buttons });
    await wait(rest);
  };
  const facing = (x: number, z: number): number => Math.atan2(f[0]! - x, f[2]! - z);

  /** The warden that has to be dealt with now, or -1. */
  const danger = (): number => {
    for (let i = 0; i < MAX_FOES; i++) {
      const o = FOES_AT + i * FOE_STRIDE;
      const a = f[o + Foe.act]!;
      if (f[o] === 0 || a === FoeAct.broken || a === FoeAct.sleep || f[o + Foe.held]! > 0) continue;
      const d = Math.hypot(f[o + 1]! - f[0]!, f[o + 3]! - f[2]!);
      if (f[o + Foe.alarm]! >= 1 && d < 7 && Math.abs(f[o + 2]! - f[1]!) < 3) return i;
    }
    return -1;
  };
  /** Until warden `i` is broken, or far. */
  const fight = async (i: number, most = seconds(400)): Promise<void> => {
    const o = FOES_AT + i * FOE_STRIDE;
    const kind = f[o]!;
    for (let t = 0; t < most; t++) {
      if (f[o]! !== kind || f[o + Foe.act] === FoeAct.broken) return;
      if (Math.hypot(f[o + 1]! - f[0]!, f[o + 3]! - f[2]!) > 40) return;
      if (LOUD && t % LOUD === 0) {
        const at = (k: number): string =>
          [f[k]!, f[k + 1]!, f[k + 2]!].map((v) => v.toFixed(1)).join();
        host.say(
          `  foe ${at(o + 1)} act ${f[o + Foe.act]} since ${f[o + Foe.since]!.toFixed(1)} health ${f[o + Foe.health]!.toFixed(2)}` +
            ` held ${f[o + Foe.held]} | she ${at(0)} act ${act()} embers ${f[Hero.embers]} breath ${f[Hero.breath]!.toFixed(2)} lock ${f[Hero.lock]} bits ${f[Hero.bits]}`,
        );
      }
      await step(host.fight(i, ticks));
    }
    throw new Error(`warden ${kind} still stands after ${most / 60} s`);
  };

  /** Straight there with the stick; stops at `near`. False when she does not get on. */
  const go = async (
    x: number,
    z: number,
    { near = 0.4, y, buttons = 0, most = seconds(20) }: Reach = {},
  ): Promise<boolean> => {
    let best = Infinity;
    let since = 0;
    for (let t = 0; t < most; t++) {
      const d = off(x, z);
      if (d < near && (y === undefined || Math.abs(f[1]! - y) < 1.2)) return true;
      const h = y === undefined ? d : d + Math.abs(f[1]! - y);
      if (h < best - 0.05) {
        best = h;
        since = 0;
      } else if (++since > 150) return false;
      const slow = d < 0.8 ? 0.5 : 1;
      await step({ y: slow, yaw: facing(x, z), buttons });
    }
    return false;
  };
  const must = async (x: number, z: number, reach?: Reach): Promise<void> => {
    if (await go(x, z, reach)) return;
    throw new Error(
      `cannot get to ${x.toFixed(1)}, ${z.toFixed(1)}: stands at ${pos().map((v) => v.toFixed(1))}, act ${act()}`,
    );
  };

  /** The stick towards a point for so long, softer the nearer she is. */
  const steer = async (x: number, z: number, n: number, buttons = 0): Promise<void> => {
    for (let i = 0; i < n; i++)
      await step({ y: Math.min(1, off(x, z) / 1.2), yaw: facing(x, z), buttons });
  };
  /** One jump that comes down there. */
  const hop = async (x: number, z: number): Promise<void> => {
    await steer(x, z, 25, Button.jump);
    await steer(x, z, 70);
  };

  /** Over land, round everything, fighting what comes too near. */
  const walk = async (x: number, z: number, near = 0.5): Promise<void> => {
    for (let tries = 0; tries < 30; tries++) {
      const way = nav.find(f[0]!, f[2]!, x, z);
      if (!way) {
        if (nav.forget()) continue;
        // On the way down a face: not there yet.
        if (tries < 25) {
          await wait(40);
          continue;
        }
      }
      if (!way) throw new Error(`no way from ${pos().map((v) => v.toFixed(1))} to ${x}, ${z}`);
      let i = 0;
      let best = Infinity;
      let since = 0;
      for (;;) {
        if (off(x, z) < near) return;
        const foe = danger();
        if (foe >= 0) {
          await fight(foe);
          break;
        }
        while (i < way.length - 1 && off(...way[i]!) < 1.1) {
          i++;
          best = Infinity;
        }
        const [tx, tz] = way[i]!;
        const d = off(tx, tz);
        if (d < best - 0.05) {
          best = d;
          since = 0;
        } else since++;
        // Something small in the way, or a bank.
        if (since > 100 || d > 12) {
          if (since > 100) nav.avoid(tx, tz);
          break;
        }
        // On a wall a jump throws her off: good only when the way leads down.
        const on = act() !== Act.climb || nav.height(tx, tz) < f[1]! - 0.5;
        const jumps = on && since > 40 && since % 30 < 12;
        const last = i === way.length - 1 && d < 0.9;
        await step({
          y: last ? 0.5 : 1,
          yaw: facing(tx, tz),
          buttons: (jumps ? Button.jump : 0) | (f[Hero.breath]! > 0.5 && !last ? Button.sprint : 0),
        });
      }
    }
    throw new Error(`never arrives at ${x}, ${z}: ${pos().map((v) => v.toFixed(1))}`);
  };

  /** Sits down here, warm again; whoever falls wakes at the last such place. */
  const rest = async (what: string): Promise<void> => {
    await wait(4);
    if (f[Hero.use] !== UseKind.rest) throw new Error(`no rest ${what}, at ${pos()}`);
    await press(Button.use, 40);
    host.say(`${(ticks / 3600).toFixed(1)} min  rests ${what}, ${f[Hero.embers]} embers`);
  };
  const lamp = async (on: boolean): Promise<void> => {
    if (f[Hero.lamp]! > 0 !== on) await press(Button.lamp, 10);
    if (f[Hero.lamp]! > 0 !== on) throw new Error(`the lamp does not go ${on ? "on" : "off"}`);
  };
  const turn = async (hour: number): Promise<void> => {
    if (host.words[World.to] === hour) return;
    host.turn(hour);
    await step();
    await until(
      `hour ${hour}`,
      400,
      () => host.words[World.to] === hour && f[LIGHT_AT + Light.turned]! >= 1,
    );
  };

  /** The last sequence is watched, not skipped. */
  const ending = (): boolean => host.has(Flag.HOUR_STRUCK) && !host.has(Flag.EVENING);
  /** Says everything there is to say, or only what holds one of `wants`, and goes. */
  const converse = async (person: string, wants?: readonly string[]): Promise<void> => {
    for (let t = 0; host.busy() && !ending(); t++) {
      if (t > 400) throw new Error(`${person} never stops talking`);
      const list = host.choices();
      if (list.length === 0) host.next();
      else {
        let pick = wants
          ? list.findIndex((c) => wants.some((w) => c.includes(w)) && !said.has(`${person}/${c}`))
          : list.findIndex((c) => c !== BYE && !said.has(`${person}/${c}`));
        if (pick < 0) pick = list.indexOf(BYE);
        if (pick < 0) pick = list.length - 1;
        said.add(`${person}/${list[pick]}`);
        host.next(pick);
      }
      await wait(2);
    }
  };
  /** Stands before somebody or something to read, and takes it in. */
  const meet = async (label: string, wants?: readonly string[]): Promise<void> => {
    await wait(4);
    if (!host.near().includes(label))
      throw new Error(
        `wants ${label}, is offered "${host.near()}" at ${pos().map((v) => v.toFixed(1))}`,
      );
    host.use();
    heard.add(label);
    await wait(2);
    await converse(label, wants);
  };

  return {
    host,
    nav,
    f,
    said,
    heard,
    pos,
    act,
    off,
    step,
    wait,
    until,
    press,
    facing,
    danger,
    fight,
    steer,
    hop,
    go,
    must,
    walk,
    rest,
    lamp,
    turn,
    converse,
    meet,
    has: (flag: number) => host.has(flag),
    safe: () => (f[Hero.bits]! & HeroBit.safe) !== 0,
    need(what: string, ...flags: number[]) {
      const missing = flags.filter((x) => !host.has(x));
      if (missing.length > 0)
        throw new Error(
          `${what}: flags ${missing} are not set, at ${pos().map((v) => v.toFixed(1))}`,
        );
      host.say(`${(ticks / 60 / 60).toFixed(1)} min  ${what}`);
    },
    get ticks() {
      return ticks;
    },
    get falls() {
      return falls;
    },
    bells: () => [1, 2, 3, 4, 5].filter((h) => host.has(Flag.BELLS + h)).length,
  };
}
export interface Reach {
  near?: number;
  y?: number;
  buttons?: number;
  most?: number;
}
export type Pilot = ReturnType<typeof createPilot>;
export const wrap = (a: number): number => a - TURN * Math.round(a / TURN);
