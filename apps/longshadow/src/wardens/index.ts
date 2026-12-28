/** The wardens on screen. Every warden of the simulation has a `Puppet`; those near by lend it a fine model, others a coarse one. */
import {
  addLight,
  LightKind,
  type Character,
  type Engine,
  type MaterialId,
  ParticleKind,
  type SkinId,
} from "@vektor/engine";
import {
  Foe,
  FOE_STRIDE,
  FoeKind,
  FOES_AT,
  MAX_FOES,
  type Valley,
  BoltAt,
  BOLT_STRIDE,
  BOLTS_AT,
  MAX_BOLTS,
} from "@vektor/longshadow-wasm";
import { Mesher, type Sim } from "@vektor/shell";
import type { Part } from "../game";
import { runNow, type Steps } from "../steps";
import { SURFACES } from "../surfaces";
import { type Entry, machineOf, MACHINES } from "./machines";
import { type Ground, type Plan, Puppet } from "./puppet";
import { Kit, SKINS, type SkinName } from "./rig";
import { turned } from "./shapes";

/** Metres from the camera beyond which no warden is drawn; it is less than a hand high there. */
const FARTHEST = 420;

/** Bones with their skins: one body on screen, as it is and under rime. */
interface Copy {
  plain: Character[];
  held: Character[];
  /** Index of what shines in both, -1 for none. */
  glow: number;
  used: boolean;
}
interface Model {
  plan: Plan;
  entry: Entry;
  near: Copy[];
  far: Copy[];
}

export function planOf(entry: Entry, fine: boolean): Plan {
  const kit = new Kit(fine);
  entry.machine.build(kit);
  return { machine: entry.machine, kit, names: new Map(kit.names.map((n, i) => [n, i])) };
}

function materials(
  engine: Engine,
  held: boolean,
  glow: Entry["glow"],
): Record<SkinName, MaterialId> {
  const cold = [1.5, 1.7, 1.95] as const;
  return {
    metal: engine.addMaterial({
      baseColor: held ? cold : [1, 1, 1],
      roughness: 1,
      metallic: held ? 0.35 : 0.72,
      layer: SURFACES["wardenmetal"]!,
      porosity: 0.2,
    }),
    dull: engine.addMaterial({
      baseColor: held ? cold : [1, 1, 1],
      roughness: 1,
      layer: SURFACES["wardendull"]!,
      porosity: 0.6,
    }),
    glow: engine.addMaterial({
      baseColor: [0.9, 0.8, 0.6],
      roughness: 0.4,
      emissive: glow ?? [6, 3.4, 1.2],
    }),
  };
}

export const createModel = (engine: Engine, entry: Entry, looks = [false, true]): Model =>
  runNow(buildModel(engine, entry, looks));

function* buildModel(engine: Engine, entry: Entry, looks = [false, true]): Steps<Model> {
  const make = (fine: boolean, count: number): { plan: Plan; copies: Copy[] } => {
    const plan = planOf(entry, fine);
    const skins = plan.kit.finish();
    const ids = SKINS.flatMap((n): [SkinName, SkinId][] =>
      skins[n] ? [[n, engine.addSkin(skins[n])]] : [],
    );
    const paint = looks.map((held) => materials(engine, held, entry.glow));
    const copies = Array.from({ length: count }, (): Copy => {
      const all: Character[] = [];
      const [plain = [], held = []] = paint.map((p) =>
        ids.map(([name, id]) => {
          const c = engine.addCharacter(id, p[name], all[0]);
          c.visible = false;
          all.push(c);
          return c;
        }),
      );
      return { plain, held, glow: ids.findIndex(([name]) => name === "glow"), used: false };
    });
    return { plan, copies };
  };
  const fine = make(true, entry.near);
  yield;
  return { plan: fine.plan, entry, near: fine.copies, far: make(false, entry.far).copies };
}

export const createWardens = (engine: Engine, sim: Sim, valley: Valley): Part =>
  runNow(buildWardens(engine, sim, valley));

