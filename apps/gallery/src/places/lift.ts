/** The lift: the same cabin in the museum and in every place. Its doors open for whoever stands before them. */
import { LightKind } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { sheet } from "../art/hang";
import type { Block } from "../build/things";
import type { Kit, RoomKit } from "../look/kit";
import { local } from "../plan";
import { FLOORS, type FloorId } from "./floors";

/** The cabin as seen from its threshold: metres behind it, half its width, its height; the opening. */
export const CABIN = { front: -0.5, back: -2.35, half: 1, height: 2.45 } as const;
const GAP = { half: 0.65, height: 2.2, door: -0.3 } as const;
/** Seconds that the doors take. */
const SLIDE = 1.1;
/** Metres before the threshold at which they open. */
const NEAR = 2.6;

/** Middle of the threshold on the floor, and the way the lift opens. */
export interface Spot {
  readonly at: V3;
  readonly yaw: number;
}

/** From the world into the lift's own axes: right and out, as `local` has them. */
export function within({ at, yaw }: Spot, x: number, z: number): readonly [u: number, out: number] {
  const [dx, dz] = [x - at[0], z - at[2]];
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return [c * dx - s * dz, s * dx + c * dz];
}

export function inCabin(spot: Spot, x: number, z: number): boolean {
  const [u, out] = within(spot, x, z);
  return Math.abs(u) < CABIN.half && out < CABIN.front - 0.05 && out > CABIN.back;
}

const box = ({ at, yaw }: Spot, u: number, y: number, out: number, h: V3): Block => {
  const [x, , z] = local(at, yaw, u, 0, out);
  return { min: [x - h[0], y - h[1], z - h[2]], max: [x + h[0], y + h[1], z + h[2]], yaw };
};

/** The closed door. The last of a world's boxes, so that the walk can let people through. */
export const liftDoor = (spot: Spot): Block =>
  box(spot, 0, GAP.height / 2, GAP.door, [GAP.half, GAP.height / 2, 0.06]);

/** The cabin where no building is around it. */
export function liftWalls(spot: Spot): Block[] {
  const { half, front, back, height } = CABIN;
  const deep = -back / 2;
  const jamb = (half + 0.12 - GAP.half) / 2;
  return [
    ...[-1, 1].map((s) =>
      box(spot, s * (half + 0.06), height / 2, -deep, [0.06, height / 2, deep]),
    ),
    box(spot, 0, height / 2, back - 0.06, [half + 0.12, height / 2, 0.06]),
    ...[-1, 1].map((s) =>
      box(spot, s * (GAP.half + jamb), height / 2, front / 2, [jamb, height / 2, -front / 2]),
    ),
    box(spot, 0, (GAP.height + height) / 2, front / 2, [
      GAP.half,
      (height - GAP.height) / 2,
      -front / 2,
    ]),
  ];
}

export interface Lift {
  readonly spot: Spot;
  /** 0 shut, 1 open. */
  readonly open: number;
  /** On the way: the doors stay shut. */
  busy: boolean;
  /** Returns whether the doors have just begun to move. */
  update(dt: number, x: number, z: number): boolean;
}

/** Everything with gold letters on black: the list of floors, the name over the door. */
function plate(
  r: RoomKit,
  at: V3,
  yaw: number,
  size: readonly [number, number],
  pixels: readonly [number, number],
  draw: (ctx: OffscreenCanvasRenderingContext2D) => void,
): void {
  const { engine } = r.kit;
  const canvas = new OffscreenCanvas(...pixels);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#050404";
  ctx.fillRect(0, 0, ...pixels);
  draw(ctx);
  const picture = engine.createPicture(...pixels);
  picture.update(canvas);
  canvas.width = 0;
  const material = engine.addMaterial({
    baseColor: [0.004, 0.004, 0.004],
    roughness: 0.12,
    emissive: [1.5, 1.5, 1.5],
    picture,
  });
  r.kit.raw(sheet(at, yaw, ...size), material, r.room, false);
}

const SERIF = "Georgia, 'Times New Roman', serif";

function directory(ctx: OffscreenCanvasRenderingContext2D, here: FloorId): void {
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e5b56b";
  ctx.font = `600 26px Helvetica, Arial, sans-serif`;
  ctx.fillText("CHOOSE A FLOOR", 48, 52);
  FLOORS.forEach(({ id, name, line }, i) => {
    const y = 128 + i * 98;
    ctx.fillStyle = id === here ? "#e5b56b" : "#201a12";
    ctx.beginPath();
    ctx.arc(78, y, 30, 0, 7);
    ctx.fill();
    ctx.fillStyle = id === here ? "#0a0806" : "#e5b56b";
    ctx.font = `600 30px ${SERIF}`;
    ctx.fillText(String(i), 78 - ctx.measureText(String(i)).width / 2, y + 2);
    ctx.fillStyle = "#f4ead8";
    ctx.font = `italic 40px ${SERIF}`;
    ctx.fillText(name, 136, y - 14);
    ctx.fillStyle = "#9d927f";
    ctx.font = `21px Helvetica, Arial, sans-serif`;
    ctx.fillText(line, 137, y + 22);
  });
}

