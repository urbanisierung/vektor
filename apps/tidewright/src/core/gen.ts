/** The islands out of a seed: always the same, so that a save needs only what was changed. */
import { B, T } from "./blocks";
import { ease, hash, noise, noise3, rough, wave } from "./chance";
import { around, cellOf, CELLS, columnAt, COLUMNS, DEEP, disc, HIGH, inside, ring, SEA, WIDE, xOf, zOf } from "./grid"; // prettier-ignore

/** The tower's floor, and how far out its wall and the tide stones stand. */
export const COURT = SEA + 5;
export const WALL = 3;
export const STONES = 6;
/** How far below the mean each ruin lies: the ebb has to go that far. */
export const RUINS = [2, 3, 5, 6, 7, 8] as const;

export interface Land {
  seed: number;
  blocks: Uint8Array;
  /** What stands on a column, and on which layer. */
  thing: Uint8Array;
  thingAt: Uint8Array;
  /** The first layer above the ground of each column as it was in the beginning. */
  ground: Uint8Array;
  /** Columns. */
  tower: number;
  /** The side of the tower, 0 to 5, where its door is. */
  door: number;
  stones: number[];
  ruins: number[];
  spawn: number;
  /** For names on the map: where the islands are. */
  isles: { name: string; x: number; z: number }[];
}

interface Isle {
  name: string;
  x: number;
  z: number;
  radius: number;
  high: number;
  /** 0 beaches, 1 cliffs all around. */
  steep: number;
  /** Share of a hill in it. */
  hill: number;
}
const PLAN: readonly [string, number, number, number, number, number, number][] = [
  // name, away, twelfths of a turn, radius, height, steepness, hill
  ["Holm", 0, 0, 31, 8, 0.45, 1],
  ["Bell Crag", 44, 0, 12, 5, 0.75, 0],
  ["Alderwood", 46, 2.4, 16, 5, 0.2, 0.3],
  ["The Garden", 45, 4.7, 14, -1, 0, 0],
  ["Copper Stack", 50, 6.8, 9, 13, 1, 0],
  ["The Anvil", 54, 8.5, 8, 9, 1, 0],
  ["Long Sands", 45, 10.2, 15, 2, 0, 0.1],
];

