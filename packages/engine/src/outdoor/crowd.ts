/** Things that move by the hundred thousand: records placed and sorted by the GPU (crowd.wgsl), then drawn. */
import { splitArguments } from "../gpu/indirect";
import {
  type Camera,
  type Crowd,
  type CrowdDesc,
  type CrowdLane,
  type CrowdThing,
  CROWD_KEEP,
  CROWD_RECORD_FLOATS,
  type CrowdPatch,
  type EngineContext,
  type Frame,
  type Rgb,
  type Stats,
} from "../api";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer, type MainView } from "../renderer/drawer";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import { inside } from "./cityplan";
import drawShader from "./crowd_draw.wgsl?raw";
import placeShader from "./crowd_place.wgsl?raw";
import { type Scene } from "./scene";
import { before, structOf } from "./terrain";

export const SHAPE_WORDS = 2;
export const THING_WORDS = 20;
export const LANE_WORDS = 12;
const INSTANCE_BYTES = 32;
const ARGUMENT_WORDS = 5;
const NONE = 0xffffffff;
const TINTS = 8;
const GROUP = 64;
/** planes, eye and time, step, night, brakes, how many places are kept free, then those. */
const FRAME_FLOATS = 32 + 4 * CROWD_KEEP;

/** Writes the tints of one thing as words; returns how many. */
function packTints(tints: readonly Rgb[], words: Uint32Array): number {
  const n = Math.min(tints.length, TINTS);
  for (let i = 0; i < n; i++) {
    const [r, g, b] = tints[i]!;
    words[i] =
      (Math.round(r * 255) | (Math.round(g * 255) << 8) | (Math.round(b * 255) << 16)) >>> 0;
  }
  return n;
}

/** The tables as the GPU reads them, see `Thing` and `Lane` in crowd_place.wgsl. */
export function packCrowd({ shapes, things, lanes }: CrowdDesc) {
  const ranges = new Uint32Array(shapes.length * SHAPE_WORDS);
  let instances = 0;
  shapes.forEach(({ capacity }, i) => {
    ranges.set([instances, capacity], i * SHAPE_WORDS);
    instances += capacity;
  });
  const thingData = new ArrayBuffer(things.length * THING_WORDS * 4);
  things.forEach(({ levels, lamp, tints }, i) => {
    const words = new Uint32Array(thingData, i * THING_WORDS * 4, THING_WORDS);
    const floats = new Float32Array(thingData, i * THING_WORDS * 4, THING_WORDS);
    words.fill(NONE, 0, 4);
    levels.slice(0, 3).forEach((level, n) => {
      words[n] = level.shape;
      floats[4 + n] = level.to;
    });
    if (lamp) {
      words[3] = lamp.shape;
      floats[7] = lamp.to;
    }
    words[8] = packTints(tints, words.subarray(9));
  });
  const laneData = new ArrayBuffer(lanes.length * LANE_WORDS * 4);
  lanes.forEach(({ speed, gap, density, stop, things: shares, row }, i) => {
    const floats = new Float32Array(laneData, i * LANE_WORDS * 4, LANE_WORDS);
    const words = new Uint32Array(laneData, i * LANE_WORDS * 4, LANE_WORDS);
    floats.set([speed, gap, density, stop]);
    let sum = 0;
    for (let n = 0; n < 4; n++) {
      const share = shares[n];
      sum += share?.share ?? 0;
      words[4 + n] = (share ?? shares[0]!).thing;
      if (n < 3) floats[8 + n] = sum;
    }
    floats[11] = row ?? 0;
  });
  return { shapes: ranges, instances, things: thingData, lanes: laneData };
}

