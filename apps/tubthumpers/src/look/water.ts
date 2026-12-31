/**
 * The surface of the water and the tub as the engine draws them. The water is made of tiles that all share one skin: every height of the
 * grid is a bone, its matrix lifts the mesh and leans its normals, so nothing is uploaded but some matrices and a small picture of the foam.
 */
import type { Character, Engine, Figures, MeshData, SkinId } from "@vektor/engine";
import { breathe } from "@vektor/shell";
import { PIPE, probe, type TubShape } from "../core/tub";
import { BF, LF, type Shown } from "../core/tape";
import { CELL, TILE, type Water } from "../core/water";
import wgsl from "./water.wgsl?raw";

const ROWS = 16;
/** Parts of a cell of the grid. */
const SIDE = TILE + 1;

interface Skinned {
  skin: SkinId;
  characters: Character[];
}

/** A flat tile, its corner at 0, 0; every vertex hangs on the four heights around it. */
function tile(fine: number): {
  mesh: MeshData;
  joints: Uint8Array<ArrayBuffer>;
  weights: Uint8Array<ArrayBuffer>;
} {
  // prettier-ignore
  const n = TILE * fine + 1;
  const vertices = new Float32Array(n * n * 8);
  const joints = new Uint8Array(n * n * 4);
  const weights = new Uint8Array(n * n * 4);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const o = k * n + i;
      const [x, z] = [(i / fine) * CELL, (k / fine) * CELL];
      vertices.set([x, 0, z, 0, 1, 0, x, z], o * 8);
      const ci = Math.min(TILE - 1, Math.floor(i / fine));
      const ck = Math.min(TILE - 1, Math.floor(k / fine));
      const [fx, fz] = [i / fine - ci, k / fine - ck];
      const b = ck * SIDE + ci;
      joints.set([b, b + 1, b + SIDE, b + SIDE + 1], o * 4);
      const w = [(1 - fx) * (1 - fz), fx * (1 - fz), (1 - fx) * fz, fx * fz].map((v) => Math.round(v * 255)); // prettier-ignore
      // They have to add up.
      w[w.indexOf(Math.max(...w))]! += 255 - w.reduce((s, v) => s + v, 0);
      weights.set(w, o * 4);
    }
  const indices = new Uint32Array((n - 1) * (n - 1) * 6);
  let o = 0;
  for (let k = 0; k < n - 1; k++)
    for (let i = 0; i < n - 1; i++) {
      const a = k * n + i;
      indices.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], o);
      o += 6;
    }
  return { mesh: { vertices, indices }, joints, weights };
}

