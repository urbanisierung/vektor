/** Models from glTF files: loading, placing, animating. */
import type {
  Batch,
  Character,
  Engine,
  MaterialId,
  MaterialTextures,
  MeshData,
  MeshId,
  SkinId,
  Transforms,
} from "./api";
import { type LoadOptions, type ModelData, multiplyAt, readGltf, restWorlds } from "./model/gltf";
import { fillLayers, planLayers } from "./model/layers";
import { createPlayer, type Playing, type PlayOptions } from "./model/play";

export type {
  LoadOptions,
  ModelClip,
  ModelData,
  ModelMaterial,
  ModelNode,
  ModelPart,
  ModelSkin,
  ModelTrack,
} from "./model/gltf";
export type { Playing, PlayOptions } from "./model/play";

/** Reads a .glb or .gltf file, from its address or its content. Touches no GPU. */
export async function loadModel(
  source: string | URL | ArrayBuffer | Blob,
  options: LoadOptions = {},
): Promise<ModelData> {
  if (source instanceof ArrayBuffer) return readGltf(source, undefined, options);
  if (source instanceof Blob) return readGltf(await source.arrayBuffer(), undefined, options);
  const address = new URL(source, globalThis.location?.href).href;
  const answer = await fetch(address, options.signal ? { signal: options.signal } : {});
  if (!answer.ok) throw new Error(`${address} answers ${answer.status}`);
  return readGltf(await answer.arrayBuffer(), address, options);
}

export interface ModelsOptions {
  /** Texels a side of every image, a power of two. Default 1024, on phones 512. A layer of 1024 takes 11 MB, at 512 a quarter. */
  size?: number;
  /** Those of the scene, with empty layers from `first` on, as `paintSurfaces` makes them with `spare`. Their size counts. */
  textures?: MaterialTextures;
  first?: number;
}

/** One model that stands in the scene. */
export interface PlacedModel {
  /** Where it stands: column-major, as `compose` writes it. `update` takes it over. */
  readonly matrix: Float32Array<ArrayBuffer>;
  visible: boolean;
  /** What plays now. */
  readonly playing: readonly Playing[];
  /** Starts a clip by name; what plays now fades out. */
  play(clip: string, options?: PlayOptions): Playing;
  /** Back to the pose of the file. */
  stop(fade?: number): void;
  /** Call it every frame while the model moves or plays, before `engine.render`. */
  update(dt: number): void;
  /** Where a node is in the world, as of the last `update`: for what a hand holds. Written into `out`. */
  nodeMatrix(name: string, out: Float32Array): void;
  /** Takes it out of the scene. The next `place` uses it again. */
  remove(): void;
}
export interface Model {
  readonly data: ModelData;
  /** Clips by name. */
  readonly clips: readonly string[];
  /** Puts it into the scene, at `matrix` or the origin. */
  place(matrix?: ArrayLike<number>): PlacedModel;
  /** Many that stand still, 16 numbers each, in one batch per part. Not for models with bones. */
  scatter(matrices: ArrayLike<number>): { visible: boolean; remove(): void };
  /** Takes all of it out of the scene and frees its meshes. Its layers and materials stay. */
  destroy(): void;
}

const cutoffOf = (cutoff: number): number => Math.max(cutoff, 1 / 512);

/**
 * Makes models ready to be placed, and sets the engine's material textures. Those are one for the whole scene: give all
 * models in one call.
 */
export async function createModels(
  engine: Engine,
  models: readonly ModelData[],
  options: ModelsOptions = {},
): Promise<Model[]> {
  const { textures, first = 0 } = options;
  const { layers, places } = planLayers(models);
  const size = options.size ?? (engine.context.quality.tier === "phone" ? 512 : 1024);
  if (layers.length > 0 || textures) {
    const { device } = engine.context;
    engine.setMaterialTextures(
      layers.length > 0 ? await fillLayers(device, layers, size, textures, first) : textures!,
    );
  }
  return models.map((data, i) => {
    const materials = data.materials.map((m, k): MaterialId => {
      const { layer, glow, metalMap } = places[i]![k]!;
      const glass = m.alpha === "glass";
      return engine.addMaterial({
        baseColor: [m.color[0], m.color[1], m.color[2]],
        roughness: m.roughness,
        // Where the alpha says what is cut there is no room for metal: such things are leaves and hair.
        metallic: m.alpha === "cut" && m.metalRough !== undefined ? 0 : m.metallic,
        clearcoat: m.clearcoat,
        emissive: m.emissive,
        metalMap,
        ...(glass && { opacity: Math.min(m.color[3], 0.99) }),
        ...(layer !== undefined && { layer: first + layer }),
        ...(glow !== undefined && { glow: first + glow }),
        ...(m.alpha === "cut" && layer !== undefined && { cutout: cutoffOf(m.cutoff) }),
      });
    });
    return createModel(engine, data, materials);
  });
}

interface Group {
  mesh: MeshData;
  material: number;
  /** Numbers into `standing`. */
  at: number[];
}

