/** Who is there: in the stands, on the hills, at the posts and in the pits. Bodies and poses are the football game's. */
import { type Fans, FanSeat, FanState, isLean } from "@vektor/engine";
import { Car, CAR_STRIDE, Course, type Road, Word } from "@vektor/formula-wasm";
import { packPoses, poseIndex, sewBodies } from "@vektor/people/fans";
import type { Ground, Part, Stage } from "../part";
import { bowlsIn, seatsOf } from "./bowl";
import { builtIn } from "../land/walks";
import { groupsIn, heightAt } from "./ground";
import { SEATS, stepsOf } from "./places";
import { BAY, behindWall, dice, outOf, sign, type Spot, spotAt, type Venue, wallAt } from "./plan";

const Camp = { home: 0, away: 1, mixed: 2 } as const;
const Outfit = { yellow: 0, team: 1, dark: 2, orange: 3, grey: 4 } as const;
type Pose = Parameters<typeof poseIndex>[0];

export interface People {
  /** For `FansDesc.seats`. */
  seats: Uint32Array<ArrayBuffer>;
  /** What spectators on the hills brought: folding chairs under those who sit, parasols beside them. */
  chairs: Spot[];
  parasols: Spot[];
}

class List {
  readonly floats: number[] = [];
  readonly infos: number[] = [];
  add({ x, y, z, yaw }: Spot, camp: number, flags: number, extra = 0): void {
    this.floats.push(x, y, z);
    const turns = Math.round((yaw / (Math.PI * 2)) * 1024) & 1023;
    this.infos.push((turns | (camp << 14) | (flags << 16) | (extra << 24)) >>> 0);
  }
  pack(): Uint32Array<ArrayBuffer> {
    const words = new Uint32Array(this.infos.length * 4);
    const floats = new Float32Array(words.buffer);
    this.infos.forEach((info, i) => {
      floats.set(this.floats.slice(i * 3, i * 3 + 3), i * 4);
      words[i * 4 + 3] = info;
    });
    return words;
  }
}

