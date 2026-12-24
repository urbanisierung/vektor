/**
 * Characters: a compute pass bends the vertices of each into a skinned copy of its mesh (geometry.ts),
 * which every pass then draws like any other. Vertices are relative to the root, the translation of
 * the first bone when last bent, and the batch's transform is that translation.
 */
import {
  type Batch,
  type Character,
  type EngineContext,
  type Frame,
  type MaterialId,
  type SkinDesc,
  type SkinId,
  type Transforms,
  VERTEX_FLOATS,
} from "../api";
import { type Scene } from "./scene";
import shader from "./skin.wgsl?raw";

const WORKGROUP = 64;
/** Dynamic uniform offsets are multiples of this. */
const JOB_BYTES = 256;
const JOB_WORDS = JOB_BYTES / 4;
/** The size of `Job` in skin.wgsl. */
const JOB_SIZE = 64;
const enum Mode {
  bend = 0,
  fresh = 1,
  settle = 2,
  none = 3,
}

/**
 * What the shader does to vertex `i`, with `matrices` relative to the root: position, normal and uv
 * into `out`.
 */
export function bendVertex(
  vertices: Float32Array,
  joints: Uint8Array,
  weights: Uint8Array,
  matrices: Float32Array,
  i: number,
  out: Float32Array,
): void {
  const v = i * VERTEX_FLOATS;
  out.fill(0, 0, 6);
  for (let k = 0; k < 4; k++) {
    const weight = weights[i * 4 + k]! / 255;
    const m = joints[i * 4 + k]! * 16;
    for (let axis = 0; axis < 3; axis++) {
      let position = matrices[m + 12 + axis]!;
      let normal = 0;
      for (let c = 0; c < 3; c++) {
        position += matrices[m + c * 4 + axis]! * vertices[v + c]!;
        normal += matrices[m + c * 4 + axis]! * vertices[v + 3 + c]!;
      }
      out[axis]! += position * weight;
      out[3 + axis]! += normal * weight;
    }
  }
  const length = Math.hypot(out[3]!, out[4]!, out[5]!);
  for (let axis = 3; axis < 6; axis++) out[axis]! /= length;
  out[6] = vertices[v + 6]!;
  out[7] = vertices[v + 7]!;
}

/**
 * Per bone, a sphere (xyz, radius) in the rest pose around the vertices it moves. A radius below 0:
 * it moves none.
 */
export function boneSpheres(
  vertices: Float32Array,
  joints: Uint8Array,
  weights: Uint8Array,
  bones: number,
): Float32Array<ArrayBuffer> {
  const min = new Float64Array(bones * 3).fill(Infinity);
  const max = new Float64Array(bones * 3).fill(-Infinity);
  const each = (visit: (bone: number, vertex: number) => void): void => {
    for (let i = 0; i < weights.length; i++) {
      if (weights[i]! > 0) visit(joints[i]!, (i >> 2) * VERTEX_FLOATS);
    }
  };
  each((b, v) => {
    for (let axis = 0; axis < 3; axis++) {
      min[b * 3 + axis] = Math.min(min[b * 3 + axis]!, vertices[v + axis]!);
      max[b * 3 + axis] = Math.max(max[b * 3 + axis]!, vertices[v + axis]!);
    }
  });
  const spheres = new Float32Array(bones * 4);
  for (let b = 0; b < bones; b++) {
    for (let axis = 0; axis < 3; axis++) {
      spheres[b * 4 + axis] = (min[b * 3 + axis]! + max[b * 3 + axis]!) / 2;
    }
    spheres[b * 4 + 3] = -1;
  }
  each((b, v) => {
    const away = Math.hypot(
      vertices[v]! - spheres[b * 4]!,
      vertices[v + 1]! - spheres[b * 4 + 1]!,
      vertices[v + 2]! - spheres[b * 4 + 2]!,
    );
    spheres[b * 4 + 3] = Math.max(spheres[b * 4 + 3]!, away * (1 + 1e-6));
  });
  return spheres;
}

/**
 * One sphere (xyz, radius into `out`) around everything `spheres` become under the matrices from
 * `at` on. A blend of bones lies between what each makes of the vertex, so it is inside too.
 */
