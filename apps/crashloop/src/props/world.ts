/** The planned props in the engine: their triangles, their drawings, and what is looked at. */
import type { Batch, Engine, MaterialId, MeshData, Transforms } from "@vektor/engine";
import { FINISHES, type Finish } from "./finish";
import { gazeAt } from "./gaze";
import type { Painter } from "./painter";
import type { Item, Plan } from "./plan";
import { createSheets, type SheetOptions } from "./sheets";

export interface PropsWorld {
  update(dt: number, eye: ArrayLike<number>, look: ArrayLike<number>): void;
  /** Hands over everything that is left, at once. */
  finish(): void;
  /** Items with a `from` show only if it is in the set; the others always. */
  show(from: ReadonlySet<string>): void;
  /** The prop looked at. */
  inspect(eye: ArrayLike<number>, look: ArrayLike<number>): Item | null;
}

const NOTHING: MeshData = { vertices: new Float32Array(), indices: new Uint32Array() };

/** Milliseconds of a frame for handing meshes to the engine. */
const HANDING = 2;

export function createPropsWorld(
  engine: Engine,
  { items, solids, sheets }: Plan,
  painter: Painter,
  options: SheetOptions = {},
): PropsWorld {
  const now = options.now ?? (() => performance.now());
  const transforms: Transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const instances = new Uint32Array([0]);
  const materials = new Map<Finish, MaterialId>();
  const materialOf = (finish: Finish): MaterialId => {
    let id = materials.get(finish);
    if (id === undefined) materials.set(finish, (id = engine.addMaterial(FINISHES[finish])));
    return id;
  };
  let here: ReadonlySet<string> = new Set();
  const isHere = ({ from }: { from?: string }): boolean => from === undefined || here.has(from);

  /** What comes with a story, to be shown and hidden. */
  const later: { batch: Batch; from: string }[] = [];
  const add = (
    { mesh, room, from }: { mesh: MeshData; room: number; from?: string },
    material: MaterialId,
    castsShadow: boolean,
  ): void => {
    const batch = engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms,
      instances,
      castsShadow,
      ...(room < 0 ? {} : { room }),
    });
    if (from === undefined) return;
    batch.visible = here.has(from);
    later.push({ batch, from });
  };

  const streamed = createSheets(engine, sheets, painter, options);
  let added = 0;
  /** Hands over the next mesh. Returns whether more are left. */
  const addNext = (): boolean => {
    const solid = solids[added];
    if (added >= solids.length + sheets.length) return false;
    // The engine has its own copy: what was handed over is dropped here.
    if (solid) {
      add(solid, materialOf(solid.finish), !("emissive" in FINISHES[solid.finish]));
      solid.mesh = NOTHING;
    } else {
      const index = added - solids.length;
      add(sheets[index]!, streamed.materials[index]!, false);
      sheets[index]!.mesh = NOTHING;
    }
    added++;
    return true;
  };

  let shown: Item[] = [];
  const show = (from: ReadonlySet<string>): void => {
    here = from;
    for (const { batch, from: when } of later) batch.visible = from.has(when);
    sheets.forEach((sheet, i) => {
      if (sheet.from !== undefined) streamed.show(i, isHere(sheet));
    });
    shown = items.filter(isHere);
  };
  show(here);

  return {
    finish() {
      while (addNext());
    },
    update(dt, eye, look) {
      const end = options.still ? Infinity : now() + HANDING;
      while (addNext() && now() < end);
      streamed.update(dt, eye, look);
    },
    show,
    inspect: (eye, look) => gazeAt(shown, eye, look),
  };
}
