/** What hangs in the air: the three rings of a question, and the bottles that wait on the rocks in the sea. */
import { addLight, type Engine, LightKind, type MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { SITES, type Spot } from "./sites";
import { createSlots } from "./slots";

export const RING = 2.7;
export const GATES = 3;

const around = (r: number, n: number): V3[] =>
  Array.from({ length: n + 1 }, (_, k): V3 => {
    const a = (k / n) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  });

/** Paper lanterns' hoops: a thick ring with a thin one inside, facing z. */
function hoop(): MeshData {
  const m = new Mesher();
  m.pipe(around(RING, 48), 0.09, 8);
  m.pipe(around(RING - 0.34, 48), 0.03, 6);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    m.box([Math.cos(a) * (RING - 0.17), Math.sin(a) * (RING - 0.17), 0], [0.05, 0.05, 0.05], 0.015);
  }
  return m.build(40);
}

const bottle = (): MeshData => {
  const m = new Mesher();
  m.lathe(
    [
      [0, 0.001],
      [0.02, 0.2],
      [0.08, 0.24],
      [0.6, 0.24],
      [0.76, 0.16],
      [0.84, 0.085],
      [1.02, 0.085],
      [1.04, 0.11],
      [1.1, 0.11],
      [1.1, 0.001],
    ],
    16,
    [0, 0, 0],
    "y",
  );
  return m.build(35);
};
const scroll = (): MeshData => {
  const m = new Mesher();
  m.lathe(
    [
      [0.1, 0.001],
      [0.1, 0.11],
      [0.62, 0.11],
      [0.62, 0.001],
    ],
    10,
    [0.03, 0, 0],
    "y",
  );
  return m.build(30);
};
const far = (): MeshData => {
  const m = new Mesher();
  m.lathe(
    [
      [0, 0.001],
      [0.5, 0.55],
      [1, 0.001],
    ],
    6,
    [0, 0.1, 0],
    "y",
  );
  return m.build(60);
};

export type Look = "open" | "right" | "wrong";
const LOOKS: Readonly<Record<Look, readonly [number, number, number]>> = {
  open: [3.4, 2.5, 1.5],
  right: [9, 6, 2.2],
  wrong: [0.5, 0.09, 0.04],
};

export interface Marks {
  /** Rings in a row across the way `yaw`, their middles as x, y, z each. */
  readonly middles: Float32Array;
  /** Hangs them up around a middle; `count` 0 takes them away. */
  gates(count: number, x: number, y: number, z: number, yaw: number, apart: number): void;
  look(gate: number, look: Look): void;
  /** A bottle stands there and waits. */
  bottle(site: number, spot: Spot | null): void;
  update(time: number): void;
}

export function createMarks(engine: Engine): Marks {
  const middles = new Float32Array(GATES * 3);
  const looks: Look[] = ["open", "open", "open"];
  let hung = 0;
  let turn = 0;
  let since = 0;
  const hoops = engine.addMesh(hoop());
  const rings = (Object.keys(LOOKS) as Look[]).map((look) => {
    const slots = createSlots(engine, GATES);
    engine.addBatch({
      mesh: hoops,
      material: engine.addMaterial({ baseColor: [0.5, 0.35, 0.2], emissive: LOOKS[look] }),
      transforms: slots.transforms,
      instances: slots.all,
      castsShadow: false,
    });
    return { look, slots };
  });
  const bottles = createSlots(engine, SITES.length);
  const add = (
    mesh: MeshData,
    material: Parameters<Engine["addMaterial"]>[0],
    near = 0,
    to = 160,
  ): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material: engine.addMaterial(material),
      transforms: bottles.transforms,
      instances: bottles.all,
      near,
      far: to,
      castsShadow: false,
    });
  };
  add(bottle(), { baseColor: [0.2, 0.75, 0.55], roughness: 0.05, opacity: 0.35 });
  add(scroll(), { baseColor: [0.9, 0.8, 0.6], emissive: [1.6, 1.9, 1.1] });
  add(far(), { baseColor: [0.1, 0.4, 0.3], emissive: [0.9, 3.6, 2.3] }, 160, 1300);
  const spots: (Spot | null)[] = SITES.map(() => null);
  const glow = {
    kind: LightKind.point,
    position: [0, 0, 0] as [number, number, number],
    direction: [0, -1, 0] as const,
    color: [2.4, 8, 5.4] as const,
    range: 13,
  };
  return {
    middles,
    gates(count, x, y, z, yaw, apart) {
      hung = count;
      turn = yaw;
      since = -1;
      for (let i = 0; i < GATES; i++) {
        looks[i] = "open";
        const off = (i - (count - 1) / 2) * apart;
        middles[i * 3] = x + Math.cos(yaw) * off;
        middles[i * 3 + 1] = y;
        middles[i * 3 + 2] = z - Math.sin(yaw) * off;
      }
    },
    look(gate, look) {
      looks[gate] = look;
    },
    bottle(site, spot) {
      spots[site] = spot;
      if (!spot) bottles.clear(site);
    },
    update(time) {
      if (since < 0) since = time;
      const grown = Math.min(1, (time - since) * 2.4);
      for (const { look, slots } of rings) {
        for (let i = 0; i < GATES; i++) {
          if (i < hung && looks[i] === look) {
            const o = i * 3;
            const y = middles[o + 1]! + 0.12 * Math.sin(time * 1.3 + i * 2);
            const size = grown * (look === "right" ? 1.1 : 1);
            slots.put(i, middles[o]!, y, middles[o + 2]!, turn, size);
          } else slots.clear(i);
        }
        slots.flush();
      }
      const { position } = engine.camera;
      for (let site = 0; site < spots.length; site++) {
        const s = spots[site];
        if (!s) continue;
        const y = s.y + 1.1 + 0.15 * Math.sin(time * 1.1 + site);
        bottles.put(site, s.x, y, s.z, time * 0.5, 1.25);
        if ((s.x - position[0]!) ** 2 + (s.z - position[2]!) ** 2 > 120 * 120) continue;
        glow.position[0] = s.x;
        glow.position[1] = y + 0.6;
        glow.position[2] = s.z;
        addLight(engine.lights, glow);
      }
      bottles.flush();
    },
  };
}