/** `createWardens`, one machine after the other; `progress` hears the share that is done. */
export function* buildWardens(
  engine: Engine,
  sim: Sim,
  valley: Valley,
  progress?: (share: number) => void,
): Steps<Part> {
  // All while the game loads: later a frame would wait a tenth of a second for each.
  const models: Model[] = [];
  for (const entry of MACHINES) {
    models.push(yield* buildModel(engine, entry));
    progress?.(models.length / MACHINES.length);
    yield;
  }
  const ground: Ground = (x, z, near) => {
    const from = near + 1.3;
    const far = valley.ray(x, from, z, 0, -1, 0, 3);
    return far >= 3 ? near : from - far;
  };
  const puppets = Array.from({ length: MAX_FOES }, (_, i) => new Puppet(i, ground));
  const kinds = new Int8Array(MAX_FOES).fill(-1);
  const order = new Uint8Array(MAX_FOES);
  const away = new Float32Array(MAX_FOES);
  const fine = new Uint8Array(MAX_FOES);
  const stages = new Uint8Array(MAX_FOES);
  const throwBolts = createBolts(engine);

  return {
    update(dt) {
      const f = sim.floats;
      const eye = engine.camera.position;
      for (const m of models) for (const c of m.near) c.used = false;
      for (const m of models) for (const c of m.far) c.used = false;

      throwBolts(f);
      let count = 0;
      for (let i = 0; i < MAX_FOES; i++) {
        const o = FOES_AT + i * FOE_STRIDE;
        const kind = f[o + Foe.kind]!;
        if (kind === FoeKind.none) {
          kinds[i] = -1;
          continue;
        }
        const m = machineOf(kind, f[o + Foe.extra]!);
        const entry = MACHINES[m];
        if (!entry) continue;
        const d = Math.hypot(
          f[o + Foe.pos]! - eye[0]!,
          f[o + Foe.pos + 1]! + 1 - eye[1]!,
          f[o + Foe.pos + 2]! - eye[2]!,
        );
        if (d > FARTHEST) {
          kinds[i] = -1;
          continue;
        }
        const model = models[m]!;
        if (kinds[i] !== m) {
          kinds[i] = m;
          fine[i] = 0;
          puppets[i]!.begin(model.plan, f, o);
        }
        puppets[i]!.update(f, o, dt);
        if (puppets[i]!.breaks) burst(engine, f, o);
        if (d < 70) dust(engine, puppets[i]!, f, o, stages, i, dt);
        else stages[i] = 0;
        away[i] = d;
        // Nearest first, for the few fine models.
        let at = count++;
        while (at > 0 && away[order[at - 1]!]! > d) {
          order[at] = order[at - 1]!;
          at--;
        }
        order[at] = i;
      }

      for (let n = 0; n < count; n++) {
        const i = order[n]!;
        const { entry, near, far } = models[kinds[i]!]!;
        fine[i] = Number(away[i]! < entry.reach * (fine[i] ? 1.12 : 1));
        const copy = (fine[i] ? free(near) : undefined) ?? free(far);
        if (!copy) continue;
        copy.used = true;
        const held = f[FOES_AT + i * FOE_STRIDE + Foe.held]! > 0;
        puppets[i]!.write(copy.plain[0]!.matrices);
        const rate = away[i]! > 120 ? 3 : away[i]! > 60 ? 2 : 1;
        const { machine, kit } = puppets[i]!.plan!;
        const state = puppets[i]!.state;
        const shine = machine.shine?.(state) ?? 1;
        for (let k = 0; k < copy.plain.length; k++) {
          const seen = k !== copy.glow || shine > 0.02;
          const [a, b] = [copy.plain[k]!, copy.held[k]!];
          [a.visible, b.visible, a.rate, b.rate] = [seen && !held, seen && held, rate, rate];
        }
        if (machine.lights && shine > 0.02 && away[i]! < 90)
          for (const { bone, at, color, range } of machine.lights) {
            puppets[i]!.point(LAMP.position, kit.of(bone), at[0], at[1], at[2]);
            for (let k = 0; k < 3; k++) LAMP.color[k] = color[k]! * shine;
            LAMP.range = range;
            addLight(engine.lights, LAMP);
          }
      }
      for (const m of models) {
        hide(m.near);
        hide(m.far);
      }
    },
  };
}

const LAMP = {
  kind: LightKind.point,
  position: [0, 0, 0] as [number, number, number],
  direction: [0, -1, 0] as const,
  color: [0, 0, 0] as [number, number, number],
  range: 10,
};

function free(copies: Copy[]): Copy | undefined {
  for (const c of copies) if (!c.used) return c;
  return undefined;
}
function hide(copies: Copy[]): void {
  for (const c of copies) {
    if (c.used) continue;
    for (const p of c.plain) p.visible = false;
    for (const p of c.held) p.visible = false;
  }
}