export function seatPeople(road: Road, ground: Ground, venue: Venue): People {
  const list = new List();
  const roll = dice(7);
  const chairs: Spot[] = [];
  const parasols: Spot[] = [];
  const { front, open, empty, flag, terrace, staff } = FanSeat;

  groupsIn(ground).forEach((group, n) => {
    const { kind } = group.tribune;
    // Every third stand is full of one team's friends.
    const camp = n % 4 === 1 ? Camp.home : n % 4 === 3 ? Camp.away : Camp.mixed;
    stepsOf(kind).forEach(({ y, z }, row) => {
      for (let b = 0; b < group.bays; b++)
        for (const seat of SEATS) {
          const [px, pz] = outOf(group, (b + 0.5 - group.bays / 2) * BAY + seat, z + 0.25);
          let flags = (kind === "open" ? open : 0) | (row === 0 ? front : 0);
          if (roll() < 0.05) flags |= empty;
          else if (camp !== Camp.mixed && roll() < 0.006) flags |= flag;
          // Friends of both sit among the others, or a mixed stand would wear one colour.
          const mine =
            camp === Camp.mixed && roll() < 0.4 ? (roll() < 0.5 ? Camp.home : Camp.away) : camp;
          list.add({ x: px, y: group.y + y, z: pz, yaw: group.yaw }, mine, flags);
        }
    });
  });

  for (const bowl of bowlsIn(ground))
    seatsOf(bowl, (x, y, z, yaw, row, bay) => {
      if (roll() < 0.04) return;
      const camp = bay % 7 === 2 ? Camp.home : bay % 7 === 5 ? Camp.away : Camp.mixed;
      const mine =
        camp === Camp.mixed && roll() < 0.4 ? (roll() < 0.5 ? Camp.home : Camp.away) : camp;
      const flags = (row === 0 ? front : 0) | (roll() < 0.012 ? flag : 0);
      list.add({ x, y: bowl.y + y, z, yaw }, mine, flags);
    });

  // On the hills they sit in groups, thick near the fence, thinner up the slope, with ways between them.
  for (const { from, to, side, near, deep, crowd } of venue.banks)
    for (let s = from; s < to; s += 1.1) {
      const at = wallAt(road, s, side);
      const camp =
        Math.floor(s / 60) % 3 === 0
          ? Camp.home
          : Math.floor(s / 45) % 4 === 0
            ? Camp.away
            : Camp.mixed;
      if ((s - from) % 34 < 2.4) continue;
      for (let d = near; d < near + deep; d += 1.25) {
        const up = (d - near) / deep;
        const clump =
          0.5 + 0.5 * Math.sin(s * 0.45 + Math.sin(d * 0.7) * 2) * Math.cos(d * 0.8 + s * 0.13);
        if (roll() > crowd * 1.4 * (1.25 - 0.8 * up) * (0.45 + 1.1 * clump)) continue;
        const spot = spotAt(road, s + roll() * 0.7, sign(side) * (at + d + roll() * 0.6));
        const half = ((ground.side - 1) * ground.spacing) / 2;
        if (Math.abs(spot.x) > half || Math.abs(spot.z) > half) continue;
        spot.y = heightAt(ground, spot.x, spot.z);
        spot.yaw += (roll() - 0.5) * 0.5;
        const sits = roll() < 0.55;
        list.add(spot, camp, (sits ? 0 : terrace) | open | (roll() < 0.012 ? flag : 0));
        if (sits) chairs.push(spot);
        if (roll() < 0.035) parasols.push(spot);
      }
    }

  // On walls, roofs and boats they stand where they see the road.
  for (const { spots, crowd } of builtIn(ground).walks)
    for (const [i, spot] of spots.entries()) {
      if (roll() > crowd * (0.75 + 0.5 * Math.sin(i * 0.21))) continue;
      const yaw = (spot.yaw + (roll() - 0.5) * 0.9 + Math.PI * 4) % (Math.PI * 2);
      list.add(
        { ...spot, yaw },
        i % 150 < 40 ? Camp.home : Camp.mixed,
        terrace | open | (roll() < 0.015 ? flag : 0),
      );
    }

  const work = (
    spot: Spot,
    right: number,
    back: number,
    turn: number,
    pose: Pose,
    outfit: number,
    up = 0,
  ): void => {
    const [x, z] = outOf(spot, right, back);
    const yaw = (spot.yaw + turn + Math.PI * 4) % (Math.PI * 2);
    list.add({ x, y: spot.y + up, z, yaw }, Camp.home, staff, poseIndex(pose) | (outfit << 5));
  };
  for (const [s, side] of venue.posts) {
    const spot = behindWall(road, s, side, 1.2);
    // They look at the cars that come.
    const to = sign(side) * 0.6;
    work(spot, -1.4, 0.5, to, "stand", Outfit.orange);
    work(spot, 1.5, 0.7, to, "behind", Outfit.orange);
    work(spot, 2.4, 1.3, -to, roll() > 0.5 ? "crossed" : "stand", Outfit.orange);
  }
  const { pits } = venue;
  const out = sign(pits.side);
  for (let i = 0; i < 10; i++) {
    const s = pits.first + i * pits.bay;
    const doors = spotAt(road, s, out * pits.doors);
    // Before and in the garage: some wait for a stop, some work.
    const wait: readonly (readonly [number, number, number, Pose])[] = [
      [-6.2, -0.7, 0.1, "crossed"],
      [-5.4, -0.9, -0.2, "stand"],
      [-2.6, 1.6, 0.6, "crouch"],
      [-1.4, 2.4, -1.5, "stand"],
      [1.6, 1.9, 1.4, "lean"],
      [2.8, -0.6, 0.2, "behind"],
      [4.4, 3.2, 2.8, "stand"],
      [6.1, -0.8, 0.1, "crossed"],
      [6.9, 0.6, 0.4, "stool"],
    ];
    for (const [right, back, turn, pose] of wait)
      if (roll() < 0.85)
        work(
          doors,
          right + roll() * 0.5,
          back,
          turn + roll() * 0.4,
          pose === "lean" ? "point" : pose,
          i % 2 ? Outfit.team : Outfit.dark,
          0.02,
        );
    // At the pit wall they look at screens, with their backs to the lane.
    const wall = spotAt(road, s, out * (pits.lane - 3.95));
    for (let k = -2; k <= 2; k++)
      if (roll() < 0.9) work(wall, k * 0.85, 0.2, 0, "stool", Outfit.dark, 0.5);
  }
  // Guests on the terraces over the garages, and on the podium's balcony nobody yet.
  for (let i = 0; i < 10; i++) {
    const doors = spotAt(road, pits.first + i * pits.bay, out * pits.doors);
    for (let k = 0; k < 26; k++) {
      const [x, z] = outOf(
        doors,
        -8.4 + k * 0.66,
        roll() < 0.75 ? 0.85 + roll() * 0.3 : 1.6 + roll() * 4,
      );
      if (roll() < 0.62)
        list.add(
          { x, y: doors.y + 9.45, z, yaw: doors.yaw + (roll() - 0.5) * 0.8 },
          Camp.mixed,
          terrace,
        );
    }
  }
  return { seats: list.pack(), chairs, parasols };
}