/** Works in pieces: the page can breathe between them. */
export function* grow(seed: number): Generator<void, Land> {
  const blocks = new Uint8Array(CELLS);
  const thing = new Uint8Array(COLUMNS);
  const thingAt = new Uint8Array(COLUMNS);
  const s = seed % 1_000_003;
  const turn = hash(1, 2, s);
  const isles: Isle[] = PLAN.map(([name, away, hour, radius, high, steep, hill], i) => {
    const a = turn + hour / 12 + (i > 0 ? (hash(i, 3, s) - 0.5) * 0.035 : 0);
    const d = away === 0 ? 0 : away + (hash(i, 4, s) - 0.5) * 4;
    return { name, x: wave(a + 0.25) * d, z: wave(a) * d, radius: radius * (0.94 + 0.12 * hash(i, 5, s)), high, steep, hill }; // prettier-ignore
  });
  const heights = new Float32Array(COLUMNS);
  const wood = new Float32Array(COLUMNS);
  const cliff = new Uint8Array(COLUMNS);
  for (let c = 0; c < COLUMNS; c++) {
    const x = xOf(c);
    const z = zOf(c);
    // Deep at the edge, so that no ebb ever shows it.
    const edge = Math.max(Math.abs(x), Math.abs(z)) - 66;
    let h = -12.5 + 5 * rough(x / 17, z / 17, s, 2) - 4 * ease(0, 11, edge);
    for (let i = 0; i < isles.length; i++) {
      const isle = isles[i]!;
      const dx = x - isle.x;
      const dz = z - isle.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > isle.radius * 2.6) continue;
      const wide = isle.radius * (0.56 + 0.86 * rough(x / 15 + i * 9, z / 15, s + 7, 2));
      const t = d / wide;
      const shore = noise(x / 15 + i * 5, z / 15, s + 11);
      const steep = ease(0.62 - isle.steep, 0.8 - isle.steep, shore * 0.6) * (isle.steep > 0 ? 1 : 0); // prettier-ignore
      const gentle = t < 1 ? 1.2 + (isle.high - 1.2) * (1 - ease(0.25, 0.98, t)) : 1.2 - 10.5 * ease(1, 1.95, t); // prettier-ignore
      const table = t < 0.96 ? isle.high * (0.86 + 0.2 * noise(x / 8, z / 8, s + 13)) : -2.5 - 7.5 * ease(0.96, 1.8, t); // prettier-ignore
      let top = gentle + (table - gentle) * steep;
      if (isle.hill > 0 && t < 1) {
        const q = rough(x / 14 + 3, z / 14 + i, s + 17, 3);
        top += isle.hill * 13 * ease(0.47, 0.78, q) * (1 - ease(0.4, 0.85, t));
      }
      if (top > h) {
        h = top;
        wood[c] = i === 2 ? 0.6 : i === 0 ? 0.28 * ease(0.45, 0.62, noise(x / 11, z / 11, s + 19)) + 0.02 : i === 3 ? -1 : i === 6 ? -2 : 0; // prettier-ignore
      }
    }
    // Terraces with walls between them, here and there a ramp.
    if (h > 3) {
      const [high, q] = [4 + 2 * noise(x / 24, z / 24, s + 25), h - 3];
      const stepped =
        3 + (Math.floor(q / high) + ease(0.62, 0.86, q / high - Math.floor(q / high))) * high;
      h += (stepped - h) * 0.95 * ease(0.34, 0.5, noise(x / 10, z / 10, s + 26));
    }
    heights[c] = h + 1.3 * (noise(x / 4.5, z / 4.5, s + 23) - 0.5);
    if (c % 4000 === 3999) yield;
  }
  // The tower's crag is level, and the ground of its six stones lower and lower.
  const tower = columnAt(isles[1]!.x, isles[1]!.z);
  const [tx, tz] = [xOf(tower), zOf(tower)];
  for (const c of disc(tower, 11)) {
    const d = Math.sqrt((xOf(c) - tx) ** 2 + (zOf(c) - tz) ** 2);
    const flat = 1 - ease(4.6, 10.5, d);
    heights[c] = heights[c]! + (COURT - SEA - heights[c]!) * (d < 4.6 ? 1 : flat);
  }
  const stones: number[] = [];
  for (let k = 0; k < 6; k++) {
    let c = tower;
    for (let i = 0; i < STONES; i++) c += around(c)[(k + (i & 1)) % 6]!; // prettier-ignore
    stones.push(c);
    const h = COURT - SEA - [1, 0, 2, 1, 0, 2][k]!;
    for (const n of disc(c, 1)) heights[n] = h;
  }
  // A way down from its door, a step at a time.
  const gate = doorOf(tower);
  for (let i = 0, c = tower; i < 15; i++, c += around(c)[gate]!)
    if (i > WALL) for (const n of i > 5 ? disc(c, 1) : [c]) heights[n] = Math.max(heights[n]!, Math.min(5, 5 - (i - 5) * 0.8)); // prettier-ignore
  // Ruins where the shelf has the right depth, away from each other and from the tower.
  const ruins: number[] = [];
  for (const [n, deep] of RUINS.entries()) {
    let best = tower;
    let least = Infinity;
    for (let i = 0; i < 1600; i++) {
      const c = columnAt((hash(i, n, s + 31) - 0.5) * 128, (hash(i, n, s + 32) - 0.5) * 124);
      const from = Math.sqrt((xOf(c) - tx) ** 2 + (zOf(c) - tz) ** 2);
      let off = Math.abs(heights[c]! + deep) * 3 + Math.sqrt(xOf(c) ** 2 + zOf(c) ** 2) * 0.03;
      if (from < 15) off += 40;
      for (const r of ruins) {
        const d = Math.sqrt((xOf(c) - xOf(r)) ** 2 + (zOf(c) - zOf(r)) ** 2);
        if (d < 17) off += (17 - d) * 2;
      }
      for (const side of around(c)) off += Math.abs(heights[c + side * 3]! - heights[c]!) * 0.5;
      if (off < least) {
        least = off;
        best = c;
      }
    }
    ruins.push(best);
    for (const c of disc(best, 6)) {
      const d = Math.sqrt((xOf(c) - xOf(best)) ** 2 + (zOf(c) - zOf(best)) ** 2);
      heights[c] = heights[c]! + (-deep - heights[c]!) * (1 - ease(3.8, 6.4, d));
    }
    yield;
  }
  const tops = new Uint8Array(COLUMNS);
  for (let c = 0; c < COLUMNS; c++) tops[c] = Math.min(HIGH - 14, Math.max(3, Math.round(heights[c]! + SEA))); // prettier-ignore
  for (let c = 0; c < COLUMNS; c++) {
    if (!inside(c)) continue;
    let lowest = tops[c]!;
    for (const o of around(c)) lowest = Math.min(lowest, tops[c + o]!);
    cliff[c] = tops[c]! - lowest;
  }
  yield;
  for (let c = 0; c < COLUMNS; c++) {
    const top = tops[c]!;
    const x = xOf(c);
    const z = zOf(c);
    const o = cellOf(c, 0);
    const band = 13 + Math.floor(4 * noise(x / 19, z / 19, s + 41));
    const deep = 6 + Math.floor(5 * noise(x / 12, z / 12, s + 42));
    const anvil = Math.sqrt((x - isles[5]!.x) ** 2 + (z - isles[5]!.z) ** 2) < 15;
    // The two rocks stand out of the sea with their lower stone: its edge goes up and down.
    const seam =
      22 + Math.floor(5 * noise(x / 6, z / 6, s + 47) + 4 * noise(x / 2.2, z / 2.2, s + 48));
    const stack = Math.sqrt((x - isles[4]!.x) ** 2 + (z - isles[4]!.z) ** 2) < 14;
    for (let y = 0; y < top; y++) {
      let b: number = y < 3 ? B.bedrock : y < deep || (anvil && y < seam) ? B.blackstone : y < band || (stack && y < seam) ? B.slate : B.palestone; // prettier-ignore
      if (y >= 5 && y < 30 && b !== B.bedrock) {
        const vein = noise3(x / 2.3, y / 1.9, z / 2.3, s + 43);
        if (vein > (stack ? 0.7 : 0.8) && b !== B.blackstone) b = B.copperstone;
      }
      blocks[o + y] = b;
    }
    // The skin.
    const up = top - SEA;
    const bare = cliff[c]! >= 4;
    const patch = noise(x / 6.5, z / 6.5, s + 45);
    const depth = 2 + Math.floor(2 * noise(x / 5, z / 5, s + 46));
    const put = (b: number, n: number): void => {
      for (let i = 1; i <= n && top - i > 3; i++) blocks[o + top - i] = b;
    };
    if (up > 2 && !(bare && cliff[c]! > 5)) {
      put(B.soil, bare ? 1 : depth);
      blocks[o + top - 1] = B.turf;
      if (wood[c] === -2) put(patch > 0.6 ? B.turf : B.sand, 1);
    } else if (up > 2) {
      if (patch > 0.45) blocks[o + top - 1] = B.turf;
    } else if (up >= -1 && !bare)
      put(patch > 0.8 ? B.clay : patch > 0.7 ? B.shingle : B.sand, depth + 1);
    else if (up < -1 && !bare) {
      const clay = patch > 0.56;
      put(clay ? B.clay : patch < 0.24 ? B.shingle : B.sand, depth + (clay ? 1 : 0));
      if (clay)
        for (let i = 1; i < 4; i++)
          if (hash(c, i, s + 47) > 0.93) blocks[o + top - i] = B.amberstone;
      if (wood[c] === -1 && up > -7 && patch < 0.5) put(B.reef, 2);
    }
    if (c % 2500 === 2499) yield;
  }
  // The Garden: heads of coral stand up out of its sand.
  for (let i = 0; i < 90; i++) {
    const c = columnAt(isles[3]!.x + (hash(i, 1, s + 51) - 0.5) * 38, isles[3]!.z + (hash(i, 2, s + 51) - 0.5) * 38); // prettier-ignore
    const high = 1 + Math.floor(3.4 * hash(i, 3, s + 51));
    for (const n of disc(c, hash(i, 4, s + 51) > 0.6 ? 1 : 0))
      for (let y = 0; y < high && tops[n]! < SEA + 2; y++) blocks[cellOf(n, tops[n]!++)] = B.reef;
  }
  // Caves wind through the rock.
  for (let c = 0; c < COLUMNS; c++) {
    const top = tops[c]!;
    if (top < SEA + 5) continue;
    const x = xOf(c);
    const z = zOf(c);
    if ((x - tx) ** 2 + (z - tz) ** 2 < 170) continue;
    for (let y = 14; y < top; y++) {
      const a = noise3(x / 8, y / 3.6, z / 8, s + 61) - 0.5;
      if (a > 0.075 || a < -0.075) continue;
      const b = noise3(x / 8 + 40, y / 3.6, z / 8, s + 62) - 0.5;
      if (b < 0.1 && b > -0.1 && (y < top - 2 || cliff[c]! > 3)) blocks[cellOf(c, y)] = B.air;
    }
    if (c % 900 === 0) yield;
  }
  // What is left hanging on top of a cave comes down.
  for (let c = 0; c < COLUMNS; c++) {
    const o = cellOf(c, 0);
    let y = HIGH - 1;
    while (y > 0 && blocks[o + y] === B.air) y--;
    tops[c] = y + 1;
  }
  yield;

  for (const [n, c] of ruins.entries()) ruin(blocks, tops, c, SEA - RUINS[n]!, n, s);
  yield;
  for (const [n, c] of ruins.entries())
    drain(blocks, tops, c, SEA - RUINS[n]!, disc(tower, WALL + 2));
  yield;
  const door = doorOf(tower);
  for (const c of disc(tower, WALL)) {
    const o = cellOf(c, 0);
    for (let y = 3; y < HIGH; y++) blocks[o + y] = y < COURT ? (y === COURT - 1 ? B.tower : B.palestone) : B.air; // prettier-ignore
    tops[c] = COURT;
  }
  towerWalls(blocks, tower, door, 0);

  const free = new Uint8Array(COLUMNS).fill(1);
  for (const c of disc(tower, WALL + 1)) free[c] = 0;
  for (const c of stones) for (const n of disc(c, 1)) free[n] = 0;
  for (const r of ruins) for (const n of disc(r, 3)) free[n] = 0;
  const lay = (c: number, kind: number): void => {
    thing[c] = kind;
    thingAt[c] = tops[c]!;
    free[c] = 0;
  };
  const ground = tops.slice();
  for (const c of disc(tower, WALL)) ground[c] = HIGH;
  lay(tower, T.hearth);
  for (const c of stones) lay(c, T.tidestone);
  for (const r of ruins) lay(r, T.relic);
  const spawn = landing(tops, tower, blocks);
  for (const n of disc(spawn, 2)) free[n] = 0;
  for (let c = 0; c < COLUMNS; c++) {
    if (!free[c] || !inside(c)) continue;
    const top = tops[c]!;
    const up = top - SEA;
    const on = blocks[cellOf(c, top - 1)]!;
    const luck = hash(c, 5, s + 71);
    const x = xOf(c);
    const z = zOf(c);
    if (on === B.turf && up > 2) {
      const trees = Math.max(0, wood[c]!) * 0.42;
      if (
        luck < trees &&
        around(c).every(
          (o) => thing[c + o] !== T.pine && thing[c + o] !== T.oak && tops[c + o]! - top < 3,
        )
      ) {
        // prettier-ignore
        lay(c, up > 10 || hash(c, 6, s) > 0.55 + 0.3 * noise(x / 9, z / 9, s + 72) ? T.pine : T.oak);
        continue;
      }
      const meadow = noise(x / 5, z / 5, s + 73);
      if (luck > 0.988) lay(c, T.bush);
      else if (luck > 0.975 && meadow > 0.4) lay(c, T.flax);
      else if (luck > 0.968) lay(c, T.stones);
      else if (meadow > 0.66 && luck > 0.6) lay(c, T.flower);
      else if (luck > 0.5 + 0.35 * (1 - meadow)) lay(c, T.tuft);
    } else if (up >= 0 && up <= 3 && (on === B.sand || on === B.shingle)) {
      if (noise(x / 6, z / 6, s + 74) > 0.64 && luck < 0.45) lay(c, T.reed);
      else if (luck > 0.975) lay(c, T.shell);
      else if (luck > 0.962) lay(c, T.drift);
      else if (luck > 0.956) lay(c, T.amber);
    } else if (up < 0 && up > -10) {
      const beds = noise(x / 7, z / 7, s + 75);
      if (on === B.reef && luck > 0.45) lay(c, T.coral);
      else if (up < -3 && beds > 0.6 && luck > 0.62) lay(c, T.kelp);
      else if (luck > 0.984) lay(c, T.shell);
      else if (luck > 0.979 && up < -2) lay(c, T.amber);
      else if (luck > 0.965) lay(c, T.stones);
      else if (on === B.reef && luck > 0.3) lay(c, T.coral);
    }
    if (c % 6000 === 0) yield;
  }
  // Mushrooms glow on the floors of caves.
  for (let c = 0; c < COLUMNS; c++) {
    if (tops[c]! < SEA + 5 || thing[c] || hash(c, 8, s) < 0.8) continue;
    const o = cellOf(c, 0);
    for (let y = SEA + 1; y < tops[c]! - 3; y++)
      if (blocks[o + y] === B.air && blocks[o + y - 1] !== B.air && blocks[o + y + 1] === B.air) {
        thing[c] = T.mushroom;
        thingAt[c] = y;
        break;
      }
  }
  // Twelve letters in bottles, wherever a tide could have left them.
  let left = 12;
  for (let i = 0; i < 6000 && left > 0; i++) {
    const c = columnAt((hash(i, 9, s + 81) - 0.5) * 130, (hash(i, 10, s + 81) - 0.5) * 126);
    const up = tops[c]! - SEA;
    // The first six on the shore, the others where only the ebb leads.
    const well = left > 6 ? up >= 0 && up <= 3 : up < -1 && up > -7;
    if (!well || !free[c] || !inside(c)) continue;
    lay(c, T.bottle);
    left--;
  }
  return { seed, blocks, thing, thingAt, ground, tower, door, stones, ruins, spawn, isles: isles.map(({ name, x, z }) => ({ name, x, z })) }; // prettier-ignore
}

