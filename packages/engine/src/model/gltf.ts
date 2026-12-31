/** Reads glTF 2.0 into plain data. Nothing here touches the GPU. */
import { type MeshData, VERTEX_FLOATS } from "../api";
import { compose, mat4 } from "../math";

type Num = Float32Array | Int8Array | Uint8Array | Int16Array | Uint16Array | Uint32Array;
interface TextureInfo {
  index: number;
  texCoord?: number;
  scale?: number;
  strength?: number;
  extensions?: {
    KHR_texture_transform?: {
      offset?: number[];
      rotation?: number;
      scale?: number[];
      texCoord?: number;
    };
  };
}
interface Accessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  normalized?: boolean;
  count: number;
  type: string;
  sparse?: {
    count: number;
    indices: { bufferView: number; byteOffset?: number; componentType: number };
    values: { bufferView: number; byteOffset?: number };
  };
}
interface Meshopt {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride: number;
  count: number;
  mode: string;
  filter?: string;
}
interface Gltf {
  asset: { version: string; minVersion?: string };
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: {
    name?: string;
    children?: number[];
    mesh?: number;
    skin?: number;
    matrix?: number[];
    translation?: number[];
    rotation?: number[];
    scale?: number[];
  }[];
  meshes?: {
    primitives: {
      attributes: Record<string, number>;
      indices?: number;
      material?: number;
      mode?: number;
      targets?: unknown[];
      extensions?: Record<string, unknown>;
    }[];
  }[];
  skins?: { joints: number[]; inverseBindMatrices?: number }[];
  animations?: {
    name?: string;
    channels: { sampler: number; target: { node?: number; path: string } }[];
    samplers: { input: number; output: number; interpolation?: string }[];
  }[];
  materials?: {
    name?: string;
    pbrMetallicRoughness?: {
      baseColorFactor?: number[];
      metallicFactor?: number;
      roughnessFactor?: number;
      baseColorTexture?: TextureInfo;
      metallicRoughnessTexture?: TextureInfo;
    };
    normalTexture?: TextureInfo;
    occlusionTexture?: TextureInfo;
    emissiveTexture?: TextureInfo;
    emissiveFactor?: number[];
    alphaMode?: string;
    alphaCutoff?: number;
    doubleSided?: boolean;
    extensions?: Record<string, Record<string, unknown>>;
  }[];
  textures?: { source?: number; extensions?: Record<string, { source: number }> }[];
  images?: { uri?: string; bufferView?: number; mimeType?: string }[];
  accessors?: Accessor[];
  bufferViews?: {
    buffer: number;
    byteOffset?: number;
    byteLength: number;
    byteStride?: number;
    extensions?: { EXT_meshopt_compression?: Meshopt; KHR_meshopt_compression?: Meshopt };
  }[];
  buffers?: { uri?: string; byteLength: number }[];
  extensionsRequired?: string[];
}

/** Indices into `ModelData.images`. */
export interface ModelMaterial {
  name: string;
  /** Linear, and how opaque. */
  color: readonly [number, number, number, number];
  metallic: number;
  roughness: number;
  emissive: readonly [number, number, number];
  clearcoat: number;
  /** `cut`: nothing is drawn where the image's alpha is not above `cutoff`. */
  alpha: "opaque" | "cut" | "glass";
  cutoff: number;
  base?: number;
  /** Roughness in green, metal in blue. */
  metalRough?: number;
  normal?: number;
  normalScale: number;
  /** In red. */
  occlusion?: number;
  occlusionStrength: number;
  glow?: number;
}
export interface ModelNode {
  name: string;
  /** Comes before its children in `ModelData.nodes`; -1 for none. */
  parent: number;
  /** Position xyz, rotation xyzw, scale xyz. */
  rest: Float32Array<ArrayBuffer>;
}
export interface ModelPart {
  mesh: MeshData;
  material: number;
  node: number;
  /** Index into `ModelData.skins`, with four bones per vertex. */
  skin?: number;
  joints?: Uint8Array<ArrayBuffer>;
  weights?: Uint8Array<ArrayBuffer>;
}
export interface ModelSkin {
  /** Nodes. */
  joints: readonly number[];
  /** A matrix per joint: from the mesh's rest pose to the joint. */
  inverse: Float32Array<ArrayBuffer>;
}
export interface ModelTrack {
  node: number;
  /** Of `ModelNode.rest`: 0 position, 3 rotation, 7 scale. */
  at: 0 | 3 | 7;
  times: Float32Array;
  /** Per time 3 numbers, 4 for a rotation; three times as many with `cubic`: in-tangent, value, out-tangent. */
  values: Float32Array;
  kind: "linear" | "step" | "cubic";
}
export interface ModelClip {
  name: string;
  /** Seconds. */
  length: number;
  tracks: readonly ModelTrack[];
}
/** A model as plain data. Metres, y up, as in the file. */
export interface ModelData {
  nodes: readonly ModelNode[];
  parts: readonly ModelPart[];
  skins: readonly ModelSkin[];
  clips: readonly ModelClip[];
  materials: readonly ModelMaterial[];
  images: readonly Blob[];
  /** Corners of the box around it at rest. */
  min: readonly [number, number, number];
  max: readonly [number, number, number];
  /** What the file has and the engine leaves out. */
  notes: readonly string[];
}
export interface LoadOptions {
  /** `MeshoptDecoder` of the package `meshoptimizer`, for files with EXT_meshopt_compression. */
  meshopt?: {
    ready: Promise<void>;
    decodeGltfBuffer(
      target: Uint8Array,
      count: number,
      size: number,
      source: Uint8Array,
      mode: string,
      filter?: string,
    ): void;
  };
  signal?: AbortSignal;
}