/** How far the records of a patch can be seen: by day, and with their lamps lit. */
export function reachOf(
  things: CrowdDesc["things"],
  lanes: CrowdDesc["lanes"],
  records: Float32Array,
) {
  const bits = new Uint32Array(records.buffer, records.byteOffset, records.length);
  let day = 0;
  let night = 0;
  const see = (thing: number): void => {
    const { levels, lamp } = things[thing]!;
    for (const level of levels) day = Math.max(day, level.to);
    night = Math.max(night, lamp?.to ?? 0);
  };
  for (let i = 7; i < bits.length; i += CROWD_RECORD_FLOATS) {
    const id = (bits[i]! >>> 16) & 0xff;
    if (bits[i]! >>> 24 === 0) for (const { thing } of lanes[id]!.things) see(thing);
    else see(id);
  }
  return { day, night: Math.max(day, night) };
}

/** Metres within which brake lamps burn, as in crowd_place.wgsl. */
const BRAKES_TO = 260;
/** For each shape the metres to the nearest thing that may show it, of a thing between `near` and `far` metres away. */
export function markShapes(
  nearest: Float32Array,
  { levels, lamp }: CrowdThing,
  near: number,
  far: number,
  night: boolean,
  brakes: boolean,
): void {
  let from = 0;
  for (const { shape, to } of levels) {
    if (near <= to && far >= from) nearest[shape] = Math.min(nearest[shape]!, Math.max(near, from));
    from = to;
  }
  if (lamp && ((night && near <= lamp.to) || (brakes && near <= BRAKES_TO)))
    nearest[lamp.shape] = Math.min(nearest[lamp.shape]!, near);
}

/** Metres from the camera beyond which nothing casts into a shadow map around it, by the map's first row. */
export const shadowReach = (row: Float32Array): number =>
  2 / Math.hypot(row[0]!, row[1]!, row[2]!) + 60;

/** The things of some records, each once. */
function thingsOf(lanes: readonly CrowdLane[], records: Float32Array): number[] {
  const bits = new Uint32Array(records.buffer, records.byteOffset, records.length);
  const found = new Set<number>();
  for (let i = 7; i < bits.length; i += CROWD_RECORD_FLOATS) {
    const id = (bits[i]! >>> 16) & 0xff;
    if (bits[i]! >>> 24 === 0) for (const { thing } of lanes[id]!.things) found.add(thing);
    else found.add(id);
  }
  return [...found];
}

interface Patch extends CrowdPatch {
  /** What its records may show; for records that are written anew, those themselves. */
  things: readonly number[];
  written: Float32Array | null;
  bits: Uint32Array | null;
  reach: { day: number; night: number };
  box: readonly number[];
  records: GPUBuffer;
  count: number;
  group: GPUBindGroup;
}

interface Mesh {
  /** Its vertices, all instances and where its own begin. */
  group: GPUBindGroup;
  indices: GPUBuffer;
  count: number;
  form: number;
  shadow: boolean;
}

const FORMS = ["solid", "lamp", "leaf", "foam"] as const;

