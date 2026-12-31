/** The lesson, in the town itself under the real rules, and what the page of keys says. docs/plan/learn.md */
import { type Cap, type Coach, type CoachStep, createCoach, keyLabels, type KeyGroup } from "@vektor/shell"; // prettier-ignore
import { colour, speed, type Vehicle } from "../core/car";
import { where } from "../core/job";
import { NAME } from "../core/keep";
import { nothing } from "../core/sight";
import type { CitySim } from "../core/sim";
import { HZ, kindOf, paint } from "../core/tuning";
import { World } from "../core/world";
import { KEYS } from "./hands";
import type { Pin } from "./map";

type Name = "move" | "run" | "use" | "paint" | "colour" | "hand" | "horn" | "coat" | "map" | "radio" | "pause"; // prettier-ignore
const first = (...lists: (readonly string[])[]): string[] => keyLabels(lists.map((k) => k[0]!));
const CAPS: Readonly<Record<Name, Cap>> = {
  move: { keys: first(KEYS.up, KEYS.left, KEYS.down, KEYS.right), pad: ["Left stick", "RT", "LT"], touch: "Left thumb" }, // prettier-ignore
  run: { keys: "Shift", pad: "A", touch: "Push the stick further" },
  use: { keys: "E", pad: "X", touch: "Use" },
  paint: { keys: "F", pad: "B", touch: "Paint" },
  colour: { keys: "Q", pad: "Y", touch: "Colour" },
  hand: { keys: "Space", pad: "A", touch: "Brake" },
  horn: { keys: "H", pad: "LB", touch: "Horn" },
  coat: { keys: "C", pad: "RB", touch: "Coat" },
  map: { keys: "M", pad: "Select", touch: "Map" },
  radio: { keys: "R", pad: "Down", touch: "Radio" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};
export const keyGroups = (): KeyGroup[] => [
  {
    title: "On foot and at the wheel",
    rows: [
      {
        ...CAPS.move,
        what: "Walk. In a car: accelerate, brake and back up, steer. Or with the arrows",
      },
      { ...CAPS.run, what: "Run" },
      { ...CAPS.hand, what: "Handbrake, for tight corners" },
      { ...CAPS.use, what: "Get in and out, answer telephones, change coats, take the ferry" },
      { ...CAPS.horn, what: "Horn. In a fire engine: the siren" },
    ],
  },
  {
    title: "Paint",
    rows: [
      { ...CAPS.paint, what: "Hold: your own car. A short press: whatever is ahead, or whoever is at your bumper" }, // prettier-ignore
      { ...CAPS.colour, what: "The next colour" },
      { ...CAPS.coat, what: "Change your coat anywhere, once you own the suitcase" },
    ],
  },
  {
    title: "Everything else",
    rows: [
      { ...CAPS.map, what: "The map" },
      { ...CAPS.radio, what: "Four stations, and silence" },
      { ...CAPS.pause, what: "Pause" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];

export interface Stage {
  readonly sim: CitySim;
  /** The car of the lesson. */
  van: Vehicle;
  /** Where the arrow points. */
  aim(pin: Pin | null): void;
}
/** A town of its own, a red van at the kerb. */
export function lessonWorld(): { world: World; van: Vehicle } {
  const world = new World(12);
  world.hour = 10;
  world.pace = 0;
  world.holdRain = true;
  const home = world.city.place("studio");
  world.put(home.doorX, home.doorZ, home.yaw);
  const at = where(world, "studio");
  const [x, z] = [at.x + Math.cos(at.yaw) * 9 - Math.sin(at.yaw) * 1.2, at.z + Math.sin(at.yaw) * 9 + Math.cos(at.yaw) * 1.2]; // prettier-ignore
  for (const v of world.vehicles) if (!v.kept && Math.hypot(v.x - x, v.z - z) < 8) v.gone = true;
  const van = world.addVehicle(kindOf("van"), paint("red"), x, z, at.yaw);
  van.mine = true;
  van.kept = "lesson";
  van.hand = true;
  return { world, van };
}
export function lessonSteps(stage: Stage): CoachStep[] {
  const w = (): World => stage.sim.world;
  let start = 1;
  let other: Vehicle | null = null;
  let coat = 0;
  let drove = 0;
  const far = (x: number, z: number): number => Math.hypot(w().me.x - x, w().me.z - z);
  const seated = (): boolean => w().me.car !== null;
  /** Whoever comes here on foot gets the van brought. */
  const sit = (): void => {
    const { me } = w();
    if (me.car) return;
    const { van } = stage;
    if (van.sunk > 0 || Math.hypot(van.x - me.x, van.z - me.z) > 25) {
      const at = where(w(), "museum", false);
      Object.assign(van, { x: at.x, z: at.z, px: at.x, pz: at.z, yaw: at.yaw, pyaw: at.yaw, sunk: 0, vx: 0, vz: 0, y: w().city.high(at.x, at.z) }); // prettier-ignore
    }
    w().sit(van);
  };
  return [
    {
      title: "Your town",
      say: "You paint, you forge, you give things back. Walk to the red van with {move}.",
      begin() {
        stage.aim({ x: stage.van.x, z: stage.van.z, what: "Walk to the red van" });
        start = Math.max(4, far(stage.van.x, stage.van.z));
      },
      done: () =>
        seated() || w().nearest() === stage.van
          ? true
          : Math.max(0, 1 - far(stage.van.x, stage.van.z) / start),
    },
    {
      title: "Any car will do",
      say: "Get in with {use}. In this town every car can be borrowed. People only mind if they see it.",
      done: seated,
    },
    {
      title: "Drive",
      say: {
        keys: "Drive to the Palmouth Palm with {move}. The arrow and the small map show the way.",
        touch: "Drive to the Palmouth Palm: point where you want to go with your {move}.",
      },
      hint: "North is always at the top. The mark on the small map is the newspaper house.",
      begin() {
        sit();
        const p = where(w(), "paper", false);
        stage.aim({ x: p.x, z: p.z, what: "Drive to the Palmouth Palm" });
        start = Math.max(30, far(p.x, p.z));
      },
      done() {
        const p = where(w(), "paper", false);
        const d = far(p.x, p.z);
        return d < 14 ? true : Math.max(0, 1 - d / start);
      },
    },
    {
      title: "The slip",
      say: "Somebody has described you: read the slip. They look for a RED van, so hold {paint} until yours is not. {colour} takes another colour.",
      hint: "Slowly: at full speed the paint lands in the street.",
      begin() {
        sit();
        stage.aim(null);
        const { me } = w();
        const v = me.car!;
        v.over = -1;
        me.tank = Math.max(2, me.tank);
        if (me.brush === colour(v)) me.brush = paint("blue");
        const seen = nothing();
        [seen.colour, seen.kind] = [1 << colour(v), 1 << v.kind];
        w().telling.push({ due: w().tick + HZ, by: null, who: "A lady at a window", from: "call", street: w().city.nameAt(v.x, v.z), x: v.x, z: v.z, deed: "take", seen, heat: 15 }); // prettier-ignore
      },
      done() {
        const v = w().me.car;
        if (v && !w().slip.empty) w().heat = Math.max(w().heat, 12);
        return v !== null && !w().slip.empty && !(w().slip.colour & (1 << colour(v)));
      },
    },
    {
      title: "Somebody else",
      say: "Now you are somebody else. Drive on like everybody does, until they put the slip away.",
      hint: "Whoever drives fast, over pavements or through red is looked at more closely.",
      begin() {
        sit();
        drove = 0;
        if (!w().slip.empty) w().heat = Math.min(w().heat, 14);
      },
      done(dt) {
        const { me } = w();
        if (me.car) drove += speed(me.car) * dt;
        if (w().slip.empty) return drove > 25 ? true : drove / 25;
        return Math.min(0.95, Math.max(0, 1 - w().heat / 14));
      },
    },
    {
      title: "An innocent car",
      say: "There is a grey car ahead of you. A short press on {paint} sprays what you point at. If it looks like the slip, they follow IT.",
      hint: "Point the bonnet at it, not further away than five car lengths.",
      begin() {
        sit();
        const { me } = w();
        const v = me.car!;
        me.tank = Math.max(3, me.tank);
        if (other) other.gone = true;
        // On the street, before one's nose.
        const { edge, s, away } = w().city.streetAt(v.x, v.z);
        const e = w().city.edges[edge]!;
        const a = w().city.nodes[e.a]!;
        // Out of a yard, back on to the street.
        if (away > e.half) {
          const [x, z] = [a.x + e.dx * s, a.z + e.dz * s];
          Object.assign(v, { x, z, px: x, pz: z, y: w().city.high(x, z), yaw: Math.atan2(e.dz, e.dx), pyaw: Math.atan2(e.dz, e.dx), vx: 0, vz: 0, spin: 0 }); // prettier-ignore
        }
        const way = Math.cos(v.yaw) * e.dx + Math.sin(v.yaw) * e.dz > 0 ? 1 : -1;
        let [x, z] = [v.x + Math.cos(v.yaw) * 12, v.z + Math.sin(v.yaw) * 12];
        for (const d of [15, 12, 10, -12, -15]) {
          const t = Math.min(e.long - 3, Math.max(3, s + d * way));
          [x, z] = [a.x + e.dx * t, a.z + e.dz * t];
          if (Math.hypot(x - v.x, z - v.z) > 8 && w().city.clear(v.x, v.z, x, z)) break;
        }
        for (const o of w().vehicles) if (!o.kept && o !== v && Math.hypot(o.x - x, o.z - z) < 7) o.gone = true; // prettier-ignore
        other = w().addVehicle(kindOf("saloon"), paint("grey"), x, z, Math.atan2(e.dz, e.dx));
        other.kept = "lesson";
        other.hand = true;
        stage.aim({ x, z, what: "Spray the grey car" });
        if (me.brush === paint("grey")) me.brush = paint("orange");
      },
      done() {
        w().me.tank = Math.max(1, w().me.tank);
        return other !== null && other.over >= 0;
      },
    },
    {
      title: "Another coat",
      say: "Outside of a car they know you by your coat. Get out with {use} at your door, and once more to change.",
      begin() {
        coat = w().me.coat;
        const home = w().city.place("studio");
        stage.aim({ x: home.doorX, z: home.doorZ, what: "Home, to the Studio" });
        start = Math.max(20, far(home.doorX, home.doorZ));
      },
      done() {
        if (w().me.coat !== coat) return true;
        const home = w().city.place("studio");
        return Math.min(0.9, Math.max(0, 1 - far(home.doorX, home.doorZ) / start));
      },
    },
  ];
}
export function createLesson(
  root: HTMLElement,
  stage: Stage,
  acts: { play(): void; leave(): void },
): Coach {
  // prettier-ignore
  const { input } = stage.sim;
  return createCoach(root, {
    game: NAME,
    steps: lessonSteps(stage),
    caps: {
      ...CAPS,
      move: { ...CAPS.move, down: () => input.x !== 0 || input.z !== 0 || input.gas !== 0 },
      use: { ...CAPS.use, down: () => input.use },
      paint: { ...CAPS.paint, down: () => input.spray },
      colour: { ...CAPS.colour, down: () => input.next },
    },
    end: "That is all a painter needs. Under a roof, at a sprayer's or in a queue of taxis you are safest. When a telephone rings, it is for you.",
    play: { text: "Into town", run: acts.play },
    leave: acts.leave,
  });
}
