import { type City, Aircraft, Plane } from "@vektor/hudson-wasm";
import { describe, expect, test } from "vite-plus/test";
import type { Craft } from "../craft";
import type { World } from "../index";
import { elementsOf } from "../cockpit/elements";
import { createCamera, VIEW_NAMES } from "./index";

const DEG = Math.PI / 180;

/** A box of 20 by 20 m, its roof at `high`. */
interface Box {
  x: number;
  z: number;
  high: number;
}

function cityWith(...boxes: Box[]): City {
  const top = (x: number, z: number): number =>
    boxes.reduce(
      (high, b) =>
        Math.abs(x - b.x) < 10 && Math.abs(z - b.z) < 10 ? Math.max(high, b.high) : high,
      0,
    );
  return {
    land() {},
    tile() {},
    landmarks() {},
    ground: () => 0,
    top,
    solid: top,
    cover: () => 0,
    runways: () => [],
  };
}

function fakeCraft() {
  const craft: Craft = {
    kind: Aircraft.light,
    position: new Float64Array([0, 300, 0]),
    axes: new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
    velocity: new Float64Array([0, 0, -50]),
    spin: new Float64Array(3),
    airspeed: 50,
    attack: 0,
    slip: 0,
    pitch: 0,
    bank: 0,
    heading: 0,
    height: 300,
    surface: 0,
    roll: 0,
    pull: 0,
    rudder: 0,
    power: 0.6,
    flaps: 0,
    turns: 0,
    angle: 0,
    ended: 0,
    flags: 0,
    floats: new Float32Array(128),
    weather: {} as Craft["weather"],
    brake: false,
    lights: null,
    view: {
      inside: false,
      eye: new Float64Array(3),
      forward: new Float64Array(3),
      up: new Float64Array(3),
    },
    dt: 0,
    time: 0,
  };
  craft.floats[Plane.load] = 1;
  return craft;
}

/** Heading clockwise from north, nose up, right wing down. */
function attitude(craft: Craft, heading: number, pitch: number, bank: number) {
  const [sh, ch] = [Math.sin(heading), Math.cos(heading)];
  const [sp, cp] = [Math.sin(pitch), Math.cos(pitch)];
  const [sb, cb] = [Math.sin(bank), Math.cos(bank)];
  const forward = [sh * cp, sp, -ch * cp];
  const level = [ch, 0, sh];
  const roof = [-sh * sp, cp, ch * sp];
  for (let c = 0; c < 3; c++) {
    craft.axes[c] = level[c]! * cb - roof[c]! * sb;
    craft.axes[3 + c] = roof[c]! * cb + level[c]! * sb;
    craft.axes[6 + c] = -forward[c]!;
    craft.velocity[c] = forward[c]! * 50;
  }
  craft.heading = heading;
  craft.pitch = pitch;
  craft.bank = bank;
}

function setup(city: City = cityWith(), query = "") {
  const craft = fakeCraft();
  const session = { paused: false };
  const camera = {
    position: new Float32Array(3),
    target: new Float32Array(3),
    fov: 1,
    near: 0.3,
    roll: 0,
  };
  const world = {
    engine: { camera },
    city,
    params: new URLSearchParams(query),
    session,
  } as unknown as World;
  const views = createCamera(world, craft);
  /** Flies on for one frame. */
  const step = (dt = 1 / 60) => {
    for (let c = 0; c < 3; c++) craft.position[c]! += craft.velocity[c]! * dt;
    views.update(dt);
  };
  const forward = (): [number, number, number] => {
    const d = [0, 1, 2].map((c) => camera.target[c]! - camera.position[c]!);
    const l = Math.hypot(...d);
    return [d[0]! / l, d[1]! / l, d[2]! / l];
  };
  const offset = () => [0, 1, 2].map((c) => camera.position[c]! - craft.position[c]!);
  return { craft, camera, views, session, step, forward, offset };
}

const inside = (p: Float32Array, b: Box) =>
  Math.abs(p[0]! - b.x) < 10 && Math.abs(p[2]! - b.z) < 10 && p[1]! < b.high;

