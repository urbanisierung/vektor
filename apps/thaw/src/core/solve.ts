/** A computer player: tries moves in copies of the world, by the real rules, and says which keys lead to a goal. */
import type { Hall } from "./hall";
import { distances, net, placesOf, reachedFrom } from "./reach";
import { BODY, DUEL } from "./tuning";
import { type Carried, type Input, setOut, still, World } from "./world";

/** Which keys were held, and for how many steps. Bits: right 1, left 2, up 4, down 8, leap 16, careful 32, ember 64, thrust 128, parry 256. */
export type Keys = [bits: number, ticks: number][];
export const BIT = { right: 1, left: 2, up: 4, down: 8, leap: 16, careful: 32, ember: 64, thrust: 128, parry: 256 } as const; // prettier-ignore
export function press(input: Input, bits: number): void {
  input.x = (bits & 1 ? 1 : 0) - (bits & 2 ? 1 : 0);
  input.y = (bits & 4 ? 1 : 0) - (bits & 8 ? 1 : 0);
  input.leap = (bits & 16) !== 0;
  input.careful = (bits & 32) !== 0;
  input.ember = (bits & 64) !== 0;
  input.thrust = (bits & 128) !== 0;
  input.parry = (bits & 256) !== 0;
}
export function play(world: World, keys: Keys, before?: (world: World) => void): void {
  for (const [bits, ticks] of keys)
    for (let i = 0; i < ticks; i++) {
      press(world.input, bits);
      before?.(world);
      world.step();
    }
}
const READY: ReadonlySet<string> = new Set(["stand", "run", "crouch", "crawl", "hang", "climb", "swim", "guard"]); // prettier-ignore

/** Keeps the keys while it steps a world. */
class Player {
  keys: Keys = [];
  constructor(readonly world: World) {}
  go(bits: number, ticks = 1): void {
    for (let i = 0; i < ticks; i++) {
      const last = this.keys.at(-1);
      if (last && last[0] === bits) last[1]++;
      else this.keys.push([bits, 1]);
      press(this.world.input, bits);
      this.world.step();
    }
  }
  get over(): boolean {
    return this.world.hero.state === "lost" || this.world.left >= 0;
  }
  /** Lets go of everything until one can act again. */
  settle(hold = 0): boolean {
    for (let i = 0; i < 160 && !this.over; i++) {
      if (READY.has(this.world.hero.state)) return true;
      this.go(hold);
    }
    return !this.over;
  }
}
/** One step of somebody who fences well enough: wards when a blow falls, thrusts at who stands open. */
export function fence(world: World): number {
  const { hero } = world;
  const f = world.foes[world.against];
  if (!f) return 0;
  const gap = Math.abs(f.x - hero.x);
  const towards = f.x > hero.x ? BIT.right : BIT.left;
  const away = towards === BIT.right ? BIT.left : BIT.right;
  if (hero.state !== "guard") return 0;
  if (f.doing === "wind" && f.t >= f.long - 6) return BIT.parry;
  if (f.doing === "strike" && f.t < 5) return BIT.parry;
  const open =
    f.doing === "open" ||
    f.doing === "reel" ||
    (f.doing === "rest" && !f.shield && f.t < f.long * 0.4);
  if (open) return gap < DUEL.thrust.reach ? BIT.thrust : towards;
  if (f.doing === "ready" && gap > 2.6) return 0;
  if (gap < 1.1) return away;
  return 0;
}

type Move = (p: Player, dir: number) => void;
const side = (dir: number): number => (dir > 0 ? BIT.right : BIT.left);
const run =
  (metres: number): Move =>
  (p, dir) => {
    const { hero } = p.world;
    const from = hero.x;
    for (let i = 0; i < 90 && !p.over; i++) {
      p.go(side(dir));
      if (Math.abs(hero.x - from) >= metres && hero.state === "run") return;
      if (hero.state === "guard") return;
      if (i > 24 && hero.state === "stand") return;
      if (hero.state === "hang" && i > 3) return;
      if (hero.state === "swim" && i > 40) return;
    }
  };