const KNOWN = new Set([
  "KHR_texture_transform",
  "KHR_mesh_quantization",
  "KHR_materials_emissive_strength",
  "KHR_materials_clearcoat",
  "KHR_materials_transmission",
  "KHR_materials_unlit",
  "KHR_materials_ior",
  "KHR_materials_specular",
  "KHR_materials_sheen",
  "KHR_materials_volume",
  "KHR_materials_iridescence",
  "KHR_materials_anisotropy",
  "KHR_materials_dispersion",
  "KHR_lights_punctual",
  "EXT_meshopt_compression",
  "KHR_meshopt_compression",
  "EXT_texture_webp",
  "EXT_texture_avif",
]);
const REMEDY: Record<string, string> = {
  KHR_draco_mesh_compression: "save it without Draco, for example with `gltf-transform copy`",
  KHR_texture_basisu: "save its images as WebP, for example with `gltf-transform webp`",
};
const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPES = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
} as const;
const typeOf = (component: number) => {
  const type = TYPES[component as keyof typeof TYPES];
  if (!type) throw new Error(`glTF: unknown component type ${component}`);
  return type;
};

/** Files come from anywhere: what they say about sizes and places is a number to be checked, not a fact. */
const whole = (value: number, what: string): number => {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error(`glTF: ${what} is no whole number: ${String(value)}`);
  return value;
};
/** Bytes that a file may ask for without bringing them: zeros of accessors without a buffer, packed data. */
const MOST_MADE = 2 ** 29;

const GLB = 0x46546c67;

/** The JSON of a .gltf or .glb file, and the .glb's own buffer. */
function open(file: ArrayBuffer): { gltf: Gltf; own?: Uint8Array } {
  const view = new DataView(file);
  const text = (from: number, length: number): Gltf => {
    try {
      return JSON.parse(new TextDecoder().decode(new Uint8Array(file, from, length))) as Gltf;
    } catch {
      throw new Error("glTF: this is no .glb or .gltf file");
    }
  };
  if (file.byteLength < 20 || view.getUint32(0, true) !== GLB)
    return { gltf: text(0, file.byteLength) };
  if (view.getUint32(4, true) !== 2) throw new Error("glTF: only version 2 is supported");
  let gltf: Gltf | undefined;
  let own: Uint8Array | undefined;
  const end = Math.min(view.getUint32(8, true), file.byteLength);
  for (let at = 12; at + 8 <= end;) {
    const length = view.getUint32(at, true);
    const kind = view.getUint32(at + 4, true);
    if (at + 8 + length > file.byteLength) throw new Error("glTF: the file is cut off");
    if (kind === 0x4e4f534a) gltf ??= text(at + 8, length);
    else if (kind === 0x004e4942) own ??= new Uint8Array(file, at + 8, length);
    at += 8 + length;
  }
  if (!gltf) throw new Error("glTF: the file has no content");
  return own ? { gltf, own } : { gltf };
}

/** Bytes, whether `uri` is a file beside the model or a data URI. */
async function bytes(uri: string, base: string | undefined, signal?: AbortSignal): Promise<Blob> {
  if (!uri.startsWith("data:") && base === undefined)
    throw new Error(`glTF: "${uri}" lies beside the file: load it by its address, or use a .glb`);
  const address = uri.startsWith("data:") ? uri : new URL(uri, base).href;
  const answer = await fetch(address, signal ? { signal } : {});
  if (!answer.ok) throw new Error(`glTF: ${address} answers ${answer.status}`);
  return answer.blob();
}

