/** A whole world out of a BPMN file: builds it, and shows what the rules say about it. */
import {
  addLight,
  type Engine,
  isLean,
  LightKind,
  type MaterialId,
  type MeshData,
} from "@vektor/engine";
import { breathe, type V3 } from "@vektor/shell";
import { ball } from "../look/forms";
import { drawIcon, ITEMS } from "../look/icons";
import { Kit, Model } from "../look/kit";
import type { Case, Flow } from "../rules/bpmn";
import type { Door, Event, State } from "../rules/play";
import { causeway, freeSpots, gatePosts, ring, steps, terrace } from "./build";
import { createGround } from "./ground";
import { boardMesh, cross, plateMesh, Prints } from "./plates";
import {
  chance,
  gapTo,
  HALF_WAY,
  type Place,
  Plan,
  type Spot,
  spotOn,
  WATER,
  type Way,
  wayOf,
} from "./plan";
import { createProp, gear, lantern, type Prop } from "./props";
import { type Mood, MOODS, setSky } from "./sky";
import { thing } from "./things";

import type { Block } from "./walk";

export { Plan } from "./plan";

/** A gate over a way: two leaves that swing. */
interface Gate {
  flow: string;
  spot: Spot;
  leaf: number;
  lamp: number;
  swing: number;
  open: boolean;
}
/** A rope bridge, and where it swings to. */
interface Bridge {
  flow: Flow;
  from: Way;
  way: Way;
  t: number;
  first: number;
}
interface Stand {
  place: Place;
  prop: Prop;
  x: number;
  z: number;
  yaw: number;
}
interface Offer {
  item: string;
  node: string;
  slot: number;
  at: V3;
  size: number;
}
interface Flight {
  slot: number;
  t: number;
  life: number;
  from: V3;
  to: () => V3;
}
interface Tube {
  id: string;
  way: Way;
  slot: number;
  t: number;
}

const PLANKS = 74;
const CHEVRONS = 48;
const ROPES = 26;

export interface World {
  readonly plan: Plan;
  readonly kit: Kit;
  readonly prints: Prints;
  /** What stands in the way on each place. */
  readonly blocks: ReadonlyMap<string, readonly Block[]>;
  /** Clerks behind counters: where they stand. */
  readonly clerks: readonly { node: string; at: V3; yaw: number }[];
  readonly mood: Mood;
  height(x: number, z: number): number;
  /** Where the lines lie now. */
  wayOf(flow: string): Way;
  /** Opens and closes gates and shows the ways that are open. */
  doors(doors: readonly Door[]): void;
  /** Brings bridges and things to where they are in `state`. `fast`: at once. */
  state(state: State, fast: boolean): void;
  /** Shows an event of the rules that has to do with things, tubes or bells. */
  show(event: Event, state: State, hand: () => V3): void;
  /** While a line is being pulled: its end follows a point. Null: back again. */
  pull(flow: string | null, x: number, z: number): void;
  /** A burst of bright dust. */
  burst(x: number, y: number, z: number, amount: number): void;
  update(dt: number, time: number, x: number, z: number): void;
}

const ease = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));

