/** Who rides and who hunts: how both go from cell to cell. What they want is decided in `world.ts` and `hunters.ts`. */
import type { HunterKind } from "./maze";
import { DX, DY } from "./maze";

/** On the way from the middle of `cell` towards `dir`; `t` is how far, 0..1. `dir` -1: stands in the middle. */
export class Walker {
  cell: number;
  dir = -1;
  t = 0;
  x: number;
  y: number;
  /** Where it was a step ago, for the picture. */
  px: number;
  py: number;
  /** The way it looks, also when it stands. */
  face = 1;
  constructor(
    readonly w: number,
    readonly home: number,
  ) {
    this.cell = home;
    this.x = this.px = home % w;
    this.y = this.py = Math.floor(home / w);
  }
  get next(): number {
    return this.dir < 0 ? this.cell : this.cell + DX[this.dir]! + DY[this.dir]! * this.w;
  }
  /** The cell that it is in. */
  get at(): number {
    return this.t > 0.5 ? this.next : this.cell;
  }
  stand(cell: number): void {
    this.cell = cell;
    this.dir = -1;
    this.t = 0;
    this.place();
    this.px = this.x;
    this.py = this.y;
  }
  place(): void {
    const [dx, dy] = this.dir < 0 ? [0, 0] : [DX[this.dir]!, DY[this.dir]!];
    this.x = (this.cell % this.w) + dx * this.t;
    this.y = Math.floor(this.cell / this.w) + dy * this.t;
  }
}

export interface Input {
  x: number;
  y: number;
  /** Blades up; for an animal its own trick. */
  button: boolean;
}
export class Mower extends Walker {
  readonly input: Input = { x: 0, y: 0, button: false };
  /** The way that the player wants to go, and since when nothing says so any more. */
  want = -1;
  wished = 0;
  up = false;
  /** Cells a second, eased. */
  speed = 0;
  /** Rides through long grass right now. */
  mowing = false;
  cover = 0;
  sharp = 0;
  spared = 0;
  bumper = false;
  /** Vanished: blades up in grass that stands, and nobody was close enough to see it dive in. */
  deep = false;
  /** Would vanish, but somebody is right behind it. */
  watched = false;
  /** Steps in which it can't vanish: the engine has coughed. */
  exposed = 0;
  /** Steps that it has stood still. */
  still = 0;
  /** How far one hears it. */
  noise = 0;
  /** The next corner was taken in time: for the picture. */
  turned = 0;
  get hidden(): boolean {
    return this.cover > 0;
  }
}

export const Mode = {
  /** Goes about its business. */
  roam: 0,
  /** Is after somebody. */
  hunt: 1,
  /** Heron: stands and looks. Boar: paws. Mole: trembles. */
  ready: 2,
  /** Has lost somebody and looks around. Mole: is up. */
  look: 3,
  /** Boar: dazed after a charge. Mole: goes down. Everybody after waking up. */
  rest: 4,
} as const;
export class Beast extends Walker {
  mode: number = Mode.roam;
  /** Steps left of what it does. */
  wait = 0;
  goal = -1;
  /** Somebody called: goes there. */
  alarm = 0;
  target = -1;
  /** Fox: how fresh the track was that it followed last. */
  nose = 0;
  /** Fox: tracks up to this step lead nowhere, it has been there. */
  blank = 0;
  /** Heron: where it looks. */
  gaze = 0;
  /** Clipped to a ball for so many steps. */
  ball = 0;
  /** Of a great one: clips that it still takes. */
  life = 1;
  great = false;
  /** Led by a player. */
  led = false;
  readonly input: Input = { x: 0, y: 0, button: false };
  want = -1;
  wished = 0;
  /** Nearest to a mower lately, for near misses. */
  close = 9;
  honked = 0;
  hurry = false;
  /** Fox that a player leads: steps left of its sprint. */
  sprint = 0;
  /** Of `goal`, the ways to it. */
  readonly way: Int16Array;
  wayTo = -1;
  wayAge = -1;
  constructor(
    w: number,
    home: number,
    cells: number,
    readonly kind: HunterKind,
  ) {
    super(w, home);
    this.way = new Int16Array(cells);
  }
  /** Can it catch and be clipped right now? */
  get solid(): boolean {
    return this.ball === 0 && (this.kind !== "mole" || this.mode === Mode.look);
  }
}
/** The guest that has to get home. */
export class Hedgehog extends Walker {
  curled = 0;
  awake = false;
  safe = false;
}