const fly = (rate: number) => {
  const s = setup();
  const path: number[] = [];
  for (let i = 0; i <= rate * 6; i++) {
    const t = i / rate;
    attitude(s.craft, 0.5 * t, 0.2 * Math.sin(t), 0.5 * Math.sin(t / 2));
    s.craft.position.set([100 - 100 * Math.cos(0.5 * t), 300, -100 * Math.sin(0.5 * t)]);
    s.views.update(i === 0 ? 0 : 1 / rate);
    if (i % (rate / 6) === 0) path.push(...s.camera.position, s.camera.roll * 10);
  }
  return path;
};

const seat = () => {
  const s = setup();
  s.views.set("cockpit");
  s.views.glance = "ahead";
  s.craft.position.set([8000.3, 300.1, -8500.7]);
  s.craft.velocity.fill(0);
  s.craft.power = 0;
  s.step();
  return s;
};

describe("the views", () => {
  test("cycle in order, and `photo` is apart", () => {
    const { views } = setup();
    const seen = [];
    for (let i = 0; i < 6; i++) {
      seen.push(views.view);
      views.next();
    }
    expect(seen).toEqual([...VIEW_NAMES, "behind"]);
    expect(views.reducedMotion).toBe(false);
  });

  test("`?view=` starts in one", () => {
    expect(setup(cityWith(), "view=wing").views.view).toBe("wing");
  });

  test("`?cam=` stands still in the aircraft's axes", () => {
    const s = setup(cityWith(), "cam=1,2,3&look=0,0,0&fov=30");
    s.step(0);
    expect([...s.camera.position]).toEqual([1, 302, 3]);
    expect(s.camera.fov).toBeCloseTo(30 * DEG);
  });

  test("none is under water, even with the aircraft on it", () => {
    const s = setup();
    s.craft.position[1] = 0.8;
    s.craft.velocity.fill(0);
    for (const name of VIEW_NAMES) {
      if (name === "cockpit") continue;
      s.views.set(name);
      s.views.look(0, 1);
      s.step();
      expect(s.camera.position[1], name).toBeGreaterThanOrEqual(1.5);
    }
  });
});

describe("behind", () => {
  test("is 12 m back and 3 m up, with the aircraft a little below the middle", () => {
    const s = setup();
    s.step();
    const [x, y, z] = s.offset();
    expect(x).toBeCloseTo(0, 2);
    expect(y).toBeCloseTo(3, 2);
    expect(z).toBeCloseTo(12, 2);
    const below = Math.atan2(-3, 12) - Math.asin(s.forward()[1]);
    expect(below).toBeLessThan(-5 * DEG);
    expect(below).toBeGreaterThan(-15 * DEG);
  });

  test("tilts the horizon by a part of the bank", () => {
    const s = setup();
    attitude(s.craft, 0, 0, 30 * DEG);
    s.step();
    expect(s.camera.roll).toBeCloseTo(-9 * DEG, 2);
    s.views.reducedMotion = true;
    for (let i = 0; i < 300; i++) s.step();
    expect(s.camera.roll).toBeCloseTo(0, 3);
  });

  test("goes the same way at 30 and 144 frames a second", () => {
    const slow = fly(30);
    const fast = fly(144);
    expect(Math.max(...slow.map((v, i) => Math.abs(v - fast[i]!)))).toBeLessThan(0.1);
  });

  test("stays upright and steady through a loop and a dive", () => {
    const s = setup();
    let last: number[] | null = null;
    for (let i = 0; i < 600; i++) {
      // A whole loop, then straight down.
      const angle = i < 480 ? (i / 480) * 2 * Math.PI : -Math.PI / 2;
      attitude(s.craft, 0, angle, 0);
      s.step();
      const f = s.forward();
      expect(Math.abs(s.camera.roll)).toBeLessThan(20 * DEG);
      if (last) expect(Math.hypot(...f.map((v, c) => v - last![c]!))).toBeLessThan(0.15);
      last = f;
    }
  });

  test("comes closer and up, smoothly, when a tower is in the way", () => {
    const tower = { x: 0, z: 18, high: 400 };
    const s = setup(cityWith(tower));
    s.craft.velocity.set([0, 0, -10]);
    s.views.update(0);
    expect(inside(s.camera.position, tower)).toBe(false);
    expect(s.offset()[2]).toBeLessThan(9);
    let last = s.offset();
    for (let i = 0; i < 360; i++) {
      s.step();
      const now = s.offset();
      expect(inside(s.camera.position, tower)).toBe(false);
      expect(Math.hypot(...now.map((v, c) => v - last[c]!))).toBeLessThan(0.4);
      last = now;
    }
    expect(last[2]).toBeCloseTo(12, 0);
  });

  test("is never inside a tower that it circles", () => {
    for (const high of [303, 400]) {
      const tower = { x: 16, z: 0, high };
      const s = setup(cityWith(tower));
      for (let i = 0; i < 600; i++) {
        const a = (i / 600) * 2 * Math.PI;
        attitude(s.craft, a, 0, 0);
        s.craft.position.set([16 - 16 * Math.cos(a), 300, -16 * Math.sin(a)]);
        s.views.update(1 / 60);
        expect(inside(s.camera.position, tower)).toBe(false);
      }
    }
  });
});