/** The door looks to the big island in the middle. */
function doorOf(tower: number): number {
  const [x, z] = [xOf(tower), zOf(tower)];
  let best = 0;
  let least = Infinity;
  for (let k = 0; k < 6; k++) {
    let c = tower;
    for (let i = 0; i < WALL; i++) c += around(c)[k]!;
    const d = xOf(c) ** 2 + zOf(c) ** 2;
    if (d < least && x * x + z * z >= 0) {
      least = d;
      best = k;
    }
  }
  return best;
}
/** A beach of the big island that looks to the tower. */
function landing(tops: Uint8Array, tower: number, blocks: Uint8Array): number {
  const [tx, tz] = [xOf(tower), zOf(tower)];
  let best = tower;
  let least = Infinity;
  for (let c = 0; c < COLUMNS; c++) {
    const up = tops[c]! - SEA;
    if (up < 2 || up > 3 || blocks[cellOf(c, tops[c]! - 1)] === B.air) continue;
    const [x, z] = [xOf(c), zOf(c)];
    if (x * x + z * z > 38 * 38) continue;
    let d = Math.sqrt((x - tx) ** 2 + (z - tz) ** 2);
    for (const o of around(c)) d += Math.abs(tops[c + o]! - tops[c]!) * 3;
    if (blocks[cellOf(c, tops[c]! - 1)] !== B.sand) d += 6;
    if (d < least) {
      least = d;
      best = c;
    }
  }
  return best;
}
/** A house that the sea has: a floor, some of its walls, a doorway, pillars around it. */
function ruin(
  blocks: Uint8Array,
  tops: Uint8Array,
  middle: number,
  floor: number,
  n: number,
  s: number,
): void {
  for (const c of disc(middle, 4)) {
    const o = cellOf(c, 0);
    for (let y = 3; y < HIGH - 1; y++) {
      if (y >= floor) blocks[o + y] = B.air;
      else if (y > floor - 4 && blocks[o + y] === B.air) blocks[o + y] = B.sand;
    }
    tops[c] = floor;
  }
  for (const c of disc(middle, 3))
    if (hash(c, 1, s) > 0.22) blocks[cellOf(c, floor - 1)] = B.oldtile;
  const gap = Math.floor(hash(n, 2, s) * 18);
  // Walls of old tile on a foot of pale stone, highest beside the door, which keeps its lintel.
  const tall = 5 + (n % 3);
  for (const [i, c] of ring(middle, 3).entries()) {
    const away = Math.min((i - gap + 18) % 18, (gap - i + 18) % 18);
    if (away <= 1) {
      for (const y of [floor + tall, floor + tall + 1]) blocks[cellOf(c, y)] = B.palestone;
      tops[c] = floor + tall + 2;
      continue;
    }
    const worn = noise(i / 2.6, n * 3.1, s + 91);
    const high = away === 2 ? tall + 1 : Math.max(1, Math.round(tall * (1 - away / 11) * (0.45 + worn))); // prettier-ignore
    for (let y = 0; y < high; y++) {
      // A window here and there.
      if (y >= 2 && y < 4 && high > 5 && away === 4) continue;
      blocks[cellOf(c, floor + y)] = y < 1 ? B.palestone : B.oldtile;
    }
    tops[c] = floor + high;
  }
  // Pillars around it, some still joined by a beam.
  const outer = ring(middle, 5);
  let last = -1;
  for (const [i, c] of outer.entries()) {
    if (i % 5 !== n % 5 || !inside(c)) continue;
    const joined = hash(i, n, s + 93) > 0.45;
    const high = joined ? 6 : 2 + Math.floor(3 * hash(i, n, s + 92));
    for (let y = tops[c]!; y < floor + high; y++) blocks[cellOf(c, y)] = B.oldtile;
    tops[c] = Math.max(tops[c]!, floor + high);
    if (joined && last >= 0 && i - last === 5)
      for (let k = last; k <= i; k++) {
        const over = outer[k]!;
        if (!inside(over)) continue;
        blocks[cellOf(over, floor + 6)] = B.palestone;
        tops[over] = Math.max(tops[over]!, floor + 7);
      }
    last = joined ? i : -1;
  }
}

