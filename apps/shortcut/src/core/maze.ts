/**
 * The garden as the rules know it: cells of grass with hedges between them. It is written as a drawing, two characters a cell, so that a
 * maze can be read and changed by hand:
 *
 *     . long grass   , short from the start   # bed or statue: nobody goes there   ~ pond: the heron wades, others go around
 *     @ start   2 start of the second mower   S shed   G where one has to go to   * flowers that belong to a picture
 *     o croquet ball   w sprinkler   H hedgehog   f fox   h heron   b boar   g goose   m mole   D head of the dragon
 *
 * Between two cells: a space is open, `-` and `|` are thin hedges (a boar breaks them), `#` is a wall, `=` are stairs, and
 * `v ^ < >` a step that one can only ride down.
 */
export const DX = [1, 0, -1, 0] as const;
export const DY = [0, 1, 0, -1] as const;
/** East, south, west, north. */
export type Dir = 0 | 1 | 2 | 3;
export const back = (d: number): Dir => ((d + 2) & 3) as Dir;

export const Ground = { none: 0, grass: 1, pond: 2 } as const;
export type HunterKind = "fox" | "heron" | "boar" | "goose" | "mole";
export const HUNTER_LETTERS: Readonly<Record<string, HunterKind>> = {
  f: "fox",
  h: "heron",
  b: "boar",
  g: "goose",
  m: "mole",
};
export const Edge = { open: 0, hedge: 1, wall: 2, stairs: 3, drop: 4 } as const;

export interface Maze {
  readonly w: number;
  readonly h: number;
  /** Per cell, of `Ground`. */
  readonly ground: Uint8Array;
  /** Per cell: grass that is short when the night begins. */
  readonly short: Uint8Array;
  /** Per cell, four bits: where one can go on from here. */
  readonly open: Uint8Array;
  /** Per cell and direction, of `Edge`. */
  readonly edge: Uint8Array;
  readonly flowers: Uint8Array;
  readonly starts: number[];
  readonly sheds: number[];
  readonly gates: number[];
  readonly balls: number[];
  readonly sprinklers: number[];
  readonly hunters: { kind: HunterKind; cell: number }[];
  hedgehog: number;
  dragon: number;
}

const list = (): number[] => [];
export function emptyMaze(w: number, h: number): Maze {
  const n = w * h;
  return {
    w,
    h,
    ground: new Uint8Array(n).fill(Ground.grass),
    short: new Uint8Array(n),
    open: new Uint8Array(n),
    edge: new Uint8Array(n * 4).fill(Edge.hedge),
    flowers: new Uint8Array(n),
    starts: list(),
    sheds: list(),
    gates: list(),
    balls: list(),
    sprinklers: list(),
    hunters: [],
    hedgehog: -1,
    dragon: -1,
  };
}
/** The cell beside `cell`, -1 outside. */
export function beside(maze: Pick<Maze, "w" | "h">, cell: number, d: number): number {
  const x = (cell % maze.w) + DX[d]!;
  const y = Math.floor(cell / maze.w) + DY[d]!;
  return x < 0 || y < 0 || x >= maze.w || y >= maze.h ? -1 : y * maze.w + x;
}
/** What stands between two cells, on both sides of it. */
export function setEdge(maze: Maze, cell: number, d: number, kind: number, down = true): void {
  const other = beside(maze, cell, d);
  maze.edge[cell * 4 + d] = kind;
  if (other >= 0) maze.edge[other * 4 + back(d)] = kind;
  const real =
    other >= 0 && maze.ground[cell] !== Ground.none && maze.ground[other] !== Ground.none;
  const way = (c: number, dir: number, yes: boolean): void => {
    if (yes) maze.open[c] = maze.open[c]! | (1 << dir);
    else maze.open[c] = maze.open[c]! & ~(1 << dir);
  };
  const free = real && kind !== Edge.hedge && kind !== Edge.wall;
  way(cell, d, free && (kind !== Edge.drop || down));
  if (other >= 0) way(other, back(d), free && (kind !== Edge.drop || !down));
}

const MIRRORED: Readonly<Record<string, string>> = { "<": ">", ">": "<" };
/** What the mirror does not double: there is one of each. */
const ONCE = "@2GSHDfhbgmow";
/** The right half out of the left one. The last character of each row is the middle and stays single. */
export function mirrored(half: string): string {
  const rows = half.replaceAll(/^\n+|\s+$/g, "").split("\n");
  const wide = Math.max(...rows.map((r) => r.length));
  return rows
    .map((row) => {
      const r = row.padEnd(wide);
      const other = r.slice(0, -1).split("").toReversed().map((c) => MIRRORED[c] ?? (ONCE.includes(c) ? "." : c)); // prettier-ignore
      return r + other.join("");
    })
    .join("\n");
}

