/** Corner flags: a post on a spring that leans with the wind and a cloth that ripples, four of them as one skin. */
import type { MeshData, SkinDesc } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { linear } from "../colour";
import type { Part, Stage } from "../part";
import { HALF_LENGTH, HALF_WIDTH } from "../pitch";

const HEIGHT = 1.5;
const RADIUS = 0.025;
/** Of the cloth: along the fly and down the post. */
const FLY = 0.45;
const DROP = 0.35;
const TOP = HEIGHT - 0.015;
/** Bones per flag: the foot, the post's middle and top, then the cloth from the hoist on. */
const STATIONS = 6;
export const BONES = 3 + STATIONS;
const SEGMENT = FLY / (STATIONS - 1);

const PLACES: readonly V3[] = [-1, 1].flatMap((x) =>
  [-1, 1].map((z): V3 => [x * HALF_LENGTH, 0, z * HALF_WIDTH]),
);

/** Bone and share for a vertex: between bones `a` and `b` at `t`. */
type Bind = (x: number, y: number) => [a: number, b: number, t: number];

const onPost: Bind = (_, y) => {
  const h = Math.min(1, y / HEIGHT) * 2;
  const i = Math.min(1, Math.floor(h));
  return [i, i + 1, h - i];
};
const onCloth: Bind = (x) => {
  const s = Math.min(STATIONS - 1, Math.max(0, x / SEGMENT));
  const i = Math.min(STATIONS - 2, Math.floor(s));
  return [3 + i, 4 + i, s - i];
};

function skinOf(mesh: MeshData, bind: Bind): SkinDesc {
  const count = mesh.vertices.length / 8;
  const vertices = new Float32Array(mesh.vertices.length * 4);
  const joints = new Uint8Array(count * 16);
  const weights = new Uint8Array(count * 16);
  const indices = new Uint32Array(mesh.indices.length * 4);
  for (let f = 0; f < 4; f++) {
    vertices.set(mesh.vertices, f * mesh.vertices.length);
    indices.set(
      mesh.indices.map((i) => i + f * count),
      f * mesh.indices.length,
    );
    for (let i = 0; i < count; i++) {
      const [a, b, t] = bind(mesh.vertices[i * 8]!, mesh.vertices[i * 8 + 1]!);
      const at = (f * count + i) * 4;
      joints.set([f * BONES + a, f * BONES + b], at);
      const second = Math.round(t * 255);
      weights.set([255 - second, second], at);
    }
  }
  return { mesh: { vertices, indices }, joints, weights, bones: BONES * 4 };
}

/** One half of the cloth, cut along the diagonal, both faces; in the flag's rest space, the fly along +x. */
function half(upper: boolean): MeshData {
  const [nx, ny] = [16, 6];
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const face of [1, -1]) {
    const first = vertices.length / 8;
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= ny; j++) {
        const u = i / nx;
        // From the edge to the diagonal, which falls from the top at the post to the foot at the fly.
        const v = upper ? (j / ny) * (1 - u) : 1 - u + (j / ny) * u;
        vertices.push(u * FLY, TOP - v * DROP, 0, 0, 0, face, u * FLY, v * DROP);
      }
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const a = first + i * (ny + 1) + j;
        const b = a + ny + 1;
        const quad = [a, a + 1, b, b, a + 1, b + 1];
        // Counter-clockwise seen from the side of the normal.
        indices.push(...(face > 0 ? quad : quad.toReversed()));
      }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