/** sRGB: shirts and second colours of the two camps, then four unused ones. */
const COLOURS = [0.96, 0.42, 0.05, 0.93, 0.9, 0.85, 0.08, 0.3, 0.72, 0.95, 0.76, 0.12];

/** Places that a phone keeps at most, 80 bytes of its graphics memory each. Who would not be seen takes none. */
const LEAN_PLACES = 58_500;
/** Leaves out spectators, evenly, until at most `most` are left; those at work stay. */
export function thinned(seats: Uint32Array<ArrayBuffer>, most: number): Uint32Array<ArrayBuffer> {
  const works = (i: number): boolean => ((seats[i * 4 + 3]! >>> 16) & FanSeat.staff) !== 0;
  const all = Array.from({ length: seats.length / 4 }, (_, i) => i);
  if (all.length <= most) return seats;
  const staff = all.filter(works).length;
  const share = (most - staff) / (all.length - staff);
  const roll = dice(11);
  const kept = all.filter((i) => works(i) || roll() < share);
  const out = new Uint32Array(kept.length * 4);
  kept.forEach((i, n) => out.set(seats.subarray(i * 4, i * 4 + 4), n * 4));
  return out;
}

export function createPeople({ engine, sim, view, circuit }: Stage, { seats }: People): Part {
  const lean = isLean(engine.context.quality.tier);
  const kept = lean
    ? thinned(seats, Math.min(LEAN_PLACES, Math.ceil((0.65 * seats.length) / 4)))
    : seats;
  const fans: Fans = engine.addFans({
    seats: kept,
    bodies: sewBodies(),
    poses: packPoses(),
    near: 0.75,
  });
  const { state } = fans;
  state.set(circuit.look?.crowd ?? COLOURS, FanState.colours);
  // On a phone as many are seen as without `thinned`.
  state[FanState.taken] = lean ? Math.min(1, (0.62 * seats.length) / kept.length) : 0.95;
  state[FanState.cold] = 0.08;
  let crest = 0;
  /** Seconds since the leader took the flag, or -1. */
  let flagged = -1;
  return {
    update(dt) {
      const { floats, words } = sim;
      const first = words[Word.order]! * CAR_STRIDE;
      const own = view.car * CAR_STRIDE;
      state[FanState.ball] = floats[own]!;
      state[FanState.ball + 1] = floats[own + 2]!;
      // They rise as the leader comes by, and cheer the whole last lap of the race.
      crest = Math.atan2(floats[first + Car.pos + 2]!, floats[first]!) / (Math.PI * 2);
      state[FanState.wave] = crest;
      state[FanState.wave + 1] = floats[first + Car.speed]! > 20 ? 0.6 : 0;
      state[FanState.wet] = engine.environment.rain > 0.05 ? 1 : 0;
      // The flag is out: they stand and wave at everybody who comes by, for as long as the lap back takes.
      flagged = words[Word.course]! & Course.chequered ? Math.max(0, flagged) + dt : -1;
      state[FanState.stir] = flagged >= 0 ? 1 : 0;
      state[FanState.stir + 1] = 2;
      state[FanState.stir + 2] = Math.max(0, flagged) % 30;
      state[FanState.stir + 3] = 0.9;
      if (flagged <= 0) state.copyWithin(FanState.stir + 4, FanState.ball, FanState.ball + 2);
      const tense = words[Word.phase] === 0 ? 0.8 : 0.35;
      for (let c = 0; c < 2; c++) {
        const at = FanState.tension + c;
        state[at] = state[at]! + (tense - state[at]!) * Math.min(1, dt);
        state[FanState.joy + c] = flagged >= 0 ? 0.9 : 0.4;
      }
    },
  };
}