const MOVES: Readonly<Record<string, Move>> = {
  run: run(1),
  far: run(3),
  careful(p, dir) {
    p.go(side(dir) | BIT.careful, 14);
    p.settle(BIT.careful);
  },
  /** Runs a little, then leaps; the rules wait for the edge by themselves. */
  leap(p, dir) {
    const { hero } = p.world;
    for (
      let i = 0;
      i < 40 &&
      !(hero.state === "run" && hero.dir === dir && hero.t > 7 && Math.abs(hero.vx) > 2.6);
      i++
    ) {
      p.go(side(dir));
      if (p.over || hero.state === "fall" || hero.state === "guard") return;
    }
    if (hero.state !== "run") return;
    p.go(side(dir) | BIT.leap, 2);
    for (let i = 0; i < 100 && !p.over; i++) {
      p.go(side(dir));
      if (i > 12 && (hero.state === "run" || hero.state === "stand" || hero.state === "hang"))
        return;
    }
  },
  /** From a stand. */
  hop(p, dir) {
    if (p.world.hero.state === "run") p.go(0, 16);
    if (p.over) return;
    p.go(side(dir) | BIT.leap, 2);
    p.go(side(dir), 14);
    p.settle();
  },
  crawl(p, dir) {
    p.go(BIT.down, 10);
    p.go(BIT.down | side(dir), 48);
  },
};
const STILL: Readonly<Record<string, (p: Player) => void>> = {
  up(p) {
    const { hero } = p.world;
    if (hero.state === "run") p.go(0, 16);
    p.go(0, 2);
    p.go(BIT.up, 40);
    p.settle(BIT.up);
  },
  down(p) {
    const { hero } = p.world;
    if (hero.state === "run") p.go(0, 16);
    p.go(0, 2);
    p.go(BIT.down, 3);
    if (hero.state === "climb") p.go(BIT.down, 36);
    p.settle(hero.state === "climb" ? BIT.down : 0);
  },
  wait(p) {
    p.go(0, 16);
  },
  melt(p) {
    for (let i = 0; i < 700 && !p.over; i++) {
      p.go(BIT.ember);
      if (i > 20 && p.world.hero.state !== "melt") return;
    }
  },
};