function post(): MeshData {
  const mesher = new Mesher();
  mesher.pipe(
    Array.from({ length: 9 }, (_, i): V3 => [0, 0.14 + ((HEIGHT - 0.14) * i) / 8, 0]),
    RADIUS,
    12,
  );
  // The spring at the foot, and the cap.
  const coil: V3[] = [];
  for (let k = 0; k <= 96; k++) {
    const a = (k / 96) * Math.PI * 2 * 7;
    coil.push([Math.cos(a) * 0.02, 0.008 + (k / 96) * 0.13, Math.sin(a) * 0.02]);
  }
  mesher.pipe(coil, 0.0065, 6);
  mesher.lathe(
    [
      [HEIGHT, RADIUS],
      [HEIGHT + 0.015, 0.016],
      [HEIGHT + 0.018, 0],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  return mesher.build(40);
}

/** White post, then the two halves of the cloth. */
export const flagMeshes = (): SkinDesc[] => [
  skinOf(post(), onPost),
  skinOf(half(true), onCloth),
  skinOf(half(false), onCloth),
];

/** Writes bone `b`: turned by `yaw` about the upright line through `rest`, which goes to `to`. */
function put(
  out: Float32Array,
  b: number,
  yaw: number,
  rest: number,
  restY: number,
  x: number,
  y: number,
  z: number,
): void {
  const m = b * 16;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  out.fill(0, m, m + 16);
  out[m] = c;
  out[m + 2] = s;
  out[m + 5] = 1;
  out[m + 8] = -s;
  out[m + 10] = c;
  out[m + 12] = x - c * rest;
  out[m + 13] = y - restY;
  out[m + 14] = z - s * rest;
  out[m + 15] = 1;
}

/** The matrices of flag `f` standing at `at`, in wind `wind` (m/s in x and z) at `time`. */
export function poseFlag(
  out: Float32Array,
  f: number,
  at: V3,
  wind: readonly [number, number],
  time: number,
): void {
  const speed = Math.hypot(wind[0], wind[1]);
  const down = speed > 0.01 ? Math.atan2(wind[1], wind[0]) : f * 1.7;
  const phase = f * 2.1;
  const gust = 1 + 0.25 * Math.sin(time * 0.9 + phase) + 0.15 * Math.sin(time * 2.3 + phase * 2);
  const blow = speed * gust;
  // The post gives on its spring.
  const lean = Math.min(0.06, blow * blow * 0.0015);
  const [dx, dz] = [Math.cos(down) * lean, Math.sin(down) * lean];
  const first = f * BONES;
  put(out, first, 0, 0, 0, at[0], at[1], at[2]);
  put(out, first + 1, 0, 0, HEIGHT / 2, at[0] + dx * 0.3, at[1] + HEIGHT / 2, at[2] + dz * 0.3);
  put(out, first + 2, 0, 0, HEIGHT, at[0] + dx, at[1] + HEIGHT, at[2] + dz);
  // How far the fly stands out: 0 it hangs.
  const streams = blow / (blow + 1);
  const flutter = Math.min(0.75, 0.2 + blow * 0.12) * Math.min(1, blow * 2);
  const beat = 5 + blow * 1.8;
  let x = at[0] + dx * (TOP / HEIGHT);
  let y = at[1] + TOP;
  let z = at[2] + dz * (TOP / HEIGHT);
  for (let k = 0; k < STATIONS; k++) {
    const far = k / (STATIONS - 1);
    const wave = Math.sin(time * beat + phase - k * 1.25) * flutter * (0.35 + 0.65 * far);
    const yaw = down + wave;
    put(out, first + 3 + k, yaw, k * SEGMENT, TOP, x, y, z);
    // The next one hangs lower the less the wind holds it.
    const fall = (1 - streams) * 1.35 + 0.12 + 0.08 * Math.sin(time * beat * 0.7 - k);
    const next =
      down + Math.sin(time * beat + phase - (k + 1) * 1.25) * flutter * (0.35 + 0.65 * far);
    x += Math.cos(next) * Math.cos(fall) * SEGMENT;
    z += Math.sin(next) * Math.cos(fall) * SEGMENT;
    y -= Math.sin(fall) * SEGMENT;
  }
}

export function createFlags({ engine, fixture }: Stage): Part {
  const [kit] = fixture.kits;
  const looks = [
    engine.addMaterial({ baseColor: [0.8, 0.82, 0.8], roughness: 0.35 }),
    engine.addMaterial({ baseColor: linear(kit.shirt), roughness: 0.7 }),
    engine.addMaterial({ baseColor: linear(kit.second), roughness: 0.7 }),
  ];
  const characters = flagMeshes().map((mesh, i) => ({
    skin: engine.addSkin(mesh),
    look: looks[i]!,
  }));
  // All three share the matrices.
  const first = engine.addCharacter(characters[0]!.skin, characters[0]!.look);
  for (const { skin, look } of characters.slice(1)) engine.addCharacter(skin, look, first);
  const { environment } = engine;
  return {
    update(_, time) {
      for (let f = 0; f < 4; f++) poseFlag(first.matrices, f, PLACES[f]!, environment.wind, time);
    },
  };
}