export function skinBounds(
  spheres: Float32Array,
  matrices: Float32Array,
  at: number,
  out: Float32Array,
): void {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  // Twice: the centre of the box around the spheres, then the radius around it.
  for (let pass = 0; pass < 2; pass++) {
    let radius = 0;
    for (let b = 0; b * 4 < spheres.length; b++) {
      const rest = spheres[b * 4 + 3]!;
      if (rest < 0) continue;
      const m = at + b * 16;
      const x = spheres[b * 4]!;
      const y = spheres[b * 4 + 1]!;
      const z = spheres[b * 4 + 2]!;
      const cx = matrices[m]! * x + matrices[m + 4]! * y + matrices[m + 8]! * z + matrices[m + 12]!;
      const cy =
        matrices[m + 1]! * x + matrices[m + 5]! * y + matrices[m + 9]! * z + matrices[m + 13]!;
      const cz =
        matrices[m + 2]! * x + matrices[m + 6]! * y + matrices[m + 10]! * z + matrices[m + 14]!;
      // At least the largest stretch, shear included; the largest scale if the axes are square.
      const ab = Math.abs(dot(matrices, m, m + 4));
      const ac = Math.abs(dot(matrices, m, m + 8));
      const bc = Math.abs(dot(matrices, m + 4, m + 8));
      const r =
        rest *
        Math.sqrt(
          Math.max(
            dot(matrices, m, m) + ab + ac,
            dot(matrices, m + 4, m + 4) + ab + bc,
            dot(matrices, m + 8, m + 8) + ac + bc,
          ),
        );
      if (pass === 0) {
        minX = Math.min(minX, cx - r);
        minY = Math.min(minY, cy - r);
        minZ = Math.min(minZ, cz - r);
        maxX = Math.max(maxX, cx + r);
        maxY = Math.max(maxY, cy + r);
        maxZ = Math.max(maxZ, cz + r);
      } else {
        radius = Math.max(radius, Math.hypot(cx - out[0]!, cy - out[1]!, cz - out[2]!) + r);
      }
    }
    if (pass === 0) {
      out[0] = (minX + maxX) / 2;
      out[1] = (minY + maxY) / 2;
      out[2] = (minZ + maxZ) / 2;
    } else {
      // Room for the GPU's rounding.
      out[3] = radius * (1 + 1e-5) + 1e-4;
    }
  }
}

function dot(m: Float32Array, a: number, b: number): number {
  return m[a]! * m[b]! + m[a + 1]! * m[b + 1]! + m[a + 2]! * m[b + 2]!;
}

interface Skin {
  vertices: number;
  mesh: ReturnType<Scene["addMesh"]>;
  bones: number;
  skinAt: number;
  spheres: Float32Array<ArrayBuffer>;
}

/** One bent copy of a skin's mesh and the characters that draw it. */
interface Body {
  skin: Skin;
  copy: ReturnType<Scene["geometry"]["addSkinnedCopy"]>;
  users: { character: Character; batch: Batch }[];
  /** Some user was visible last frame. */
  live: boolean;
  /** Its previous positions may differ from its current ones. */
  unsettled: boolean;
  mode: Mode;
}

/** The bodies that share one matrices array. */
interface Rig {
  /** Of its first character; staggers the rates. */
  index: number;
  matrices: Float32Array<ArrayBuffer>;
  transforms: Transforms;
  /** What was last written to `transforms`: the root as a matrix. */
  root: Float32Array<ArrayBuffer>;
  /** The scene has uploaded `transforms` at least once. */
  sent: boolean;
  bodies: Body[];
}