/** Lets the ebb out of a ruin: the way to the edge of the world that asks for the least digging is dug. */
function drain(
  blocks: Uint8Array,
  tops: Uint8Array,
  from: number,
  floor: number,
  spare: readonly number[],
): void {
  const cost = new Uint16Array(COLUMNS).fill(65535);
  const back = new Int32Array(COLUMNS).fill(-1);
  const kept = new Set(spare);
  // Those of the same cost wait together.
  let now = [from];
  let next: number[] = [];
  cost[from] = 0;
  let end = -1;
  while (now.length > 0 && end < 0) {
    for (let i = 0; i < now.length; i++) {
      const c = now[i]!;
      if (!inside(c)) {
        end = c;
        break;
      }
      for (const o of around(c)) {
        const n = c + o;
        if (cost[n]! <= cost[c]! || kept.has(n)) continue;
        const solid = blocks[cellOf(n, floor)] === B.air ? 0 : 1;
        if (cost[n]! <= cost[c]! + solid) continue;
        cost[n] = cost[c]! + solid;
        back[n] = c;
        (solid ? next : now).push(n);
      }
    }
    [now, next] = [next, []];
  }
  for (let c = end; c >= 0; c = back[c]!) {
    if (blocks[cellOf(c, floor)] === B.air) continue;
    for (let y = floor; y < HIGH; y++) blocks[cellOf(c, y)] = B.air;
    tops[c] = floor;
  }
}

