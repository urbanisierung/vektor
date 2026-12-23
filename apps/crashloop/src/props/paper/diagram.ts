/** "a -> b -> c" lines as boxes in columns and the arrows between them. */
export interface Node {
  name: string;
  column: number;
  row: number;
}
export interface Diagram {
  nodes: Node[];
  edges: [number, number][];
}

export function diagram(chains: readonly string[]): Diagram {
  const names: string[] = [];
  const edges: [number, number][] = [];
  const of = (name: string) => {
    const found = names.indexOf(name);
    return found >= 0 ? found : names.push(name) - 1;
  };
  for (const chain of chains) {
    const parts = chain
      .split(/->|→/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map(of);
    for (let i = 1; i < parts.length; i++) edges.push([parts[i - 1]!, parts[i]!]);
  }
  // Longest path from a start, but an arrow that closes a circle pushes nothing.
  const after = names.map(() => new Set<number>());
  const reaches = (from: number, to: number): boolean =>
    from === to || [...after[from]!].some((next) => reaches(next, to));
  for (const [a, b] of edges) if (!reaches(b, a)) after[a]!.add(b);
  const column = names.map(() => 0);
  for (let pass = 0; pass < names.length; pass++)
    after.forEach((next, a) => {
      for (const b of next) column[b] = Math.max(column[b]!, column[a]! + 1);
    });
  const used: number[] = [];
  const nodes = names.map((name, i) => {
    const col = column[i]!;
    const row = used[col] ?? 0;
    used[col] = row + 1;
    return { name, column: col, row };
  });
  return { nodes, edges };
}