export function createSkin(ctx: EngineContext, scene: Scene) {
  const { device } = ctx;
  const skins: (Skin | undefined)[] = [];
  const rigs: Rig[] = [];
  const spare: Transforms[] = []; // of rigs that are gone
  const owners = new Map<Character, { rig: Rig; body: Body }>();
  let characters = 0;
  let bodyCount = 0;
  let boneCount = 0;
  let frame = 0;

  // Group 0 stays empty, as in cull.ts.
  const createPipeline = () => {
    const visibility = GPUShaderStage.COMPUTE;
    const none = device.createBindGroupLayout({ label: "none", entries: [] });
    const layout = device.createBindGroupLayout({
      label: "skin",
      entries: [
        { binding: 0, visibility, buffer: { type: "storage" } },
        { binding: 1, visibility, buffer: { type: "read-only-storage" } },
        { binding: 2, visibility, buffer: { type: "uniform", hasDynamicOffset: true } },
      ],
    });
    return {
      layout,
      none: device.createBindGroup({ label: "none", layout: none, entries: [] }),
      pipeline: device.createComputePipeline({
        label: "skin",
        layout: device.createPipelineLayout({ bindGroupLayouts: [none, layout] }),
        compute: {
          module: device.createShaderModule({ label: "skin", code: ctx.common + shader }),
          entryPoint: "cs",
        },
      }),
    };
  };
  let gpu: ReturnType<typeof createPipeline> | undefined;

  // Room for every rig's matrices and every body's job; grown when characters were added.
  let matrices = new Float32Array(0);
  let jobs = new Float32Array(0);
  let jobWords = new Uint32Array(0);
  let matrixBuffer: GPUBuffer | undefined;
  let jobBuffer: GPUBuffer | undefined;
  let group: GPUBindGroup;
  let built = -1; // the geometry version in `group`
  const reserve = (): void => {
    if (matrices.length === boneCount * 16 && jobs.length === bodyCount * JOB_WORDS) return;
    matrices = new Float32Array(boneCount * 16);
    jobs = new Float32Array(bodyCount * JOB_WORDS);
    jobWords = new Uint32Array(jobs.buffer);
    matrixBuffer?.destroy();
    jobBuffer?.destroy();
    matrixBuffer = device.createBuffer({
      label: "skin matrices",
      size: matrices.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    jobBuffer = device.createBuffer({
      label: "skin jobs",
      size: jobs.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    built = -1;
  };

  const sphere = new Float32Array(4);
  const shift = new Float32Array(3);
  const offset = new Uint32Array(1);
  const passDesc: GPUComputePassDescriptor = { label: "skin" };
  let jobCount = 0;
  let floats = 0; // of `matrices` used this frame

  const addJob = (body: Body, matrixAt: number): void => {
    const o = jobCount++ * JOB_WORDS;
    const { copy, skin, mode } = body;
    if (mode !== Mode.settle) {
      skinBounds(skin.spheres, matrices, matrixAt * 16, sphere);
      jobs.set(sphere, o);
      jobs.set(shift, o + 4);
    }
    jobWords[o + 7] = mode;
    jobWords[o + 8] = copy.restAt;
    jobWords[o + 9] = skin.skinAt;
    jobWords[o + 10] = copy.vertexAt;
    jobWords[o + 11] = copy.previousAt;
    jobWords[o + 12] = copy.vertexCount;
    jobWords[o + 13] = matrixAt;
    jobWords[o + 14] = copy.clusterAt;
    jobWords[o + 15] = copy.clusterCount;
  };

  /** Gives back the vertices of bodies that nobody shows: before any are taken. */
  const release = (): void => {
    for (const rig of rigs) {
      for (const body of rig.bodies) {
        let shown = false;
        for (const user of body.users) shown ||= user.character.visible;
        if (!shown) body.copy.release();
      }
    }
  };

  /** Shows the batches and decides what happens to the body; true if it is bent. */
  const plan = (body: Body, index: number): boolean => {
    let rate = Infinity;
    for (const { character, batch } of body.users) {
      batch.visible = character.visible;
      if (character.visible) rate = Math.min(rate, Math.max(1, Math.round(character.rate ?? 1)));
    }
    const visible = rate !== Infinity;
    // Before the pass: it may replace the geometry buffer.
    if (visible) body.copy.hold();
    const due = visible && (!body.live || (frame + index) % rate === 0);
    body.mode = due
      ? body.live
        ? Mode.bend
        : Mode.fresh
      : visible && body.unsettled
        ? Mode.settle
        : Mode.none;
    body.live = visible;
    return due;
  };

  const prepare = (rig: Rig): void => {
    let bending = false;
    for (const body of rig.bodies) bending = plan(body, rig.index) || bending;
    const matrixAt = floats / 16;
    if (bending) {
      const { root } = rig;
      const bones = rig.matrices;
      for (let axis = 0; axis < 3; axis++) {
        shift[axis] = rig.sent ? bones[12 + axis]! - root[12 + axis]! : 0;
        root[12 + axis] = bones[12 + axis]!;
      }
      rig.transforms.write(root);
      matrices.set(bones, floats);
      for (let m = floats; m < floats + bones.length; m += 16) {
        for (let axis = 0; axis < 3; axis++) matrices[m + 12 + axis]! -= root[12 + axis]!;
      }
      floats += bones.length;
    }
    rig.sent = true; // the scene uploads right after this
    for (const body of rig.bodies) {
      if (body.mode === Mode.none) continue;
      addJob(body, matrixAt);
      body.unsettled = body.mode !== Mode.settle;
    }
  };

  const createRig = (bones: number): Rig => {
    const made = new Float32Array(bones * 16);
    for (let i = 0; i < made.length; i += 16)
      made[i] = made[i + 5] = made[i + 10] = made[i + 15] = 1;
    const transforms = spare.pop() ?? scene.createTransforms(1);
    const root = made.slice(0, 16);
    // Twice, so that it does not count as part of the static scene.
    transforms.write(root);
    transforms.write(root);
    const rig = { index: characters, matrices: made, transforms, root, sent: false, bodies: [] };
    rigs.push(rig);
    boneCount += bones;
    return rig;
  };

  const createBody = (skin: Skin, rig: Rig): Body => {
    const copy = scene.geometry.addSkinnedCopy(skin.mesh);
    const body = { skin, copy, users: [], live: false, unsettled: false, mode: Mode.none };
    rig.bodies.push(body);
    bodyCount++;
    return body;
  };

  return {
    addSkin({ mesh, joints, weights, bones }: SkinDesc): SkinId {
      const vertices = mesh.vertices.length / VERTEX_FLOATS;
      if (joints.length !== vertices * 4 || weights.length !== vertices * 4)
        throw new RangeError("a skin needs four joints and weights per vertex");
      gpu ??= createPipeline();
      const id = scene.addMesh(mesh, true);
      // Per vertex: a word of joints, then a word of weights.
      const packed = new Uint8Array(vertices * 8);
      for (let i = 0; i < vertices; i++) {
        packed.set(joints.subarray(i * 4, i * 4 + 4), i * 8);
        packed.set(weights.subarray(i * 4, i * 4 + 4), i * 8 + 4);
      }
      const skinAt = scene.geometry.allocMesh(vertices * 2);
      scene.geometry.writeWords(skinAt, packed);
      const spheres = boneSpheres(mesh.vertices, joints, weights, bones);
      skins.push({ vertices, mesh: id, bones, skinAt, spheres });
      return (skins.length - 1) as SkinId;
    },
    addCharacter(id: SkinId, material: MaterialId, like?: Character): Character {
      const skin = skins[id];
      if (!skin) throw new RangeError("unknown skin");
      const owner = like && owners.get(like);
      if (like && !owner) throw new RangeError("a character from another engine");
      if (owner && owner.body.skin.bones !== skin.bones) {
        throw new RangeError("a character shares matrices only with the same bones");
      }
      const rig = owner?.rig ?? createRig(skin.bones);
      const body = rig.bodies.find((b) => b.skin === skin) ?? createBody(skin, rig);
      const batch = scene.addBatch({
        mesh: body.copy.mesh,
        material,
        transforms: rig.transforms,
        instances: new Uint32Array([0]),
      });
      const character: Character = { visible: true, matrices: rig.matrices };
      body.users.push({ character, batch });
      owners.set(character, { rig, body });
      characters++;
      return character;
    },
    removeSkin(id: SkinId): void {
      const skin = skins[id];
      if (!skin) throw new RangeError("unknown skin");
      for (let r = rigs.length - 1; r >= 0; r--) {
        const rig = rigs[r]!;
        const at = rig.bodies.findIndex((b) => b.skin === skin);
        if (at < 0) continue;
        const [body] = rig.bodies.splice(at, 1);
        for (const { character, batch } of body!.users) {
          scene.removeBatch(batch);
          owners.delete(character);
        }
        scene.geometry.removeSkinnedCopy(body!.copy);
        bodyCount--;
        if (rig.bodies.length > 0) continue;
        rigs.splice(r, 1);
        spare.push(rig.transforms);
        boneCount -= skin.bones;
      }
      scene.geometry.freeMesh(skin.skinAt, skin.vertices * 2);
      scene.removeMesh(skin.mesh);
      skins[id] = undefined;
    },
    /** Once per frame, before the scene uploads and culls. */
    update(at: Pick<Frame, "encoder" | "timestamps">): void {
      if (!gpu) return;
      frame++;
      reserve();
      jobCount = 0;
      floats = 0;
      release();
      for (const rig of rigs) prepare(rig);
      if (jobCount === 0) return;
      if (floats > 0) device.queue.writeBuffer(matrixBuffer!, 0, matrices, 0, floats);
      device.queue.writeBuffer(jobBuffer!, 0, jobs, 0, jobCount * JOB_WORDS);
      if (built !== scene.geometry.version) {
        built = scene.geometry.version;
        group = device.createBindGroup({
          label: "skin",
          layout: gpu.layout,
          entries: [
            { binding: 0, resource: { buffer: scene.geometry.geometry } },
            { binding: 1, resource: { buffer: matrixBuffer! } },
            { binding: 2, resource: { buffer: jobBuffer!, size: JOB_SIZE } },
          ],
        });
      }
      passDesc.timestampWrites = at.timestamps("skin").timestampWrites as
        | GPUComputePassTimestampWrites
        | undefined;
      const pass = at.encoder.beginComputePass(passDesc);
      pass.setPipeline(gpu.pipeline);
      pass.setBindGroup(0, gpu.none);
      for (let j = 0; j < jobCount; j++) {
        offset[0] = j * JOB_BYTES;
        pass.setBindGroup(1, group, offset, 0, 1);
        const o = j * JOB_WORDS;
        const count = Math.max(jobWords[o + 12]!, jobWords[o + 15]!);
        pass.dispatchWorkgroups(Math.ceil(count / WORKGROUP));
      }
      pass.end();
    },
    destroy(): void {
      matrixBuffer?.destroy();
      jobBuffer?.destroy();
    },
  };
}
