/** The course from above, north up, fitted into a box of `size` with a margin. */
export interface Plan {
  /** SVG path of the centre line. */
  readonly path: string;
  /** From the world's x and z into the box. Writes to `out`. */
  place(x: number, z: number, out: [number, number]): void;
}

export function planOf(
  nodes: readonly { pos: readonly [number, number, number] }[],
  closed: boolean,
  size: number,
  margin: number,
): Plan {
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { pos } of nodes) {
    x0 = Math.min(x0, pos[0]);
    x1 = Math.max(x1, pos[0]);
    z0 = Math.min(z0, pos[2]);
    z1 = Math.max(z1, pos[2]);
  }
  const scale = (size - 2 * margin) / Math.max(x1 - x0, z1 - z0, 1);
  const place: Plan["place"] = (x, z, out) => {
    out[0] = size / 2 + (x - (x0 + x1) / 2) * scale;
    out[1] = size / 2 + (z - (z0 + z1) / 2) * scale;
  };
  const at: [number, number] = [0, 0];
  const points: string[] = [];
  for (let i = 0; i < nodes.length; i += 3) {
    place(nodes[i]!.pos[0], nodes[i]!.pos[2], at);
    points.push(`${at[0].toFixed(1)} ${at[1].toFixed(1)}`);
  }
  return { path: `M${points.join("L")}${closed ? "Z" : ""}`, place };
}