export async function createWorld(
  engine: Engine,
  c: Case,
  name: string,
  texels?: number,
): Promise<World> {
  const lean = isLean(engine.context.quality.tier);
  const mood = MOODS[name] ?? MOODS["own"]!;
  setSky(engine, mood);
  const kit = new Kit(engine, texels);
  const { of, brass, glow } = kit.stuff;
  const prints = new Prints(engine);
  const plan = new Plan(c);
  const places = [...plan.places.values()];
  const ways = new Map<string, Way>();
  for (const flow of c.flows.values()) ways.set(flow.id, plan.way(flow, flow.to));
  /** Ways inside of courtyards that are not in the diagram. */
  const inner: Way[] = [];
  for (const court of plan.courts.values()) {
    const start = plan.innerStart(court.id);
    for (const flow of c.flows.values()) {
      const way = ways.get(flow.id)!;
      const n = way.xs.length - 1;
      if (start && flow.to === court.id)
        inner.push(
          wayOf([
            [way.xs[n]!, court.y, way.zs[n]!],
            [start.x, start.y, start.z],
          ]),
        );
      if (flow.from !== court.id) continue;
      for (const p of places)
        if (p.node.scope === court.id && p.node.kind === "end" && !p.node.event)
          inner.push(
            wayOf([
              [p.x, p.y, p.z],
              [way.xs[0]!, court.y, way.zs[0]!],
            ]),
          );
    }
  }
  const all = [...ways.values(), ...inner];
  const near = (p: Place): Way[] =>
    all.filter((w) => w.xs.some((x, i) => gapTo(p, x, w.zs[i]!) < 0.8));
  const land = await createGround(kit, plan, all, mood);
  await breathe();

  // Paving, causeways and rings.
  const stone = new Model();
  for (const p of places) if (!plan.courts.has(p.id)) terrace(stone, kit, p);
  await breathe();
  for (const flow of c.flows.values()) if (!flow.loose) causeway(stone, kit, ways.get(flow.id)!);
  for (const way of inner) steps(stone, kit, way);
  await kit.settle(stone, true, 30);
  const metal = new Model();
  const lights: V3[] = [];
  const icons = new Map<string, MaterialId>();
  /** Post lanterns stand where nobody walks. */
  const lamppost = (x: number, y: number, z: number): void => {
    metal.round(of("metal", 0x35413e, { metallic: 0.85 })).lathe(
      [
        [0, 0.14],
        [0.1, 0.14],
        [0.16, 0.06],
        [2.5, 0.04],
        [2.52, 0.09],
        [2.56, 0],
      ],
      12,
      [x, y, z],
      "y",
    );
    metal.round(of("metal", 0x35413e, { metallic: 0.85 })).pipe(
      [
        [x, y + 2.5, z],
        [x, y + 2.95, z],
        [x + 0.2, y + 3.1, z],
        [x + 0.4, y + 2.95, z],
      ],
      0.025,
      8,
    );
    lantern(metal, kit, [x + 0.4, y + 2.92, z], 1.2);
    lights.push([x + 0.4, y + 2.6, z]);
  };
  /** Enamel on a post, readable from both sides. */
  const sign = (text: string, x: number, y: number, z: number, yaw: number, high = 1.75): void => {
    const iron = metal.round(of("metal", 0x35413e, { metallic: 0.85 }));
    iron.pipe(
      [
        [x, y, z],
        [x, y + high + 0.4, z],
      ],
      0.04,
      8,
    );
    ball(metal.round(brass), [x, y + high + 0.44, z], [0.07, 0.07, 0.07], 12);
    kit.rawAt(
      boardMesh(1.75, 0.51),
      prints.sign(text),
      x + Math.sin(yaw) * 0.07,
      y + high,
      z + Math.cos(yaw) * 0.07,
      yaw,
    );
  };

  const stands = new Map<string, Stand>();
  const blocks = new Map<string, Block[]>();
  const clerks: { node: string; at: V3; yaw: number }[] = [];
  for (const p of places) {
    if (plan.courts.has(p.id)) continue;
    const { node } = p;
    kit.raw(prints.floor(p), plateMesh(p, 0));
    await breathe();
    const ins = near(p);
    if (p.form === "disc") {
      // The ring stands across the way in, or the way out of a start.
      const way = [...c.flows.values()].find(
        (f) => (node.kind === "start" || node.kind === "boundary" ? f.from : f.to) === p.id,
      );
      const w = way && ways.get(way.id)!;
      const yaw = w
        ? spotOn(w, node.kind === "start" || node.kind === "boundary" ? 0.2 : w.length - 0.2, {
            x: 0,
            y: 0,
            z: 0,
            yaw: 0,
          }).yaw
        : 0;
      ring(metal, kit, p, yaw);
      if (node.event) {
        const icon = node.event;
        let face = icons.get(icon);
        if (face === undefined)
          icons.set(
            icon,
            (face = prints.make(
              192,
              192,
              (ctx, s) => {
                ctx.fillStyle = "#f8edd2";
                ctx.fillRect(0, 0, s, s);
                ctx.strokeStyle = ctx.fillStyle = "#1d3a36";
                ctx.lineWidth = 7;
                ctx.beginPath();
                ctx.arc(s / 2, s / 2, s / 2 - 8, 0, 7);
                ctx.stroke();
                if (icon === "timer") {
                  for (let i = 0; i < 12; i++) {
                    const a = (i / 12) * Math.PI * 2;
                    ctx.beginPath();
                    ctx.moveTo(s / 2 + Math.cos(a) * 66, s / 2 + Math.sin(a) * 66);
                    ctx.lineTo(s / 2 + Math.cos(a) * 80, s / 2 + Math.sin(a) * 80);
                    ctx.stroke();
                  }
                } else drawInto(ctx, icon, s);
              },
              0.5,
            )),
          );
        kit.rawAt(discMesh(0.54), face, p.x, p.y + 4.1, p.z, yaw);
      }
      const spots = Array.from({ length: 12 }, (_, i): [number, number] => {
        const a = (i / 12) * Math.PI * 2 + 0.26;
        return [Math.cos(a) * (p.hw + 1.1), Math.sin(a) * (p.hw + 1.1)];
      });
      const [spot] = freeSpots(plan, p, spots, all);
      if (node.name) sign(node.name, p.x + spot![0], p.y - 0.4, p.z + spot![1], 0, 2.05);
    } else if (p.form === "diamond") {
      const r = p.hw * 0.72 + 0.75;
      const [spot, other] = freeSpots(
        plan,
        p,
        [
          [r, -r],
          [-r, -r],
          [r, r],
          [-r, r],
        ],
        all,
      );
      const [x, z] = [p.x + spot![0], p.z + spot![1]];
      // The gateway's own sign: a diamond on a tall post.
      metal.round(of("metal", 0x35413e, { metallic: 0.85 })).pipe(
        [
          [x, p.y - 1, z - 0.1],
          [x, p.y + 3.5, z - 0.1],
        ],
        0.055,
        10,
      );
      const plus = node.kind === "and";
      const key = `gate-${plus}`;
      let face = icons.get(key);
      if (face === undefined)
        icons.set(
          key,
          (face = prints.make(
            192,
            192,
            (ctx, s) => {
              ctx.fillStyle = "#f2c14e";
              ctx.fillRect(0, 0, s, s);
              ctx.strokeStyle = "#1d3a36";
              ctx.lineWidth = 9;
              ctx.strokeRect(9, 9, s - 18, s - 18);
              // The board stands on its corner, so the mark in it turns the other way.
              ctx.translate(s / 2, s / 2);
              ctx.rotate(-Math.PI / 4);
              cross(ctx, plus, 0, 0, 52, 24);
            },
            0.35,
            { clearcoat: 0.5 },
          )),
        );
      kit.rawAt(tilted(boardMesh(1.05, 1.05, 0.07)), face, x, p.y + 3.35, z, 0);
      if (node.name) kit.rawAt(boardMesh(1.75, 0.51), prints.sign(node.name), x, p.y + 2.2, z, 0);
      if (other) lamppost(p.x + other[0], p.y - 0.4, p.z + other[1]);
    } else {
      const prop = createProp(kit, node, Math.floor(chance(p.id, 9) * 1e6));
      const [hx, hz] = prop.half;
      const [ox, oz] = [Math.max(0, p.hw - hx - 0.35), Math.max(0, p.hd - hz - 0.35)];
      // In a corner, in the back if there is a choice.
      const corners: [number, number][] = [
        [-ox, -oz],
        [ox, -oz],
        [-ox, oz],
        [ox, oz],
      ];
      const [best] = freeSpots(plan, p, corners, all);
      const back = freeSpots(plan, p, corners.slice(0, 2), all)[0]!;
      const roomy = clearance(all, p, back) > 2.1;
      const [sx, sz] = roomy ? back : best!;
      const [x, z] = [p.x + sx, p.z + sz];
      const yaw = Math.atan2(-sx * 0.35, sz > 0 ? -1 : 1);
      kit.placeAt(prop.model, x, p.y, z, yaw);
      stands.set(p.id, { place: p, prop, x, z, yaw });
      blocks.set(p.id, [{ x, z, yaw, hw: hx - 0.1, hd: hz - 0.1 }]);
      if (prop.clerk) clerks.push({ node: p.id, at: turn(prop.clerk, x, p.y, z, yaw), yaw });
      if (prop.lamp) lights.push(turn(prop.lamp, x, p.y, z, yaw));
      const free = freeSpots(
        plan,
        p,
        [
          [p.hw + 0.9, p.hd * 0.6],
          [-p.hw - 0.9, p.hd * 0.6],
          [p.hw * 0.7, p.hd + 0.9],
          [-p.hw * 0.7, p.hd + 0.9],
        ],
        ins,
      )[0]!;
      lamppost(p.x + free[0], p.y - 0.4, p.z + free[1]);
      if (c.nodes.get(p.id)!.kind === "sub")
        sign(node.name, p.x + p.hw * 0.4, p.y, p.z + p.hd * 0.7, 0);
      await breathe();
    }
  }

  // Courtyards and the borders of pools.
  for (const court of plan.courts.values()) {
    wall(metal, kit, court, all, lights);
    sign(court.node.name, court.x - court.hw + 1.3, court.y, court.z - court.hd - 0.7, 0, 2.1);
  }
  for (const pool of c.pools) {
    if (!pool.box) continue;
    const { x, y, w, h } = pool.box;
    const [x0, z0, x1, z1] = [plan.x(x), plan.z(y), plan.x(x + w), plan.z(y + h)];
    const corners: V3[] = [
      [x0, 0, z0],
      [x1, 0, z0],
      [x1, 0, z1],
      [x0, 0, z1],
    ];
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 4]!;
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const n = Math.max(1, Math.round(l / 6));
      const at = (k: number): V3 => [
        a[0] + ((b[0] - a[0]) * k) / n,
        WATER,
        a[2] + ((b[2] - a[2]) * k) / n,
      ];
      for (let k = 0; k < n; k++) {
        const [p, q] = [at(k), at(k + 1)];
        metal.round(of("plank", 0x8a6a48)).lathe(
          [
            [-2.5, 0.13],
            [1, 0.12],
            [1.02, 0.15],
            [1.1, 0.12],
            [1.12, 0],
          ],
          12,
          p,
          "y",
        );
        metal.round(brass).lathe(
          [
            [0.72, 0.135],
            [0.8, 0.135],
          ],
          12,
          p,
          "y",
        );
        const rope: V3[] = Array.from({ length: 9 }, (_, j): V3 => {
          const u = j / 8;
          return [
            p[0] + (q[0] - p[0]) * u,
            0.76 - 0.42 * Math.sin(u * Math.PI),
            p[2] + (q[2] - p[2]) * u,
          ];
        });
        metal.round(of("cloth", 0xd9c49a)).pipe(rope, 0.035, 7);
      }
    });
    sign(pool.name, x0 + 1.5, WATER - 0.6, z0, 0, 2);
  }

  // Tubes for messages.
  const tubes: Tube[] = [];
  const capsule = new Model();
  ball(capsule.round(brass), [0, 0, 0], [0.15, 0.15, 0.32], 18, 0.8);
  ball(capsule.round(glow(6, 3.4, 1.2)), [0, 0, 0], [0.156, 0.156, 0.14], 16, 0.8);
  for (const wire of c.wires) {
    const [a, b] = [plan.places.get(wire.from)!, plan.places.get(wire.to)!];
    const way = tube(a, b);
    pipes(metal, kit, way);
    const slot = kit.mover(capsule, 1, false);
    tubes.push({ id: wire.id, way, slot, t: 0 });
    kit.hide(slot);
  }
  await kit.settle(metal, true, 40);

  let lamps: { green: number; red: number } | null = null;
  // Gates where there is something to decide.
  const posts = new Model();
  const gates: Gate[] = [];
  for (const flow of c.flows.values()) {
    const from = c.nodes.get(flow.from)!;
    if (!["xor", "and", "catch"].includes(from.kind)) continue;
    const way = ways.get(flow.id)!;
    const spot = gatePosts(posts, kit, way);
    const wants = (flow.when ?? [])
      .filter((t) => t.item in ITEMS)
      .map((t) => ({ name: t.item, not: !t.has }));
    if (flow.name || wants.length)
      kit.rawAt(
        boardMesh(1.55, 0.45),
        prints.sign(flow.name, wants, "#5a2a1c"),
        spot.x,
        spot.y + 2.62,
        spot.z,
        spot.yaw + Math.PI,
      );
    gates.push({ flow: flow.id, spot, leaf: 0, lamp: 0, swing: 0, open: false });
  }
  await kit.settle(posts, true, 40);
  if (gates.length) {
    const leaf = new Model();
    const wood = leaf.flat(of("plank", 0x7d4a2a));
    for (let i = 0; i < 4; i++)
      wood.box([0.17 + i * 0.27, 0.84 + 0.05 * i, 0], [0.128, 0.72 + 0.05 * i, 0.03], 0.012);
    const band = leaf.flat(brass);
    for (const y of [0.4, 1.15]) band.box([0.56, y, 0], [0.54, 0.045, 0.045], 0.01);
    ball(leaf.round(brass), [1.0, 0.85, 0], [0.05, 0.05, 0.09], 12);
    const leaves = kit.mover(leaf, gates.length * 2);
    const go = new Model();
    ball(go.round(glow(0.5, 5, 1.5)), [0, 0, 0], [0.1, 0.1, 0.1], 14);
    const no = new Model();
    ball(no.round(glow(4.5, 0.35, 0.12)), [0, 0, 0], [0.1, 0.1, 0.1], 14);
    const [green, red] = [
      kit.mover(go, gates.length * 2, false),
      kit.mover(no, gates.length * 2, false),
    ];
    gates.forEach((g, i) => {
      g.leaf = leaves + i * 2;
      g.lamp = i * 2;
    });
    lamps = { green, red };
  }

  // Loose lines are bridges of rope and planks.
  const loose = [...c.flows.values()].filter((f) => f.loose);
  let planks = 0;
  let ropes = 0;
  let pegs = 0;
  if (loose.length) {
    const plank = new Model();
    plank.flat(of("plank", 0xd2553a)).box([0, 0, 0], [HALF_WAY * 0.96, 0.045, 0.19], 0.015);
    planks = kit.mover(plank, loose.length * PLANKS);
    const rope = new Model();
    rope.round(of("cloth", 0xe6d2a4)).pipe(
      [
        [0, 0, 0],
        [0, 0, 1],
      ],
      0.03,
      7,
    );
    ropes = kit.mover(rope, loose.length * ROPES * 2);
    const peg = new Model();
    peg.round(of("plank", 0xb3442c)).lathe(
      [
        [-0.1, 0.055],
        [0.92, 0.05],
        [0.98, 0.07],
        [1.04, 0.05],
        [1.05, 0],
      ],
      10,
      [0, 0, 0],
      "y",
    );
    pegs = kit.mover(peg, loose.length * (ROPES + 1) * 2);
  }
  const bridges = loose.map((flow, i): Bridge => {
    const way = ways.get(flow.id)!;
    return { flow, from: way, way, t: 1, first: i };
  });

  // Arrows that glide along the ways that are open.
  const arrow = new Model();
  arrow.flat(glow(4.4, 2.5, 0.6)).face(
    [
      [0, 0, 0.3],
      [0.42, 0, -0.12],
      [0.42, 0, -0.3],
      [0, 0, 0.12],
    ],
    [0, 1, 0],
  );
  arrow.flat(glow(4.4, 2.5, 0.6)).face(
    [
      [0, 0, 0.3],
      [-0.42, 0, -0.12],
      [-0.42, 0, -0.3],
      [0, 0, 0.12],
    ],
    [0, 1, 0],
  );
  const chevrons = kit.mover(arrow, CHEVRONS, false);

  // Things that one can get, over the place where one gets them.
  const offers: Offer[] = [];
  const flying = new Map<string, number>();
  const flights: Flight[] = [];
  for (const p of places) {
    const { gives } = p.node;
    gives.forEach((item, i) => {
      const slot = thing(kit, prints, item, 1);
      const stand = stands.get(p.id);
      const at: V3 = stand
        ? turn(
            add3(stand.prop.offer, [i * 0.7 - (gives.length - 1) * 0.35, 0, 0]),
            stand.x,
            p.y,
            stand.z,
            stand.yaw,
          )
        : [p.x, p.y + 1.5, p.z];
      offers.push({ item, node: p.id, slot, at, size: 1 });
    });
  }
  const carried = new Set<string>();
  for (const n of c.nodes.values()) for (const i of [...n.takes, ...n.sends]) carried.add(i);
  for (const o of offers) carried.add(o.item);
  for (const item of carried) flying.set(item, thing(kit, prints, item, 1));

  // Wheels.
  const wheels: { slot: number; at: V3; yaw: number; r: number; speed: number }[] = [];
  const geared = [...stands.values()].flatMap((s) => s.prop.gears.map((g) => ({ s, g })));
  if (geared.length) {
    const slot = kit.mover(gear(kit), geared.length);
    geared.forEach(({ s, g: [at, r, speed] }, i) =>
      wheels.push({
        slot: slot + i,
        at: turn(at, s.x, s.place.y, s.z, s.yaw),
        yaw: s.yaw,
        r,
        speed,
      }),
    );
  }
  const clockHand = new Model();
  clockHand
    .flat(of("metal", 0x2a3a38, { metallic: 0.6 }))
    .box([0, 0.17, 0.09], [0.022, 0.21, 0.01], 0.004);
  const clocks = places.filter((p) => p.node.event === "timer");
  const hands = clocks.length ? kit.mover(clockHand, clocks.length * 2, false) : 0;

  await breathe();
  await kit.stuff.ready;

  let current: State | null = null;
  let openWays: { way: Way; from: number }[] = [];
  const spot: Spot = { x: 0, y: 0, z: 0, yaw: 0 };
  const a: Spot = { ...spot };
  const order: number[] = [];
  let bell = 0;
  let ringing: Place | null = null;

  const lay = (b: Bridge, time: number): void => {
    const k = ease(Math.min(1, b.t));
    const { way, from } = b;
    const length = from.length + (way.length - from.length) * k;
    const count = Math.min(PLANKS, Math.max(4, Math.round(length / 0.46)));
    const at = (u: number, out: Spot): Spot => {
      spotOn(way, u * way.length, out);
      if (k < 1) {
        const [x, y, z, yaw] = [out.x, out.y, out.z, out.yaw];
        spotOn(from, u * from.length, out);
        const turnBy = Math.atan2(Math.sin(yaw - out.yaw), Math.cos(yaw - out.yaw));
        out.x += (x - out.x) * k;
        out.y += (y - out.y) * k + Math.sin(k * Math.PI) * 2.4;
        out.z += (z - out.z) * k;
        out.yaw += turnBy * k;
      }
      // It hangs a little and moves in the wind.
      const sag = Math.sin(u * Math.PI);
      out.y += sag * 0.03 * Math.sin(time * 1.3 + u * 9 + b.first);
      return out;
    };
    for (let i = 0; i < PLANKS; i++) {
      const slot = planks + b.first * PLANKS + i;
      if (i >= count) {
        kit.hide(slot);
        continue;
      }
      const s = at((i + 0.5) / count, spot);
      const roll = 0.025 * Math.sin(i * 4.1);
      kit.put(
        slot,
        s.x,
        s.y - 0.05,
        s.z,
        s.yaw + 0.03 * Math.sin(i * 7.3),
        0,
        roll,
        1,
        1,
        Math.min(1.5, length / count / 0.42),
      );
    }
    const pairs = Math.min(ROPES, Math.max(2, Math.round(length / 2.1)));
    for (let i = 0; i <= ROPES; i++) {
      for (const side of [0, 1]) {
        const peg = pegs + (b.first * (ROPES + 1) + i) * 2 + side;
        const rope = ropes + (b.first * ROPES + i) * 2 + side;
        if (i > pairs) kit.hide(peg);
        if (i >= pairs && i < ROPES) kit.hide(rope);
        if (i > pairs) continue;
        const off = (side ? 1 : -1) * HALF_WAY * 0.94;
        const s = at(i / pairs, spot);
        const [px, py, pz] = [s.x + Math.cos(s.yaw) * off, s.y, s.z - Math.sin(s.yaw) * off];
        kit.put(peg, px, py, pz, s.yaw);
        if (i >= pairs) continue;
        const n = at((i + 1) / pairs, a);
        kit.span(
          rope,
          px,
          py + 0.9,
          pz,
          n.x + Math.cos(n.yaw) * off,
          n.y + 0.9,
          n.z - Math.sin(n.yaw) * off,
        );
      }
    }
  };

  const world: World = {
    plan,
    kit,
    prints,
    mood,
    height: land.height,
    blocks,
    clerks,
    wayOf: (flow) => bridges.find((b) => b.flow.id === flow)?.way ?? ways.get(flow)!,
    doors(doors) {
      for (const g of gates) g.open = doors.some((d) => d.flow.id === g.flow && d.open);
      openWays = doors.filter((d) => d.open).map((d) => ({ way: world.wayOf(d.flow.id), from: 0 }));
    },
    state(state, fast) {
      current = state;
      for (const b of bridges) {
        const to = state.targets[b.flow.id] ?? b.flow.to;
        const next = plan.way(b.flow, to);
        if (next.length === b.way.length && next.xs.at(-1) === b.way.xs.at(-1)) continue;
        b.from = b.way;
        b.way = next;
        b.t = fast ? 1 : 0;
      }
    },
    show(event, state, hand) {
      if (event.type === "gain") {
        for (const item of event.items) {
          const offer = offers.find((o) => o.node === event.node && o.item === item);
          const slot = flying.get(item);
          if (slot === undefined) continue;
          const p = plan.places.get(event.node)!;
          flights.push({
            slot,
            t: 0,
            life: 0.85,
            from: offer?.at ?? [p.x, p.y + 2.4, p.z],
            to: hand,
          });
        }
      }
      if (event.type === "lose") {
        const stand = stands.get(event.node);
        const p = plan.places.get(event.node)!;
        const to: V3 = stand
          ? turn(stand.prop.offer, stand.x, p.y, stand.z, stand.yaw)
          : [p.x, p.y + 3, p.z];
        for (const item of event.items) {
          const slot = flying.get(item);
          if (slot !== undefined)
            flights.push({ slot, t: 0, life: 0.85, from: hand(), to: () => to });
        }
      }
      if (event.type === "message") {
        const t = tubes.find((x) => x.id === event.wire);
        if (t) t.t = 0.001;
      }
      if (event.type === "signal") {
        bell = 1.6;
        ringing = plan.places.get(event.node)!;
      }
      void state;
    },
    pull(flow, x, z) {
      const b = bridges.find((o) => o.flow.id === flow);
      if (!b) return;
      const start = plan.places.get(b.flow.from)!;
      const p = b.flow.points[0]!;
      const [sx, sz] = [plan.x(p.x), plan.z(p.y)];
      const points: [number, number, number][] = [];
      const l = Math.hypot(x - sx, z - sz);
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        points.push([
          sx + (x - sx) * u,
          start.y + Math.sin(u * Math.PI) * Math.min(4, l * 0.12) + u * 1.2,
          sz + (z - sz) * u,
        ]);
      }
      b.way = b.from = wayOf(points);
      b.t = 1;
    },
    burst(x, y, z, amount) {
      for (let i = 0; i < amount; i++) {
        const w = (i / amount) * Math.PI * 2;
        engine.effects.emit(1, x, y, z, Math.cos(w) * 2.2, 2.4, Math.sin(w) * 2.2, 1);
      }
    },
    update(dt, time, px, pz) {
      for (const g of gates) {
        const to = g.open ? 1 : 0;
        g.swing += (to - g.swing) * (1 - Math.exp(-5 * dt));
        const { x, y, z, yaw } = g.spot;
        const [rx, rz] = [Math.cos(yaw), -Math.sin(yaw)];
        const angle = ease(g.swing) * 1.75;
        kit.put(g.leaf, x - rx * 1.1, y + 0.06, z - rz * 1.1, yaw - angle);
        kit.put(g.leaf + 1, x + rx * 1.1, y + 0.06, z + rz * 1.1, yaw + Math.PI + angle);
        for (const k of [0, 1]) {
          const [lx, lz] = [x + rx * (k ? 1.32 : -1.32), z + rz * (k ? 1.32 : -1.32)];
          const [on, off] = g.open ? [lamps!.green, lamps!.red] : [lamps!.red, lamps!.green];
          kit.put(on + g.lamp + k, lx, y + 2.84, lz);
          kit.hide(off + g.lamp + k);
        }
      }
      for (const b of bridges) {
        b.t += dt / 1.1;
        lay(b, time);
      }
      let n = 0;
      for (const { way } of openWays) {
        const gap = 2.3;
        for (let d = ((time * 1.6) % gap) + 0.2; d < way.length - 0.3 && n < CHEVRONS; d += gap) {
          spotOn(way, d, spot);
          const size = Math.min(1, d / 1.5, (way.length - d) / 1.5);
          const rise = way.length > 0.5 ? (spotOn(way, d + 0.4, a).y - spot.y) / 0.4 : 0;
          kit.put(
            chevrons + n++,
            spot.x,
            spot.y + 0.06,
            spot.z,
            spot.yaw,
            -Math.atan(rise),
            0,
            Math.max(0.05, size),
          );
        }
      }
      for (; n < CHEVRONS; n++) kit.hide(chevrons + n);
      const bag = current ? Object.values(current.bag).flat() : [];
      for (const o of offers) {
        const flies = flights.some((f) => f.slot === flying.get(o.item));
        const there = !bag.includes(o.item) && !flies;
        o.size += ((there ? 1 : 0) - o.size) * (1 - Math.exp(-7 * dt));
        if (o.size < 0.02) kit.hide(o.slot);
        else {
          const close = Math.hypot(px - o.at[0], pz - o.at[2]) < 9 ? 1.25 : 1;
          kit.put(
            o.slot,
            o.at[0],
            o.at[1] + 0.07 * Math.sin(time * 1.9 + o.at[0]),
            o.at[2],
            Math.sin(time * 0.8 + o.at[2]) * 0.9,
            0,
            0,
            1.35 * o.size * close,
          );
        }
      }
      for (const item of flying.values()) if (!flights.some((f) => f.slot === item)) kit.hide(item);
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i]!;
        f.t += dt / f.life;
        if (f.t >= 1) {
          kit.hide(f.slot);
          flights.splice(i, 1);
          continue;
        }
        const k = ease(f.t);
        const to = f.to();
        const [x, y, z] = [0, 1, 2].map((j) => f.from[j]! + (to[j]! - f.from[j]!) * k) as [
          number,
          number,
          number,
        ];
        const up = y + Math.sin(Math.PI * k) * 1.3;
        kit.put(f.slot, x, up, z, time * 5, 0, 0, 1.3 * (1 - 0.55 * k));
        engine.effects.emit(1, x, up, z, 0, 0.4, 0, dt * 26);
      }
      for (const t of tubes) {
        if (t.t <= 0) continue;
        t.t += dt / 1.3;
        if (t.t >= 1) {
          t.t = 0;
          kit.hide(t.slot);
          continue;
        }
        spotOn(t.way, ease(t.t) * t.way.length, spot);
        spotOn(t.way, ease(t.t) * t.way.length + 0.3, a);
        kit.put(t.slot, spot.x, spot.y, spot.z, spot.yaw, -Math.atan2(a.y - spot.y, 0.3));
      }
      for (const w of wheels)
        kit.put(w.slot, w.at[0], w.at[1], w.at[2], w.yaw, time * w.speed, 0, w.r);
      clocks.forEach((p, i) => {
        const token = current?.tokens.find((t) => t.clock !== null);
        const left = token ? token.clock! / (p.node.beats || 1) : 0;
        const flowOut = [...c.flows.values()].find((f) => f.from === p.id);
        const yaw = flowOut ? spotOn(ways.get(flowOut.id)!, 0.2, spot).yaw : 0;
        for (const s of [0, 1])
          kit.put(
            hands + i * 2 + s,
            p.x,
            p.y + 4.1,
            p.z,
            yaw + s * Math.PI,
            0,
            (s ? -1 : 1) * left * Math.PI * 2,
          );
      });
      for (const s of stands.values()) {
        const { smoke } = s.prop;
        if (!smoke || Math.hypot(s.x - px, s.z - pz) > 40) continue;
        const [x, y, z] = turn(smoke, s.x, s.place.y, s.z, s.yaw);
        engine.effects.emit(0, x, y, z, 0.2, 0.9, 0.1, dt * 3);
      }
      if (bell > 0 && ringing) {
        bell -= dt;
        const { x, y, z } = ringing;
        const r = (1.6 - bell) * 9;
        for (let i = 0; i < 10; i++) {
          const w = time * 9 + (i / 10) * Math.PI * 2;
          engine.effects.emit(
            1,
            x + Math.cos(w) * r,
            y + 4,
            z + Math.sin(w) * r,
            0,
            0.3,
            0,
            dt * 20,
          );
        }
      }
      kit.flush();
      // The nearest lanterns give light.
      engine.lights.count = 0;
      if (mood.lamps > 0) {
        const most = lean ? 6 : 16;
        near3(lights, px, pz, most, order);
        for (const i of order) {
          const f = mood.lamps * (1 + 0.05 * Math.sin(time * 9 + i * 3));
          LAMP.position = lights[i]!;
          LAMP.color = [9 * f, 5.4 * f, 2.3 * f];
          addLight(engine.lights, LAMP);
        }
        // Whoever is looked at is never only a shadow: a soft light from over the camera's shoulder.
        const { position: from, target: at } = engine.camera;
        const far = Math.hypot(from[0]! - at[0]!, from[2]! - at[2]!) || 1;
        if (far < 25) {
          const f = 0.6 + mood.night;
          LAMP.position = [
            at[0]! + ((from[0]! - at[0]!) / far) * 2.4,
            at[1]! + 1.7,
            at[2]! + ((from[2]! - at[2]!) / far) * 2.4,
          ];
          LAMP.color = [2.6 * f, 2.3 * f, 2 * f];
          addLight(engine.lights, LAMP);
        }
      }
    },
  };
  return world;
}

