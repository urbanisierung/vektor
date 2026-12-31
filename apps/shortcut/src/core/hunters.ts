/** What each animal wants. Each finds a mower in one way of its own, and none of them knows more than that. */
import { type Beast, Mode, type Mower } from "./beast";
import { back, beside, distances, Edge, Ground, isLawn } from "./maze";
import { BOAR, FOX, GOOSE, HERON, HUNTERS, LOST, MOLE, MOWER, sec } from "./tuning";
import type { World } from "./world";

/** Looks from `cell` towards `d` over short grass and water. The mower that stands there, or null. */
export function look(world: World, cell: number, d: number, range: number): Mower | null {
  const { maze } = world;
  let c = cell;
  for (let i = 0; i <= range; i++) {
    for (const m of world.mowers)
      if (!m.hidden && m.spared === 0 && (m.at === c || (m.cell === c && m.t < 0.8))) return m;
    if (!(maze.open[c]! & (1 << d))) return null;
    const o = beside(maze, c, d);
    if (o < 0 || world.long[o] || world.body[o] || maze.ground[o] === Ground.none) return null;
    c = o;
  }
  return null;
}
/** How many cells one sees from here: for the beam in the picture. */
export function sight(world: World, cell: number, d: number, range: number): number {
  let c = cell;
  for (let i = 0; i < range; i++) {
    if (!(world.maze.open[c]! & (1 << d))) return i;
    const o = beside(world.maze, c, d);
    if (o < 0 || world.long[o] || world.body[o] || world.maze.ground[o] === Ground.none) return i;
    c = o;
  }
  return range;
}
/** The first step on the way to `to`, -1 when it is there or cannot go. */
function toward(world: World, b: Beast, to: number): number {
  if (b.wayTo !== to || b.wayAge !== world.changes) {
    distances(world.maze, to, b.way, world.queue, b.kind === "heron");
    b.wayTo = to;
    b.wayAge = world.changes;
  }
  let [best, least] = [-1, b.way[b.cell]! < 0 ? 1e9 : b.way[b.cell]!];
  for (let d = 0; d < 4; d++) {
    if (!world.opens(b, b.cell, d)) continue;
    const v = b.way[beside(world.maze, b.cell, d)]!;
    if (v >= 0 && v < least) [best, least] = [d, v];
  }
  return best;
}
function roam(world: World, b: Beast): number {
  const { maze, chance } = world;
  for (let i = 0; i < 6; i++) {
    if (b.goal >= 0 && b.goal !== b.cell) {
      const d = toward(world, b, b.goal);
      if (d >= 0) return d;
    }
    b.goal = chance.below(world.cells);
    if (!isLawn(maze, b.goal) || maze.starts.includes(b.goal)) b.goal = -1;
    // Where it has just lost somebody it does not look again: on to another corner.
    else if (b.blank > 0 && world.tick - b.blank < sec(4) && i < 5 && Math.abs((b.goal % maze.w) - b.x) + Math.abs(Math.floor(b.goal / maze.w) - b.y) < 6) b.goal = -1; // prettier-ignore
  }
  return -1;
}
/** Away from sharp blades. */
function flee(world: World, b: Beast): number {
  for (let i = 0; i < world.mowers.length; i++) {
    const m = world.mowers[i]!;
    const from = world.from[i]!;
    if (m.sharp < sec(0.7) || from[b.cell]! < 0 || from[b.cell]! > 6 || b.great) continue;
    let [best, most] = [-1, -1];
    for (let d = 0; d < 4; d++) {
      if (!world.opens(b, b.cell, d)) continue;
      const v = from[beside(world.maze, b.cell, d)]! + (d === back(b.dir < 0 ? b.face + 2 : b.dir) ? -0.5 : 0); // prettier-ignore
      if (v > most) [best, most] = [d, v];
    }
    return best;
  }
  return -2;
}
function called(world: World, b: Beast): number {
  if (b.alarm <= 0 || b.target < 0) return -1;
  const d = toward(world, b, b.target);
  if (d < 0) b.alarm = 0;
  return d;
}

/** It knows no more where they are, stops and looks around. */
export function lose(world: World, b: Beast, steps: number = LOST): void {
  b.mode = Mode.look;
  b.wait = steps;
  b.goal = b.target = -1;
  b.alarm = b.nose = 0;
  b.blank = world.tick;
  world.say("lose", b.x, b.y, 0, world.beasts.indexOf(b));
}