/** `base`: the address of the file, for what lies beside it. */
export async function readGltf(
  file: ArrayBuffer,
  base?: string,
  options: LoadOptions = {},
): Promise<ModelData> {
  const { gltf, own } = open(file);
  if (!gltf.asset?.version?.startsWith("2")) throw new Error("glTF: only version 2 is supported");
  for (const name of gltf.extensionsRequired ?? [])
    if (!KNOWN.has(name))
      throw new Error(
        `glTF: the file needs ${name}, which is not supported` +
          (REMEDY[name] ? `: ${REMEDY[name]}` : ""),
      );
  const noted = new Set<string>();
  const { signal } = options;
  const views = gltf.bufferViews ?? [];
  const meshoptOf = (v: (typeof views)[number]): Meshopt | undefined =>
    v.extensions?.EXT_meshopt_compression ?? v.extensions?.KHR_meshopt_compression;
  // Of files with meshopt one buffer is only a stand-in: it is never read, and may have no uri.
  const used = new Set(views.map((v) => meshoptOf(v)?.buffer ?? v.buffer));
  const buffers = await Promise.all(
    (gltf.buffers ?? []).map(async ({ uri }, i) => {
      if (!used.has(i)) return new Uint8Array();
      if (uri !== undefined)
        return new Uint8Array(await (await bytes(uri, base, signal)).arrayBuffer());
      if (!own) throw new Error("glTF: a buffer is missing");
      return own;
    }),
  );
  const decoder = options.meshopt;
  if (views.some(meshoptOf)) {
    if (!decoder)
      throw new Error(
        "glTF: the file has meshopt compression: pass `meshopt: MeshoptDecoder` from the package meshoptimizer",
      );
    await decoder.ready;
  }
  const slice = (buffer: number, at: number, length: number): Uint8Array => {
    const from = buffers[buffer];
    whole(at, "where a buffer view begins");
    whole(length, "the length of a buffer view");
    if (!from || at + length > from.byteLength) throw new Error("glTF: a buffer is too short");
    return from.subarray(at, at + length);
  };
  let left = MOST_MADE;
  const make = (size: number): void => {
    left -= size;
    if (left < 0) throw new Error("glTF: the file asks for too many numbers that it does not have");
  };
  const seen: (Uint8Array | undefined)[] = [];
  const viewOf = (i: number): Uint8Array => {
    const known = seen[i];
    if (known) return known;
    const v = views[i];
    if (!v) throw new Error(`glTF: there is no buffer view ${i}`);
    const packed = meshoptOf(v);
    if (!packed) return (seen[i] = slice(v.buffer, v.byteOffset ?? 0, v.byteLength));
    const size =
      whole(packed.count, "the count of a buffer view") * whole(packed.byteStride, "its stride");
    make(size);
    const out = new Uint8Array(size);
    decoder!.decodeGltfBuffer(
      out,
      packed.count,
      packed.byteStride,
      slice(packed.buffer, packed.byteOffset ?? 0, packed.byteLength),
      packed.mode,
      packed.filter,
    );
    return (seen[i] = out);
  };

  /** Numbers close together, as stored. */
  const raw = (
    view: number | undefined,
    offset: number,
    component: number,
    count: number,
    width: number,
    stride = 0,
  ): Num => {
    const type = typeOf(component);
    const row = width * type.BYTES_PER_ELEMENT;
    whole(count, "the count of an accessor");
    if (view === undefined) {
      make(count * row);
      return new type(count * width);
    }
    const from = viewOf(view);
    const step = whole(stride, "a stride") || row;
    whole(offset, "the offset of an accessor");
    if (count > 0 && offset + step * (count - 1) + row > from.byteLength)
      throw new Error("glTF: an accessor reaches beyond its buffer view");
    // With a stride below a row the same bytes count many times.
    if (step < row) make(count * row);
    const out = new type(count * width);
    const to = new Uint8Array(out.buffer);
    if (step === row) to.set(from.subarray(offset, offset + row * count));
    else
      for (let i = 0; i < count; i++)
        to.set(from.subarray(offset + i * step, offset + i * step + row), i * row);
    return out;
  };
  const read = (index: number): { data: Num; width: number; count: number; normal: boolean } => {
    const a = gltf.accessors?.[index];
    if (!a) throw new Error(`glTF: there is no accessor ${index}`);
    const width = Object.hasOwn(SIZE, a.type) ? SIZE[a.type] : undefined;
    if (!width) throw new Error(`glTF: accessors of ${a.type} are not supported`);
    const stride = a.bufferView === undefined ? 0 : (views[a.bufferView]?.byteStride ?? 0);
    const data = raw(a.bufferView, a.byteOffset ?? 0, a.componentType, a.count, width, stride);
    if (a.sparse) {
      const { count, indices, values } = a.sparse;
      const at = raw(indices.bufferView, indices.byteOffset ?? 0, indices.componentType, count, 1);
      const put = raw(values.bufferView, values.byteOffset ?? 0, a.componentType, count, width);
      for (let i = 0; i < count; i++)
        data.set(put.subarray(i * width, (i + 1) * width), at[i]! * width);
    }
    return { data, width, count: a.count, normal: a.normalized ?? false };
  };
  const floats = (index: number): Float32Array<ArrayBuffer> => {
    const { data, normal } = read(index);
    if (data instanceof Float32Array) return data as Float32Array<ArrayBuffer>;
    const out = new Float32Array(data.length);
    const most = normal ? 2 ** (data.BYTES_PER_ELEMENT * 8 - (isSigned(data) ? 1 : 0)) - 1 : 1;
    for (let i = 0; i < out.length; i++)
      out[i] = Math.max(data[i]! / most, normal ? -1 : -Infinity);
    return out;
  };

  // Materials and images.
  const images: Blob[] = [];
  const wanted: Promise<void>[] = [];
  const places = new Map<number, number>();
  const image = (info: TextureInfo | undefined): number | undefined => {
    if (!info) return;
    const texture = gltf.textures?.[info.index];
    const source =
      texture?.extensions?.EXT_texture_webp?.source ??
      texture?.extensions?.EXT_texture_avif?.source ??
      texture?.source;
    const from = source === undefined ? undefined : gltf.images?.[source];
    if (source === undefined || !from) {
      noted.add("an image in a format that browsers do not read");
      return;
    }
    let at = places.get(source);
    if (at === undefined) {
      const slot = images.push(new Blob()) - 1;
      at = slot;
      places.set(source, slot);
      wanted.push(
        (async () => {
          images[slot] =
            from.bufferView === undefined
              ? await bytes(from.uri ?? "", base, signal)
              : new Blob([viewOf(from.bufferView).slice()], { type: from.mimeType ?? "" });
        })(),
      );
    }
    return at;
  };
  /** Which uv a material reads, and how they are moved: baked into the mesh. */
  const uvOf: { set: number; move?: number[] }[] = [];
  const materialOf = (m: NonNullable<Gltf["materials"]>[number]): ModelMaterial => {
    const pbr = m.pbrMetallicRoughness ?? {};
    const more = m.extensions ?? {};
    const all = [
      pbr.baseColorTexture,
      pbr.metallicRoughnessTexture,
      m.normalTexture,
      m.occlusionTexture,
      m.emissiveTexture,
    ].filter((t) => t !== undefined);
    const uv = all[0] ? placeOf(all[0]) : { set: 0 };
    if (all.some((t) => JSON.stringify(placeOf(t)) !== JSON.stringify(uv)))
      noted.add("different uv for the images of one material: those of the first count");
    uvOf.push(uv);
    const number = (extension: string, key: string, otherwise: number): number =>
      (more[extension]?.[key] as number | undefined) ?? otherwise;
    const factor = pbr.baseColorFactor ?? [1, 1, 1, 1];
    const color = image(pbr.baseColorTexture);
    const metalRough = image(pbr.metallicRoughnessTexture);
    const normal = image(m.normalTexture);
    const occlusion = image(m.occlusionTexture);
    const glow = image(m.emissiveTexture);
    const strength = number("KHR_materials_emissive_strength", "emissiveStrength", 1);
    const through = number("KHR_materials_transmission", "transmissionFactor", 0);
    const opaque = factor[3] ?? 1;
    const blend = m.alphaMode === "BLEND";
    let alpha: ModelMaterial["alpha"] = "opaque";
    if (through > 0 || (blend && opaque < 1)) alpha = "glass";
    else if (m.alphaMode === "MASK" || (blend && color !== undefined)) alpha = "cut";
    if (alpha === "glass" && color !== undefined) noted.add("images on glass: its colour counts");
    if (alpha === "cut" && blend) noted.add("half transparent images: cut out instead");
    if (alpha === "cut" && metalRough !== undefined) noted.add("metal in images that are cut out");
    const unlit = more.KHR_materials_unlit !== undefined;
    const rgb = [factor[0] ?? 1, factor[1] ?? 1, factor[2] ?? 1] as const;
    const light = m.emissiveFactor ?? [0, 0, 0];
    const showing = unlit ? color : glow;
    return {
      name: m.name ?? "",
      color: unlit ? [0, 0, 0, 1] : [...rgb, through > 0 ? Math.max(1 - through, 0.15) : opaque],
      metallic: unlit ? 0 : (pbr.metallicFactor ?? 1),
      roughness: unlit ? 1 : (pbr.roughnessFactor ?? 1),
      emissive: unlit
        ? rgb
        : [(light[0] ?? 0) * strength, (light[1] ?? 0) * strength, (light[2] ?? 0) * strength],
      clearcoat: number("KHR_materials_clearcoat", "clearcoatFactor", 0),
      alpha,
      // Compared with the image alone, so without the factor.
      cutoff: m.alphaMode === "MASK" ? (m.alphaCutoff ?? 0.5) / Math.max(opaque, 1e-3) : 0.5,
      ...(color !== undefined && { base: color }),
      ...(metalRough !== undefined && { metalRough }),
      ...(normal !== undefined && { normal }),
      normalScale: m.normalTexture?.scale ?? 1,
      ...(occlusion !== undefined && { occlusion }),
      occlusionStrength: m.occlusionTexture?.strength ?? 1,
      ...(showing !== undefined && { glow: showing }),
    };
  };
  const listed = gltf.materials ?? [];
  const materials = listed.map(materialOf);
  let plain = -1;
  const plainMaterial = (): number => {
    if (plain < 0) plain = materials.push(materialOf({})) - 1;
    return plain;
  };

  // Nodes, parents first.
  const nodes: ModelNode[] = [];
  const from: number[] = [];
  const to = new Map<number, number>();
  const roots = gltf.scenes?.[gltf.scene ?? 0]?.nodes ?? rootsOf(gltf);
  // A list and no recursion: a long chain would be too deep for the stack.
  const waiting = roots.map((index) => ({ index, parent: -1 })).toReversed();
  for (let next; (next = waiting.pop());) {
    const { index, parent } = next;
    const n = gltf.nodes?.[index];
    if (!n) throw new Error(`glTF: there is no node ${index}`);
    if (to.has(index)) throw new Error("glTF: a node has two parents");
    const at = nodes.push({ name: n.name ?? "", parent, rest: restOf(n) }) - 1;
    from.push(index);
    to.set(index, at);
    for (const child of (n.children ?? []).toReversed()) waiting.push({ index: child, parent: at });
  }

  const skins = (gltf.skins ?? []).map(({ joints, inverseBindMatrices }): ModelSkin => {
    const inverse = new Float32Array(joints.length * 16);
    if (inverseBindMatrices !== undefined)
      inverse.set(floats(inverseBindMatrices).subarray(0, inverse.length));
    else for (let i = 0; i < inverse.length; i += 16) inverse.set(IDENTITY, i);
    return { joints: joints.map((j) => to.get(j) ?? -1), inverse };
  });

  // Meshes.
  type Raw = Omit<ModelPart, "node" | "skin">;
  const made = new Map<string, Raw[]>();
  const meshOf = (index: number, mirrored: boolean, bent: boolean): Raw[] => {
    const key = `${index} ${mirrored} ${bent}`;
    const known = made.get(key);
    if (known) return known;
    const parts: Raw[] = [];
    for (const p of gltf.meshes?.[index]?.primitives ?? []) {
      const { attributes: a, mode = 4 } = p;
      if (p.extensions?.KHR_draco_mesh_compression && a.POSITION === undefined)
        throw new Error("glTF: Draco compression is not supported");
      if (mode < 4) {
        noted.add("points and lines");
        continue;
      }
      if (a.POSITION === undefined) continue;
      if (p.targets?.length) noted.add("morph targets");
      if (a.JOINTS_1 !== undefined && bent) noted.add("more than four bones per vertex");
      const material = p.material ?? plainMaterial();
      const uv = uvOf[material];
      const uvSet = uv?.set ?? 0;
      // Before anything is made by their number: reading them proves it.
      const positions = floats(a.POSITION);
      const count = positions.length / 3;
      const order = triangles(
        p.indices === undefined ? undefined : read(p.indices).data,
        count,
        mode,
      );
      if (order.length === 0) continue;
      const at = a[`TEXCOORD_${uvSet}`];
      const uvs = at === undefined ? undefined : floats(at);
      const colors = a.COLOR_0;
      const tint = colors === undefined ? undefined : evenColor(floats(colors), read(colors).width);
      if (colors !== undefined && !tint) noted.add("colours per vertex");
      const skinned = bent && a.JOINTS_0 !== undefined && a.WEIGHTS_0 !== undefined;
      const built = build({
        positions,
        ...(a.NORMAL !== undefined && { normals: floats(a.NORMAL) }),
        ...(uvs && { uvs }),
        ...(uv?.move && { move: uv.move }),
        order,
        mirrored,
        // Cut materials are drawn from both sides anyway.
        both: (listed[material]?.doubleSided ?? false) && materials[material]!.alpha === "opaque",
        ...(skinned && {
          joints: read(a.JOINTS_0!).data,
          weights: floats(a.WEIGHTS_0!),
        }),
      });
      if (!built) continue;
      let shown = material;
      if (tint) {
        const m = materials[material]!;
        shown =
          materials.push({
            ...m,
            color: [
              m.color[0] * tint[0]!,
              m.color[1] * tint[1]!,
              m.color[2] * tint[2]!,
              m.color[3],
            ],
          }) - 1;
      }
      parts.push({ ...built, material: shown });
    }
    made.set(key, parts);
    return parts;
  };
  const worlds = restWorlds(nodes);
  const parts: ModelPart[] = [];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((_, node) => {
    const n = gltf.nodes![from[node]!]!;
    if (n.mesh === undefined) return;
    const world = worlds.subarray(node * 16, node * 16 + 16);
    const skin = n.skin;
    const mirrored = skin === undefined && turned(world) < 0;
    for (const part of meshOf(n.mesh, mirrored, skin !== undefined)) {
      const bent = skin !== undefined && part.joints !== undefined;
      const placed: ModelPart = { ...part, node, ...(bent && { skin }) };
      parts.push(placed);
      around(placed, bent ? bindOf(skins[skin]!, worlds) : world, min, max);
    }
  });
  if (parts.length === 0) {
    min.fill(0);
    max.fill(0);
  }

  const clips = (gltf.animations ?? []).map((a, i): ModelClip => {
    const tracks: ModelTrack[] = [];
    let length = 0;
    for (const { sampler, target } of a.channels) {
      const node = target.node === undefined ? undefined : to.get(target.node);
      const at = { translation: 0, rotation: 3, scale: 7 }[target.path] as 0 | 3 | 7 | undefined;
      if (at === undefined) noted.add("animated morph targets");
      const s = a.samplers[sampler];
      if (node === undefined || at === undefined || !s) continue;
      const times = floats(s.input);
      if (times.length === 0) continue;
      length = Math.max(length, times[times.length - 1]!);
      const kind =
        s.interpolation === "STEP"
          ? "step"
          : s.interpolation === "CUBICSPLINE"
            ? "cubic"
            : "linear";
      const values = floats(s.output);
      if (values.length < times.length * (at === 3 ? 4 : 3) * (kind === "cubic" ? 3 : 1))
        throw new Error("glTF: an animation has too few values");
      tracks.push({ node, at, times, values, kind });
    }
    return { name: a.name ?? `clip ${i}`, length, tracks };
  });
  if (listed.some((m) => m.extensions?.KHR_materials_sheen)) noted.add("sheen");
  await Promise.all(wanted);
  return { nodes, parts, skins, clips, materials, images, min, max, notes: [...noted] };
}

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const isSigned = (a: Num): boolean => a instanceof Int8Array || a instanceof Int16Array;