/**
 * Builds it. `room`: the museum's own, else -1. `shell`: with an outside, where it stands free.
 * `passable`: called when one can walk through the doors, and when no longer.
 */
export function createLift(
  kit: Kit,
  spot: Spot,
  r: RoomKit,
  /** What lies in front of its door. */
  hall: RoomKit,
  here: FloorId,
  shell: boolean,
  passable: (open: boolean) => void,
): Lift {
  const { m } = r;
  const { engine } = kit;
  const { at, yaw } = spot;
  const { half, front, back, height } = CABIN;
  const deep = (front - back) / 2;
  const put = (u: number, y: number, out: number): V3 => local(at, yaw, u, y, out);
  const slabOf =
    (into: RoomKit) =>
    (
      material: typeof m.steel,
      u: readonly [number, number],
      y: readonly [number, number],
      out: readonly [number, number],
      bevel = 0,
      shadow = true,
    ): void =>
      into
        .flat(material, shadow)
        .box(
          put((u[0] + u[1]) / 2, (y[0] + y[1]) / 2, (out[0] + out[1]) / 2),
          [(u[1] - u[0]) / 2, (y[1] - y[0]) / 2, (out[1] - out[0]) / 2],
          bevel,
          yaw,
        );

  const slab = slabOf(r);

  // Floor, ceiling, walls: walnut below, brushed steel above, a rail of brass between them.
  slab(m.blackFloor, [-half, half], [-0.05, 0.004], [back, 0]);
  slab(m.brass, [-GAP.half, GAP.half], [0, 0.007], [GAP.door - 0.03, GAP.door + 0.03]);
  slab(m.paintBlack, [-half, half], [height, height + 0.05], [back, front]);
  const wall = (u: readonly [number, number], out: readonly [number, number]): void => {
    slab(m.walnut, u, [0.09, 0.86], out, 0.006);
    slab(m.steel, u, [0.9, height], out, 0.006);
  };
  for (const s of [-1, 1]) {
    const u: [number, number] = s < 0 ? [-half - 0.04, -half + 0.03] : [half - 0.03, half + 0.04];
    for (const k of [0, 1]) wall(u, [back + k * deep + 0.004, back + (k + 1) * deep - 0.004]);
    // Beside the door.
    const j: [number, number] = s < 0 ? [-half, -GAP.half] : [GAP.half, half];
    wall(j, [front - 0.03, front]);
  }
  for (const k of [-1, 0, 1])
    wall([k * 0.66 - 0.326, k * 0.66 + 0.326], [back - 0.04, back + 0.03]);
  slab(m.steel, [-GAP.half, GAP.half], [GAP.height, height], [front - 0.03, front]);
  slab(m.paintBlack, [-half, half], [0, 0.085], [back, back + 0.02]);
  const rail = r.round(m.brass);
  const inset = 0.09;
  rail.pipe(
    [
      put(-half + inset, 0.96, front - 0.2),
      put(-half + inset, 0.96, back + inset),
      put(half - inset, 0.96, back + inset),
      put(half - inset, 0.96, front - 0.75),
    ],
    0.019,
    12,
  );
  for (const [u, out] of [
    [-half, front - 0.4],
    [-half, back + 0.4],
    [half, back + 0.4],
    [half, front - 0.95],
  ] as const)
    rail.pipe([put(u * 0.97, 0.96, out), put(u * (1 - inset), 0.96, out)], 0.009, 8);
  // A ring of light in the ceiling.
  r.round(r.glow([9, 7.6, 5.8], [0.8, 0.75, 0.6]), false).lathe(
    [
      [0.02, 0.5],
      [0, 0.5],
      [0, 0.38],
      [0.02, 0.38],
    ],
    48,
    put(0, height - 0.012, (front + back) / 2),
    "y",
  );
  kit.lamp(
    {
      kind: LightKind.point,
      position: put(0, height - 0.32, (front + back) / 2),
      direction: [0, -1, 0],
      color: [3.4, 2.8, 2.1],
      range: 3.4,
    },
    r.room,
    "always",
  );
  // The list of floors on the wall one looks at, and the buttons beside the door.
  plate(r, put(0, 1.62, back + 0.036), yaw, [1.16, 1.16], [720, 720], (ctx) =>
    directory(ctx, here),
  );
  slab(m.brass, [-0.6, 0.6], [1.02, 2.22], [back + 0.028, back + 0.034], 0.002);
  const side = yaw - Math.PI / 2;
  const face = half - 0.036;
  r.flat(m.brassDull).box(put(face, 1.28, front - 0.36), [0.12, 0.34, 0.004], 0.003, side);
  FLOORS.forEach(({ id }, i) => {
    const p = put(face - 0.008, 1.54 - i * 0.1, front - 0.36);
    const lit = id === here;
    r.round(lit ? r.glow([7, 4.4, 1.7]) : m.plasticWhite, false).pipe(
      [p, put(face - 0.02, 1.54 - i * 0.1, front - 0.36)],
      0.031,
      20,
    );
  });

  // Its front: a casing of brass, and over it the name of where one is.
  const c = 0.09;
  for (const s of [-1, 1])
    slabOf(hall)(
      m.brassDull,
      s < 0 ? [-GAP.half - c, -GAP.half + 0.01] : [GAP.half - 0.01, GAP.half + c],
      [0, GAP.height + c],
      [front, 0.035],
      0.004,
    );
  slabOf(hall)(
    m.brassDull,
    [-GAP.half, GAP.half],
    [GAP.height - 0.01, GAP.height + c],
    [front, 0.035],
    0.004,
  );
  if (shell) {
    const w = half + 0.12;
    for (const s of [-1, 1]) {
      slab(
        m.darkSteel,
        s < 0 ? [-w, -half - 0.02] : [half + 0.02, w],
        [0, 2.72],
        [back - 0.1, 0],
        0.006,
      );
      slab(
        m.darkSteel,
        s < 0 ? [-w, -GAP.half - c] : [GAP.half + c, w],
        [0, 2.72],
        [front, 0],
        0.006,
      );
    }
    slab(m.darkSteel, [-w, w], [0, 2.72], [back - 0.12, back - 0.02], 0.006);
    slab(m.darkSteel, [-w, w], [GAP.height + c, 2.72], [front, 0], 0.006);
    slab(m.darkSteel, [-w - 0.03, w + 0.03], [2.7, 2.78], [back - 0.15, 0.05], 0.01);
  }
  const name = shell ? "After Hours" : "Elsewhere";
  plate(hall, put(0, GAP.height + 0.23, 0.012), yaw, [1.1, 0.2], [660, 120], (ctx) => {
    ctx.fillStyle = "#f0c27a";
    ctx.textBaseline = "middle";
    ctx.font = `italic 74px ${SERIF}`;
    ctx.fillText(name, 330 - ctx.measureText(name).width / 2, 62);
  });
  slabOf(hall)(
    m.brassDull,
    [-0.58, 0.58],
    [GAP.height + 0.115, GAP.height + 0.345],
    [0, 0.01],
    0.002,
  );
  kit.lamp(
    {
      kind: LightKind.spot,
      position: put(0, 2.6, 0.55),
      direction: [0, -1, 0],
      color: [5, 3.9, 2.6],
      range: 4.5,
      outer: 0.9,
      inner: 0.3,
    },
    hall.room,
    "always",
  );

  // Two leaves of steel that slide into the walls.
  const leaf = new Float32Array(32);
  const transforms = engine.createTransforms(2);
  const door = new Mesher();
  door.box([0, 0, 0], [GAP.half / 2, GAP.height / 2, 0.022], 0.003);
  engine.addBatch({
    mesh: engine.addMesh(door.build()),
    material: m.steel,
    transforms,
    instances: new Uint32Array([0, 1]),
  });
  let open = 0;
  let through = false;
  const slide = (): void => {
    const k = open * open * (3 - 2 * open);
    for (const [i, s] of [-1, 1].entries()) {
      const p = put(
        s * (GAP.half / 2 + k * (GAP.half - 0.05)),
        GAP.height / 2,
        GAP.door + s * 0.002,
      );
      const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
      leaf.set([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, ...p, 1], i * 16);
    }
    transforms.write(leaf);
  };
  slide();
  passable(false);
  return {
    spot,
    busy: false,
    get open() {
      return open;
    },
    update(dt, x, z) {
      const [u, out] = within(spot, x, z);
      const near = Math.abs(u) < 1.6 && out > back && out < NEAR;
      // Never on somebody in the doorway.
      const between = Math.abs(u) < GAP.half + 0.3 && out > front - 0.1 && out < 0.1;
      const wanted = (near && !this.busy) || between;
      const before = open;
      open = Math.max(0, Math.min(1, open + (wanted ? dt : -dt) / SLIDE));
      if (open !== before) slide();
      if (through !== open > 0.55) passable((through = !through));
      return open !== before && (before === 0 || before === 1);
    },
  };
}