function fox(world: World, b: Beast): number {
  const { maze, scent, tick, scentLife } = world;
  // Beside it, short grass: it sees.
  let [best, fresh] = [-1, Math.max(b.nose, b.blank)];
  for (let d = 0; d < 4; d++) {
    if (!world.opens(b, b.cell, d)) continue;
    const s = scent[beside(maze, b.cell, d)]!;
    if (s > fresh && tick - s < scentLife) [best, fresh] = [d, s];
  }
  if (best >= 0) {
    if (b.mode !== Mode.hunt) world.say("smell", b.x, b.y, 0, world.beasts.indexOf(b));
    b.mode = Mode.hunt;
    b.nose = fresh;
    b.wait = FOX.giveUp;
    return best;
  }
  for (let d = 0; d < 4; d++) {
    if (!world.opens(b, b.cell, d)) continue;
    if (look(world, b.cell, d, 2)) {
      b.mode = Mode.hunt;
      b.wait = FOX.giveUp;
      return d;
    }
  }
  if (b.mode === Mode.hunt && b.wait > 0) {
    // The track ends in the grass: gone. Else it goes on a little the way it went.
    if (world.mowers.some((m) => m.deep)) {
      lose(world, b);
      return -1;
    }
    if (world.opens(b, b.cell, b.face)) return b.face;
    b.wait = 0;
  }
  if (b.mode === Mode.hunt) {
    lose(world, b);
    return -1;
  }
  b.nose = 0;
  const d = called(world, b);
  return d >= 0 ? d : roam(world, b);
}

function heron(world: World, b: Beast): number {
  if (b.mode === Mode.hunt) {
    const d = b.target >= 0 ? toward(world, b, b.target) : -1;
    if (d >= 0) return d;
    lose(world, b, HERON.looks);
    return -1;
  }
  const d = called(world, b);
  if (d >= 0) return d;
  if (b.goal < 0 || (b.goal === b.cell && b.mode === Mode.roam)) {
    if (b.goal === b.cell) {
      b.mode = Mode.ready;
      b.wait = HERON.stands;
      b.goal = -1;
      return -1;
    }
    const { posts } = world;
    if (posts.length === 0) return roam(world, b);
    // Another corner than those where others stand.
    for (let i = 0; i < 8; i++) {
      b.goal = posts[world.chance.below(posts.length)]!;
      if (b.goal !== b.cell && !world.beasts.some((o) => o !== b && o.kind === "heron" && (o.goal === b.goal || o.cell === b.goal))) break; // prettier-ignore
    }
  }
  const way = toward(world, b, b.goal);
  if (way < 0) b.goal = b.goal === b.cell ? b.goal : -1;
  return way;
}
/** Turns its head to the next free way. */
function turnHead(world: World, b: Beast): void {
  for (let i = 1; i <= 4; i++) {
    const d = (b.gaze + i) & 3;
    if (sight(world, b.cell, d, 2) > 0) {
      b.gaze = d;
      return;
    }
  }
}

function boar(world: World, b: Beast): number {
  // To the front and to both sides, not behind.
  for (const turn of [0, 1, 3]) {
    const d = (b.face + turn) & 3;
    if (b.wait > 0 || !look(world, b.cell, d, BOAR.sees)) continue;
    b.mode = Mode.ready;
    b.wait = BOAR.paws;
    b.face = d;
    world.say("paw", b.x, b.y, d, world.beasts.indexOf(b));
    return -1;
  }
  const d = called(world, b);
  return d >= 0 ? d : roam(world, b);
}
function crash(world: World, b: Beast): void {
  const { maze } = world;
  const o = beside(maze, b.cell, b.face);
  const breaks = o >= 0 && maze.edge[b.cell * 4 + b.face] === Edge.hedge && isLawn(maze, o);
  if (breaks) {
    world.breakHedge(b.cell, b.face);
    world.say("break", b.x, b.y, b.cell * 4 + b.face, world.beasts.indexOf(b));
    b.dir = b.face;
    // Only one, then it has to shake itself. A great one goes on.
    if (!b.great) b.hurry = false;
    return;
  }
  world.say("daze", b.x, b.y, b.face, world.beasts.indexOf(b));
  b.mode = Mode.rest;
  b.hurry = false;
  b.wait = BOAR.dazed;
}

