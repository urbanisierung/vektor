/** One foe as the rules know it. */
import type { Region } from "./map";
import { type Blow, FOES, type FoeRow, type Kind } from "./tuning";

export type Doing =
  | "sleep"
  | "come"
  | "wind"
  | "strike"
  | "rest"
  | "hushed"
  | "reel"
  | "dive" // Merrow under water
  | "fall"
  | "gone";
export class Foe {
  readonly row: FoeRow;
  x: number;
  z: number;
  y = 0;
  yaw: number;
  /** Places one step before, for the picture. */
  px: number;
  pz: number;
  pyaw: number;
  /** Thrown back. */
  vx = 0;
  vz = 0;
  life: number;
  most: number;
  poise = 0;
  /** Stills so far; `row.stills` of them hush it. They fade. */
  stills = 0;
  faded = 0;
  doing: Doing = "sleep";
  /** Ticks in it, with a pace of its own. */
  t = 0;
  pace = 1;
  blow = -1;
  /** Beats of it that have sounded. */
  beat = 0;
  /** This stroke has already met the founder. */
  met = false;
  /** Ticks until it may strike again, and until it looks for its way again. */
  cool = 0;
  around = 1;
  /** Quickened by a precentor, slowed by a lull, for so many ticks. */
  quick = 0;
  slow = 0;
  /** Struck just now, for the picture: ticks. */
  hit = 0;
  /** How far under water: 1 wholly. */
  under = 0;
  /** An own place on the ring that Merrow swims. */
  turn = 0;
  phase = 0;
  /** How long it is hushed. */
  long = 0;
  region: Region | null = null;
  /** It has been told that the other one strikes: ticks until its answer. */
  answer = 0;
  /** Went on since it last saw the founder. */
  lost = 0;

  constructor(
    readonly id: number,
    readonly kind: Kind,
    readonly homeX: number,
    readonly homeZ: number,
    readonly homeYaw: number,
    life: number,
    readonly boss: string | null,
  ) {
    this.row = FOES[kind];
    this.x = this.px = homeX;
    this.z = this.pz = homeZ;
    this.yaw = this.pyaw = homeYaw;
    this.life = this.most = life;
  }
  get now(): Blow | null {
    return this.blow < 0 ? null : this.row.blows[this.blow]!;
  }
  /** Ticks of this wind-up from its start to the toll. */
  get toll(): number {
    const { now } = this;
    return now ? now.beats[now.beats.length - 1]! : 0;
  }
  /** Ticks of the clock until the toll; below 0 after it. Infinity when nothing is coming. */
  get left(): number {
    if (this.doing === "wind") return (this.toll - this.t) / this.pace;
    if (this.doing === "strike") return -this.t;
    return Infinity;
  }
  get up(): boolean {
    return this.doing !== "fall" && this.doing !== "gone";
  }
  get awake(): boolean {
    return this.up && this.doing !== "sleep";
  }
}