function createModel(engine: Engine, data: ModelData, materials: readonly MaterialId[]): Model {
  const { nodes, parts, skins } = data;
  // Parts without bones: one matrix for each node that has some, one batch for each mesh.
  const standing: number[] = [];
  const groups: Group[] = [];
  const bent: { skin: number; part: (typeof parts)[number] }[] = [];
  for (const part of parts) {
    if (part.skin !== undefined) {
      bent.push({ skin: part.skin, part });
      continue;
    }
    let slot = standing.indexOf(part.node);
    if (slot < 0) slot = standing.push(part.node) - 1;
    const same = groups.find((g) => g.mesh === part.mesh && g.material === part.material);
    if (same) same.at.push(slot);
    else groups.push({ mesh: part.mesh, material: part.material, at: [slot] });
  }
  let meshes: Map<MeshData, MeshId> | undefined;
  let skinIds: SkinId[] | undefined;
  const meshOf = (mesh: MeshData): MeshId => {
    meshes ??= new Map();
    let id = meshes.get(mesh);
    if (id === undefined) meshes.set(mesh, (id = engine.addMesh(mesh)));
    return id;
  };
  const batches = new Set<Batch>();
  /** One batch for each mesh, for `count` copies of all standing nodes. */
  const addBatches = (transforms: Transforms, count: number): Batch[] =>
    groups.map(({ mesh, material, at }) => {
      const instances = new Uint32Array(at.length * count);
      for (let c = 0; c < count; c++)
        at.forEach((slot, i) => (instances[c * at.length + i] = c * standing.length + slot));
      const batch = engine.addBatch({
        mesh: meshOf(mesh),
        material: materials[material]!,
        transforms,
        instances,
      });
      batches.add(batch);
      return batch;
    });
  const spare: { take(matrix?: ArrayLike<number>): PlacedModel }[] = [];
  let gone = false;
  const alive = (): void => {
    if (gone) throw new Error("the model was destroyed");
  };

  const create = () => {
    const player = createPlayer(data);
    const matrix = new Float32Array(16);
    const matrices = new Float32Array(standing.length * 16);
    const transforms = standing.length > 0 ? engine.createTransforms(standing.length) : undefined;
    const drawn = transforms ? addBatches(transforms, 1) : [];
    skinIds ??= bent.map(({ part, skin }) =>
      engine.addSkin({
        mesh: part.mesh,
        joints: part.joints!,
        weights: part.weights!,
        bones: skins[skin]!.joints.length,
      }),
    );
    // What hangs on the same bones shares their matrices.
    const leaders = new Map<number, Character>();
    const characters = bent.map(({ part, skin }, i) => {
      const character = engine.addCharacter(
        skinIds![i]!,
        materials[part.material]!,
        leaders.get(skin),
      );
      if (!leaders.has(skin)) leaders.set(skin, character);
      return character;
    });
    const bone = new Float32Array(16);
    const seen = new Float32Array(16);
    let visible = true;
    let still = false;
    let taken = true;
    const show = (value: boolean): void => {
      visible = value;
      for (const b of drawn) b.visible = value;
      for (const c of characters) c.visible = value;
    };
    const moved = (): boolean => {
      for (let k = 0; k < 16; k++) if (matrix[k] !== seen[k]) return true;
      return false;
    };
    const placed: PlacedModel = {
      matrix,
      get visible() {
        return visible;
      },
      set visible(value) {
        if (taken) show(value);
      },
      get playing() {
        return player.playing;
      },
      play(clip, how) {
        still = false;
        return player.play(clip, how);
      },
      stop: player.stop,
      update(dt) {
        if (!taken || gone) return;
        if (still && !moved()) return;
        // One more after the last clip has faded, for the pose of the file.
        still = player.playing.length === 0;
        player.update(dt);
        seen.set(matrix);
        for (let s = 0; s < standing.length; s++)
          multiplyAt(matrices, s * 16, matrix, 0, player.worlds, standing[s]! * 16);
        transforms?.write(matrices);
        for (const [skin, { matrices: bones }] of leaders) {
          const { joints, inverse } = skins[skin]!;
          for (let j = 0; j < joints.length; j++) {
            const node = joints[j]!;
            if (node < 0) bone.set(matrix);
            else multiplyAt(bone, 0, matrix, 0, player.worlds, node * 16);
            multiplyAt(bones, j * 16, bone, 0, inverse, j * 16);
          }
        }
      },
      nodeMatrix(name, out) {
        const node = nodes.findIndex((n) => n.name === name);
        if (node < 0) throw new RangeError(`no node "${name}"`);
        multiplyAt(out, 0, matrix, 0, player.worlds, node * 16);
      },
      remove() {
        if (!taken || gone) return;
        show(false);
        taken = false;
        player.stop(0);
        spare.push(self);
      },
    };
    const self = {
      take(at?: ArrayLike<number>): PlacedModel {
        taken = true;
        matrix.set(at ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
        still = false;
        placed.update(0);
        show(true);
        return placed;
      },
    };
    return self;
  };

  return {
    data,
    clips: data.clips.map((c) => c.name),
    place(matrix) {
      alive();
      return (spare.pop() ?? create()).take(matrix);
    },
    scatter(places) {
      alive();
      if (bent.length > 0) throw new Error("a model with bones cannot be scattered: use place");
      const count = Math.floor(places.length / 16);
      if (count === 0 || standing.length === 0) return { visible: false, remove() {} };
      const worlds = restWorlds(nodes);
      const matrices = new Float32Array(count * standing.length * 16);
      for (let c = 0; c < count; c++)
        standing.forEach((node, s) =>
          multiplyAt(matrices, (c * standing.length + s) * 16, places, c * 16, worlds, node * 16),
        );
      const transforms = engine.createTransforms(count * standing.length);
      transforms.write(matrices);
      const drawn = addBatches(transforms, count);
      return {
        get visible() {
          return drawn.some((b) => b.visible);
        },
        set visible(value) {
          for (const b of drawn) b.visible = value;
        },
        remove() {
          for (const b of drawn) if (batches.delete(b)) engine.removeBatch(b);
        },
      };
    },
    destroy() {
      if (gone) return;
      gone = true;
      for (const b of batches) engine.removeBatch(b);
      batches.clear();
      for (const id of skinIds ?? []) engine.removeSkin(id);
      for (const id of meshes?.values() ?? []) engine.removeMesh(id);
    },
  };
}
