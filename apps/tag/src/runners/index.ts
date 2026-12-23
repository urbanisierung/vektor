/** The runners: one set of part meshes, drawn once per seat, posed by `pose.ts`. */
import type { Batch, Engine, MaterialId, MeshData, MeshId, Transforms } from "@vektor/engine";
import { Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import type { Mesher } from "@vektor/shell";
import { HUNTER_COLOR, SEAT_COLORS } from "../ui";
import { createHands, type View } from "./hands";
import { band, blade, buildPart, hull, type PartName, PARTS, slit } from "./mesh-parts";
import { Bone, BONES, createPoses } from "./pose";

/** Outline thickness in the hull mesh; further out it is scaled up. */
const EDGE = 0.01;
const EDGE_PER_METRE = 0.0016;
const CREASE = 38;

/** The bones each part hangs on. */
const BONE_OF: Record<PartName, readonly number[]> = {
  pelvis: [Bone.pelvis],
  abdomen: [Bone.abdomen],
  chest: [Bone.chest],
  head: [Bone.head],
  upperArm: [Bone.upperArmL, Bone.upperArmR],
  forearm: [Bone.forearmL, Bone.forearmR],
  handL: [Bone.handL],
  handR: [Bone.handR],
  openHand: [Bone.handR],
  thigh: [Bone.thighL, Bone.thighR],
  shin: [Bone.shinL, Bone.shinR],
  foot: [Bone.footL, Bone.footR],
};
const NOT_OUTLINED: readonly PartName[] = ["abdomen", "openHand"];

/** Column-major placement: turned by `yaw`, scaled, moved; `lean` shears z along y. */
function local(
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  yaw = 0,
  lean = 0,
): Float32Array {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return new Float32Array([
    c * sx,
    0,
    -s * sx,
    0,
    0,
    sy,
    lean,
    0,
    s * sz,
    0,
    c * sz,
    0,
    x,
    y,
    z,
    1,
  ]);
}

/** Accents: which bone, and where on it. */
const BANDS: readonly (readonly [number, Float32Array])[] = [
  [Bone.upperArmL, local(0, -0.038, 0, 0.0605, 0.034, 0.064)],
  [Bone.upperArmR, local(0, -0.038, 0, 0.0605, 0.034, 0.064)],
  [Bone.forearmL, local(0, -0.168, 0, 0.0405, 0.058, 0.0405)],
  [Bone.forearmR, local(0, -0.168, 0, 0.0405, 0.058, 0.0405)],
];
const BLADES: readonly (readonly [number, Float32Array])[] = [
  [Bone.shinL, local(0, -0.19, -0.047, 0.036, 0.2, 0.01, 0, -0.016)],
  [Bone.shinR, local(0, -0.19, -0.047, 0.036, 0.2, 0.01, 0, -0.016)],
  [Bone.chest, local(0, 0.215, 0.085, 0.17, 0.135, 0.02, Math.PI)],
];

const seats = (first: number, count: number): Uint32Array<ArrayBuffer> =>
  Uint32Array.from({ length: count }, (_, i) => first + i);

interface Group {
  transforms: Transforms;
  data: Float32Array<ArrayBuffer>;
}

export function createRunners(engine: Engine): {
  /** `own` is the local seat: drawn only when `third` (stills), else only its arms are. */
  update(
    floats: Float32Array,
    hunters: number,
    own: number,
    camera: View,
    dt: number,
    time: number,
    third: boolean,
  ): void;
  /** Where the feet of a seat last struck: call after update; bit 0 left, bit 1 right, set only in the frame of the strike. */
  readonly strikes: Uint8Array;
} {
  const poses = createPoses();
  const hands = createHands();
  const group = (count: number): Group => ({
    transforms: engine.createTransforms(count),
    data: new Float32Array(count * 16),
  });
  const mesh = (m: Mesher): MeshId => engine.addMesh(m.build(CREASE));
  const batch = (
    id: MeshId,
    material: MaterialId,
    g: Group,
    instances: Uint32Array<ArrayBuffer>,
    castsShadow = true,
  ): Batch =>
    engine.addBatch({ mesh: id, material, transforms: g.transforms, instances, castsShadow });
  const glow = (r: number, g: number, b: number): MaterialId =>
    engine.addMaterial({ baseColor: [0, 0, 0], roughness: 1, emissive: [r, g, b] });

  const shell = engine.addMaterial({ baseColor: [0.6, 0.59, 0.56], roughness: 0.45 });
  const dark = engine.addMaterial({ baseColor: [0.025, 0.027, 0.032], roughness: 0.55 });
  const visor = engine.addMaterial({
    baseColor: [0.04, 0.055, 0.075],
    roughness: 0.08,
    metallic: 0.8,
  });
  const [r, g, b] = HUNTER_COLOR;
  const burning = glow(r * 6, g * 6, b * 6);

  const parts = PARTS.map((name) => {
    const bones = BONE_OF[name];
    const count = SEATS * bones.length;
    const all = seats(0, count);
    const part = buildPart(name);
    const body = group(count);
    if (part.shell) batch(mesh(part.shell), shell, body, all);
    batch(mesh(part.dark), dark, body, all);
    if (part.visor) batch(mesh(part.visor), visor, body, all);
    let outline: Group | undefined;
    const centre = new Float64Array(3);
    const half = new Float64Array(3);
    if (!NOT_OUTLINED.includes(name)) {
      const meshers = [part.shell, part.dark].filter((m) => m !== undefined);
      const data: MeshData = hull(meshers, EDGE);
      for (let k = 0; k < 3; k++) {
        let min = Infinity;
        let max = -Infinity;
        for (let v = k; v < data.vertices.length; v += 8) {
          min = Math.min(min, data.vertices[v]!);
          max = Math.max(max, data.vertices[v]!);
        }
        centre[k] = (min + max) / 2;
        half[k] = (max - min) / 2;
      }
      outline = group(count);
      batch(engine.addMesh(data), burning, outline, all, false);
    }
    return { name, bones, body, outline, centre, half };
  });

  const head = parts.find((p) => p.name === "head")!;
  const slitMesh = mesh(slit());
  const slits = group(SEATS);
  const hunterSlits = group(SEATS);
  const bands = group(SEATS * BANDS.length);
  const blades = group(SEATS * BLADES.length);
  const bandMesh = mesh(band());
  const bladeMesh = mesh(blade());
  batch(slitMesh, burning, hunterSlits, seats(0, SEATS), false);
  /** The batches in a seat's own colour, hidden while the seat is empty. */
  const coloured = SEAT_COLORS.slice(0, SEATS).map((color, seat) => {
    const accent = engine.addMaterial({ baseColor: color, roughness: 0.35 });
    const k = 2.2 / Math.max(...color);
    return [
      batch(slitMesh, glow(color[0] * k, color[1] * k, color[2] * k), slits, seats(seat, 1), false),
      batch(bandMesh, accent, bands, seats(seat * BANDS.length, BANDS.length)),
      batch(bladeMesh, accent, blades, seats(seat * BLADES.length, BLADES.length)),
    ];
  });

  const bones = poses.matrices;

  function copy(out: Float32Array, to: number, from: number): void {
    for (let k = 0; k < 16; k++) out[to * 16 + k] = bones[from * 16 + k]!;
  }

  function wear(out: Float32Array, to: number, from: number, place: Float32Array): void {
    const o = to * 16;
    const m = from * 16;
    for (let c = 0; c < 16; c += 4) {
      for (let row = 0; row < 4; row++) {
        out[o + c + row] =
          bones[m + row]! * place[c]! +
          bones[m + 4 + row]! * place[c + 1]! +
          bones[m + 8 + row]! * place[c + 2]! +
          bones[m + 12 + row]! * place[c + 3]!;
      }
    }
  }

  function grow(
    out: Float32Array,
    to: number,
    from: number,
    centre: Float64Array,
    half: Float64Array,
    eye: Float32Array,
  ): void {
    const o = to * 16;
    const m = from * 16;
    const distance = Math.hypot(
      bones[m + 12]! - eye[0]!,
      bones[m + 13]! - eye[1]!,
      bones[m + 14]! - eye[2]!,
    );
    const more = Math.max(0, distance * EDGE_PER_METRE - EDGE);
    copy(out, to, from);
    for (let k = 0; k < 3; k++) {
      const s = (half[k]! + more) / half[k]!;
      for (let row = 0; row < 3; row++) {
        const v = bones[m + k * 4 + row]!;
        out[o + k * 4 + row] = v * s;
        out[o + 12 + row]! += v * centre[k]! * (1 - s);
      }
    }
  }

  return {
    strikes: poses.strikes,
    update(floats, hunters, own, camera, dt, time, third) {
      poses.update(floats, dt, time);
      const mine = !third && floats[own * RUNNER_STRIDE + Runner.active] !== 0;
      const open = mine && hands.update(bones, floats, own, camera, poses.phase[own]!, dt, time);

      for (const { name, bones: on, body, outline, centre, half } of parts) {
        body.data.fill(0);
        outline?.data.fill(0);
        const arm =
          name === "upperArm" ||
          name === "forearm" ||
          name === "handL" ||
          name === "handR" ||
          name === "openHand";
        for (let seat = 0; seat < SEATS; seat++) {
          if (!floats[seat * RUNNER_STRIDE + Runner.active]) continue;
          const first = mine && seat === own;
          if (first && !arm) continue;
          if (name === "openHand" && !(first && open)) continue;
          if (name === "handR" && first && open) continue;
          const hunting = !first && (hunters & (1 << seat)) !== 0;
          for (let i = 0; i < on.length; i++) {
            const to = i * SEATS + seat;
            const from = seat * BONES + on[i]!;
            copy(body.data, to, from);
            if (hunting && outline) grow(outline.data, to, from, centre, half, camera.position);
          }
        }
        body.transforms.write(body.data);
        outline?.transforms.write(outline.data);
      }

      slits.data.fill(0);
      hunterSlits.data.fill(0);
      bands.data.fill(0);
      blades.data.fill(0);
      for (let seat = 0; seat < SEATS; seat++) {
        const active = floats[seat * RUNNER_STRIDE + Runner.active] !== 0;
        const list = coloured[seat]!;
        for (let i = 0; i < list.length; i++) list[i]!.visible = active;
        if (!active) continue;
        const first = mine && seat === own;
        const at = seat * BONES;
        if (!first) {
          const hunting = (hunters & (1 << seat)) !== 0;
          copy((hunting ? hunterSlits : slits).data, seat, at + head.bones[0]!);
        }
        for (let i = 0; i < BANDS.length; i++) {
          wear(bands.data, seat * BANDS.length + i, at + BANDS[i]![0], BANDS[i]![1]);
        }
        if (first) continue;
        for (let i = 0; i < BLADES.length; i++) {
          wear(blades.data, seat * BLADES.length + i, at + BLADES[i]![0], BLADES[i]![1]);
        }
      }
      slits.transforms.write(slits.data);
      hunterSlits.transforms.write(hunterSlits.data);
      bands.transforms.write(bands.data);
      blades.transforms.write(blades.data);
    },
  };
}