/** Which uv an image is read at, and how they are moved. */
const placeOf = (t: TextureInfo): { set: number; move?: number[] } => {
  const moved = t.extensions?.KHR_texture_transform;
  const set = moved?.texCoord ?? t.texCoord ?? 0;
  if (!moved) return { set };
  const [ox, oy] = [moved.offset?.[0] ?? 0, moved.offset?.[1] ?? 0];
  const [sx, sy] = [moved.scale?.[0] ?? 1, moved.scale?.[1] ?? 1];
  const [c, s] = [Math.cos(moved.rotation ?? 0), Math.sin(moved.rotation ?? 0)];
  return { set, move: [c * sx, s * sy, ox, -s * sx, c * sy, oy] };
};

/** For files without a scene: every node that is nobody's child. */
function rootsOf(gltf: Gltf): number[] {
  const children = new Set((gltf.nodes ?? []).flatMap((n) => n.children ?? []));
  return (gltf.nodes ?? []).flatMap((_, i) => (children.has(i) ? [] : [i]));
}

function restOf(n: NonNullable<Gltf["nodes"]>[number]): Float32Array<ArrayBuffer> {
  if (n.matrix) return taken(n.matrix);
  return new Float32Array([
    ...(n.translation ?? [0, 0, 0]),
    ...(n.rotation ?? [0, 0, 0, 1]),
    ...(n.scale ?? [1, 1, 1]),
  ]);
}