function goose(world: World, b: Beast): number {
  if (b.mode === Mode.hunt && b.wait > 0 && b.target >= 0) {
    const d = toward(world, b, b.target);
    if (d >= 0) return d;
  }
  if (b.mode === Mode.hunt) {
    lose(world, b);
    return -1;
  }
  const d = called(world, b);
  return d >= 0 ? d : roam(world, b);
}
function listen(world: World, b: Beast): void {
  if (b.honked > 0) b.honked--;
  if (b.honked > 0) return;
  for (const m of world.mowers) {
    if (m.spared > 0 || m.noise <= 0) continue;
    const far = Math.sqrt((b.x - m.x) * (b.x - m.x) + (b.y - m.y) * (b.y - m.y));
    if (far > (b.great ? m.noise * 1.7 : m.noise)) continue;
    honk(world, b, m.at);
    return;
  }
}
export function honk(world: World, b: Beast, at: number): void {
  b.honked = GOOSE.honks;
  b.mode = Mode.hunt;
  b.wait = GOOSE.hunts;
  b.target = at;
  world.say("honk", b.x, b.y, at, world.beasts.indexOf(b));
  for (const o of world.beasts) {
    if (o === b || o.ball > 0) continue;
    if (Math.abs(o.x - b.x) + Math.abs(o.y - b.y) <= (b.great ? 99 : GOOSE.calls)) world.call(o, at); // prettier-ignore
  }
}

function mole(world: World, b: Beast): void {
  const { maze, chance } = world;
  if (b.wait > 0) b.wait--;
  if (b.mode === Mode.ready) {
    // Where it is short it has no roof over its head.
    if (!world.long[b.cell]) {
      b.mode = Mode.rest;
      b.wait = sec(0.8);
      world.say("down", b.x, b.y, 1, world.beasts.indexOf(b));
    } else if (b.wait === 0) {
      b.mode = Mode.look;
      b.wait = MOLE.up;
      world.say("up", b.x, b.y, 0, world.beasts.indexOf(b));
    }
    return;
  }
  if (b.mode === Mode.look || b.mode === Mode.rest) {
    if (b.wait > 0) return;
    if (b.mode === Mode.look) world.say("down", b.x, b.y, 0, world.beasts.indexOf(b));
    b.wait = b.mode === Mode.look ? MOLE.down : 0;
    b.mode = b.mode === Mode.look ? Mode.rest : Mode.roam;
    b.goal = -1;
    return;
  }
  if (b.goal < 0 || !world.long[b.goal]) {
    // Long grass a little ahead of the nearest mower.
    let [best, least] = [-1, 1e9];
    for (let i = 0; i < world.mowers.length; i++) {
      const m = world.mowers[i]!;
      if (m.spared > 0) continue;
      for (let c = 0; c < world.cells; c++) {
        if (!world.long[c] || maze.starts.includes(c)) continue;
        const far = world.from[i]![c]!;
        if (far < 0 || far > MOLE.reach || (far < 2 && !(m.dir < 0 && m.still > sec(2)))) continue;
        const v = Math.abs(far - 2.5) + chance.next() * 2;
        if (v < least) [best, least] = [c, v];
      }
    }
    if (best < 0) {
      best = chance.below(world.cells);
      if (!world.long[best]) return;
    }
    b.goal = best;
  }
  const [gx, gy] = [b.goal % maze.w, Math.floor(b.goal / maze.w)];
  const [dx, dy] = [gx - b.x, gy - b.y];
  const far = Math.sqrt(dx * dx + dy * dy);
  const step = (HUNTERS.mole.long * world.pace * (b.great ? 1.35 : 1)) / 60;
  b.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
  if (far > step) {
    b.x += (dx / far) * step;
    b.y += (dy / far) * step;
    b.cell = Math.round(b.y) * maze.w + Math.round(b.x);
    return;
  }
  b.stand(b.goal);
  // Is anybody still about?
  if (world.from.every((f) => f[b.cell]! < 0 || f[b.cell]! > MOLE.reach + 2)) {
    b.goal = -1;
    return;
  }
  b.mode = Mode.ready;
  b.wait = MOLE.trembles;
  world.say("tremble", b.x, b.y, 0, world.beasts.indexOf(b));
}