const LAMP: { kind: 0; position: V3; direction: V3; color: V3; range: number } = {
  kind: LightKind.point,
  position: [0, 0, 0],
  direction: [0, -1, 0],
  color: [0, 0, 0],
  range: 13,
};

/** Indices of the nearest points, into `out`. */
function near3(points: readonly V3[], x: number, z: number, most: number, out: number[]): void {
  out.length = 0;
  for (let i = 0; i < points.length; i++) {
    const far = Math.hypot(points[i]![0] - x, points[i]![2] - z);
    if (far > 60) continue;
    let k = out.length;
    while (k > 0 && Math.hypot(points[out[k - 1]!]![0] - x, points[out[k - 1]!]![2] - z) > far) k--;
    if (k >= most) continue;
    out.splice(k, 0, i);
    if (out.length > most) out.pop();
  }
}

const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** From a prop's own space into the world. */
const turn = (p: V3, x: number, y: number, z: number, yaw: number): V3 => {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  return [x + c * p[0] + s * p[2], y + p[1], z + c * p[2] - s * p[0]];
};
const clearance = (ways: readonly Way[], p: Place, [x, z]: readonly [number, number]): number => {
  let least = 9;
  for (const w of ways)
    for (let i = 0; i < w.xs.length; i++)
      least = Math.min(least, Math.hypot(w.xs[i]! - p.x - x, w.zs[i]! - p.z - z));
  return least;
};
const drawInto = (ctx: OffscreenCanvasRenderingContext2D, icon: string, s: number): void =>
  drawIcon(ctx, icon, s / 2, s / 2, 108, icon === "signal" || icon === "error", 7);