/** Position, rotation and scale of a matrix without shear. */
function taken(m: ArrayLike<number>): Float32Array<ArrayBuffer> {
  const size = [0, 4, 8].map((c) => Math.hypot(m[c]!, m[c + 1]!, m[c + 2]!) || 1);
  if (turned(m) < 0) size[0]! *= -1;
  const r = (row: number, column: number): number => m[column * 4 + row]! / size[column]!;
  // Whichever of the four is the largest, so that nothing is divided by zero.
  const four = [
    1 + r(0, 0) - r(1, 1) - r(2, 2),
    1 - r(0, 0) + r(1, 1) - r(2, 2),
    1 - r(0, 0) - r(1, 1) + r(2, 2),
    1 + r(0, 0) + r(1, 1) + r(2, 2),
  ];
  const k = four.indexOf(Math.max(...four));
  const [xy, xz, yz] = [r(1, 0) + r(0, 1), r(0, 2) + r(2, 0), r(2, 1) + r(1, 2)];
  const [wx, wy, wz] = [r(2, 1) - r(1, 2), r(0, 2) - r(2, 0), r(1, 0) - r(0, 1)];
  const q = [
    [four[0]!, xy, xz, wx],
    [xy, four[1]!, yz, wy],
    [xz, yz, four[2]!, wz],
    [wx, wy, wz, four[3]!],
  ][k]!;
  const l = Math.hypot(...q);
  return new Float32Array([m[12]!, m[13]!, m[14]!, ...q.map((v) => v / l), ...size]);
}