/** A thing: an exit is to be taken, a guest thawed, a bird found. Or a place where one stands. */
export type Goal = number | { x: number; y: number };
export interface Found {
  keys: Keys;
  world: World;
  ticks: number;
}
export function done(world: World, thing: Goal): boolean {
  if (typeof thing !== "number") return world.onFeet && Math.abs(world.hero.x - thing.x) < 1 && Math.abs(world.hero.y - thing.y) < 0.1; // prettier-ignore
  const { spec } = world.hall.things[thing]!;
  if (spec.kind === "exit") return world.left === thing;
  if (spec.kind === "guest") return (world.run.guests & (1 << spec.who)) !== 0;
  if (spec.kind === "bird") return (world.run.birds & (1 << spec.id)) !== 0;
  if (spec.kind === "eskil") return world.left === thing;
  if (spec.kind === "foe") return world.foes.find((f) => f.at === thing)!.doing === "gone";
  if (spec.kind === "brazier") return world.hearth === thing;
  if (spec.kind === "plate") return world.st[thing] === 1;
  return false;
}
interface Node {
  world: World;
  from: Node | null;
  keys: Keys;
  g: number;
  f: number;
}
/** To a thing, by way of the plates of those gates that keep it. `most`: tries before it gives up. */
export function solve(
  from: World,
  thing: Goal,
  most = 6000,
  trace?: (text: string) => void,
): Found | null {
  const { hall } = from;
  if (typeof thing !== "number") return search(from, thing, most, trace);
  const shut = net(hall, from.minute, from.run, true);
  const home = Math.floor(from.hero.y + 0.1) * hall.w + Math.floor(from.hero.x);
  const free = reachedFrom(shut.ways, home);
  if (!placesOf(hall, thing).some((p) => free.has(p)))
    for (const [i, t] of hall.things.entries()) {
      if (t.kind !== "plate" || !placesOf(hall, i).some((p) => free.has(p))) continue;
      const first = search(from, i, most, trace);
      const then = first && search(first.world, thing, most, trace);
      if (then) return { keys: joined([first.keys, then.keys]), world: then.world, ticks: first.ticks + then.ticks }; // prettier-ignore
    }
  return search(from, thing, most, trace);
}
function search(
  from: World,
  thing: Goal,
  most = 6000,
  trace?: (text: string) => void,
): Found | null {
  const { hall } = from;
  const fresh = (o: World): World => {
    const w = new World(hall, setOut());
    w.loud = false;
    w.copy(o);
    return w;
  };
  const toward = distances(net(hall, from.minute, from.run), typeof thing === "number" ? placesOf(hall, thing) : [Math.floor(thing.y) * hall.w + Math.floor(thing.x)]); // prettier-ignore
  const goes = typeof thing === "number" ? hall.things[thing]!.letter : `${thing.x},${thing.y}`;
  const beats = hall.things.some((t) => t.kind === "skate" || t.kind === "piston" || t.kind === "breath"); // prettier-ignore
  const guess = (w: World): number => {
    const { hero } = w;
    let best = Infinity;
    const y0 = Math.floor(hero.y + 0.1);
    for (let dy = -4; dy <= 2; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const [x, y] = [Math.floor(hero.x) + dx, y0 + dy];
        if (x < 0 || x >= hall.w || y < 0 || y >= hall.h) continue;
        const d =
          toward[y * hall.w + x]! + Math.abs(x + 0.5 - hero.x) * 13 + Math.abs(y - hero.y) * 30;
        if (d < best) best = d;
      }
    return best;
  };
  const key = (w: World): string => {
    const { hero } = w;
    let things = 0;
    for (let i = 0; i < w.st.length; i++) {
      const { kind } = hall.things[i]!;
      if (kind === "gate" && w.tm[i]! > 0)
        things = (things * 31 + i * 7 + 1 + Math.floor(w.tm[i]! / 60)) | 0;
      else if (w.pr[i]! >= 1 || (kind === "floor" && w.st[i]! > 0)) things = (things * 31 + i) | 0;
    }
    let foes = "";
    for (const f of w.foes) foes += `${f.hp}`;
    return `${Math.round(hero.x * 2)},${Math.round(hero.y)},${hero.state},${hero.dir},${things},${foes},${beats ? Math.floor(w.tick / 16) % 14 : 0}`; // prettier-ignore
  };
  const start: Node = { world: fresh(from), from: null, keys: [], g: 0, f: guess(from) * 1.6 };
  const heap: Node[] = [start];
  const push = (n: Node): void => {
    heap.push(n);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p]!.f <= n.f) break;
      heap[i] = heap[p]!;
      i = p;
    }
    heap[i] = n;
  };
  const pop = (): Node => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length > 0) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1]!.f < heap[c]!.f) c++;
        if (heap[c]!.f >= last.f) break;
        heap[i] = heap[c]!;
        i = c;
      }
      heap[i] = last;
    }
    return top;
  };
  const seen = new Set<string>([key(from)]);
  let tries = 0;
  let nearest = start;
  while (heap.length > 0) {
    if (tries >= most) break;
    const node = pop();
    const { hero } = node.world;
    if (node.f - node.g < nearest.f - nearest.g) nearest = node;
    const attempt = (move: (p: Player) => void, fight = false): Node | null => {
      tries++;
      const p = new Player(fresh(node.world));
      move(p);
      if (!done(p.world, thing)) p.settle();
      if (p.world.hero.state === "lost") return null;
      const won = done(p.world, thing);
      if (p.world.left >= 0 && !won) return null;
      const k = key(p.world);
      if (!won && seen.has(k)) return null;
      seen.add(k);
      // A duel takes long, but there is no way around it.
      const g = node.g + (fight ? 40 : p.world.tick - node.world.tick);
      // Warmth that was lost weighs like time.
      const cold = Math.max(0, node.world.run.warmth - p.world.run.warmth) * 250;
      const h = won ? 0 : guess(p.world);
      const n = { world: p.world, from: node, keys: p.keys, g: g + cold, f: g + cold + h * 1.6 };
      if (won) return n;
      if (h < Infinity) push(n);
      return null;
    };
    const list: ((p: Player) => void)[] = [];
    const fights = node.world.against >= 0 || hero.state === "guard";
    if (fights)
      list.push((p) => {
        for (let i = 0; i < 3600 && !p.over && p.world.against >= 0; i++) p.go(fence(p.world));
        p.go(0, 4);
      });
    else {
      const { state } = hero;
      if (state === "hang" || state === "climb") list.push(STILL["up"]!, STILL["down"]!);
      if (state === "climb" || state === "hang") for (const d of [-1, 1]) list.push((p) => MOVES["hop"]!(p, d)); // prettier-ignore
      if (state === "swim") for (const d of [-1, 1]) list.push((p) => p.go(side(d), 40), (p) => p.go(side(d) | BIT.up, 40)); // prettier-ignore
      if (state === "stand" || state === "run" || state === "crouch" || state === "crawl") {
        const low = !node.world.free(hero.x, hero.y, BODY.tall);
        if (!low) {
          for (const d of [1, -1]) for (const m of ["run", "far", "leap", "careful", "hop"]) list.push((p) => MOVES[m]!(p, d)); // prettier-ignore
          list.push(STILL["up"]!, STILL["down"]!);
        }
        for (const d of [1, -1]) list.push((p) => MOVES["crawl"]!(p, d));
        const near = node.world.near();
        // A guest costs time: only when one is what is wanted.
        if (near >= 0 && (near === thing || !["guest", "eskil", "foe"].includes(hall.things[near]!.kind))) list.push(STILL["melt"]!); // prettier-ignore
      }
      list.push(STILL["wait"]!);
    }
    for (const move of list) {
      const won = attempt(move, fights);
      if (!won) continue;
      const parts: Keys[] = [];
      for (let n: Node | null = won; n; n = n.from) parts.push(n.keys);
      trace?.(`${hall.id}@${from.minute.toFixed(0)} -> ${goes}: ${tries} tries, ${won.world.tick - from.tick} steps`); // prettier-ignore
      return {
        keys: joined(parts.toReversed()),
        world: won.world,
        ticks: won.world.tick - from.tick,
      };
    }
  }
  trace?.(`${hall.id}@${from.minute.toFixed(0)} -> ${goes}: stuck after ${tries} near ${nearest.world.hero.x.toFixed(1)},${nearest.world.hero.y.toFixed(1)} ${nearest.world.hero.state}, ${Math.round((nearest.f - nearest.g) / 1.6)} left`); // prettier-ignore
  return null;
}
function joined(parts: Keys[]): Keys {
  const out: Keys = [];
  for (const [bits, ticks] of parts.flat()) {
    const last = out.at(-1);
    if (last && last[0] === bits) last[1] += ticks;
    else out.push([bits, ticks]);
  }
  return out;
}
/** A hall at a minute, as somebody comes into it. */
export function enter(hall: Hall, minute: number, more: Partial<Carried> = {}): World {
  const world = new World(hall, setOut({ time: minute * 60, ...more }));
  world.loud = false;
  return world;
}
export { still };