/** The inside of the tub from a little under the water to the rim and over it, and both pipes. */
function shell(t: TubShape, fine: number): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    vertices.push(x, y, z, nx, ny, nz, 0, 0);
    return vertices.length / 8 - 1;
  };
  const quad = (a: number, b: number, c: number, d: number): void => {
    indices.push(a, b, c, b, d, c);
  };
  // Seen from above, once around: place and the way out.
  const around: [number, number, number, number, number][] = [];
  const [hx, hz] = [t.long - t.corner, t.wide - t.corner];
  const straight = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    ox: number,
    oz: number,
  ): void => {
    // prettier-ignore
    const n = Math.max(1, Math.round((Math.hypot(x1 - x0, z1 - z0) / 1.5) * fine));
    for (let i = 0; i < n; i++) around.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, ox, oz, 0]); // prettier-ignore
  };
  const c = t.corner;
  const arc = (cx: number, cz: number, from: number): void => {
    const n = Math.round(14 * fine);
    for (let i = 0; i < n; i++) {
      const a = from + ((i / n) * Math.PI) / 2;
      around.push([cx, cz, Math.cos(a), Math.sin(a), c]);
    }
  };
  straight(hx + c, -hz, hx + c, hz, 1, 0);
  arc(hx, hz, 0);
  straight(hx, hz + c, -hx, hz + c, 0, 1);
  arc(-hx, hz, Math.PI / 2);
  straight(-hx - c, hz, -hx - c, -hz, -1, 0);
  arc(-hx, -hz, Math.PI);
  straight(-hx, -hz - c, hx, -hz - c, 0, -1);
  arc(hx, -hz, Math.PI * 1.5);
  // How far in from the wall, how high, and the way the surface looks: in, up.
  const profile: [number, number, number, number][] = [];
  const turn = t.curve - t.deep;
  const low = Math.asin((turn + 0.9) / t.curve);
  const steps = Math.round(16 * fine);
  for (let i = 0; i <= steps; i++) {
    const a = low * (1 - i / steps);
    profile.push([t.curve - Math.cos(a) * t.curve, turn - Math.sin(a) * t.curve, Math.cos(a), Math.sin(a)]); // prettier-ignore
  }
  profile.push([0, (turn + t.rim) / 2, 1, 0]);
  // The rim rolls over, outwards.
  const roll = 0.85;
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 1.25;
    profile.push([
      -roll + Math.cos(a) * roll,
      t.rim + Math.sin(a) * roll,
      Math.cos(a),
      Math.sin(a),
    ]);
  }
  const rows = around.map(([x, z, ox, oz, r]) => {
    // The points of an arc are its middle; those of a straight already lie on the wall.
    const [bx, bz] = [x + ox * r, z + oz * r];
    return profile.map(([u, y, i, up]) => add(bx - ox * u, y, bz - oz * u, -ox * i, up, -oz * i));
  });
  const skip = (o: number): boolean => {
    // The mouths of the pipes are a mesh of their own.
    const [x, y, z] = [Math.abs(vertices[o * 8]!), vertices[o * 8 + 1]!, vertices[o * 8 + 2]!];
    // Only as far as the rays below reach.
    return Math.hypot(y - PIPE.high, z) < Math.min(PIPE.radius + 1.6, (x - t.long + 5) * 1.1);
  };
  rows.forEach((row, i) => {
    const next = rows[(i + 1) % rows.length]!;
    for (let k = 0; k < row.length - 1; k++) {
      const [p, q, r, s] = [row[k]!, next[k]!, row[k + 1]!, next[k + 1]!];
      if (skip(p) || skip(q) || skip(r) || skip(s)) continue;
      quad(p, q, r, s);
    }
  });
  // The pipes: rays from a point on the axis out to the wall.
  for (const side of [-1, 1]) {
    const from = t.long - 5;
    const [na, nr] = [Math.round(56 * fine), Math.round(44 * fine)];
    const rings: number[][] = [];
    for (let i = 0; i <= nr; i++) {
      // Dense around the lip.
      const f = i / nr;
      const lean = 0.18 + f * 0.86;
      const ring: number[] = [];
      for (let k = 0; k <= na; k++) {
        const a = (k / na) * Math.PI * 2;
        const [dx, dy, dz] = [Math.cos(lean), Math.sin(lean) * Math.cos(a), Math.sin(lean) * Math.sin(a)]; // prettier-ignore
        let s = 0.5;
        for (let n = 0; n < 60; n++) {
          const d = probe(t, from + dx * s, PIPE.high + dy * s, dz * s);
          s += d * 0.9;
          if (d < 0.002) break;
        }
        const [x, y, z] = [from + dx * s, PIPE.high + dy * s, dz * s];
        const e = 0.02;
        const g = [
          probe(t, x + e, y, z) - probe(t, x - e, y, z),
          probe(t, x, y + e, z) - probe(t, x, y - e, z),
          probe(t, x, y, z + e) - probe(t, x, y, z - e),
        ];
        const l = Math.hypot(...g) || 1;
        // A hair in front of the wall that it runs into.
        const lift = 0.004 + 0.012 * f;
        ring.push(add(side * (x + (g[0]! / l) * lift), y + (g[1]! / l) * lift, z + (g[2]! / l) * lift, (side * g[0]!) / l, g[1]! / l, g[2]! / l)); // prettier-ignore
      }
      rings.push(ring);
    }
    for (let i = 0; i < nr; i++)
      for (let k = 0; k < na; k++) {
        // The other end is mirrored, so it is wound the other way round: a back would be black.
        const [p, q] = [rings[i]!, rings[i + 1]!];
        if (side > 0) quad(p[k]!, p[k + 1]!, q[k]!, q[k + 1]!);
        else quad(p[k + 1]!, p[k]!, q[k + 1]!, q[k]!);
      }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** How a tub's water looks. */
export interface WaterLook {
  /** Number of the place in water.wgsl. */
  place: number;
  /** How strong the nets of light are. */
  nets: number;
  /** What a metre swallows of red, green, blue, and how murky it is, and in which colour. */
  swallows: readonly [number, number, number];
  murk: number;
  colour: readonly [number, number, number];
  rain: number;
}

export class Pool {
  private readonly figures: Figures;
  private readonly picture: GPUTexture;
  private bytes = new Uint8Array(0);
  private lap = new Float32Array(0);
  private tiles: { character: Character; i: number; k: number }[] = [];
  private made: Skinned[] = [];
  private nx = 0;
  private nz = 0;
  private x0 = 0;
  private z0 = 0;
  private readonly fine: number;

  constructor(
    private readonly engine: Engine,
    private readonly lean: boolean,
  ) {
    this.fine = lean ? 2 : 3;
    const { device } = engine.context;
    const make = (label: string, size: number, format: GPUTextureFormat): GPUTexture =>
      device.createTexture({
        label,
        size: [size, size, 1],
        format,
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      });
    this.picture = make("water", 128, "rgba8unorm");
    // Everything is painted by sums, no textures: these are only there because they must be.
    const textures = { albedo: make("water none", 1, "rgba8unorm-srgb"), surface: make("water none", 1, "rgba8unorm") }; // prettier-ignore
    this.figures = engine.addFigures({ paint: wgsl, textures, prints: this.picture, count: 2, rows: ROWS }); // prettier-ignore
  }

  /** Another tub: its water and its wall. */
  async fill(water: Water, look: WaterLook): Promise<void> {
    const { engine } = this;
    for (const { skin } of this.made) engine.removeSkin(skin);
    this.made = [];
    this.tiles = [];
    const { shape, nx, nz, x0, z0 } = water;
    [this.nx, this.nz, this.x0, this.z0] = [nx, nz, x0, z0];
    this.bytes = new Uint8Array(nx * nz * 4);
    this.lap = new Float32Array(nx * nz);
    await breathe();
    const flat = tile(this.fine);
    const skin = engine.addSkin({ mesh: flat.mesh, joints: flat.joints, weights: flat.weights, bones: SIDE * SIDE }); // prettier-ignore
    for (let k = 0; k < (nz - 1) / TILE; k++)
      for (let i = 0; i < (nx - 1) / TILE; i++) {
        const character = engine.addCharacter(skin, this.figures.materials[0]!);
        character.visible = true;
        this.tiles.push({ character, i: i * TILE, k: k * TILE });
      }
    await breathe();
    const mesh = shell(shape, this.lean ? 0.6 : 1);
    await breathe();
    const count = mesh.vertices.length / 8;
    const weights = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) weights[i * 4] = 255;
    const wall = engine.addSkin({ mesh, joints: new Uint8Array(count * 4), weights, bones: 1 });
    const tub = engine.addCharacter(wall, this.figures.materials[1]!);
    tub.visible = true;
    tub.matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    this.made = [
      { skin, characters: [] },
      { skin: wall, characters: [tub] },
    ];
    const { data } = this.figures;
    for (const f of [0, 1]) {
      const o = f * ROWS * 4;
      data.set([look.place, 0, f + 1, look.rain], o);
      data.set([shape.long, shape.wide, shape.corner, shape.curve], o + 4);
      data.set([shape.deep, shape.rim, shape.top, look.nets], o + 8);
      data.set([x0 - CELL / 2, z0 - CELL / 2, 1 / (128 * CELL), 1 / (128 * CELL)], o + 12);
      data.set([...look.swallows, look.murk], o + 56);
      data.set([...look.colour, 0], o + 60);
    }
  }
  teams(a: readonly number[], b: readonly number[]): void {
    for (const f of [0, 1]) {
      this.figures.data.set(a.slice(0, 3), f * ROWS * 4 + 48);
      this.figures.data.set(b.slice(0, 3), f * ROWS * 4 + 52);
    }
  }

  update(shown: Shown, time: number, boats: number): void {
    const { h, foam } = shown;
    const { nx, nz, x0, z0, bytes, lap } = this;
    if (h.length !== nx * nz) return;
    // How the surface bends: it gathers light under crests.
    for (let k = 1; k < nz - 1; k++)
      for (let i = 1; i < nx - 1; i++) {
        const c = k * nx + i;
        lap[c] = h[c - 1]! + h[c + 1]! + h[c - nx]! + h[c + nx]! - 4 * h[c]!;
      }
    for (let c = 0; c < h.length; c++) {
      const o = c * 4;
      const b = 127.5 + lap[c]! * 160;
      bytes[o] = b < 0 ? 0 : b > 255 ? 255 : b;
      bytes[o + 1] = foam[c]! * 255;
    }
    this.engine.context.device.queue.writeTexture({ texture: this.picture }, bytes, { bytesPerRow: nx * 4 }, [nx, nz]); // prettier-ignore
    for (const { character, i: i0, k: k0 } of this.tiles) {
      const m = character.matrices;
      let o = 0;
      for (let k = 0; k < SIDE; k++)
        for (let i = 0; i < SIDE; i++) {
          const [gi, gk] = [i0 + i, k0 + k];
          const c = gk * nx + gi;
          const y = h[c]!;
          const sx = ((gi < nx - 1 ? h[c + 1]! : y) - (gi > 0 ? h[c - 1]! : y)) / (2 * CELL);
          const sz = ((gk < nz - 1 ? h[c + nx]! : y) - (gk > 0 ? h[c - nx]! : y)) / (2 * CELL);
          const l = 1 / Math.sqrt(1 + sx * sx + sz * sz);
          // Half the slope around each height makes the surface between them round.
          const [ax, az] = [sx * 0.5, sz * 0.5];
          m[o] = 1;
          m[o + 1] = ax;
          m[o + 2] = 0;
          m[o + 3] = 0;
          m[o + 4] = -sx * l;
          m[o + 5] = l;
          m[o + 6] = -sz * l;
          m[o + 7] = 0;
          m[o + 8] = 0;
          m[o + 9] = az;
          m[o + 10] = 1;
          m[o + 11] = 0;
          m[o + 12] = x0 + i0 * CELL;
          m[o + 13] = y - ax * i * CELL - az * k * CELL;
          m[o + 14] = z0 + k0 * CELL;
          m[o + 15] = 1;
          o += 16;
        }
    }
    const { data } = this.figures;
    for (let f = 0; f < 2; f++) {
      const o = f * ROWS * 4;
      data[o + 1] = time;
      for (let i = 0; i < 2; i++) {
        const b = i * LF;
        const at = o + 16 + i * 4;
        data[at] = shown.balls[b]!;
        data[at + 1] = shown.balls[b + 1]!;
        data[at + 2] = shown.balls[b + 2]!;
        data[at + 3] = shown.balls[b + 8]! > 0.5 ? shown.balls[b + 7]! : 0;
      }
      for (let i = 0; i < 6; i++) {
        const b = i * BF;
        const at = o + 24 + i * 4;
        data[at] = shown.boats[b]!;
        data[at + 1] = shown.boats[b + 1]!;
        data[at + 2] = shown.boats[b + 2]!;
        data[at + 3] = i < boats ? 1 : 0;
      }
    }
    this.figures.write();
  }
}