export function createCrowd(ctx: EngineContext, scene: Scene, camera: Camera, stats: Stats) {
  const { device } = ctx;
  const owned: GPUBuffer[] = [];
  /** One for each `add`: games may have their trees here and their traffic there. */
  const crowds: {
    state: ReturnType<typeof create>;
    patches: Patch[];
    night: number;
    clock: number | null;
    /** What `clock` was in the last frame. */
    last: number;
    brakes: boolean;
    things: readonly CrowdThing[];
    /** By shape: metres to the nearest one in this frame. Only what is there is drawn. */
    nearest: Float32Array;
    kept: Float32Array<ArrayBuffer>;
    keeps: number;
  }[] = [];

  const upload = (label: string, usage: number, data: BufferSource): GPUBuffer => {
    const buffer = device.createBuffer({
      label: `crowd ${label}`,
      size: Math.max(Math.ceil(data.byteLength / 4) * 4, 32),
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  };

  function create(desc: CrowdDesc) {
    const { COMPUTE, VERTEX } = GPUShaderStage;
    const { STORAGE, UNIFORM, COPY_SRC, INDEX } = GPUBufferUsage;
    const tables = packCrowd(desc);
    const frame = upload("frame", UNIFORM, new Float32Array(FRAME_FLOATS));
    const lanes = upload("lanes", STORAGE, tables.lanes);
    const things = upload("things", STORAGE, tables.things);
    const shapes = upload("shapes", STORAGE, tables.shapes);
    const reset = new Uint32Array(desc.shapes.length * ARGUMENT_WORDS);
    desc.shapes.forEach((s, i) => {
      reset[i * ARGUMENT_WORDS] = s.indices.length;
    });
    const args = upload("arguments", STORAGE | COPY_SRC, reset);
    const drawn = splitArguments(device, "crowd", args, desc.shapes.length, ARGUMENT_WORDS);
    const instances = device.createBuffer({
      label: "crowd instances",
      size: tables.instances * INSTANCE_BYTES,
      usage: STORAGE,
    });
    owned.push(frame, lanes, things, shapes, args, instances, ...drawn.buffers);
    const meshLayout = device.createBindGroupLayout({
      label: "crowd mesh",
      entries: [
        { binding: 0, visibility: VERTEX, buffer: { type: "read-only-storage" } },
        { binding: 1, visibility: VERTEX, buffer: { type: "read-only-storage" } },
        { binding: 2, visibility: VERTEX, buffer: {} },
      ],
    });
    let offset = 0;
    const meshes: Mesh[] = desc.shapes.map((s) => {
      const vertices = upload("vertices", STORAGE, s.vertices);
      const indices = upload("indices", INDEX, s.indices);
      const first = upload("first instance", UNIFORM, new Uint32Array([offset]));
      owned.push(vertices, indices, first);
      const mesh = {
        group: device.createBindGroup({
          label: "crowd mesh",
          layout: meshLayout,
          entries: [vertices, instances, first].map((buffer, binding) => ({
            binding,
            resource: { buffer },
          })),
        }),
        indices,
        count: s.indices.length,
        form: FORMS.indexOf(s.form ?? "solid"),
        shadow: s.castsShadow ?? false,
      };
      offset += s.capacity;
      return mesh;
    });

    const entry = (binding: number, type: GPUBufferBindingType): GPUBindGroupLayoutEntry => ({
      binding,
      visibility: COMPUTE,
      buffer: { type },
    });
    const layout = device.createBindGroupLayout({
      label: "crowd place",
      entries: [
        entry(0, "uniform"),
        entry(1, "read-only-storage"),
        entry(2, "read-only-storage"),
        entry(3, "read-only-storage"),
        entry(4, "storage"),
        entry(5, "storage"),
        entry(6, "read-only-storage"),
      ],
    });
    const place = device.createShaderModule({ label: "crowd place", code: placeShader });
    const compute = (entryPoint: string) =>
      device.createComputePipeline({
        label: `crowd ${entryPoint}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
        compute: { module: place, entryPoint },
      });

    const painted = structOf(vertexShader, "MaterialData") + before(surfaceShader, "surface");
    const lit = opaqueShader.replace(/@vertex\s+fn vs\([\s\S]*?\n}\n/, "");
    const prepassModule = device.createShaderModule({
      label: "crowd prepass",
      code: ctx.common + painted + drawShader,
    });
    const opaqueModule = device.createShaderModule({
      label: "crowd",
      code: ctx.common + painted + drawShader + brdfShader + probeLookup + mirrorLookup + lit,
    });
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const viewLayout = device.createBindGroupLayout({
      label: "crowd sun view",
      entries: [{ binding: 0, visibility: VERTEX, buffer: {} }],
    });
    const sunModule = device.createShaderModule({
      label: "crowd sun",
      code:
        drawShader.slice(drawShader.indexOf("// SHAPE"), drawShader.indexOf("// PICTURE")) +
        `struct SunView { x: vec4f, y: vec4f, depth: vec4f }
@group(2) @binding(0) var<uniform> sun_view: SunView;
@vertex
fn vs(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> @builtin(position) vec4f {
  let v = vertex_at(vertex);
  let i = instance_at(instance);
  let p = vec4f(solid_position(v, i, 0.0), 1.0);
  return vec4f(dot(sun_view.x, p), dot(sun_view.y, p), min(dot(sun_view.depth, p), 1.0), 1.0);
}`,
    });
    const pipeline = (form: number, pass: "prepass" | "opaque"): GPURenderPipeline => {
      const prepass = pass === "prepass";
      const module = prepass ? prepassModule : opaqueModule;
      const targets: GPUTextureFormat[] = prepass ? ["rgba16float", "rg16float"] : ["rgba16float"];
      return device.createRenderPipeline({
        label: `crowd ${pass} ${FORMS[form]}`,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [
            ctx.globalsLayout,
            meshLayout,
            prepass ? noneLayout : scene.screenLayout,
            scene.materialLayout,
          ],
        }),
        vertex: {
          module,
          entryPoint: form === 1 ? "vs_lamp" : "vs_crowd",
          constants: { form },
        },
        fragment: {
          module,
          entryPoint: prepass ? "fs_prepass" : "fs",
          targets: targets.map((format) => ({ format })),
          ...(prepass && { constants: { form } }),
        },
        // Leaves have two sides, and so have sails and wings, which carry both faces.
        primitive: { cullMode: form === 0 ? "back" : "none" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: prepass,
          depthCompare: prepass ? "greater" : "equal",
        },
      });
    };
    const sun = device.createRenderPipeline({
      label: "crowd sun",
      layout: device.createPipelineLayout({
        bindGroupLayouts: [noneLayout, meshLayout, viewLayout],
      }),
      vertex: { module: sunModule, entryPoint: "vs" },
      primitive: { cullMode: "none" },
      depthStencil: {
        format: "depth16unorm",
        depthWriteEnabled: true,
        depthCompare: "greater",
        depthBias: -1,
        depthBiasSlopeScale: -1.5,
      },
    });
    const empty = device.createBindGroup({ layout: noneLayout, entries: [] });
    return {
      frame,
      args,
      drawn,
      reset,
      instances,
      meshes,
      empty,
      layout,
      shared: [lanes, things, shapes, args, instances],
      things,
      place: compute("cs_place"),
      clamp: compute("cs_clamp"),
      clampGroup: undefined as GPUBindGroup | undefined,
      prepass: FORMS.map((_, form) => pipeline(form, "prepass")),
      opaque: FORMS.map((_, form) => pipeline(form, "opaque")),
      sun,
      viewLayout,
      views: [] as {
        buffer: GPUBuffer;
        group: GPUBindGroup;
        rows: Float32Array<ArrayBuffer>;
        reach: number;
      }[],
    };
  }

  const bind = (state: ReturnType<typeof create>, records: GPUBuffer): GPUBindGroup => {
    const [lanes, things, shapes, args, instances] = state.shared;
    return device.createBindGroup({
      label: "crowd place",
      layout: state.layout,
      entries: [state.frame, lanes!, things!, shapes!, args!, instances!, records].map(
        (buffer, binding) => ({ binding, resource: { buffer } }),
      ),
    });
  };

  const planes = new Float32Array(24);
  const data = new Float32Array(FRAME_FLOATS);
  const desc: GPUComputePassDescriptor = { label: "crowd" };

  const draw = (
    { state, nearest }: (typeof crowds)[number],
    pass: GPURenderPassEncoder,
    pipelines: GPURenderPipeline[] | null,
    reach = 1e9,
  ): void => {
    for (let i = 0; i < state.meshes.length; i++) {
      const mesh = state.meshes[i]!;
      if (nearest[i]! > reach || (!pipelines && !mesh.shadow)) continue;
      if (pipelines) pass.setPipeline(pipelines[mesh.form]!);
      pass.setBindGroup(1, mesh.group);
      pass.setIndexBuffer(mesh.indices, "uint32");
      pass.drawIndexedIndirect(state.drawn.buffers[i]!, 0);
      stats.drawCalls++;
    }
  };

  /** Metres from the camera to the nearest point of a box. */
  const away = (box: readonly number[]): number => {
    let sum = 0;
    for (let c = 0; c < 3; c++) {
      const d = Math.max(box[c]! - camera.position[c]!, 0, camera.position[c]! - box[c + 3]!);
      sum += d * d;
    }
    return Math.sqrt(sum);
  };

  /** Metres from the camera to the furthest corner of a box. */
  const beyond = (box: readonly number[]): number => {
    let sum = 0;
    for (let c = 0; c < 3; c++) {
      const d = Math.max(camera.position[c]! - box[c]!, box[c + 3]! - camera.position[c]!);
      sum += d * d;
    }
    return Math.sqrt(sum);
  };
  /** As `seen` in crowd_place.wgsl. */
  const seen = (x: number, y: number, z: number, radius: number): boolean => {
    for (let i = 0; i < 24; i += 4)
      if (planes[i]! * x + planes[i + 1]! * y + planes[i + 2]! * z + planes[i + 3]! < -radius)
        return false;
    return true;
  };
  /** Which shapes a patch in view may need. */
  const mark = (
    { things, nearest, night, brakes }: (typeof crowds)[number],
    patch: Patch,
  ): void => {
    const dark = night > 0.02;
    if (!patch.written) {
      const [near, far] = [away(patch.box), beyond(patch.box)];
      for (const id of patch.things) markShapes(nearest, things[id]!, near, far, dark, brakes);
      return;
    }
    const at = patch.written;
    const [ex, ey, ez] = camera.position as unknown as [number, number, number];
    for (let i = 0; i < patch.count * CROWD_RECORD_FLOATS; i += CROWD_RECORD_FLOATS) {
      const [x, y, z] = [at[i]!, at[i + 1]!, at[i + 2]!];
      const thing = things[(patch.bits![i + 7]! >>> 16) & 0xff]!;
      if (!seen(x, y, z, thing.levels[0]!.to > 8000 ? 250 : 30)) continue;
      const far = Math.hypot(x - ex, y - ey, z - ez);
      markShapes(nearest, thing, far, far, dark, brakes);
    }
  };

  const drawer: Drawer = {
    cull(frame: Frame, view: MainView) {
      frustumPlanes(planes, 0, view.viewProj);
      data.set(planes);
      data.set(camera.position, 24);
      desc.timestampWrites = frame.timestamps("crowd").timestampWrites;
      for (const own of crowds) {
        const { state, clock } = own;
        data[27] = clock ?? frame.time;
        data[28] = clock === null ? frame.dt : clock - own.last;
        own.last = clock ?? 0;
        data[29] = own.night;
        data[30] = own.brakes ? 1 : 0;
        data[31] = own.keeps;
        if (own.keeps) data.set(own.kept, 32);
        device.queue.writeBuffer(state.frame, 0, data);
        device.queue.writeBuffer(state.args, 0, state.reset);
      }
      const pass = frame.encoder.beginComputePass(desc);
      for (const own of crowds) {
        const { state, patches, night } = own;
        own.nearest.fill(Infinity);
        pass.setPipeline(state.place);
        for (const patch of patches) {
          const reach = night > 0.02 ? patch.reach.night : patch.reach.day;
          if (
            !patch.visible ||
            !patch.count ||
            away(patch.box) > reach ||
            !inside(planes, patch.box)
          )
            continue;
          mark(own, patch);
          pass.setBindGroup(0, patch.group);
          pass.dispatchWorkgroups(Math.ceil(patch.count / GROUP));
        }
        if (state.clampGroup) {
          pass.setPipeline(state.clamp);
          pass.setBindGroup(0, state.clampGroup);
          pass.dispatchWorkgroups(1);
        }
      }
      pass.end();
      for (const { state } of crowds) state.drawn.split(frame.encoder);
    },
    prepass(pass) {
      for (const own of crowds) {
        pass.setBindGroup(2, own.state.empty);
        draw(own, pass, own.state.prepass);
      }
    },
    opaque(pass) {
      for (const own of crowds) {
        draw(own, pass, own.state.opaque);
      }
    },
    sun: {
      cull(_encoder, view, matrix, eye) {
        for (const { state } of crowds) {
          let own = state.views[view];
          if (!own) {
            const buffer = device.createBuffer({
              label: "crowd sun view",
              size: 48,
              usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
            });
            const group = device.createBindGroup({
              layout: state.viewLayout,
              entries: [{ binding: 0, resource: { buffer } }],
            });
            state.views[view] = own = { buffer, group, rows: new Float32Array(12), reach: 0 };
          }
          for (let i = 0; i < 12; i++) own.rows[i] = matrix[i]!;
          // The land's shade is painted once: nothing that moves, or that is here only while in view, belongs there.
          own.reach = eye === camera.position ? shadowReach(own.rows) : -1;
          device.queue.writeBuffer(own.buffer, 0, own.rows);
        }
      },
      draw(pass, view) {
        for (const own of crowds) {
          const seenBy = own.state.views[view];
          if (!seenBy) continue;
          pass.setPipeline(own.state.sun);
          pass.setBindGroup(2, seenBy.group);
          draw(own, pass, null, seenBy.reach);
        }
      },
    },
  };

  return {
    add(wanted: CrowdDesc): Crowd {
      const made = create(wanted);
      const own = {
        state: made,
        patches: [] as Patch[],
        night: 0,
        clock: null as number | null,
        last: 0,
        brakes: wanted.brakes ?? false,
        things: wanted.things,
        nearest: new Float32Array(wanted.shapes.length),
        kept: new Float32Array(4 * CROWD_KEEP),
        keeps: 0,
      };
      if (!crowds.length) scene.drawers.push(drawer);
      crowds.push(own);
      const { patches } = own;
      return {
        get night() {
          return own.night;
        },
        set night(value) {
          own.night = value;
        },
        get clock() {
          return own.clock;
        },
        set clock(value) {
          if (own.clock === null) own.last = value ?? 0;
          own.clock = value;
        },
        keep(places, count) {
          own.keeps = Math.min(count, CROWD_KEEP);
          for (let i = 0; i < own.keeps * 4; i++) own.kept[i] = places[i]!;
        },
        tint(thing, tints) {
          const words = new Uint32Array(9);
          words[0] = packTints(tints, words.subarray(1));
          device.queue.writeBuffer(made.things, (thing * THING_WORDS + 8) * 4, words);
        },
        add(records, min, max) {
          const count = records.length / CROWD_RECORD_FLOATS;
          const buffer = upload("records", GPUBufferUsage.STORAGE, records);
          const patch: Patch = {
            visible: true,
            box: [...min, ...max],
            reach: reachOf(wanted.things, wanted.lanes, records),
            things: thingsOf(wanted.lanes, records),
            written: null,
            bits: null,
            records: buffer,
            count,
            group: bind(made, buffer),
            write(changed, now) {
              patch.count = Math.min(now, count);
              if (patch.written !== changed) {
                patch.written = changed;
                patch.bits = new Uint32Array(changed.buffer, changed.byteOffset, changed.length);
              }
              device.queue.writeBuffer(buffer, 0, changed, 0, patch.count * CROWD_RECORD_FLOATS);
            },
            remove() {
              const at = patches.indexOf(patch);
              if (at < 0) return;
              patches.splice(at, 1);
              buffer.destroy();
            },
          };
          // Any patch's group serves to clamp the counts, and this one's records stay as long as the crowd.
          if (!made.clampGroup) {
            const spare = upload("spare", GPUBufferUsage.STORAGE, new Float32Array(8));
            owned.push(spare);
            made.clampGroup = bind(made, spare);
          }
          patches.push(patch);
          return patch;
        },
      };
    },
    destroy(): void {
      for (const { state, patches } of crowds) {
        for (const { records } of patches) records.destroy();
        for (const { buffer } of state.views) buffer.destroy();
      }
      crowds.length = 0;
      for (const buffer of owned) buffer.destroy();
    },
  };
}
