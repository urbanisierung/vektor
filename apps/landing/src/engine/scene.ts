import {
  addLight,
  createEngine,
  type Engine,
  LightKind,
  type MaterialId,
  type MeshData,
  type MeshId,
  mat4,
  type Mat4,
  multiply,
} from "@vektor/engine";

type V3 = [number, number, number];
const TURN = Math.PI * 2;

/** A smooth surface from a function of u and v, 0 to 1 each. */
function surface(across: number, along: number, point: (u: number, v: number) => V3): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= along; j++)
    for (let i = 0; i <= across; i++) {
      const [u, v] = [i / across, j / along];
      const p = point(u, v);
      const a = point(u + 1e-3, v).map((x, k) => x - p[k]!) as V3;
      const b = point(u, v + 1e-3).map((x, k) => x - p[k]!) as V3;
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const length = Math.hypot(...n);
      vertices.push(...p, ...n.map((x) => x / length), u, v);
      if (i === across || j === along) continue;
      const at = j * (across + 1) + i;
      indices.push(at, at + 1, at + across + 1, at + 1, at + across + 2, at + across + 1);
    }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** A round body around the y axis from its outline, pairs of radius and height from the bottom up. Every edge is sharp. */
function lathe(outline: readonly (readonly [number, number])[], sides = 96): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let k = 1; k < outline.length; k++) {
    const [[r0, y0], [r1, y1]] = [outline[k - 1]!, outline[k]!];
    const length = Math.hypot(r1 - r0, y1 - y0);
    const [out, up] = [(y1 - y0) / length, (r0 - r1) / length];
    for (let i = 0; i <= sides; i++) {
      const [c, s] = [Math.cos((i / sides) * TURN), Math.sin((i / sides) * TURN)];
      const at = vertices.length / 8;
      for (const [r, y, v] of [[r0, y0, 0], [r1, y1, 1]] as const)
        vertices.push(c * r, y, s * r, c * out, up, s * out, i / sides, v);
      if (i < sides) indices.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** A hoop around the z axis, `wide` along it and `thick` across, with round edges. */
const hoop = (radius: number, thick: number, wide: number): MeshData =>
  surface(40, 160, (u, v) => {
    const [c, s] = [Math.cos(u * TURN), Math.sin(u * TURN)];
    // Between an ellipse and a box.
    const r = radius + Math.sign(c) * Math.abs(c) ** 0.4 * thick;
    const z = Math.sign(s) * Math.abs(s) ** 0.4 * wide;
    return [Math.cos(v * TURN) * r, Math.sin(v * TURN) * r, -z];
  });

/** Column-major: scaled by `size`, moved to `at`. */
const placed = (at: V3, size: V3 = [1, 1, 1]): Mat4 =>
  new Float32Array([size[0], 0, 0, 0, 0, size[1], 0, 0, 0, 0, size[2], 0, ...at, 1]);

/** Turned around the x or the y axis. */
const turned = (axis: "x" | "y", angle: number): Mat4 => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return new Float32Array(
    axis === "x"
      ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]
      : [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1],
  );
};

/** Where a pin goes from one ring to the next: the drum, made thin, along x or y from `from`. */
const pin = (axis: "x" | "y", from: number): Mat4 =>
  axis === "y"
    ? placed([0, from, 0], [0.035, 0.22, 0.035])
    : new Float32Array([0, -0.035, 0, 0, 0.24, 0, 0, 0, 0, 0, 0.035, 0, from, 0, 0, 1]);