describe("cockpit", () => {
  test("is at the seat, inside, close and wide", () => {
    const s = seat();
    expect(s.craft.view.inside).toBe(true);
    expect([...s.craft.view.eye]).toEqual([-0.27, 0.5, 0.06]);
    expect(s.camera.near).toBe(0.05);
    expect(s.camera.fov).toBeCloseTo(62 * DEG);
    expect(s.camera.position[0]).toBeCloseTo(8000.03, 2);
    expect(s.forward()[2]).toBeCloseTo(-Math.cos(0.09), 5);
    s.views.next();
    s.step();
    expect(s.craft.view.inside).toBe(false);
  });

  test("rolls with the aircraft, also upside down", () => {
    const s = seat();
    for (const bank of [40, 90, 180]) {
      attitude(s.craft, 1, 0.3, bank * DEG);
      s.step(0);
      expect(Math.cos(s.camera.roll + bank * DEG)).toBeCloseTo(1, 2);
    }
  });

  test("turns the head up to 150 degrees, then comes back unless held", () => {
    const s = seat();
    s.views.look(10, 0);
    s.step();
    expect(Math.atan2(s.forward()[0], -s.forward()[2])).toBeCloseTo(150 * DEG, 3);
    expect(s.craft.view.eye[0]).toBeGreaterThan(-0.2);
    for (let i = 0; i < 600; i++) {
      s.views.look(0, 0);
      s.step();
    }
    expect(s.forward()[2]).toBeGreaterThan(0.5);
    for (let i = 0; i < 600; i++) s.step();
    expect(s.forward()[2]).toBeCloseTo(-Math.cos(0.09), 3);
  });
});

/** Where a place of the aircraft is in the picture: -1..1 to the right and up. */
const seen = (s: ReturnType<typeof seat>, aspect: number, at: readonly number[]) => {
  const { eye, forward, up } = s.craft.view;
  const [f, u] = [forward, up] as const;
  const right = [
    f[1]! * u[2]! - f[2]! * u[1]!,
    f[2]! * u[0]! - f[0]! * u[2]!,
    f[0]! * u[1]! - f[1]! * u[0]!,
  ];
  const d = at.map((v, c) => v - eye[c]!);
  const along = (axis: ArrayLike<number>): number => d.reduce((sum, v, c) => sum + v * axis[c]!, 0);
  const half = along(f) * Math.tan(s.camera.fov / 2);
  return [along(right) / half / aspect, along(u) / half] as const;
};

describe("glances", () => {
  for (const aircraft of [Aircraft.light, Aircraft.sea, Aircraft.heli])
    for (const aspect of [16 / 9, 844 / 390, 390 / 844])
      test(`every element of aircraft ${aircraft} is in the picture at ${aspect.toFixed(2)}`, () => {
        const s = seat();
        s.craft.kind = aircraft;
        s.views.reducedMotion = true;
        s.views.glance = "all";
        s.views.aspect = aspect;
        s.step();
        for (const { id, at } of elementsOf(aircraft)) {
          const [x, y] = seen(s, aspect, at);
          expect(Math.abs(x), id).toBeLessThan(0.98);
          expect(Math.abs(y), id).toBeLessThan(0.98);
        }
        // And the horizon.
        const { forward } = s.craft.view;
        expect(Math.atan2(-forward[1]!, -forward[2]!)).toBeLessThan(s.camera.fov / 2 - 0.1);
      });

  test("the head goes over, and is not in the way of one's own look", () => {
    const s = seat();
    s.views.glance = "dials";
    s.step();
    expect(s.craft.view.eye[1]).toBeGreaterThan(0.4);
    for (let i = 0; i < 90; i++) s.step();
    expect(s.craft.view.eye[1]).toBeCloseTo(0.33, 2);
  });
});

