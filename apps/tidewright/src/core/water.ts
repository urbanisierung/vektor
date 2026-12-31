/**
 * Where the water is. The sea is one body with one height: it comes into every open cell that it can reach, and runs out of each that it can
 * leave. What is cut off from it is a pool: that has an amount per cell, runs downhill, and waits for a pump.
 */
import { TIGHT } from "./blocks";
import { aroundCell, CELLS, cellOf, HIGH } from "./grid";

/** Amount of a full cell. */
export const FULL_CELL = 100;
/** Steps between two rings of a front that runs into dry rooms, and of water that runs downhill. */
const FRONT = 9;
const RUN = 5;
/** Cells after which a body counts as the sea. */
const OCEAN = 7000;

export class Water {
  /** The sea is in this cell. */
  readonly sea = new Uint8Array(CELLS);
  /** 0..100, water of a pool. */
  readonly pool = new Uint8Array(CELLS);
  /** The sea has just come in: how full it is already, 1..100; 0: as high as the sea. */
  private readonly fresh = new Uint8Array(CELLS);
  private rising: number[] = [];
  private front: number[] = [];
  private active: number[] = [];
  private spare: number[] = [];
  private readonly isActive = new Uint8Array(CELLS);
  private readonly seen = new Uint16Array(CELLS);
  private stamp = 0;
  private readonly queue = new Int32Array(CELLS);
  /** Height of the sea in layers from the ground up, and the topmost layer that it covers in part. */
  level = 0;
  private top = -1;
  private tick = 0;
  /** Hears of every cell that gets wet or dry. */
  changed: (cell: number) => void = () => {};
  /** The sea has broken into a dry cell. */
  broke: (cell: number) => void = () => {};

  constructor(private readonly blocks: Uint8Array) {}

  private open(cell: number): boolean {
    return TIGHT[this.blocks[cell]!] === 0;
  }
  /** Share of a cell that is under water. */
  at(cell: number): number {
    if (this.sea[cell]) {
      const share = Math.min(1, this.level - (cell % HIGH));
      const fresh = this.fresh[cell]!;
      return share <= 0 ? 0 : fresh ? (share * fresh) / 100 : share;
    }
    return this.pool[cell]! / FULL_CELL;
  }
  isWet(cell: number): boolean {
    return this.sea[cell] !== 0 || this.pool[cell] !== 0;
  }
  /** Height in layers up to which it is wet from the cell at `layer` upwards; `layer` itself when that is dry. */
  surface(column: number, layer: number): number {
    const o = cellOf(column, 0);
    let y = layer;
    while (y < HIGH) {
      const share = this.at(o + y);
      if (share < 0.999) return y + share;
      y++;
    }
    return y;
  }

  /** The sea as it lies at this height, at once: at the beginning and after loading. Pools stay. */
  settle(level: number): void {
    const { sea, queue } = this;
    sea.fill(0);
    this.fresh.fill(0);
    this.rising.length = this.front.length = 0;
    this.level = level;
    this.top = Math.ceil(level) - 1;
    let [head, tail] = [0, 0];
    const visit = (cell: number): void => {
      if (sea[cell] || !this.open(cell)) return;
      sea[cell] = 1;
      this.pool[cell] = 0;
      queue[tail++] = cell;
    };
    visit(cellOf(0, this.top));
    while (head < tail) {
      const cell = queue[head++]!;
      const y = cell % HIGH;
      if (y < this.top) visit(cell + 1);
      if (y > 0) visit(cell - 1);
      this.sides(cell, visit);
    }
  }
  private sides(cell: number, visit: (cell: number) => void): void {
    const by = aroundCell(Math.floor(cell / HIGH));
    for (let k = 0; k < 6; k++) {
      const n = cell + by[k]!;
      if (n >= 0 && n < CELLS) visit(n);
    }
  }

  private flood(cell: number, quiet = false): void {
    if (this.sea[cell] || !this.open(cell)) return;
    const had = this.pool[cell]!;
    this.sea[cell] = 1;
    this.pool[cell] = 0;
    if (!quiet && had < FULL_CELL) {
      this.fresh[cell] = Math.max(1, had);
      this.rising.push(cell);
      this.broke(cell);
    }
    this.front.push(cell);
    this.changed(cell);
  }
  private dry(cell: number): void {
    this.sea[cell] = 0;
    this.fresh[cell] = 0;
    this.changed(cell);
  }