/** Both faces of a round picture. */
function discMesh(r: number): MeshData {
  const v: number[] = [];
  const index: number[] = [];
  for (const s of [1, -1]) {
    const first = v.length / 8;
    v.push(0, 0, s * 0.056, 0, 0, s, 0.5, 0.5);
    const n = 32;
    for (let i = 0; i < n; i++) {
      const w = (i / n) * Math.PI * 2;
      v.push(
        Math.cos(w) * r * s,
        Math.sin(w) * r,
        s * 0.056,
        0,
        0,
        s,
        0.5 + Math.cos(w) / 2,
        0.5 - Math.sin(w) / 2,
      );
      index.push(first, first + 1 + i, first + 1 + ((i + 1) % n));
    }
  }
  return { vertices: new Float32Array(v), indices: new Uint32Array(index) };
}
/** Stands on its corner. */
function tilted(mesh: MeshData): MeshData {
  const { vertices: v } = mesh;
  for (let i = 0; i < v.length; i += 8) {
    const [x, y] = [v[i]!, v[i + 1]!];
    v[i] = (x - y) * Math.SQRT1_2;
    v[i + 1] = (x + y) * Math.SQRT1_2;
  }
  return mesh;
}

/** The way of a tube: up, over in a bow, and down again. */
function tube(a: Place, b: Place): Way {
  const [ya, yb] = [a.y + 4.6, b.y + 4.6];
  const top = Math.max(ya, yb) + 2;
  const points: [number, number, number][] = [[a.x, ya - 0.6, a.z]];
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const k = Math.min(1, u * 5, (1 - u) * 5);
    const y = (u < 0.5 ? ya : yb) + (top - (u < 0.5 ? ya : yb)) * Math.sin((k * Math.PI) / 2);
    points.push([a.x + (b.x - a.x) * u + 0.001 * i, y, a.z + (b.z - a.z) * u]);
  }
  points.push([b.x + 0.03, yb - 0.6, b.z]);
  return wayOf(points);
}
function pipes(model: Model, kit: Kit, way: Way): void {
  const { brass, plain } = kit.stuff;
  const path = way.xs.map((x, i): V3 => [x, way.ys[i]!, way.zs[i]!]);
  model
    .round(plain({ baseColor: [0.6, 0.85, 0.82], roughness: 0.05, opacity: 0.22 }))
    .pipe(path, 0.27, 16);
  for (let i = 0; i < path.length - 1; i++) {
    const [p, q] = [path[i]!, path[i + 1]!];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1;
    const k = 0.09 / l;
    const end: V3 = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
    if (i % 2 === 0) model.round(brass).pipe([p, end], 0.31, 18);
  }
}