describe("standing cameras", () => {
  test("fly-by waits ahead, stands, and moves on when left behind", () => {
    const s = setup();
    s.views.set("flyby");
    s.step();
    const first = [...s.camera.position];
    expect(first[2]).toBeLessThan(-100);
    expect(s.camera.fov).toBeLessThan(20 * DEG);
    for (let i = 0; i < 300; i++) s.step();
    expect([...s.camera.position]).toEqual(first);
    const d = [0, 1, 2].map((c) => s.craft.position[c]! - first[c]!);
    const cos = s.forward().reduce((sum, v, c) => sum + v * d[c]!, 0) / Math.hypot(...d);
    // The aircraft a little off the middle, well within the picture.
    expect(Math.acos(cos)).toBeLessThan(s.camera.fov * 0.2);
    for (let i = 0; i < 360; i++) s.step();
    expect(s.camera.position[2]).toBeLessThan(first[2]! - 300);
  });

  test("tower stands on a roof nearby, far enough to see level", () => {
    const roof = { x: 220, z: 0, high: 90 };
    const s = setup(cityWith(roof));
    s.craft.position[1] = 100;
    s.views.set("tower");
    s.step(0);
    const [rx, ry, rz] = s.camera.position;
    expect([rx, Math.round(rz!) + 0]).toEqual([220, 0]);
    expect(ry).toBe(94);
    const open = setup();
    open.craft.position[1] = 100;
    open.views.set("tower");
    open.step(0);
    const [x, y, z] = open.offset();
    expect(open.camera.position[1]).toBe(60);
    expect(Math.atan2(-y!, Math.hypot(x!, z!))).toBeLessThan(35 * DEG);
  });

  test("high up, both look down on it from near by, so that the city lies behind", () => {
    for (const name of ["flyby", "tower"] as const) {
      const s = setup();
      s.views.set(name);
      for (let i = 0; i < 1200; i++) {
        s.step();
        const [x, y, z] = s.offset();
        const away = Math.hypot(x!, y!, z!);
        expect(y, name).toBeGreaterThan(0);
        expect(away, name).toBeLessThan(330);
        // The horizon is not far above the picture, and the aircraft (11 m) is no dot in it.
        expect(Math.asin(-s.forward()[1]) - s.camera.fov / 2, name).toBeLessThan(45 * DEG);
        expect(11 / (2 * away * Math.tan(s.camera.fov / 2) * (16 / 9)), name).toBeGreaterThan(0.09);
      }
    }
  });
});

describe("photo", () => {
  test("stops time, flies free within 400 m, and gives back the view", () => {
    const s = setup();
    s.views.set("wing");
    s.step();
    s.views.photo.start();
    expect([s.views.view, s.views.frozen, s.session.paused]).toEqual(["photo", true, true]);
    for (let i = 0; i < 1200; i++) {
      s.views.photo.move(0, 1, 1, 1 / 30);
      s.views.update(1 / 30);
    }
    expect(Math.hypot(...s.offset())).toBeLessThanOrEqual(400.01);
    expect(Math.hypot(...s.offset())).toBeGreaterThan(390);
    s.views.photo.fov = 200;
    expect(s.views.photo.fov).toBe(90);
    s.views.zoom(100);
    expect(s.views.photo.fov).toBe(8);
    s.views.photo.stop();
    expect([s.views.view, s.session.paused]).toEqual(["wing", false]);
  });

  test("does not fly into a tower", () => {
    const tower = { x: 0, z: -40, high: 400 };
    const s = setup(cityWith(tower));
    s.step(0);
    s.views.photo.start();
    for (let i = 0; i < 600; i++) {
      s.views.photo.move(0, 0, -1, 1 / 60);
      s.views.update(1 / 60);
      expect(inside(s.camera.position, tower)).toBe(false);
    }
  });
});