const smooth = (low: number, high: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

export interface Scene {
  readonly engine: Engine;
  /** The three rings at a time in seconds. */
  turn(time: number): void;
  /** Hour of the day, 0 to 24. */
  setHour(hour: number): void;
  /** Stands the camera for a picture of this shape, `around` and `above` in radians from its place. */
  look(shape: number, around: number, above: number): void;
}

export async function createScene(canvas: HTMLCanvasElement, onLost: () => void): Promise<Scene> {
  const engine = await createEngine({ canvas, onLost });
  const { camera, environment, lights } = engine;

  const material = {
    paint: engine.addMaterial({ baseColor: [0.6, 0.045, 0.015], roughness: 0.4, clearcoat: 1 }),
    steel: engine.addMaterial({ baseColor: [0.62, 0.63, 0.66], roughness: 0.22, metallic: 1 }),
    enamel: engine.addMaterial({ baseColor: [0.7, 0.68, 0.62], roughness: 0.4, clearcoat: 1 }),
    brass: engine.addMaterial({ baseColor: [0.9, 0.58, 0.22], roughness: 0.18, metallic: 1 }),
    stone: engine.addMaterial({ baseColor: [0.13, 0.125, 0.12], roughness: 0.16 }),
    concrete: engine.addMaterial({ baseColor: [0.36, 0.34, 0.31], roughness: 0.75 }),
  };

  /** One batch: a mesh, a material and where its copies stand. */
  const add = (mesh: MeshId, look: MaterialId, places: readonly Mat4[]) => {
    const transforms = engine.createTransforms(places.length);
    const matrices = new Float32Array(places.length * 16);
    const write = (now: readonly Mat4[]): void => {
      for (const [i, m] of now.entries()) matrices.set(m, i * 16);
      transforms.write(matrices);
    };
    write(places);
    const instances = Uint32Array.from(places, (_, i) => i);
    engine.addBatch({ mesh, material: look, transforms, instances });
    return write;
  };

  // What stands still: the floor, a plinth, fourteen pillars.
  const floor = surface(1, 1, (u, v) => [(v - 0.5) * 400, 0, (u - 0.5) * 400]);
  add(engine.addMesh(floor), material.stone, [placed([0, 0, 0])]);
  const drum = lathe([[1, 0], [1, 0.98], [0.98, 1], [0, 1]]);
  const ring = Array.from({ length: 14 }, (_, i) => {
    const a = ((i + 0.5) / 14) * TURN;
    return placed([Math.cos(a) * 9, 0, Math.sin(a) * 9], [0.42, 6, 0.42]);
  });
  const post = engine.addMesh(drum);
  add(post, material.concrete, [placed([0, 0, 0], [1.7, 0.28, 1.7]), ...ring]);
  add(post, material.steel, [placed([0, 0.28, 0], [0.09, 0.42, 0.09])]);

  // A gimbal: three rings, each hung in the one around it, and a brass rotor in the middle.
  const outer = add(engine.addMesh(hoop(1.5, 0.075, 0.13)), material.paint, [placed([0, 0, 0])]);
  const middle = add(engine.addMesh(hoop(1.2, 0.055, 0.1)), material.steel, [placed([0, 0, 0])]);
  const inner = add(engine.addMesh(hoop(0.94, 0.05, 0.085)), material.enamel, [placed([0, 0, 0])]);
  const wheel = lathe([
    ...([[0, -0.86], [0.035, -0.86], [0.035, -0.12], [0.5, -0.05], [0.5, -0.15]] as const),
    ...([[0.6, -0.15], [0.62, -0.13], [0.62, 0.13], [0.6, 0.15], [0.5, 0.15]] as const),
    ...([[0.5, 0.05], [0.035, 0.12], [0.035, 0.86], [0, 0.86]] as const),
  ]);
  const rotor = add(engine.addMesh(wheel), material.brass, [placed([0, 0, 0])]);
  const pins = add(post, material.steel, Array.from({ length: 4 }, () => placed([0, 0, 0])));

  // The floor mirrors, and what the pillars enclose is seen in the paint.
  engine.setMirror({ height: 0, min: [-40, -40], max: [40, 40] });
  engine.setReflectionProbes([{ position: [0, 2.2, 4], min: [-9, 0, -9], max: [9, 7, 9] }]);
  Object.assign(environment, { rain: 0, wetness: 0, clouds: 0.42 });

  return {
    engine,
    look(shape, around, above) {
      // In a wide picture the gimbal stands right of the middle, in a tall one the camera steps back.
      const away = shape > 1.2 ? 6.6 : 5.4 / shape + 2;
      const aside = shape > 1.2 ? -1.5 : 0;
      const [c, s] = [Math.cos(around + 0.2), Math.sin(around + 0.2)];
      const up = 0.12 - above;
      camera.position.set([s * away + c * aside, Math.max(0.3, 2 - up * away), c * away - s * aside]);
      camera.target.set([c * aside, shape > 1.2 ? 1.95 : 1.2, -s * aside]);
      camera.fov = 0.8;
    },
    turn(time) {
      const by = (parent: Mat4, m: Mat4): Mat4 => multiply(mat4(), parent, m);
      const first = by(placed([0, 2.2, 0]), turned("y", 0.5 + time * 0.22));
      const second = by(first, turned("x", 0.75 + time * 0.31));
      const third = by(second, turned("y", 0.9 + time * 0.43));
      outer([first]);
      middle([second]);
      inner([third]);
      rotor([third]);
      pins([
        by(second, pin("x", 1.23)),
        by(second, pin("x", -1.47)),
        by(third, pin("y", 0.96)),
        by(third, pin("y", -1.18)),
      ]);
    },
    setHour(hour) {
      const angle = ((hour - 6) / 24) * TURN;
      const height = Math.sin(angle);
      const night = smooth(0, -0.3, height);
      const day = smooth(-0.02, 0.1, height);
      const high = smooth(0, 0.6, height);
      // Below the horizon the moon takes over, at a moment when neither gives light.
      const sun: V3 = height < 0 ? [0.5, 0.55, -0.6] : [Math.cos(angle), height * 0.9 + 0.01, -0.45];
      const length = Math.hypot(...sun);
      environment.sun.direction = sun.map((x) => x / length) as V3;
      environment.sun.color =
        height < 0
          ? [0.62 * night, 0.8 * night, 1.2 * night]
          : [3 * day, (1.2 + 1.7 * high) * day, (0.45 + 2.15 * high) * day];
      environment.night = night;
      environment.sky = Math.max(0.12, 3.2 * smooth(-0.12, 0, height));
      environment.exposure = 1.1 - 0.3 * high;
      environment.fogDensity = 0.0025;

      // Every second pillar carries a lamp.
      const lit = 1 - smooth(-0.1, 0.12, height);
      lights.count = 0;
      if (lit === 0) return;
      for (let i = 0; i < 14; i += 2) {
        const a = ((i + 0.5) / 14) * TURN;
        const color: V3 = i % 4 === 0 ? [190, 92, 32] : [36, 84, 190];
        addLight(lights, {
          kind: LightKind.spot,
          position: [Math.cos(a) * 8.3, 5.9, Math.sin(a) * 8.3],
          direction: [-Math.cos(a) * 0.913, -0.407, -Math.sin(a) * 0.913],
          color: color.map((c) => c * lit) as V3,
          range: 18,
          inner: 0.12,
          outer: 0.34,
          castsShadow: true,
        });
      }
    },
  };
}
