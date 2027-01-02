/** What shakes a camera on a car: its hubs, its floor, blows. Weights on springs, no dice: a smooth road leaves the picture still. */
import type { Shake } from "./shake";

/** A weight on a spring that somebody pushes, in the unit of what it moves. */
export interface Spring {
  /** Away from rest, and how fast. */
  at: number;
  way: number;
  /** `push`: the acceleration that it feels, units/s^2. */
  update(dt: number, push: number): void;
  reset(): void;
}

/** Finer than a frame, so that a stiff one stays calm at 30 pictures a second. */
const STEP = 1 / 480;

/** `hz` it swings at by itself, `damping` 1 comes to rest without swinging over. */
export function createSpring(hz: number, damping: number): Spring {
  const w = 2 * Math.PI * hz;
  return {
    at: 0,
    way: 0,
    update(dt, push) {
      const steps = Math.ceil(Math.min(0.1, dt) / STEP);
      const h = Math.min(0.1, dt) / Math.max(1, steps);
      for (let i = 0; i < steps; i++) {
        this.way += (push - w * w * this.at - 2 * damping * w * this.way) * h;
        this.at += this.way * h;
      }
    },
    reset() {
      this.at = this.way = 0;
    },
  };
}

export interface RideShape {
  /** Of the bracket, the seat or the neck that carries it. */
  hz: number;
  damping: number;
  /** How much of the car gets through to it, 1 all. */
  gain: number;
}

export interface Ride extends Shake {
  /** `hubs`: m/s up, front left, front right, rear left, rear right; `floor` and `hit` 0..1. */
  ride(dt: number, hubs: ArrayLike<number>, floor: number, hit: number, strength: number): void;
}

/** 1/s: what the four dampers of a car do to its body for a metre a second at the hubs, 2 c / m. */
const DAMPERS = 32;
/** Nobody in front of a screen has the jolts in the back: the picture moves this much more than the body (guess, by eye: a good road trembles by a pixel). */
const SEEN = 4;
/** m/s that the floor gives back when it strikes at its hardest; rad/s about the view for a blow. */
const STRIKE = 0.55;
/** Metres and radians: whatever comes, the picture can still be read. */
const [MOST, TURN] = [0.07, 0.035];

const within = (v: number, most: number): number => Math.max(-most, Math.min(most, v));

export function createRide(shape: RideShape): Omit<Ride, "update"> {
  const heave = createSpring(shape.hz, shape.damping);
  const roll = createSpring(shape.hz * 0.9, shape.damping);
  const pitch = createSpring(shape.hz * 0.85, shape.damping);
  const sway = createSpring(shape.hz * 0.6, shape.damping);
  let low = 0;
  let blow = 0;
  let side = 1;
  return {
    x: 0,
    y: 0,
    roll: 0,
    pitch: 0,
    ride(dt, hubs, floor, hit, strength) {
      const [a, b, c, d] = [hubs[0]!, hubs[1]!, hubs[2]!, hubs[3]!];
      const push = DAMPERS * SEEN * shape.gain;
      // A strike is a blow from below at the moment it lands; lying on the ground is none.
      if (floor > low) {
        heave.way += STRIKE * shape.gain * (floor - low);
        pitch.way += STRIKE * 0.25 * shape.gain * (floor - low);
      }
      low = floor;
      if (hit > blow) {
        side = -side;
        sway.way += 2.2 * shape.gain * (hit - blow) * side;
        heave.way += 1.6 * shape.gain * (hit - blow);
        roll.way += 0.9 * shape.gain * (hit - blow) * side;
      }
      blow = hit;
      heave.update(dt, push * 0.25 * (a + b + c + d));
      // Of the two sides and the two axles against each other: half a track and half a wheelbase away.
      roll.update(dt, (push * 0.25 * (a + c - b - d)) / 0.8);
      pitch.update(dt, (push * 0.25 * (c + d - a - b)) / 1.7);
      sway.update(dt, (push * 0.25 * (a + c - b - d)) / 2);
      this.x = strength * within(sway.at, MOST);
      this.y = strength * within(heave.at, MOST);
      this.roll = strength * within(roll.at, TURN);
      this.pitch = strength * within(pitch.at, TURN);
    },
  };
}