/** A low wall with lanterns around a subprocess, open where ways go through. */
function wall(model: Model, kit: Kit, court: Place, ways: readonly Way[], lights: V3[]): void {
  const { of } = kit.stuff;
  const stone = model.flat(of("ashlar", 0xefe3cd));
  const cap = model.flat(of("slab", 0xf2e8d5));
  const { x, z, hw, hd, y } = court;
  const corners: [number, number][] = [
    [x - hw, z - hd],
    [x + hw, z - hd],
    [x + hw, z + hd],
    [x - hw, z + hd],
  ];
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % 4]!;
    const l = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(bx - ax, bz - az);
    const n = Math.round(l / 1.1);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      const [px, pz] = [ax + (bx - ax) * u, az + (bz - az) * u];
      const open = ways.some((w) =>
        w.xs.some((wx, j) => Math.hypot(wx - px, w.zs[j]! - pz) < 1.75),
      );
      if (open) continue;
      stone.box(
        [px, (y + 0.55 + WATER - 2.4) / 2, pz],
        [0.24, (y + 0.55 - WATER + 2.4) / 2, l / n / 2 + 0.003],
        0,
        yaw,
      );
      cap.box([px, y + 0.62, pz], [0.34, 0.07, l / n / 2 + 0.003], 0, yaw);
    }
    stone.box(
      [ax, (y + 1.3 + WATER - 2.4) / 2, az],
      [0.45, (y + 1.3 - WATER + 2.4) / 2, 0.45],
      0.04,
    );
    cap.box([ax, y + 1.38, az], [0.56, 0.09, 0.56], 0.04);
    lantern(model, kit, [ax, y + 2.15, az], 1.7);
    lights.push([ax, y + 2, az]);
  });
}
