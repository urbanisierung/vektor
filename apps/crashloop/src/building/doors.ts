/** Sliding doors: they open for who comes near, unless a badge is missing. */
import type { Rooms, Transforms } from "@vektor/engine";
import type { Mesher } from "@vektor/shell";
import type { Kit } from "./kit";
import { Quick } from "./mesher";
import { OPENINGS, type Opening, type Right } from "./plan";
import { hole, LEAVES } from "./solids";

/** Metres from the middle of a door at which it starts to open. */
const NEAR = 2.3;
/** Seconds to open or close. */
const TIME = 0.55;
const THICK = 0.022;

export interface DoorState {
  readonly opening: Opening;
  /** 0 shut, 1 open. */
  open: number;
  locked: boolean;
}

/** One step of a door. `x, y, z` are the feet of the player. */
export function moveDoor(door: DoorState, x: number, y: number, z: number, dt: number): void {
  const { at, width } = door.opening;
  const near =
    !door.locked &&
    Math.abs(y - at[1]) < 1.5 &&
    Math.hypot(x - at[0], z - at[2]) < NEAR + width / 4;
  door.open = Math.max(0, Math.min(1, door.open + (near ? dt : -dt) / TIME));
}

/** Leaves of a door: two that part when it is wide. Middle along the wall, half width, and way to slide. */
export function leavesOf({ width }: Opening): { u: number; half: number; slide: number }[] {
  const inner = width - 0.07;
  if (width < 1.8) return [{ u: 0, half: inner / 2, slide: width }];
  return [-1, 1].map((s) => ({ u: (s * inner) / 4, half: inner / 4, slide: (s * width) / 2 }));
}

export interface Doors {
  readonly states: readonly DoorState[];
  /** What the player may open. Everything until the game says otherwise. */
  readonly rights: Set<Right>;
  update(dt: number, x: number, y: number, z: number): void;
}

/**
 * `passable` belongs to the walk: 1 for each solid that lets people through. The doors' solids start at `first`,
 * in the order of `LEAVES`.
 */
