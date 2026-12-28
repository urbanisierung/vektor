/** What the places are drawn with: one mesh per material and level of detail, near the place's own origin. */
import type { Batch, BatchDesc, Engine, Material, MaterialId, MeshData } from "@vektor/engine";
import { PART_STRIDE, type Valley } from "@vektor/longshadow-wasm";
import type { V3 } from "@vektor/shell";
import { runNow, type Steps } from "../../steps";
import { SURFACES } from "../../surfaces";
import type { Piece as Shape, Stash } from "./stash";
import { Stock } from "./stock";

export { Stock, type Uv } from "./stock";

/** See `Part` in crates/longshadow/src/places/mod.rs. */
export interface Piece {
  kind: number;
  at: V3;
  yaw: number;
  /** Width, height, depth. */
  size: V3;
  style: number;
}

/** The pieces of one place, in the order in which the simulation lists them. */
export function piecesOf({ parts }: Pick<Valley, "parts">, place: number): Piece[] {
  const found: Piece[] = [];
  for (let i = 0; i < parts.length; i += PART_STRIDE) {
    const [kind, room, x, y, z, yaw, w, h, d, style] = parts.subarray(
      i,
      i + PART_STRIDE,
    ) as unknown as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    if (room === place) found.push({ kind, at: [x, y, z], yaw, size: [w, h, d], style });
  }
  return found;
}

/** `Material` with its layer by name. Without `tiling` the mesh's UVs count, in repeats. */
export type Stuff = Omit<Material, "layer"> & { surface?: string };

/** Made once for all places that use them. */
const made = new WeakMap<Engine, Map<string | Stuff, MaterialId>>();
/** Kept by `key`: a name, or the stuff itself where two tables may use one name for different things. */
export function material(engine: Engine, key: string | Stuff, stuff: Stuff): MaterialId {
  let all = made.get(engine);
  if (!all) made.set(engine, (all = new Map()));
  let id = all.get(key);
  if (id === undefined) {
    const { surface, ...rest } = stuff;
    const layer = surface === undefined ? -1 : SURFACES[surface];
    if (layer === undefined) throw new Error(`no surface ${surface}`);
    all.set(key, (id = engine.addMaterial({ ...rest, layer })));
  }
  return id;
}
export function materialOf(
  engine: Engine,
  name: string,
  stuffs: Readonly<Record<string, Stuff>>,
): MaterialId {
  const stuff = stuffs[name];
  if (!stuff) throw new Error(`no material ${name}`);
  return material(engine, stuff, stuff);
}

/** Small things borrow a material, so that they cost no draw of their own. */
const LIKE: Readonly<Record<string, string>> = { rope: "linen", clay: "stone", brass: "bronze" };
export const nameOf = (wanted: string): string => LIKE[wanted] ?? wanted;

/** Until the engine looks at `near` and `far` itself: shows the level that fits the distance. */
const levels = new WeakMap<Engine, { batch: Batch; at: V3; far: number; level: Level }[]>();
export function onlyNear(engine: Engine, batch: Batch, at: V3, far: number): void {
  if (!levels.has(engine)) levels.set(engine, []);
  levels.get(engine)!.push({ batch, at, far, level: "near" });
}
/** A little light of its own shows by day what would be too dark, but it would glow at night: then the other one is drawn. */
const nights = new WeakMap<Engine, { day: Batch; night: Batch }[]>();
/** Adds the batch, and a second one if the table has the same stuff with `Night` at the end of its name. */
export function addByHour(
  engine: Engine,
  name: string,
  stuffs: Readonly<Record<string, Stuff>>,
  desc: Omit<BatchDesc, "material">,
): void {
  const day = engine.addBatch({ ...desc, material: materialOf(engine, name, stuffs) });
  if (!(`${name}Night` in stuffs)) return;
  const night = engine.addBatch({ ...desc, material: materialOf(engine, `${name}Night`, stuffs) });
  if (!nights.has(engine)) nights.set(engine, []);
  nights.get(engine)!.push({ day, night });
}
export function chooseLevels(engine: Engine): void {
  const dark = engine.environment.night > 0.5;
  for (const { day, night } of nights.get(engine) ?? []) {
    day.visible = !dark;
    night.visible = dark;
  }
  const [x, y, z] = engine.camera.position as unknown as V3;
  for (const { batch, at, far, level } of levels.get(engine) ?? [])
    batch.visible = Math.hypot(x - at[0], y - at[1], z - at[2]) < far === (level === "near");
}

/** On phones: where the close shapes of all sites wait. */
const stashes = new WeakMap<Engine, Stash>();
export const useStash = (engine: Engine, stash: Stash): void => void stashes.set(engine, stash);

/** `near`: only within `Site.far` metres. `far`: only beyond it. `both`: always, for what is simple anyway. */
export type Level = "near" | "far" | "both";

/** One place. Fill the stocks, then `finish` makes a batch of each. */
export class Site {
  private readonly stocks = new Map<string, { stock: Stock; name: string; level: Level }>();

  /**
   * `origin` is the middle of what it holds, and the point from which the distance counts. A large place may be made of
   * several sites. `stuffs`: every material by name.
   */
  constructor(
    private readonly engine: Engine,
    readonly origin: V3,
    private readonly stuffs: Readonly<Record<string, Stuff>>,
    private readonly far = 130,
  ) {}

  /** Where triangles of this material go. */
  stock(wanted: string, level: Level = "near"): Stock {
    const name = wanted in this.stuffs ? wanted : nameOf(wanted);
    const key = `${name} ${level}`;
    let found = this.stocks.get(key);
    if (!found) this.stocks.set(key, (found = { stock: new Stock(this.origin), name, level }));
    return found.stock;
  }

  get triangles(): number {
    let sum = 0;
    for (const { stock, level } of this.stocks.values())
      if (level !== "far") sum += stock.triangles;
    return sum;
  }

  finish(): void {
    runNow(this.finishing());
  }

  /** `finish`, one material after the other. */
  *finishing(): Steps {
    const transforms = this.engine.createTransforms(1);
    const [x, y, z] = this.origin;
    transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]));
    const stash = stashes.get(this.engine);
    const close: { data: MeshData; piece: Shape }[] = [];
    const standIns: Batch[] = [];
    if (!levels.has(this.engine)) levels.set(this.engine, []);
    for (const { stock, name, level } of this.stocks.values()) {
      if (stock.triangles === 0) continue;
      yield;
      const data = stock.build();
      const all = {
        material: materialOf(this.engine, name, this.stuffs),
        transforms,
        instances: new Uint32Array([0]),
      };
      if (stash && level === "near") {
        close.push({ data, piece: { ...all, far: this.far } });
        continue;
      }
      const mesh = this.engine.addMesh(data);
      const batch = this.engine.addBatch({
        mesh,
        ...all,
        ...(level === "near" ? { far: this.far } : {}),
        ...(level === "far" ? { near: this.far } : {}),
      });
      if (stash && level === "far")
        standIns.push(this.engine.addBatch({ mesh, ...all, far: this.far }));
      if (level !== "both")
        levels.get(this.engine)!.push({ batch, at: this.origin, far: this.far, level });
    }
    if (close.length > 0) stash!.keep(this.origin, this.far, close, standIns);
    // The triangles are in the engine now, or in the stash.
    this.stocks.clear();
  }
}
