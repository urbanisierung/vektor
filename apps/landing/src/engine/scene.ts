import {
  addLight,
  compose,
  createEngine,
  LightKind,
  type MaterialId,
  mat4,
  type Mat4,
  type MeshData,
  type MeshId,
  multiply,
} from "@vektor/engine";
import { cylinder, plane } from "@vektor/engine/meshes";

type V3 = [number, number, number];
const TURN = Math.PI * 2;

/** Bends 1..0..-1 without changing its ends. */
const soft = (x: number, power: number) => Math.sign(x) * Math.abs(x) ** power;

/** A hoop around the z axis with round edges, `thick` across and `wide` along the axis, both from its middle. */
export function hoop(radius: number, thick: number, wide: number): MeshData {
  const [around, across] = [160, 40];
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= around; i++) {
    const [c, s] = [Math.cos((i / around) * TURN), Math.sin((i / around) * TURN)];
    for (let j = 0; j <= across; j++) {
      const [x, z] = [Math.cos((j / across) * TURN), Math.sin((j / across) * TURN)];
      // Between an ellipse and a box, and the normal of that.
      const r = radius + soft(x, 0.4) * thick;
      const [out, along] = [soft(x, 1.6) / thick, soft(z, 1.6) / wide];
      const n = Math.hypot(out, along);
      vertices.push(c * r, s * r, soft(z, 0.4) * wide);
      vertices.push((c * out) / n, (s * out) / n, along / n, i / around, j / across);
      if (i === around || j === across) continue;
      const at = i * (across + 1) + j;
      indices.push(at, at + across + 1, at + 1, at + 1, at + across + 1, at + across + 2);
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** The matrix of a thing: where it is, turned by `angle` around `axis`, and how large. */
function place(at: V3, axis: V3 = [0, 1, 0], angle = 0, size: V3 = [1, 1, 1]): Mat4 {
  const s = Math.sin(angle / 2);
  const m = mat4();
  compose(m, 0, at, [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)], size);
  return m;
}

/** `m`, measured from where `parent` is. */
const within = (parent: Mat4, m: Mat4): Mat4 => multiply(mat4(), parent, m);

/** From 0 at `low` to 1 at `high`, gently. */
const rise = (low: number, high: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

export async function createScene(canvas: HTMLCanvasElement, onLost?: () => void) {
  const engine = await createEngine({ canvas, parts: [], ...(onLost && { onLost }) });
  const { camera, environment, lights } = engine;

  const paint = engine.addMaterial({
    baseColor: [0.6, 0.045, 0.015],
    roughness: 0.4,
    clearcoat: 1,
  });
  const enamel = engine.addMaterial({ baseColor: [0.7, 0.68, 0.62], roughness: 0.4, clearcoat: 1 });
  const steel = engine.addMaterial({ baseColor: [0.62, 0.63, 0.66], roughness: 0.22, metallic: 1 });
  const brass = engine.addMaterial({ baseColor: [0.9, 0.58, 0.22], roughness: 0.18, metallic: 1 });
  const stone = engine.addMaterial({ baseColor: [0.13, 0.125, 0.12], roughness: 0.16 });
  const concrete = engine.addMaterial({ baseColor: [0.36, 0.34, 0.31], roughness: 0.75 });

  /** Draws a mesh once per matrix, and gives back what moves them. */
  const add = (mesh: MeshId, material: MaterialId, ...at: Mat4[]) => {
    const transforms = engine.createTransforms(at.length);
    const matrices = new Float32Array(at.length * 16);
    const move = (...to: Mat4[]): void => {
      for (const [i, m] of to.entries()) matrices.set(m, i * 16);
      transforms.write(matrices);
    };
    move(...at);
    engine.addBatch({ mesh, material, transforms, instances: Uint32Array.from(at.keys()) });
    return move;
  };

  // What stands still: a floor, fourteen pillars, a plinth and its post.
  const pillars = Array.from({ length: 14 }, (_, i): V3 => {
    const a = ((i + 0.5) / 14) * TURN;
    return [Math.cos(a) * 9, 3, Math.sin(a) * 9];
  });
  add(engine.addMesh(plane(400, 400)), stone, place([0, 0, 0]));
  add(engine.addMesh(cylinder(0.42, 6, 64)), concrete, ...pillars.map((p) => place(p)));
  add(engine.addMesh(cylinder(1.7, 0.28, 128)), concrete, place([0, 0.14, 0]));
  const rod = engine.addMesh(cylinder(0.035, 1));
  add(rod, steel, place([0, 0.48, 0], [0, 1, 0], 0, [2.6, 0.4, 2.6]));

  // The gimbal: three rings, each hung in the one around it, and a rotor in the middle.
  const start = mat4();
  const outer = add(engine.addMesh(hoop(1.5, 0.075, 0.13)), paint, start);
  const middle = add(engine.addMesh(hoop(1.2, 0.055, 0.1)), steel, start);
  const inner = add(engine.addMesh(hoop(0.94, 0.05, 0.085)), enamel, start);
  const rim = add(engine.addMesh(hoop(0.56, 0.06, 0.16)), brass, start);
  const disc = add(engine.addMesh(cylinder(0.55, 0.1, 96)), brass, start);
  const axle = add(rod, brass, start);
  const pins = add(rod, steel, start, start, start, start);

  // The floor mirrors, and the paint shows what stands around it.
  engine.setMirror({ height: 0, min: [-40, -40], max: [40, 40] });
  engine.setReflectionProbes([{ position: [0, 2.2, 4], min: [-9, 0, -9], max: [9, 7, 9] }]);
  Object.assign(environment, { rain: 0, wetness: 0, clouds: 0.42, fogDensity: 0.0025 });

  return {
    engine,

    /** Turns the rings to where they are after so many seconds. */
    turn(seconds: number): void {
      const first = place([0, 2.2, 0], [0, 1, 0], 0.5 + seconds * 0.22);
      const second = within(first, place([0, 0, 0], [1, 0, 0], 0.75 + seconds * 0.31));
      const third = within(second, place([0, 0, 0], [0, 1, 0], 0.9 + seconds * 0.43));
      outer(first);
      middle(second);
      inner(third);
      rim(within(third, place([0, 0, 0], [1, 0, 0], TURN / 4)));
      disc(third);
      axle(within(third, place([0, 0, 0], [0, 1, 0], 0, [1, 1.76, 1])));
      const pin: V3 = [1, 0.24, 1];
      pins(
        within(second, place([1.35, 0, 0], [0, 0, 1], TURN / 4, pin)),
        within(second, place([-1.35, 0, 0], [0, 0, 1], TURN / 4, pin)),
        within(third, place([0, 1.05, 0], [0, 1, 0], 0, pin)),
        within(third, place([0, -1.05, 0], [0, 1, 0], 0, pin)),
      );
    },

    /** Sun, sky and lamps at an hour of the day. Below the horizon the moon takes over. */
    setHour(hour: number): void {
      const angle = ((hour - 6) / 24) * TURN;
      const height = Math.sin(angle);
      const moon = rise(0, -0.3, height);
      const day = rise(-0.02, 0.1, height);
      const high = rise(0, 0.6, height);
      const to: V3 = height < 0 ? [0.5, 0.55, -0.6] : [Math.cos(angle), height * 0.9 + 0.01, -0.45];
      const far = Math.hypot(...to);
      environment.sun = {
        direction: [to[0] / far, to[1] / far, to[2] / far],
        color:
          height < 0
            ? [0.62 * moon, 0.8 * moon, 1.2 * moon]
            : [3 * day, (1.2 + 1.7 * high) * day, (0.45 + 2.15 * high) * day],
      };
      environment.night = moon;
      environment.sky = Math.max(0.12, 3.2 * rise(-0.12, 0, height));
      environment.exposure = 1.1 - 0.3 * high;

      // Every second pillar carries a lamp for the dark, amber and blue in turn.
      const lit = 1 - rise(-0.1, 0.12, height);
      lights.count = 0;
      if (lit === 0) return;
      for (const [i, [x, , z]] of pillars.entries()) {
        if (i % 2 === 1) continue;
        const color = i % 4 === 0 ? [190, 92, 32] : [36, 84, 190];
        addLight(lights, {
          kind: LightKind.spot,
          position: [x * 0.92, 5.9, z * 0.92],
          direction: [-x * 0.1014, -0.407, -z * 0.1014],
          color: color.map((c) => c * lit) as V3,
          range: 18,
          inner: 0.12,
          outer: 0.34,
          castsShadow: true,
        });
      }
    },

    /** Stands the camera for a picture `shape` times as wide as high, turned from its place in radians. */
    look(shape: number, around = 0, above = 0): void {
      // In a wide picture the gimbal is right of the middle, for a tall one the camera steps back.
      const wide = shape > 1.2;
      const [away, aside] = wide ? [6.6, -1.5] : [5.4 / shape + 2, 0];
      const [c, s] = [Math.cos(around + 0.2), Math.sin(around + 0.2)];
      const y = Math.max(0.3, 2 - (0.12 - above) * away);
      camera.position.set([s * away + c * aside, y, c * away - s * aside]);
      camera.target.set([c * aside, wide ? 1.95 : 1.2, -s * aside]);
      camera.fov = 0.8;
    },
  };
}

export type Scene = Awaited<ReturnType<typeof createScene>>;
