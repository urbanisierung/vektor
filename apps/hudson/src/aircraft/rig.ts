/** An aircraft's parts: a tree of joints, one matrix each, sent to the engine once per frame. */
import type { Engine, MaterialId, MeshData, Pane, PaneDesc } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Craft } from "./craft";

/** Moves with its parent; turns by `angle` radians about `axis` through `at`, and is pushed by `shift` along `slide`. */
export interface Joint {
  readonly index: number;
  angle: number;
  shift: number;
  visible: boolean;
}
interface Held extends Joint {
  parent: Held | null;
  at: V3;
  axis: V3;
  slide: V3;
  /** Rotation, row-major, then the place, in the aircraft's axes. Doubles. */
  m: Float64Array;
}

const ROOM = 128;

export function createRig(engine: Engine, craft: Craft) {
  const transforms = engine.createTransforms(ROOM);
  const data = new Float32Array(ROOM * 16);
  const joints: Held[] = [];
  const panes: { pane: Pane; joint: Held; wanted: boolean }[] = [];
  const batches: { batch: { visible: boolean }; group: Group; chosen: boolean }[] = [];
  let shown = true;

  /** `inside`: only from the cockpit. `outside`: only from elsewhere. */
  type Group = "always" | "inside" | "outside";

  const joint = (
    at: V3 = [0, 0, 0],
    axis: V3 = [1, 0, 0],
    parent: Joint | null = null,
    slide: V3 = [0, 1, 0],
  ): Joint => {
    if (joints.length >= ROOM) throw new RangeError("too many joints");
    const made: Held = {
      index: joints.length,
      angle: 0,
      shift: 0,
      visible: true,
      parent: parent as Held | null,
      at,
      axis,
      slide,
      m: new Float64Array(12),
    };
    joints.push(made);
    return made;
  };

  const place = (j: Held): void => {
    const { m, parent, at, axis, slide, shift, angle } = j;
    const [x, y, z] = axis;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const k = 1 - c;
    const r0 = c + x * x * k;
    const r1 = x * y * k - z * s;
    const r2 = x * z * k + y * s;
    const r3 = y * x * k + z * s;
    const r4 = c + y * y * k;
    const r5 = y * z * k - x * s;
    const r6 = z * x * k - y * s;
    const r7 = z * y * k + x * s;
    const r8 = c + z * z * k;
    const px = at[0] + slide[0] * shift;
    const py = at[1] + slide[1] * shift;
    const pz = at[2] + slide[2] * shift;
    if (!parent) {
      m[0] = r0;
      m[1] = r1;
      m[2] = r2;
      m[3] = r3;
      m[4] = r4;
      m[5] = r5;
      m[6] = r6;
      m[7] = r7;
      m[8] = r8;
      m[9] = px;
      m[10] = py;
      m[11] = pz;
      return;
    }
    const p = parent.m;
    for (let row = 0; row < 3; row++) {
      const a = p[row * 3]!;
      const b = p[row * 3 + 1]!;
      const d = p[row * 3 + 2]!;
      m[row * 3] = a * r0 + b * r3 + d * r6;
      m[row * 3 + 1] = a * r1 + b * r4 + d * r7;
      m[row * 3 + 2] = a * r2 + b * r5 + d * r8;
      m[9 + row] = a * px + b * py + d * pz + p[9 + row]!;
    }
  };

  /** Into column-major floats: to the world, and in the spare places from the camera (`Transforms`). */
  const write = (out: Float32Array, o: number, j: Held): void => {
    const { m } = j;
    const { axes, position, view } = craft;
    const near = view.inside;
    for (let row = 0; row < 3; row++) {
      const a = axes[row]!;
      const b = axes[3 + row]!;
      const d = axes[6 + row]!;
      for (let col = 0; col < 3; col++)
        out[o + col * 4 + row] = a * m[col]! + b * m[3 + col]! + d * m[6 + col]!;
      out[o + 12 + row] = a * m[9]! + b * m[10]! + d * m[11]! + position[row]!;
      out[o + row * 4 + 3] = near
        ? a * (m[9]! - view.eye[0]!) + b * (m[10]! - view.eye[1]!) + d * (m[11]! - view.eye[2]!)
        : 0;
    }
    out[o + 15] = 1;
  };

  const root = joint();
  return {
    /** The aircraft itself. Add no angle to it. */
    root,
    /** `at` and `axis` in the parent's axes, which are the aircraft's unless the parent has turned. Meshes on a joint are built around `at`. */
    joint,
    /**
     * `material`: one, or several to choose between (liveries), which share the mesh. The returned `choose` shows the one
     * at that index, `show(false)` none.
     */
    add(
      mesh: MeshData,
      material: MaterialId | readonly MaterialId[],
      {
        on = root,
        group = "always" as Group,
        shadow = true,
      }: { on?: Joint; group?: Group; shadow?: boolean } = {},
    ): { choose(index: number): void; show(wanted: boolean): void } {
      const made: (typeof batches)[number][] = [];
      if (mesh.indices.length > 0) {
        const id = engine.addMesh(mesh);
        for (const one of typeof material === "number" ? [material] : material) {
          const batch = engine.addBatch({
            mesh: id,
            material: one,
            transforms,
            instances: new Uint32Array([on.index]),
            castsShadow: shadow,
          });
          batch.visible = made.length === 0;
          made.push({ batch, group, chosen: made.length === 0 });
        }
        batches.push(...made);
      }
      const choose = (index: number): void => {
        for (let i = 0; i < made.length; i++) made[i]!.chosen = i === index;
      };
      return { choose, show: (wanted) => choose(wanted ? 0 : -1) };
    },
    /** Its `visible` is the rig's to write; use `show` below. */
    pane(desc: PaneDesc, on: Joint = root) {
      const pane = engine.addPane(desc);
      const entry = { pane, joint: on as Held, wanted: true };
      panes.push(entry);
      return {
        look: pane.look,
        show(wanted: boolean): void {
          entry.wanted = wanted;
        },
      };
    },
    /** All of it, for the aircraft that is not flown. */
    set shown(value: boolean) {
      shown = value;
    },
    /** After the joints have been moved. */
    update(): void {
      const { inside } = craft.view;
      for (let i = 0; i < joints.length; i++) {
        const j = joints[i]!;
        place(j);
        if (j.visible) write(data, i * 16, j);
        else data.fill(0, i * 16, i * 16 + 16);
      }
      transforms.write(data);
      for (let i = 0; i < batches.length; i++) {
        const { batch, group, chosen } = batches[i]!;
        const on = chosen && shown && (group === "always" || (group === "inside") === inside);
        if (batch.visible !== on) batch.visible = on;
      }
      for (let i = 0; i < panes.length; i++) {
        const { pane, joint: j, wanted } = panes[i]!;
        pane.visible = shown && wanted && j.visible;
        if (pane.visible) write(pane.matrix, 0, j);
      }
    },
  };
}
export type Rig = ReturnType<typeof createRig>;