/** Below 0: the matrix is a mirror. */
const turned = (m: ArrayLike<number>): number =>
  m[0]! * (m[5]! * m[10]! - m[6]! * m[9]!) -
  m[4]! * (m[1]! * m[10]! - m[2]! * m[9]!) +
  m[8]! * (m[1]! * m[6]! - m[2]! * m[5]!);

/** out = a * b for matrices inside larger arrays. `out` may be neither. */
export function multiplyAt(
  out: Float32Array,
  o: number,
  a: ArrayLike<number>,
  i: number,
  b: ArrayLike<number>,
  j: number,
): void {
  for (let c = 0; c < 16; c += 4)
    for (let r = 0; r < 4; r++)
      out[o + c + r] =
        a[i + r]! * b[j + c]! +
        a[i + r + 4]! * b[j + c + 1]! +
        a[i + r + 8]! * b[j + c + 2]! +
        a[i + r + 12]! * b[j + c + 3]!;
}

/** A matrix per node, from it to the model. */
export function restWorlds(nodes: readonly ModelNode[]): Float32Array<ArrayBuffer> {
  const out = new Float32Array(nodes.length * 16);
  const own = mat4();
  nodes.forEach(({ parent, rest }, i) => {
    compose(own, 0, rest.subarray(0, 3), rest.subarray(3, 7), rest.subarray(7, 10));
    if (parent < 0) out.set(own, i * 16);
    else multiplyAt(out, i * 16, out, parent * 16, own, 0);
  });
  return out;
}