/** An animal that a player leads. */
function lead(world: World, b: Beast): number {
  if (b.want >= 0 && world.opens(b, b.cell, b.want)) return b.want;
  return world.opens(b, b.cell, b.face) ? b.face : -1;
}
function hear(world: World, b: Beast): void {
  const { input } = b;
  const [ax, ay] = [Math.abs(input.x), Math.abs(input.y)];
  if (ax > 0.3 || ay > 0.3) {
    b.want = ax > ay ? (input.x > 0 ? 0 : 2) : input.y > 0 ? 1 : 3;
    b.wished = MOWER.buffer;
  } else if (b.wished > 0 && --b.wished === 0) b.want = -1;
  if (
    b.want >= 0 &&
    b.want === back(b.dir) &&
    b.dir >= 0 &&
    !b.hurry &&
    world.opens(b, b.next, b.want)
  ) {
    // prettier-ignore
    b.cell = b.next;
    b.t = 1 - b.t;
    b.dir = b.face = b.want;
  }
  if (b.sprint > 0) b.sprint--;
  if (!input.button || b.honked > 0) return;
  if (b.kind === "fox") {
    b.honked = FOX.rests;
    b.sprint = FOX.sprint;
    world.say("smell", b.x, b.y, 0, world.beasts.indexOf(b));
  }
  if (b.kind === "boar" && !b.hurry && b.dir < 0 === false) {
    b.honked = sec(4);
    b.hurry = true;
    b.mode = Mode.hunt;
    world.say("charge", b.x, b.y, b.face, world.beasts.indexOf(b));
  } else if (b.kind === "goose" && world.mowers[0]!.noise > 0) honk(world, b, world.mowers[0]!.at);
}

export function think(world: World, b: Beast): void {
  if (b.ball > 0) {
    if (--b.ball === 0) world.say("grown", b.x, b.y, 0, world.beasts.indexOf(b));
    return;
  }
  if (b.alarm > 0) b.alarm--;
  if (b.kind === "mole") return mole(world, b);
  if (b.led) hear(world, b);
  else if (b.kind === "goose") listen(world, b);
  if (b.led && b.honked > 0) b.honked--;
  // An eye that is open while it walks.
  if (b.kind === "heron" && !b.led && b.mode !== Mode.rest) {
    const standing = b.mode === Mode.ready || b.mode === Mode.look;
    const d = standing ? b.gaze : b.dir;
    const m = d >= 0 ? look(world, b.at, d, HERON.sees) : null;
    if (m) {
      if (b.mode !== Mode.hunt) world.say("see", b.x, b.y, d, world.beasts.indexOf(b));
      b.mode = Mode.hunt;
      b.target = m.at;
      b.goal = -1;
      b.wait = 0;
    }
  }
  // Somebody calls: no time to stand about.
  if (b.kind === "heron" && b.mode === Mode.ready && b.alarm > 0) b.wait = 1;
  if (b.wait > 0) {
    b.wait--;
    if (b.kind === "heron") {
      const pause = b.mode === Mode.look ? sec(0.45) : HERON.gaze;
      if (b.wait % pause === 0) turnHead(world, b);
    }
    if (b.wait > 0 && b.mode !== Mode.hunt && b.dir < 0) return;
    if (b.wait === 0) {
      if (b.kind === "boar" && b.mode === Mode.ready) {
        b.mode = Mode.hunt;
        b.hurry = true;
        world.say("charge", b.x, b.y, b.face, world.beasts.indexOf(b));
      } else if (b.mode === Mode.ready || b.mode === Mode.look || b.mode === Mode.rest)
        b.mode = Mode.roam;
    }
  }
  if (b.dir < 0) {
    let d: number;
    if (b.hurry) {
      if (!world.opens(b, b.cell, b.face)) {
        crash(world, b);
        if (b.dir < 0) return;
      }
      d = b.face;
    } else if (b.led) d = lead(world, b);
    else {
      d = flee(world, b);
      if (d === -2) {
        if (b.kind === "fox") d = fox(world, b);
        else if (b.kind === "heron") d = heron(world, b);
        else if (b.kind === "boar") {
          if (b.mode === Mode.hunt) {
            // Through a hedge: now it shakes itself.
            b.mode = Mode.rest;
            b.wait = BOAR.rests;
            return;
          }
          d = boar(world, b);
        } else d = goose(world, b);
      }
    }
    if (d < 0) return;
    b.dir = b.face = d;
  }
  const s = HUNTERS[b.kind];
  const next = b.next;
  const after = b.led || b.hurry || (b.mode === Mode.hunt && b.kind !== "boar");
  let speed = world.long[next] ? s.long * (b.hurry ? 2.6 : after ? 1.12 : 1) : after ? (b.led && !b.hurry ? Math.min(s.haste, 2.95) : s.haste) : s.short; // prettier-ignore
  if (world.wet[next]) speed *= MOWER.wet;
  if (world.maze.edge[b.cell * 4 + b.dir] === Edge.stairs) speed *= MOWER.stairs;
  if (b.great) speed *= 1.08;
  if (b.sprint > 0) speed *= FOX.dash;
  b.t += (speed * world.pace) / 60;
  if (b.t >= 1) {
    b.cell = next;
    b.t -= 1;
    const straight = b.dir;
    b.dir = -1;
    b.place();
    b.face = straight;
    // A dragon's body may have come in between.
    return;
  }
  b.place();
}