  /** Moves the sea's surface. Whole layers that come or go are worked out at once, the front then runs step by step. */
  move(level: number): void {
    this.level = level;
    const top = Math.ceil(level) - 1;
    while (this.top < top) {
      const y = ++this.top;
      const { sea } = this;
      for (let cell = y; cell < CELLS; cell += HIGH)
        if (sea[cell - 1] && !sea[cell] && !this.fresh[cell - 1]) this.flood(cell, this.pool[cell] === 0); // prettier-ignore
    }
    if (this.top > top) {
      const from = this.top;
      this.top = top;
      for (let y = from; y > top; y--)
        for (let cell = y; cell < CELLS; cell += HIGH) if (this.sea[cell]) this.dry(cell);
      this.separate();
    }
  }
  /** After the ebb has left a layer: what lies below and has no way to the sea stays behind as a pool. */
  private separate(): void {
    const { sea, seen, queue, top } = this;
    const mark = ++this.stamp;
    let [head, tail] = [0, 0];
    const visit = (cell: number): void => {
      if (sea[cell] && seen[cell] !== mark) {
        seen[cell] = mark;
        queue[tail++] = cell;
      }
    };
    visit(cellOf(0, top));
    while (head < tail) this.sides(queue[head++]!, visit);
    for (let cell = top; cell < CELLS; cell += HIGH)
      if (sea[cell] && seen[cell] !== mark) this.cut(cell, mark, CELLS);
  }
  /**
   * Looks from a cell for the way to what is marked. Finds none: all that it has seen becomes a pool. After `limit` cells it is the sea.
   */
  private cut(from: number, mark: number, limit: number): void {
    const { sea, seen, queue } = this;
    const own = ++this.stamp;
    let [head, tail] = [0, 0];
    let found = false;
    const visit = (cell: number): void => {
      if (!sea[cell]) return;
      if (seen[cell] === mark) found = true;
      else if (seen[cell] !== own) {
        seen[cell] = own;
        queue[tail++] = cell;
      }
    };
    visit(from);
    while (head < tail) {
      if (found || tail >= limit) break;
      const cell = queue[head++]!;
      const y = cell % HIGH;
      if (y > 0) visit(cell - 1);
      if (y < this.top) visit(cell + 1);
      this.sides(cell, visit);
    }
    if (found || tail >= limit) {
      for (let i = 0; i < tail; i++) seen[queue[i]!] = mark;
      return;
    }
    for (let i = 0; i < tail; i++) {
      const cell = queue[i]!;
      const amount = Math.round(this.at(cell) * FULL_CELL);
      sea[cell] = 0;
      this.fresh[cell] = 0;
      this.pool[cell] = amount;
      this.wake(cell);
      this.changed(cell);
    }
  }

  private wake(cell: number): void {
    if (!this.isActive[cell] && this.pool[cell]) {
      this.isActive[cell] = 1;
      this.active.push(cell);
    }
  }
  private wakeAround(cell: number): void {
    const y = cell % HIGH;
    if (y + 1 < HIGH) this.wake(cell + 1);
    if (y > 0) this.wake(cell - 1);
    this.sides(cell, (n) => this.wake(n));
  }

  /** A block was put into a cell or taken out of it. */
  edited(cell: number): void {
    const y = cell % HIGH;
    if (!this.open(cell)) {
      const was = this.sea[cell] !== 0;
      if (this.isWet(cell)) {
        this.sea[cell] = this.pool[cell] = this.fresh[cell] = 0;
        this.changed(cell);
      }
      if (!was) return;
      const mark = ++this.stamp;
      const look = (n: number): void => {
        if (this.sea[n] && this.seen[n] !== mark) this.cut(n, mark, OCEAN);
      };
      this.sides(cell, look);
      if (y > 0) look(cell - 1);
      look(cell + 1);
      return;
    }
    if (this.isWet(cell)) return;
    if (y < this.level) {
      let beside = this.sea[cell + 1] !== 0 || (y > 0 && this.sea[cell - 1] !== 0);
      this.sides(cell, (n) => (beside ||= this.sea[n] !== 0));
      if (beside) return this.flood(cell);
    }
    this.wakeAround(cell);
  }

