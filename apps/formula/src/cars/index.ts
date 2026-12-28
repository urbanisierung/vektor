/** Twenty cars: bodies in ten liveries, wheels that turn, steer and spring, wings that open and break, drivers, lamps, dirt. */
import {
  isLean,
  type Material,
  type MaterialId,
  type MeshData,
  type Picture,
  type Rgb,
  type Transforms,
} from "@vektor/engine";
import {
  Car,
  CAR_STRIDE,
  CARS,
  compoundOf,
  has,
  Own,
  OWN_AT,
  Pit,
  pitOf,
  Status,
  surfaceOf,
  Surface,
  Word,
} from "@vektor/formula-wasm";
import { breathe } from "@vektor/shell";
import { Shape } from "@vektor/shell/shape";
import { teamOf } from "../names";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";
import { body as shapeOf, cameraPod, type Level, mirrorGlass, numbers, type Stuffs } from "./body";
import { type Cockpit, createCockpit } from "./cockpit";
import {
  ELBOW,
  forearm,
  hand,
  helmet,
  HUB,
  LEAN,
  NECK,
  steeringWheel,
  torso,
  WRIST,
} from "./driver";
import { FLAP, frontFlaps, frontHalf, OPEN, rearFlap, shards } from "./front";
import { paintDirt, paintTeam } from "./livery";
import {
  frame,
  type Frame,
  fromCar,
  move,
  put,
  reach,
  stretch,
  turnX,
  turnY,
  turnZ,
} from "./matrix";
import { split } from "./mesh";
import { LAMP } from "./places";
import { liftAt, noseOnCar, servedBy, wheelOnCar, workTime } from "./service";
import { GROUND } from "./skin";
import { createGhost } from "./ghost";
import { COMPOUNDS, dressed, SEATS, TEAMS } from "./teams";
import {
  arms,
  cover,
  disc,
  duct,
  HINGE,
  lettering,
  mark,
  mirrored,
  REACH,
  rim,
  slits,
  tyre,
  WHEELS,
  WIDER,
} from "./wheel";