export function createDoors(
  kit: Kit,
  rooms: Rooms,
  passable: Uint8Array | null,
  first: number,
): Doors {
  const { engine, materials: mat } = kit;
  const states = LEAVES.map((opening): DoorState => ({ opening, open: 0, locked: false }));
  const rights = new Set<Right>(["security", "vault", "controlplane"]);
  const portal = LEAVES.map((o) => OPENINGS.indexOf(o));
  const parts = states.flatMap((state, door) =>
    leavesOf(state.opening).map((leaf) => ({ state, door, ...leaf })),
  );
  const matrices = new Float32Array(parts.length * 16);
  const transforms: Transforms = engine.createTransforms(parts.length);

  /** 0 for walls along x. */
  const axes = parts.map(({ state }) => {
    const { min, max } = hole(state.opening);
    return max[0] - min[0] > max[2] - min[2] ? 0 : 2;
  });
  parts.forEach(({ state, u, half, slide }, i) => {
    const o = state.opening;
    const yaw = axes[i] === 0 ? 0 : Math.PI / 2;
    const high = o.height - 0.045;
    // The leaf around its own middle, u along the wall.
    const metal = new Quick();
    const pane = new Quick();
    const trim = new Quick();
    const box = (m: Mesher, cu: number, cy: number, hu: number, hy: number, ho: number, out = 0) =>
      m.box(
        [
          o.at[0] + Math.cos(yaw) * (u + cu) + Math.sin(yaw) * out,
          o.at[1] + cy,
          o.at[2] - Math.sin(yaw) * (u + cu) + Math.cos(yaw) * out,
        ],
        [hu, hy, ho],
        0.003,
        yaw,
      );
    // The edge that meets the other leaf or the frame, where the handle is.
    const front = slide > 0 && half < o.width / 3 ? -1 : 1;
    if (o.leaf === "glass") {
      const b = 0.045;
      for (const s of [-1, 1]) box(metal, s * (half - b / 2), high / 2, b / 2, high / 2, THICK);
      box(metal, 0, high - b / 2, half, b / 2, THICK);
      box(metal, 0, 0.06, half, 0.055, THICK);
      box(pane, 0, high / 2, half - b, high / 2 - 0.03, 0.006);
      for (const s of [-1, 1]) box(trim, front * (half - 0.1), 1.05, 0.012, 0.28, 0.012, s * 0.045);
    } else if (o.leaf === "grille") {
      for (const y of [0.05, 0.85, 1.6, high - 0.04]) box(metal, 0, y, half, 0.03, 0.012);
      const bars = Math.round((2 * half) / 0.12);
      for (let k = 0; k <= bars; k++)
        box(metal, -half + (k * 2 * half) / bars, high / 2, 0.011, high / 2, 0.011);
      for (const s of [-1, 1]) box(trim, front * (half - 0.12), 1.05, 0.07, 0.11, 0.012, s * 0.03);
    } else {
      // A narrow window at eye height, a kick plate, a bar to pull.
      const w = Math.min(0.1, half / 3);
      const c = front * (half - 0.28);
      const [y0, y1] = [1.15, 1.85];
      box(metal, 0, y0 / 2, half, y0 / 2, THICK);
      box(metal, 0, (y1 + high) / 2, half, (high - y1) / 2, THICK);
      const [l, r] = [c - w, c + w];
      box(metal, (-half + l) / 2, (y0 + y1) / 2, (l + half) / 2, (y1 - y0) / 2, THICK);
      box(metal, (r + half) / 2, (y0 + y1) / 2, (half - r) / 2, (y1 - y0) / 2, THICK);
      box(pane, c, (y0 + y1) / 2, w, (y1 - y0) / 2, 0.004);
      for (const s of [-1, 1]) {
        box(trim, 0, 0.14, half - 0.02, 0.12, 0.002, s * (THICK + 0.002));
        box(trim, front * (half - 0.08), 1.02, 0.011, 0.17, 0.011, s * 0.05);
        for (const y of [0.88, 1.16])
          box(trim, front * (half - 0.08), y, 0.008, 0.008, 0.02, s * 0.035);
      }
    }
    const instances = new Uint32Array([i]);
    const skin =
      o.leaf === "grille" || o.leaf === "glass"
        ? mat.darkSteel
        : o.leaf === "oak"
          ? mat.oak
          : o.needs
            ? mat.paintBlue
            : mat.paintGrey;
    for (const [mesher, material] of [
      [metal, skin],
      // Seen from a lit corridor the little windows of steel doors are black.
      [pane, o.leaf === "glass" ? mat.glass : mat.screen],
      [trim, o.leaf === "grille" ? mat.brass : mat.steel],
    ] as const)
      if (mesher.triangles)
        engine.addBatch({
          mesh: engine.addMesh(mesher.build()),
          material,
          transforms,
          instances,
          castsShadow: mesher === metal,
        });
    for (let k = 0; k < 4; k++) matrices[i * 16 + k * 5] = 1;
  });

  let writes = 0;
  const seen = new Float32Array(states.length).fill(-1);
  return {
    states,
    rights,
    update(dt, x, y, z) {
      let moved = writes < 2; // what was written once counts as part of the building
      for (let d = 0; d < states.length; d++) {
        const s = states[d]!;
        const { needs, leaf } = s.opening;
        s.locked = needs !== undefined && !rights.has(needs);
        if (passable) passable[first + d] = s.locked ? 0 : 1;
        moveDoor(s, x, y, z, dt);
        if (s.open === seen[d]) continue;
        seen[d] = s.open;
        moved = true;
        rooms.open[portal[d]!] = s.open === 0 && leaf !== "glass" && leaf !== "grille" ? 0 : 1;
      }
      if (!moved) return;
      for (let i = 0; i < parts.length; i++) {
        const { state, slide } = parts[i]!;
        const k = state.open * state.open * (3 - 2 * state.open) * slide * 0.97;
        const alongX = axes[i] === 0;
        matrices[i * 16 + 12] = alongX ? k : 0;
        matrices[i * 16 + 14] = alongX ? 0 : -k;
      }
      writes++;
      transforms.write(matrices);
    },
  };
}