export function parseMaze(text: string): Maze {
  const rows = text.replaceAll(/^\n+|\s+$/g, "").split("\n");
  const wide = Math.max(...rows.map((r) => r.length));
  const at = (x: number, y: number): string => rows[y]?.[x] ?? " ";
  const [w, h] = [(wide - 1) >> 1, (rows.length - 1) >> 1];
  if (wide % 2 === 0 || rows.length % 2 === 0)
    throw new Error(`a maze of ${wide} x ${rows.length}`);
  const maze = emptyMaze(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = at(x * 2 + 1, y * 2 + 1);
      const cell = y * w + x;
      if (c === "#") maze.ground[cell] = Ground.none;
      else if (c === "~") maze.ground[cell] = Ground.pond;
      else if (c === "*") maze.flowers[cell] = 1;
      else if (c === "@") maze.starts.unshift(cell);
      else if (c === "2") maze.starts.push(cell);
      else if (c === "S") maze.sheds.push(cell);
      else if (c === "G") maze.gates.push(cell);
      else if (c === "o") maze.balls.push(cell);
      else if (c === "w") maze.sprinklers.push(cell);
      else if (c === "H") maze.hedgehog = cell;
      else if (c === "D") maze.dragon = cell;
      else if (HUNTER_LETTERS[c]) maze.hunters.push({ kind: HUNTER_LETTERS[c], cell });
      else if (c !== "." && c !== "," && c !== " ") throw new Error(`"${c}" in a maze`);
      if (",@2SGH".includes(c)) maze.short[cell] = 1;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (const d of [0, 1] as const) {
        const cell = y * w + x;
        const other = beside(maze, cell, d);
        const c = other < 0 ? "#" : at(x * 2 + 1 + DX[d], y * 2 + 1 + DY[d]);
        const bad = other < 0 || maze.ground[cell] === Ground.none || maze.ground[other] === Ground.none; // prettier-ignore
        if (c === "-" || c === "|" || c === "+") setEdge(maze, cell, d, Edge.hedge);
        else if (c === "#" || bad) setEdge(maze, cell, d, Edge.wall);
        else if (c === "=") setEdge(maze, cell, d, Edge.stairs);
        else if (c === ">" || c === "v") setEdge(maze, cell, d, Edge.drop, true);
        else if (c === "<" || c === "^") setEdge(maze, cell, d, Edge.drop, false);
        else setEdge(maze, cell, d, Edge.open);
      }
  for (const y of [-1, h])
    for (let x = 0; x < w; x++) maze.edge[(y < 0 ? x : (h - 1) * w + x) * 4 + (y < 0 ? 3 : 1)] = Edge.wall; // prettier-ignore
  for (let y = 0; y < h; y++) {
    maze.edge[y * w * 4 + 2] = Edge.wall;
    maze.edge[(y * w + w - 1) * 4] = Edge.wall;
  }
  if (maze.starts.length === 0) maze.starts.push(maze.ground.indexOf(Ground.grass));
  return maze;
}
/** Can a mower stand here? */
export const isLawn = (maze: Maze, cell: number): boolean => maze.ground[cell] === Ground.grass;

/** Steps from everywhere to `to`, -1 where there is no way. `wade`: over ponds, too. */
export function distances(
  maze: Maze,
  to: number,
  out: Int16Array,
  queue: Int16Array,
  wade = false,
): void {
  // prettier-ignore
  out.fill(-1);
  out[to] = 0;
  queue[0] = to;
  let [head, tail] = [0, 1];
  while (head < tail) {
    const c = queue[head++]!;
    for (let d = 0; d < 4; d++) {
      const n = beside(maze, c, d);
      // The other way round: from there one must be able to come here.
      if (n < 0 || out[n]! >= 0 || !(maze.open[n]! & (1 << back(d)))) continue;
      if (!isLawn(maze, n) && !(wade && maze.ground[n] === Ground.pond)) continue;
      out[n] = out[c]! + 1;
      queue[tail++] = n;
    }
  }
}
/** What is wrong with a maze, empty when nothing is: every blade can be reached from the start and left again. */
export function troubles(maze: Maze): string[] {
  const wrong: string[] = [];
  const n = maze.w * maze.h;
  const [to, queue] = [new Int16Array(n), new Int16Array(n)];
  const start = maze.starts[0]!;
  const name = (c: number): string => `${c % maze.w},${Math.floor(c / maze.w)}`;
  distances(maze, start, to, queue);
  // The other direction, by a flood along the ways.
  const from = new Uint8Array(n);
  from[start] = 1;
  const wait = [start];
  for (let c; (c = wait.pop()) !== undefined;)
    for (let d = 0; d < 4; d++) {
      const o = beside(maze, c, d);
      if (o < 0 || from[o] || !(maze.open[c]! & (1 << d)) || !isLawn(maze, o)) continue;
      from[o] = 1;
      wait.push(o);
    }
  for (let c = 0; c < n; c++) {
    if (!isLawn(maze, c)) continue;
    if (!from[c]) wrong.push(`no way to ${name(c)}`);
    else if (to[c]! < 0) wrong.push(`no way back from ${name(c)}`);
    let ways = 0;
    for (let d = 0; d < 4; d++) {
      const o = beside(maze, c, d);
      if (o >= 0 && isLawn(maze, o) && (maze.open[c]! & (1 << d) || maze.open[o]! & (1 << back(d)))) ways++; // prettier-ignore
    }
    if (ways < 2) wrong.push(`dead end at ${name(c)}`);
  }
  return wrong;
}
/** As a drawing, for people who look for a mistake. */
export function drawMaze(maze: Maze): string {
  const rows: string[] = [];
  const sign = [" ", "-", "#", "=", "v"];
  for (let y = 0; y < maze.h; y++) {
    let [a, b] = ["#", "#"];
    for (let x = 0; x < maze.w; x++) {
      const c = y * maze.w + x;
      const g = maze.ground[c];
      a += g === Ground.none ? "#" : g === Ground.pond ? "~" : maze.short[c] ? "," : ".";
      const e = maze.edge[c * 4]!;
      a += e === Edge.hedge ? "|" : e === Edge.drop ? (maze.open[c]! & 1 ? ">" : "<") : sign[e]!;
      const f = maze.edge[c * 4 + 1]!;
      b += `${f === Edge.drop && !(maze.open[c]! & 2) ? "^" : sign[f]!}+`;
    }
    rows.push(a, b);
  }
  return ["#".repeat(maze.w * 2 + 1), ...rows].join("\n");
}