  /** Once per step of the game. */
  step(): void {
    this.tick++;
    if (this.tick % FRONT === 0 && this.front.length > 0) this.advance();
    if (this.tick % 6 === 0 && this.rising.length > 0) this.fill();
    if (this.tick % RUN === 0 && this.active.length > 0) this.run();
  }
  private advance(): void {
    const now = this.front;
    this.front = [];
    for (let i = 0; i < now.length; i++) {
      const cell = now[i]!;
      if (!this.sea[cell]) continue;
      // Down it falls at once.
      for (let c = cell - 1; c % HIGH < HIGH - 1 && !this.sea[c] && this.open(c); c--)
        this.flood(c);
      if ((cell % HIGH) + 1 < this.level) this.flood(cell + 1);
      this.sides(cell, (n) => this.flood(n));
    }
  }
  private fill(): void {
    let n = 0;
    for (const cell of this.rising) {
      const had = this.fresh[cell]!;
      if (!this.sea[cell] || !had) continue;
      const y = cell % HIGH;
      // From the bottom up.
      const waits = y > 0 && this.sea[cell - 1] !== 0 && this.fresh[cell - 1] !== 0;
      this.fresh[cell] = waits ? had : had + 16 >= 100 ? 0 : had + 16;
      if (this.fresh[cell]) this.rising[n++] = cell;
      this.changed(cell);
    }
    this.rising.length = n;
  }
  private run(): void {
    const { pool, sea, isActive } = this;
    const now = this.active;
    this.active = this.spare;
    this.spare = now;
    this.active.length = 0;
    const turn = this.tick % 6;
    for (let i = 0; i < now.length; i++) {
      const cell = now[i]!;
      isActive[cell] = 0;
      let a = pool[cell]!;
      if (!a) continue;
      if (i >= 5000) {
        this.wake(cell);
        continue;
      }
      const was = a;
      const y = cell % HIGH;
      const below = cell - 1;
      const falls = y > 0 && this.open(below);
      if (falls) {
        if (sea[below]) a = 0;
        else {
          const flow = Math.min(a, FULL_CELL - pool[below]!);
          if (flow > 0) {
            a -= flow;
            pool[below]! += flow;
            this.wake(below);
            this.changed(below);
          }
        }
      }
      const by = aroundCell(Math.floor(cell / HIGH));
      let level = true;
      for (let j = 0; j < 6 && a > 0; j++) {
        const n = cell + by[(j + turn) % 6]!;
        if (n < 0 || n >= CELLS || !this.open(n)) continue;
        if (sea[n]) {
          a = 0;
          break;
        }
        const diff = a - pool[n]!;
        if (diff < 2) continue;
        level = false;
        const flow = Math.max(1, diff >> 2);
        a -= flow;
        pool[n]! += flow;
        this.wake(n);
        this.changed(n);
      }
      // The last drops dry up.
      if (a <= 2 && level && !(falls && pool[below]! > 0)) a = 0;
      if (a === was) continue;
      pool[cell] = a;
      this.changed(cell);
      this.wake(cell);
      this.wakeAround(cell);
    }
    now.length = 0;
  }

  /** Takes up to `amount` out of the pool beside a cell, from its surface, never below `least`. Returns what it got. */
  lift(cell: number, amount: number, least = 0): number {
    const { pool, seen, queue } = this;
    const own = ++this.stamp;
    let [head, tail] = [0, 0];
    let highest = -1;
    const visit = (n: number): void => {
      if (!pool[n] || seen[n] === own || tail > 1500) return;
      seen[n] = own;
      queue[tail++] = n;
      highest = Math.max(highest, n % HIGH);
    };
    // Its pipe hangs a layer down.
    this.sides(cell, (n) => {
      visit(n);
      if (n % HIGH > 0) visit(n - 1);
    });
    if (cell % HIGH > 0) visit(cell - 1);
    while (head < tail) {
      const n = queue[head++]!;
      const y = n % HIGH;
      visit(n + 1);
      if (y > 0) visit(n - 1);
      this.sides(n, visit);
    }
    let got = 0;
    while (got < amount && highest >= least) {
      let any = false;
      for (let i = 0; i < tail && got < amount; i++) {
        const n = queue[i]!;
        if (n % HIGH !== highest || !pool[n]) continue;
        any = true;
        const take = Math.min(pool[n]!, 10, amount - got);
        pool[n]! -= take;
        got += take;
        this.wake(n);
        this.changed(n);
      }
      if (!any) highest--;
    }
    return got;
  }
  /** The sun takes a little out of a puddle. */
  sip(cell: number, n: number): void {
    this.pool[cell] = Math.max(0, this.pool[cell]! - n);
    this.wakeAround(cell);
    this.changed(cell);
  }
  /** Pools out of a save, on top of the sea as it lies. */
  pour(pools: Iterable<[number, number]>): void {
    for (const [cell, n] of pools)
      if (cell < CELLS && n <= FULL_CELL && !this.sea[cell] && this.open(cell)) {
        this.pool[cell] = n;
        this.wake(cell);
      }
  }
  /** Cells of pools with their amounts, for the save. */
  pools(): [number, number][] {
    const out: [number, number][] = [];
    for (let i = 0; i < CELLS; i++) if (this.pool[i]) out.push([i, this.pool[i]!]);
    return out;
  }
  /** Nothing runs any more. */
  get calm(): boolean {
    return this.front.length + this.rising.length + this.active.length === 0;
  }
}
