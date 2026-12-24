/** Which chunk to make next. Stale: its own version has changed. Frayed: something around it has. */

/** Seconds before a frayed chunk is made again. */
const REST = 0.5;

export function createQueue(side: number) {
  const n = side * side;
  /** The version each chunk was made from, 0 never. */
  const made = new Uint32Array(n);
  /** Those of the 3 by 3 around it, then. */
  const seen = new Uint32Array(n * 9);
  const when = new Float64Array(n);
  const busy = new Uint8Array(n);
  /** Whether its last order had buildings, and whether one of them has come further since. */
  const built = new Uint8Array(n);
  const grown = new Uint8Array(n);

  // A new house on an empty map must not remake the eight around it.
  const frayed = (id: number, versions: Uint32Array): boolean => {
    if (grown[id]) return true;
    const column = id % side;
    const row = (id - column) / side;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const [c, r] = [column + i, row + j];
        if ((!i && !j) || c < 0 || r < 0 || c >= side || r >= side) continue;
        const other = r * side + c;
        if (versions[other] !== seen[id * 9 + j * 3 + i + 4] && (built[id] || built[other]))
          return true;
      }
    return false;
  };
  return {
    busy,
    built,
    grown,
    /** Nearest to `x`, `z` (in chunks from the corner), stale ones before frayed ones; -1 nothing to do. */
    next(versions: Uint32Array, x: number, z: number, now: number): number {
      let best = -1;
      let least = Infinity;
      let stale = false;
      for (let id = 0; id < n; id++) {
        if (busy[id]) continue;
        const old = versions[id] !== made[id];
        if (stale && !old) continue;
        const column = id % side;
        const dx = column + 0.5 - x;
        const dz = (id - column) / side + 0.5 - z;
        const far = dx * dx + dz * dz;
        if (old === stale && far >= least) continue;
        if (!old && (now - when[id]! < REST || !frayed(id, versions))) continue;
        best = id;
        least = far;
        stale = old;
      }
      return best;
    },
    /** It is under way from now on, made of what there is now. */
    order(id: number, versions: Uint32Array, now: number): void {
      const column = id % side;
      const row = (id - column) / side;
      made[id] = versions[id]!;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const [c, r] = [column + i, row + j];
          if (c >= 0 && r >= 0 && c < side && r < side)
            seen[id * 9 + j * 3 + i + 4] = versions[r * side + c]!;
        }
      when[id] = now;
      busy[id] = 1;
      grown[id] = 0;
    },
  };
}