/** The clay balls in the air. */
function createBolts(engine: Engine): (f: Float32Array) => void {
  const m = new Mesher();
  const ball = Array.from({ length: 9 }, (_, i): [number, number] => {
    const a = (i / 8) * Math.PI;
    return [-Math.cos(a) * 0.075, Math.sin(a) * 0.075 * (i % 8 ? 1 : 0)];
  });
  turned(m, [0, 0, 0], [0, 1, 0], ball, 12);
  const transforms = engine.createTransforms(MAX_BOLTS);
  const matrices = new Float32Array(MAX_BOLTS * 16);
  transforms.write(matrices);
  transforms.write(matrices);
  engine.addBatch({
    mesh: engine.addMesh(m.build(60)),
    material: engine.addMaterial({ baseColor: [0.24, 0.12, 0.07], roughness: 0.9 }),
    transforms,
    instances: Uint32Array.from({ length: MAX_BOLTS }, (_, i) => i),
  });
  return (f) => {
    for (let i = 0; i < MAX_BOLTS; i++) {
      const b = BOLTS_AT + i * BOLT_STRIDE;
      const o = i * 16;
      const there = f[b + BoltAt.state]! > 0 ? 1 : 0;
      matrices[o] = matrices[o + 5] = matrices[o + 10] = there;
      for (let a = 0; a < 3; a++) matrices[o + 12 + a] = f[b + BoltAt.pos + a]!;
      matrices[o + 15] = 1;
    }
    transforms.write(matrices);
  };
}

/** What blows and wheels raise from the ground. */
function dust(
  engine: Engine,
  puppet: Puppet,
  f: Float32Array,
  o: number,
  stages: Uint8Array,
  i: number,
  dt: number,
): void {
  const s = puppet.state;
  const [x, y, z] = [f[o + Foe.pos]!, f[o + Foe.pos + 1]!, f[o + Foe.pos + 2]!];
  if (f[o + Foe.held]! > 0) return;
  const lands = s.stage === 2 && stages[i] === 1;
  stages[i] = s.stage;
  if ((s.move === "charge" || s.move === "roll") && s.stage === 1) {
    const [bx, bz] = [Math.sin(s.yaw), Math.cos(s.yaw)];
    const wide = s.move === "roll" ? 1.6 : 0.8;
    for (let k = -1; k < 2; k++)
      engine.effects.emit(
        ParticleKind.smoke,
        x + bz * k * wide + bx * 0.3,
        y + 0.15,
        z - bx * k * wide + bz * 0.3,
        bx * 1.5,
        0.9,
        bz * 1.5,
        40 * dt * wide,
      );
    return;
  }
  if (!lands) return;
  const here = s.move === "stamp" || s.move === "ring";
  if (!here && s.move !== "drop" && s.move !== "rake" && s.move !== "peck") return;
  const [cx, cy, cz] = here
    ? [x, y, z]
    : [f[o + Foe.aim]!, f[o + Foe.aim + 1]!, f[o + Foe.aim + 2]!];
  const much = s.move === "peck" ? 1.5 : 5;
  for (let k = 0; k < 10; k++) {
    const [c, n] = [Math.cos(k * 0.628), Math.sin(k * 0.628)];
    const r = here ? 1.5 : 0.4;
    engine.effects.emit(
      ParticleKind.smoke,
      cx + c * r,
      cy + 0.12,
      cz + n * r,
      c * 2.6,
      0.7,
      n * 2.6,
      much,
    );
  }
}

/** Dust of 23 years and a few sparks. */
function burst(engine: Engine, f: Float32Array, o: number): void {
  const [x, y, z] = [f[o + Foe.pos]!, f[o + Foe.pos + 1]!, f[o + Foe.pos + 2]!];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    engine.effects.emit(
      ParticleKind.smoke,
      x + Math.cos(a) * 0.4,
      y + 0.5,
      z + Math.sin(a) * 0.4,
      Math.cos(a) * 1.4,
      0.8,
      Math.sin(a) * 1.4,
      4,
    );
    engine.effects.emit(
      ParticleKind.spark,
      x,
      y + 1.2,
      z,
      Math.cos(a) * 3,
      2.5,
      Math.sin(a) * 3,
      5,
    );
  }
}