const linear = (hex: string): Rgb =>
  [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as unknown as Rgb;

/** Metres from the camera to which the first two levels of detail are drawn. */
const FAR = { full: [13, 55], lean: [6.8, 18] } as const;
/** rad/s from which marks and blades of a wheel run into one another. */
const FAST = 32;
/** How bright a brake disc glows, in four steps. */
const GLOW: readonly Rgb[] = [
  [0.35, 0.03, 0.004],
  [1.6, 0.22, 0.02],
  [5, 0.95, 0.09],
  [11, 3.1, 0.4],
];
/** Share of the front wing that is left, below which its first and its second half are gone. */
const BREAKS = [0.8, 0.4] as const;
const SHARDS = 18;
/** Share of the front wing below which the crew changes the nose, as pit.rs does. */
const NOSE_HURT = 0.97;
/**
 * Places in every list: for each team two, first all first cars, then for the player's own car, which has a picture of its own, one of
 * lacquer and one that is matte.
 */
const SLOTS = CARS + 2;
const POTS = TEAMS.length;
/** Wear of the tyres, a share, from which they look so: scrubbed, grained, worn out. */
const WORN = [0.06, 0.3, 0.62] as const;

/** Of the pull that a driver feels, g: a car that is put elsewhere would give thousands. */
const limit = (v: number): number => Math.max(-6, Math.min(6, v));
const every = (n: number, from = 0): Uint32Array<ArrayBuffer> =>
  Uint32Array.from({ length: n }, (_, i) => from + i);

export async function createCars(stage: Stage): Promise<Part> {
  const { engine, sim, view, params, still } = stage;
  const { tier } = engine.context.quality;
  const lean = isLean(tier);
  const far = lean ? FAR.lean : FAR.full;
  const levels = [0, 1, 2] as const;
  const all = every(SLOTS);
  const four = every(SLOTS * 4);

  // Every level of detail has matrices of its own, and a car writes only those of its level: the engine's `near` and `far` leave out
  // pictures, and this way a whole car changes at once.
  const sizes = {
    body: SLOTS,
    /** Left halves, then right ones. */
    front: SLOTS * 2,
    flaps: SLOTS * 2,
    rear: SLOTS,
    wheels: SLOTS * 4,
    /** One to a step of wear. */
    treads0: SLOTS * 4,
    treads1: SLOTS * 4,
    treads2: SLOTS * 4,
    treads3: SLOTS * 4,
    /** Slow ones, then fast ones. */
    covers: SLOTS * 8,
    /** One group to a compound, slow and fast. */
    marks0: SLOTS * 8,
    marks1: SLOTS * 8,
    marks2: SLOTS * 8,
    marks3: SLOTS * 8,
    marks4: SLOTS * 8,
    /** One to a brightness. */
    glow0: SLOTS * 4,
    glow1: SLOTS * 4,
    glow2: SLOTS * 4,
    glow3: SLOTS * 4,
    ducts: SLOTS * 4,
    arms: SLOTS * 4,
    heads: SLOTS,
    /** What is of cloth in the colours of a team: by the team, also the player's. */
    suits: SLOTS,
    gloves: SLOTS,
    hands: SLOTS,
    forearms: SLOTS * 2,
    lamps: SLOTS,
    shards: SHARDS,
  };
  type Group = keyof typeof sizes;
  interface Places {
    readonly gpu: Transforms;
    readonly data: Float32Array<ArrayBuffer>;
    /** Something is in it, and was in the frame before. */
    used: boolean;
    before: boolean;
  }
  const at = levels.map(
    () =>
      Object.fromEntries(
        Object.entries(sizes).map(([name, n]): [string, Places] => [
          name,
          {
            gpu: engine.createTransforms(n),
            data: new Float32Array(n * 16),
            used: false,
            before: true,
          },
        ]),
      ) as Record<Group, Places>,
  );
  const lists = at.flatMap((level) => Object.values(level));
  const MARKS = ["marks0", "marks1", "marks2", "marks3", "marks4"] as const;
  const TREADS = ["treads0", "treads1", "treads2", "treads3"] as const;
  const GLOWS = ["glow0", "glow1", "glow2", "glow3"] as const;

  const material = (m: Material): MaterialId => engine.addMaterial(m);
  /** One mesh for many batches. */
  const shared = (
    mesh: MeshData,
    group: Group,
    level: Level,
    uses: readonly (readonly [MaterialId, Uint32Array<ArrayBuffer>])[],
    castsShadow = true,
  ): void => {
    for (const data of split(mesh)) {
      const id = engine.addMesh(data);
      for (const [of, instances] of uses)
        engine.addBatch({
          mesh: id,
          material: of,
          transforms: at[level]![group].gpu,
          instances,
          castsShadow,
        });
    }
  };
  const batch = (
    mesh: MeshData,
    of: MaterialId,
    group: Group,
    instances: Uint32Array<ArrayBuffer>,
    level: Level,
    castsShadow = true,
  ): void => shared(mesh, group, level, [[of, instances]], castsShadow);

  const carbon = material({
    baseColor: [1, 1, 1],
    roughness: 1,
    clearcoat: 0.7,
    layer: SURFACES["car-carbon"]!,
    tiling: 1 / 0.128,
  });
  const matte = material({ baseColor: [0.008, 0.008, 0.009], roughness: 0.8 });
  const metal = material({ baseColor: [0.32, 0.31, 0.3], roughness: 0.3, metallic: 1 });
  const wall = material({ baseColor: [0.014, 0.014, 0.015], roughness: 0.62 });
  // New rubber is smooth and shines a little; then it tears, greys and gathers marbles.
  const treads = [
    material({ baseColor: [0.012, 0.012, 0.013], roughness: 0.42 }),
    ...[0.75, 1.2, 1.9].map((c, i) =>
      material({
        baseColor: [c, c * (1 - 0.02 * i), c * (1 - 0.05 * i)],
        roughness: 0.85 + 0.08 * i,
        layer: SURFACES["car-tread"]!,
        tiling: 0,
      }),
    ),
  ];
  const glossy = material({ baseColor: [0.004, 0.004, 0.006], roughness: 0.08, clearcoat: 1 });
  const mirror = material({ baseColor: [0.75, 0.78, 0.8], roughness: 0.04, metallic: 1 });
  const cloth = SURFACES["car-cloth"]!;

  // The pictures: one to a team, and one for the player, twice as sharp. With their edges they fit two of the engine's pages of 2048,
  // one on phones and `low`.
  const size = (pot: number): [number, number] =>
    lean ? (pot === POTS ? [1016, 504] : [504, 248]) : pot === POTS ? [2032, 1016] : [1016, 504];
  const mineNow = { team: view.team, number: view.number, helmet: view.helmet };
  const looks = [...TEAMS, dressed(view.team, view.number, view.helmet)];
  /** A team's clean picture, for a moment only: canvases count against what a phone gives a page's graphics. */
  const painted = (i: number, use: (canvas: OffscreenCanvas) => void): void => {
    const canvas = new OffscreenCanvas(...size(i));
    // `paintTeam` looks at what it has painted: with the graphics card that would wait for all that the card has to do.
    paintTeam(
      canvas.getContext("2d", { willReadFrequently: true })!,
      canvas.width,
      canvas.height,
      looks[i]!,
    );
    use(canvas);
    canvas.width = 0; // gives its memory back at once
  };
  const pictures: Picture[] = [];
  for (let i = 0; i < looks.length; i++) {
    await breathe();
    const picture = engine.createPicture(...size(i));
    painted(i, (canvas) => picture.update(canvas));
    pictures.push(picture);
  }
  const paints = [...TEAMS, ...[0.17, 0.39].map((rough) => ({ ...looks[POTS]!, rough }))].map(
    ({ colors, rough }, i) =>
      material({
        baseColor: linear(colors[0]),
        roughness: 0.2 + rough,
        clearcoat: rough > 0.3 ? 0.25 : 1,
        picture: pictures[Math.min(i, POTS)]!,
      }),
  );
  /** The places with that paint, or with that team's cloth; of `seat` only the first or the second. */
  const pair = (paint: number, seat = -1): Uint32Array<ArrayBuffer> =>
    paint < POTS
      ? Uint32Array.from([0, 1].filter((k) => seat < 0 || seat === k).map((k) => paint + k * POTS))
      : Uint32Array.from(seat > 0 ? [] : [CARS + paint - POTS]);
  const teams = (offsets: readonly number[] = [0]) =>
    paints.map(
      (m, team) =>
        [
          m,
          Uint32Array.from(offsets.flatMap((o) => [...pair(team)].map((car) => car + o))),
        ] as const,
    );
  const seats = (seat: number) =>
    paints
      .map((m, paint) => [m, pair(paint, seat)] as const)
      .filter(([, instances]) => instances.length > 0);

  const halves = (make: (side: number) => MeshData, group: Group, level: Level): void => {
    shared(make(-1), group, level, teams([0]));
    shared(make(1), group, level, teams([SLOTS]));
  };
  const plain = (
    s: Stuffs,
    group: Group,
    instances: Uint32Array<ArrayBuffer>,
    level: Level,
  ): void => {
    for (const [shape, of] of [
      [s.carbon, carbon],
      [s.matte, matte],
      [s.metal, metal],
    ] as const)
      if (shape.triangles) batch(shape.build(), of, group, instances, level);
  };
  for (const level of levels) {
    await breathe();
    const s = shapeOf(level);
    shared(s.paint.build(), "body", level, teams());
    plain(s, "body", all, level);
    for (const side of [-1, 1]) {
      await breathe();
      const half = frontHalf(side, level);
      shared(half.paint.build(), "front", level, teams([side < 0 ? 0 : SLOTS]));
      plain(half, "front", every(SLOTS, side < 0 ? 0 : SLOTS), level);
    }
    halves((side) => frontFlaps(side, level).build(), "flaps", level);
    shared(rearFlap(level).build(), "rear", level, teams());

    await breathe();
    const t = tyre(level);
    batch(t.side.build(), wall, "wheels", four, level);
    const rubber = t.tread.build();
    TREADS.forEach((group, k) => batch(rubber, treads[k]!, group, four, level));
    batch(rim(level).build(), metal, "wheels", four, level, false);
    if (level === 2) {
      // Nobody looks through a wheel from inside.
      const back = new Shape([1, 1]);
      back.facing(
        Array.from({ length: 10 }, (_, i): [number, number, number] => {
          const a = (i / 5) * Math.PI;
          return [-0.08, Math.cos(a) * 0.25, Math.sin(a) * 0.25];
        }),
        [-1, 0, 0],
      );
      batch(back.build(), matte, "wheels", four, level, false);
    }
    await breathe();
    if (level < 2) {
      const front = duct(level, true).build();
      const rear = duct(level, false).build();
      const of = (wheel: number): Uint32Array<ArrayBuffer> => all.map((car) => car * 4 + wheel);
      batch(front, carbon, "ducts", of(1), level, false);
      batch(mirrored(front), carbon, "ducts", of(0), level, false);
      batch(rear, carbon, "ducts", of(3), level, false);
      batch(mirrored(rear), carbon, "ducts", of(2), level, false);
    }
    {
      const front = arms(true, level).build();
      const rear = arms(false, level).build();
      const of = (wheel: number): Uint32Array<ArrayBuffer> => all.map((car) => car * 4 + wheel);
      batch(front, carbon, "arms", of(1), level, level < 2);
      batch(mirrored(front), carbon, "arms", of(0), level, level < 2);
      batch(rear, carbon, "arms", of(3), level, level < 2);
      batch(mirrored(rear), carbon, "arms", of(2), level, level < 2);
    }
    for (const fast of [false, true]) {
      await breathe();
      const wheels = (team: number): Uint32Array<ArrayBuffer> =>
        Uint32Array.from(
          [...pair(team)].flatMap((car) =>
            [0, 1, 2, 3].map((w) => car * 4 + w + (fast ? SLOTS * 4 : 0)),
          ),
        );
      shared(
        cover(level, fast).build(),
        "covers",
        level,
        paints.map((m, team) => [m, wheels(team)] as const),
        false,
      );
    }
    if (level < 2)
      GLOW.forEach((emissive, k) =>
        batch(
          disc(level).build(),
          material({ baseColor: [0.03, 0.03, 0.03], roughness: 0.6, emissive }),
          GLOWS[k]!,
          four,
          level,
          false,
        ),
      );
    // Two drivers a team, each with a helmet of his or her own.
    for (const [seat, which] of (["helmetA", "helmetB"] as const).entries()) {
      await breathe();
      const h = helmet(which, level);
      shared(h.paint.build(), "heads", level, seats(seat));
      const mine = Uint32Array.from(paints.flatMap((_, paint) => [...pair(paint, seat)]));
      batch(h.visor.build(), glossy, "heads", mine, level, false);
      batch(
        cameraPod(level).build(),
        material({ baseColor: linear(SEATS[seat]!), roughness: 0.4, clearcoat: 1 }),
        "body",
        mine,
        level,
        false,
      );
      if (level < 2)
        shared(
          numbers(seat ? "numberB" : "numberA", level).build(),
          "body",
          level,
          seats(seat),
          false,
        );
    }
    if (level === 2) continue;
    await breathe();
    const { suit, belts } = torso(level);
    const overall = TEAMS.map(({ colors }) =>
      material({ baseColor: linear(colors[1]), roughness: 1, layer: cloth, tiling: 1 / 0.06 }),
    );
    const glove = TEAMS.map(({ colors }) =>
      material({ baseColor: linear(colors[2]), roughness: 1, layer: cloth, tiling: 1 / 0.06 }),
    );
    const wear = (of: readonly MaterialId[], offsets: readonly number[] = [0]) =>
      of.map(
        (m, team) =>
          [
            m,
            Uint32Array.from(offsets.flatMap((o) => [...pair(team)].map((car) => car + o))),
          ] as const,
      );
    shared(suit.build(), "suits", level, wear(overall), false);
    if (level === 0) batch(belts.build(), matte, "body", all, level, false);
    shared(forearm(level).build(), "forearms", level, wear(overall, [0, SLOTS]), false);
    const right = hand(level).build();
    shared(right, "gloves", level, wear(glove), false);
    shared(mirrored(right), "gloves", level, wear(glove), false);
    const steering = steeringWheel(level);
    batch(steering.shell.build(), carbon, "hands", all, level, false);
    batch(steering.grip.build(), matte, "hands", all, level, false);
    batch(steering.screen.build(), glossy, "hands", all, level, false);
    if (level === 0)
      (
        [
          [0.65, 0.02, 0.02],
          [0.02, 0.4, 0.1],
          [0.03, 0.12, 0.7],
          [0.8, 0.55, 0.02],
        ] as const
      ).forEach((baseColor, k) =>
        batch(
          steering.knobs[k]!.build(),
          material({ baseColor, roughness: 0.35 }),
          "hands",
          all,
          0,
          false,
        ),
      );
    for (const side of [-1, 1]) batch(mirrorGlass(side).build(), mirror, "body", all, level, false);
  }
  await breathe();
  batch(slits().build(), matte, "covers", four, 0, false);
  // Marks of the compounds; far away only the ring is left.
  COMPOUNDS.forEach((compound, k) => {
    const bright = linear(compound.color);
    const paint = material({ baseColor: bright, roughness: 0.6 });
    const blurred = material({
      baseColor: bright.map(
        (c) => c * compound.cover + 0.014 * (1 - compound.cover),
      ) as unknown as Rgb,
      roughness: 0.6,
    });
    const shape = {
      strokes: compound.strokes,
      cover: compound.cover,
      band: [0.296, 0.318] as const,
    };
    for (const level of levels)
      for (const fast of [0, 1])
        batch(
          mark(shape, fast > 0, level).build(),
          fast ? blurred : paint,
          MARKS[k]!,
          every(SLOTS * 4, fast * SLOTS * 4),
          level,
          false,
        );
  });
  batch(
    lettering("KOLVA").build(),
    material({ baseColor: [0.42, 0.42, 0.4], roughness: 0.6 }),
    "covers",
    four,
    0,
    false,
  );

  // Lamps at the back: one in the middle, two in the plates of the wing.
  const red = material({
    baseColor: [0.2, 0.004, 0.004],
    roughness: 0.3,
    emissive: [16, 0.35, 0.2],
  });
  // Unlit, they are red glass.
  const glass = material({ baseColor: [0.22, 0.006, 0.008], roughness: 0.15, clearcoat: 1 });
  for (const level of levels) {
    batch(lampShape().build(), red, "lamps", all, level, false);
    if (level < 2) batch(lampShape(0.004).build(), glass, "body", all, level, false);
  }
  shards().forEach((s, k) =>
    batch(
      s.build(),
      carbon,
      "shards",
      every(SHARDS).filter((i) => i % 3 === k),
      0,
    ),
  );

  // Dirt: the clean picture with a share of it on top, one team at a time.
  let dirt: OffscreenCanvas | undefined;
  const dirty = new Float64Array(POTS + 1);
  const shown = new Float64Array(POTS + 1);
  let washed = 0;
  const soil = (team: number): void => {
    if (!dirt) {
      dirt = new OffscreenCanvas(1024, 512);
      paintDirt(dirt.getContext("2d")!, 1024, 512);
    }
    painted(team, (canvas) => {
      const ink = canvas.getContext("2d")!;
      ink.globalAlpha = Math.min(1, dirty[team]!);
      ink.drawImage(dirt!, 0, 0, canvas.width, canvas.height);
      pictures[team]!.update(canvas);
    });
    shown[team] = dirty[team]!;
  };

  /** The player was in the garage. */
  const dress = (): void => {
    mineNow.team = view.team;
    mineNow.number = view.number;
    mineNow.helmet = view.helmet;
    looks[POTS] = dressed(view.team, view.number, view.helmet);
    soil(POTS);
  };

  const ghost = createGhost(stage);
  const cockpit: Cockpit = createCockpit(stage);
  const turned = new Float64Array(CARS * 4);
  /** Where each car is in the lists, and its cloth. */
  const slots = new Uint8Array(CARS);
  const before = new Float64Array(CARS * 3);
  /** Pull in g: across, positive to the right, and ahead. */
  const pull = new Float64Array(CARS * 2);
  const wreck = createWreck((group, i, f) =>
    set(group, group === "shards" ? i : slots[i % CARS]! + (i < CARS ? 0 : SLOTS), f),
  );
  const [car_, m, n, elbow, wrist] = [frame(), frame(), frame(), frame(), frame()];
  const ownBody = frame();
  const ownWheel = frame();
  const look = still ? stillCamera(params) : null;
  /** Of the car that is being placed. */
  let now: Level = 0;
  const seen = new Uint8Array(CARS).fill(2);
  const set = (group: Group, i: number, f: Frame): void => {
    const places = at[now]![group];
    places.used = true;
    put(places.data, i, f);
  };

  const served = servedBy(sim);
  return {
    async settle() {
      look?.next();
    },
    update(dt, time) {
      const { floats, words } = sim;
      const count = words[Word.count]!;
      const mine = view.car;
      const own = words[Word.own]!;
      if (
        mineNow.team !== view.team ||
        mineNow.number !== view.number ||
        mineNow.helmet !== view.helmet
      )
        dress();
      const inside = view.camera === "cockpit" && !look?.on;
      const wet = floats[OWN_AT + Own.wet]!;
      for (const list of lists) {
        if (list.used) list.data.fill(0);
        list.before = list.used;
        list.used = false;
      }
      const eye = engine.camera.position;
      for (let car = 0; car < count; car++) {
        const o = car * CAR_STRIDE;
        const team = teamOf(car, own, view.team);
        const home = team + (car < POTS ? 0 : POTS);
        const slot = car === own ? CARS + (TEAMS[team]!.rough > 0.3 ? 1 : 0) : home;
        const right = SLOTS + slot;
        slots[car] = slot;
        const word = words[Word.cars + car]!;
        const status = words[Word.status + car]!;
        if (has(status, Status.gone)) continue;
        const steer = floats[o + Car.steer]!;
        fromCar(car_, floats, o + Car.pos, o + Car.rot);
        // At its box the jacks raise it, and the crew takes wheels and nose (service.ts).
        const standing = pitOf(status) === Pit.standing;
        const work = standing ? workTime(floats[o + Car.stood]!, floats[o + Car.penalty]!) : 0;
        if (standing) jack(car_, liftAt(work, true), liftAt(work, false));
        const bare = standing && served[car] === 1;
        const wheelsOff = bare && !wheelOnCar(work);
        const newNose = bare && floats[o + Car.aero]! < NOSE_HURT;
        // A little farther to go down a level than to come up.
        const away = Math.hypot(car_[9]! - eye[0]!, car_[10]! - eye[1]!, car_[11]! - eye[2]!);
        const was = seen[car]!;
        now = (
          away < far[0] * (was > 0 ? 0.92 : 1) ? 0 : away < far[1] * (was > 1 ? 0.92 : 1) ? 1 : 2
        ) as Level;
        seen[car] = now;
        set("body", slot, car_);
        if (now < 2) set("suits", home, car_);

        // What the driver feels.
        let [across, ahead] = [0, 0];
        const step = car * 3;
        for (let k = 0; k < 3; k++) {
          const gain = dt > 0 ? (floats[o + Car.vel + k]! - before[step + k]!) / dt / 9.81 : 0;
          before[step + k] = floats[o + Car.vel + k]!;
          across += gain * car_[k]!;
          ahead -= gain * car_[6 + k]!;
        }
        const ease = 1 - Math.exp(-8 * dt);
        const g = (pull[car * 2] = pull[car * 2]! + (limit(across) - pull[car * 2]!) * ease);
        const f = (pull[car * 2 + 1] =
          pull[car * 2 + 1]! + (limit(ahead) - pull[car * 2 + 1]!) * ease);

        const open = floats[o + Car.wings]!;
        for (const side of [-1, 1]) {
          const i = side < 0 ? slot : right;
          if (newNose || !wreck.whole(car, floats[o + Car.aero]!, side)) continue;
          set("front", i, car_);
          m.set(car_);
          move(m, 0, FLAP.front[0], FLAP.front[1]);
          turnX(m, -OPEN.front * open);
          set("flaps", i, m);
        }
        wreck.update(car, floats[o + Car.aero]!, car_, floats, o + Car.vel, dt);
        // After the debris, which has the same places: the nose that has just been put on.
        if (newNose && noseOnCar(work))
          for (let k = 0; k < 2; k++) {
            const i = k ? right : slot;
            set("front", i, car_);
            m.set(car_);
            move(m, 0, FLAP.front[0], FLAP.front[1]);
            set("flaps", i, m);
          }
        m.set(car_);
        move(m, 0, FLAP.rear[0], FLAP.rear[1]);
        turnX(m, -OPEN.rear * open);
        set("rear", slot, m);

        const compound = Math.min(COMPOUNDS.length - 1, compoundOf(status));
        const speed = Math.abs(floats[o + Car.speed]!);
        const worn = floats[o + Car.wear]!;
        let tread = 0;
        while (tread < WORN.length && worn >= WORN[tread]!) tread++;
        let off = 0;
        for (let w = 0; w < 4; w++) {
          const hub = WHEELS[w]!;
          const i = slot * 4 + w;
          const wheel = car * 4 + w;
          const side = w % 2 ? 1 : -1;
          const front = w < 2;
          const press = floats[o + Car.press + w]!;
          const spin = floats[o + Car.spin + w]!;
          turned[wheel] = (turned[wheel]! + spin * dt) % (Math.PI * 2);
          m.set(car_);
          move(m, hub[0], hub[1] + press, hub[2]);
          if (front) turnY(m, -steer);
          set("ducts", i, m);
          // The tyre gives way under load and to the side, and stands upright by itself.
          const load = Math.max(0, Math.min(0.03, 0.006 + press * 0.35));
          const shear = Math.max(-0.05, Math.min(0.05, g * 0.011));
          for (let k = 0; k < 3; k++) m[3 + k] = m[3 + k]! * (1 - load) + m[k]! * shear;
          if (side < 0) turnY(m, Math.PI);
          turnX(m, -side * turned[wheel]!);
          if (!front) stretch(m, WIDER, 1, 1);
          if (!wheelsOff) {
            set("wheels", i, m);
            set(TREADS[tread]!, i, m);
            const fast = Math.abs(spin) > FAST ? 1 : 0;
            set("covers", i + fast * SLOTS * 4, m);
            set(MARKS[compound]!, i + fast * SLOTS * 4, m);
            const glow = Math.floor((floats[o + Car.discs + (front ? 0 : 1)]! - 480) / 120);
            if (glow >= 0) set(GLOWS[Math.min(GLOW.length - 1, glow)]!, i, m);
          }
          const hinge = front ? HINGE.front : HINGE.rear;
          m.set(car_);
          move(m, side * hinge[0], hinge[1], hinge[2]);
          turnZ(m, side * Math.atan(press / (front ? REACH.front : REACH.rear)));
          set("arms", i, m);
          const under = surfaceOf(word, w);
          if (under === Surface.grass || under === Surface.gravel) off++;
        }
        // A race of ten laps makes a car as dirty as it gets, a trip through the gravel much faster.
        const pot = car === own ? POTS : team;
        dirty[pot] = Math.min(
          1,
          dirty[pot]! + speed * dt * (1 / 90_000 + off / 4000 + wet / 40_000),
        );

        // The head looks into the bend and leans, the wheel turns, the arms follow.
        if (!(inside && car === mine)) {
          m.set(car_);
          move(m, NECK[0], NECK[1], NECK[2]);
          turnZ(m, -steer * 0.22 + g * 0.012);
          turnX(m, f * 0.016);
          turnY(m, -steer * 1.7);
          set("heads", slot, m);
        }
        m.set(car_);
        move(m, HUB[0], HUB[1], HUB[2]);
        turnX(m, -LEAN);
        turnZ(m, -Math.max(-2.1, Math.min(2.1, steer * 7)));
        set("hands", slot, m);
        if (now < 2) set("gloves", home, m);
        if (car === mine) {
          ownBody.set(car_);
          ownWheel.set(m);
        }
        for (const side of [-1, 1]) {
          elbow.set(car_);
          move(elbow, side * ELBOW[0], ELBOW[1], ELBOW[2]);
          wrist.set(m);
          move(wrist, side * (WRIST[0] + 0.016), WRIST[1] - 0.02, WRIST[2] + 0.03);
          reach(n, elbow, wrist);
          set("forearms", side < 0 ? home : SLOTS + home, n);
        }
        // It blinks while the car takes power back, and burns in the wet.
        if (has(status, Status.lamp) ? (time * 4 + car * 0.37) % 1 < 0.5 : wet > 0.25)
          set("lamps", slot, car_);
      }
      for (const list of lists) if (list.used || list.before) list.gpu.write(list.data);
      ghost(dt);
      if (count > 0) cockpit.update(mine, ownBody, ownWheel, inside, dt);
      look?.update(engine.camera, ownBody);

      washed += dt;
      if (washed < 1.5) return;
      const worst = dirty.reduce(
        (best, d, i) => (d - shown[i]! > dirty[best]! - shown[best]! ? i : best),
        0,
      );
      if (dirty[worst]! - shown[worst]! < 0.12) return;
      washed = 0;
      soil(worst);
    },
  };
}

/** Raises the ends of a car, front and rear, metres. */
function jack(m: Frame, front: number, rear: number): void {
  const [z0, z1] = [WHEELS[0]![2], WHEELS[2]![2]];
  const slope = (rear - front) / (z1 - z0);
  move(m, 0, front - slope * z0, 0);
  turnX(m, -Math.atan(slope));
}

/** `back`: that far behind the lit ones, which then hide it. */
function lampShape(back = 0): Shape {
  const s = new Shape([1, 1]);
  const [x, y, z] = LAMP;
  s.box([x, y, z - back], [0.075, 0.075, 0.006]);
  for (const side of [-1, 1])
    s.box([side * 0.505, 0.76 + GROUND, 2.417 - back], [0.012, 0.2, 0.006]);
  return s;
}

/** Halves of a front wing that come off: they fly, tumble, slide and lie there for a while, with a few shards. */
function createWreck(set: (group: "front" | "flaps" | "shards", i: number, f: Frame) => void) {
  const gone = new Uint8Array(CARS * 2);
  const life = new Float64Array(CARS * 2 + SHARDS);
  const places = Array.from({ length: CARS * 2 + SHARDS }, () => frame());
  const vel = new Float64Array((CARS * 2 + SHARDS) * 3);
  const floor = new Float64Array(CARS * 2 + SHARDS);
  let next = 0;
  let clock = -1;
  const flap = frame();
  const fly = (i: number, from: Frame, vx: number, vy: number, vz: number): void => {
    places[i]!.set(from);
    life[i] = 25;
    floor[i] = from[10]! + GROUND;
    vel.set([vx, vy, vz], i * 3);
  };
  const go = (i: number, dt: number): void => {
    const p = places[i]!;
    const v = i * 3;
    life[i] = life[i]! - dt;
    vel[v + 1] = vel[v + 1]! - 9.81 * dt;
    for (let k = 0; k < 3; k++) p[9 + k] = p[9 + k]! + vel[v + k]! * dt;
    const pace = Math.hypot(vel[v]!, vel[v + 2]!);
    const rest = floor[i]! + (i < CARS * 2 ? -GROUND - 0.06 : 0.012);
    if (p[10]! < rest) {
      p[10] = rest;
      vel[v + 1] = Math.abs(vel[v + 1]!) * 0.25;
      const slow = Math.max(0, 1 - (7 * dt) / Math.max(pace, 0.01));
      vel[v] = vel[v]! * slow;
      vel[v + 2] = vel[v + 2]! * slow;
    }
    if (pace > 0.4) {
      turnY(p, dt * Math.min(9, pace * 0.3));
      if (p[10]! > rest + 0.05) turnX(p, dt * 7);
    }
  };
  return {
    /** Which side goes first differs from car to car. */
    whole: (car: number, left: number, side: number): boolean =>
      left >= BREAKS[(side > 0 ? 1 : 0) === car % 2 ? 0 : 1]!,
    update(
      car: number,
      left: number,
      body: Frame,
      floats: Float32Array,
      v: number,
      dt: number,
    ): void {
      if (car === 0) clock++;
      const first = car % 2;
      for (let k = 0; k < 2; k++) {
        const side = (first + k) % 2;
        const i = side * CARS + car;
        if (left >= BREAKS[k]!) {
          gone[i] = 0;
          continue;
        }
        if (!gone[i]) {
          gone[i] = 1;
          const [vx, vy, vz] = [floats[v]!, floats[v + 1]!, floats[v + 2]!];
          if (clock > 0) {
            fly(
              i,
              body,
              vx * 0.7 + (side ? 2 : -2) * body[0]!,
              vy + 2.4,
              vz * 0.7 + (side ? 2 : -2) * body[2]!,
            );
            for (let q = 0; q < 6; q++) {
              const at = CARS * 2 + (next++ % SHARDS);
              fly(
                at,
                body,
                vx * (0.5 + 0.08 * q) + ((q * 37) % 7) - 3,
                1.5 + ((q * 13) % 5) * 0.7,
                vz * (0.5 + 0.08 * q) + ((q * 53) % 7) - 3,
              );
              move(places[at]!, (side ? 1 : -1) * (0.3 + 0.1 * q), -0.1, -2.5);
            }
          }
        }
        if (life[i]! <= 0) continue;
        go(i, dt);
        set("front", i, places[i]!);
        flap.set(places[i]!);
        move(flap, 0, FLAP.front[0], FLAP.front[1]);
        set("flaps", i, flap);
      }
      if (car > 0) return;
      for (let q = 0; q < SHARDS; q++) {
        const i = CARS * 2 + q;
        if (life[i]! <= 0) continue;
        go(i, dt);
        set("shards", q, places[i]!);
      }
    },
  };
}

/** For stills: `cams=-4,1,-4,0,0,0;...` stands beside the player's car: right, up, back; then where it looks, and degrees of view. One for each name in `shot`. */
function stillCamera(params: URLSearchParams) {
  const list = (params.get("cams") ?? "").split(";").map((c) => c.split(",").map(Number));
  let i = -1;
  // `settle` comes before every view, the first one included.
  const p: Frame = frame();
  return {
    get on() {
      return (list[Math.max(0, i)]?.length ?? 0) > 2;
    },
    next: () => void i++,
    update(camera: Stage["engine"]["camera"], body: Frame): void {
      if (!this.on) return;
      const [x = 0, y = 0, z = 0, a = 0, b = 0, c = 0, fov = 40] = list[Math.max(0, i)]!;
      p.set(body);
      move(p, x, y, z);
      for (let k = 0; k < 3; k++) camera.position[k] = p[9 + k]!;
      p.set(body);
      move(p, a, b, c);
      for (let k = 0; k < 3; k++) camera.target[k] = p[9 + k]!;
      camera.fov = (fov * Math.PI) / 180;
      camera.roll = 0;
    },
  };
}