/** Where the first joint puts the mesh at rest: good enough for a box around it. */
function bindOf({ joints, inverse }: ModelSkin, worlds: Float32Array): Float32Array {
  const out = mat4();
  if ((joints[0] ?? -1) < 0) out.set(IDENTITY);
  else multiplyAt(out, 0, worlds, joints[0]! * 16, inverse, 0);
  return out;
}

function around(
  { mesh: { vertices } }: ModelPart,
  m: Float32Array,
  min: number[],
  max: number[],
): void {
  for (let v = 0; v < vertices.length; v += VERTEX_FLOATS)
    for (let r = 0; r < 3; r++) {
      const p =
        m[r]! * vertices[v]! +
        m[r + 4]! * vertices[v + 1]! +
        m[r + 8]! * vertices[v + 2]! +
        m[r + 12]!;
      if (p < min[r]!) min[r] = p;
      if (p > max[r]!) max[r] = p;
    }
}

/** Indices of whole triangles, whether the file has a list, a strip or a fan. */
function triangles(indices: Num | undefined, count: number, mode: number): Uint32Array {
  const at = indices ?? Uint32Array.from({ length: count }, (_, i) => i);
  if (at.some((i) => i >= count)) throw new Error("glTF: an index points beyond the vertices");
  if (mode === 4) return Uint32Array.from(at.subarray(0, at.length - (at.length % 3)));
  const out: number[] = [];
  for (let i = 2; i < at.length; i++) {
    if (mode === 6) out.push(at[0]!, at[i - 1]!, at[i]!);
    else if (i % 2) out.push(at[i - 1]!, at[i - 2]!, at[i]!);
    else out.push(at[i - 2]!, at[i - 1]!, at[i]!);
  }
  return Uint32Array.from(out);
}

/** The one colour that all vertices have, or undefined. */
function evenColor(colors: Float32Array, width: number): number[] | undefined {
  for (let i = width; i < colors.length; i++)
    if (Math.abs(colors[i]! - colors[i % width]!) > 1 / 255) return;
  return [colors[0]!, colors[1]!, colors[2]!];
}