/** How high the tower's wall stands after a stage: broken, then whole, then all the way up. */
const RISEN = [3, 6, 12, 14, 18, 20, 20, 20, 20] as const;
/** Writes the tower as it is after `stage` chapters; `each` hears of every cell. Only ever adds. */
export function towerWalls(
  blocks: Uint8Array,
  tower: number,
  door: number,
  stage: number,
  each?: (cell: number, was: number) => void,
): void {
  const put = (c: number, y: number, b: number): void => {
    const cell = cellOf(c, y);
    const was = blocks[cell]!;
    if (was === b) return;
    blocks[cell] = b;
    each?.(cell, was);
  };
  const high = RISEN[stage]!;
  const wall = ring(tower, WALL);
  // `ring` starts at the corner of side 4; the door's corner is where side `door` points.
  const at = ((door + 2) % 6) * WALL;
  for (const [i, c] of wall.entries()) {
    const away = Math.min((i - at + 18) % 18, (at - i + 18) % 18);
    // Broken and uneven at first, with a breach at the back.
    const broken = stage > 0 ? high : away >= 8 ? 0 : Math.max(1, Math.round(high * (0.4 + 1.5 * hash(i, 7, 5)))); // prettier-ignore
    for (let y = 0; y < broken; y++) {
      if (away === 0 && y < 5) continue;
      // Windows, too high for any tide.
      if (y >= 14 && y < 17 && i % 3 === 0) continue;
      const red = stage > 2 && (y === 7 || y === 8 || y === 12 || y === 13);
      put(c, COURT + y, red ? B.redtower : stage > 6 && y > 1 ? B.whitetower : B.tower);
    }
  }
  if (stage < 2) return;
  // Stairs wind up along the wall: a turn is twelve steps.
  const stairs = ring(tower, 2);
  const steps = Math.min(high - 1, 17);
  for (let i = 0; i < steps; i++) {
    const c = stairs[(i + ((door + 2) % 6) * 2 + 1) % 12]!;
    put(c, COURT + i, B.tower);
  }
  if (stage < 4) return;
  // The bell's floor, open where the stairs arrive.
  for (const c of disc(tower, 1)) put(c, COURT + 16, B.tower);
  for (let i = 0; i < 6; i++) put(stairs[(steps + ((door + 2) % 6) * 2 + 1 + i) % 12]!, COURT + 16, B.tower); // prettier-ignore
}
/** The six-sided number of a cell's column from the west and its row, for tests. */
export const placeOf = (c: number): [number, number] => [c % WIDE, Math.floor(c / WIDE) % DEEP];