interface Shape {
  positions: Float32Array;
  normals?: Float32Array;
  uvs?: Float32Array;
  move?: number[];
  order: Uint32Array;
  mirrored: boolean;
  both: boolean;
  joints?: Num;
  weights?: Float32Array;
}

/** The engine's vertices. Without normals every triangle is flat, as glTF asks. Null when no triangle has an area. */
function build(s: Shape): Pick<ModelPart, "mesh" | "joints" | "weights"> | null {
  const { positions: p, normals, uvs, move, order } = s;
  const corner = (i: number, r: number): number => p[order[i]! * 3 + r]!;
  const kept: number[] = [];
  const flat: number[] = [];
  for (let t = 0; t < order.length; t += 3) {
    const e = (i: number, r: number): number => corner(t + i, r) - corner(t, r);
    const n = [
      e(1, 1) * e(2, 2) - e(1, 2) * e(2, 1),
      e(1, 2) * e(2, 0) - e(1, 0) * e(2, 2),
      e(1, 0) * e(2, 1) - e(1, 1) * e(2, 0),
    ];
    const l = Math.hypot(...n);
    if (!(l > 0)) continue;
    kept.push(t);
    if (!normals) flat.push(n[0]! / l, n[1]! / l, n[2]! / l);
  }
  if (kept.length === 0) return null;
  // Only vertices that a triangle uses.
  const slots = new Map<number, number>();
  const sources: number[] = [];
  const faces: number[] = [];
  const indices: number[] = [];
  const [second, third] = s.mirrored ? [2, 1] : [1, 2];
  kept.forEach((t, f) => {
    for (const c of [0, second, third]) {
      const source = order[t + c]!;
      let at = normals ? slots.get(source) : undefined;
      if (at === undefined) {
        at = sources.push(source) - 1;
        faces.push(f);
        slots.set(source, at);
      }
      indices.push(at);
    }
  });
  const count = sources.length;
  const sides = s.both ? 2 : 1;
  const vertices = new Float32Array(count * sides * VERTEX_FLOATS);
  const bones = s.joints && s.weights ? { joints: s.joints, weights: s.weights } : undefined;
  const joints = new Uint8Array(bones ? count * sides * 4 : 0);
  const weights = new Uint8Array(joints.length);
  for (let i = 0; i < count; i++) {
    const v = sources[i]!;
    const o = i * VERTEX_FLOATS;
    vertices.set(p.subarray(v * 3, v * 3 + 3), o);
    const n = normals
      ? normals.subarray(v * 3, v * 3 + 3)
      : flat.slice(faces[i]! * 3, faces[i]! * 3 + 3);
    const l = Math.hypot(n[0]!, n[1]!, n[2]!);
    vertices.set(l > 0 ? [n[0]! / l, n[1]! / l, n[2]! / l] : [0, 1, 0], o + 3);
    const [u, w] = [uvs?.[v * 2] ?? 0, uvs?.[v * 2 + 1] ?? 0];
    vertices[o + 6] = move ? move[0]! * u + move[1]! * w + move[2]! : u;
    vertices[o + 7] = move ? move[3]! * u + move[4]! * w + move[5]! : w;
    if (bones) {
      for (let k = 0; k < 4; k++) {
        if (bones.joints[v * 4 + k]! > 255) throw new Error("glTF: more than 256 bones in a skin");
        joints[i * 4 + k] = bones.joints[v * 4 + k]!;
      }
      shares(bones.weights, v * 4, weights, i * 4);
    }
  }
  if (s.both) {
    const half = count * VERTEX_FLOATS;
    vertices.copyWithin(half, 0, half);
    for (let o = half; o < vertices.length; o += VERTEX_FLOATS)
      for (let r = 3; r < 6; r++) vertices[o + r]! *= -1;
    joints.copyWithin(count * 4, 0, count * 4);
    weights.copyWithin(count * 4, 0, count * 4);
    for (let t = 0, all = indices.length; t < all; t += 3)
      indices.push(indices[t]! + count, indices[t + 2]! + count, indices[t + 1]! + count);
  }
  const mesh = { vertices, indices: Uint32Array.from(indices) };
  return bones ? { mesh, joints, weights } : { mesh };
}

/** Four weights as bytes that add up to 255. */
function shares(from: Float32Array, i: number, to: Uint8Array, o: number): void {
  const sum = from[i]! + from[i + 1]! + from[i + 2]! + from[i + 3]!;
  let left = 255;
  let most = 0;
  for (let k = 0; k < 4; k++) {
    const share = sum > 0 ? Math.round((from[i + k]! / sum) * 255) : 0;
    to[o + k] = share;
    left -= share;
    if (share > to[o + most]!) most = k;
  }
  to[o + most]! += left;
}
