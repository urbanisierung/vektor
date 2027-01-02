/** What stands and lives on the shell, as the rules have it. */
import { addLight, LightKind, type MeshData } from "@vektor/engine";
import { growBush, growFern, growTree } from "@vektor/plants";
import { breathe, inTurn } from "@vektor/shell";
import { CROP_IDS, CROPS, type FindId, FINDS } from "../core/goods";
import { PERSON_IDS, type PersonId } from "../core/people";
import { BERTHS, heightAt, LANDING, outward, PERCH, PLATES, rim, SITES } from "../core/shell";
import type { FarmSim } from "../core/sim";
import { bedAt, FIXED, houseAt, HUT } from "../core/world";
import { cushion, footing, growPad, growSeams, PAD } from "./carapace";
import { blade, cropModel, findModel, soilModel, sproutModel } from "./crops";
import { Figure, poseOf } from "./figures";
import { homeModel, hutModel, lantern } from "./homes";
import { joined, type Kit, Model, moved, type Placed, Pool, rgb } from "./kit";
import { dice, hills, smooth } from "./noise";
import { basketModel, duckModel, fixedModels, type Greens, hearthModel, itchModel, signModel, stone, toolModels, workModel } from "./works"; // prettier-ignore

export interface Farm {
  update(dt: number, time: number, cut: boolean): void;
  /** Where soles are at a place. */
  high(x: number, z: number): number;
  /** The player bends or swings: `sow`, `water`, … */
  gesture(what: Gesture, seconds: number): void;
  /** A plant jumps a little: bed number. */
  nudge(bed: number): void;
  /** Hides the player: for the title. */
  alone: boolean;
}
export type Gesture = "bend" | "water" | "sweep" | "cheer";

/** Grass on a plate: single blades, thinner towards its edge. */
function growTurf(
  kit: Kit,
  m: Model,
  site: number,
  wild: boolean,
  bare: (x: number, z: number) => boolean,
): void {
  // prettier-ignore
  const { x: cx, z: cz } = SITES[site]!;
  const roll = dice(site * 71 + 3);
  const reach = site < 13 ? 7 : 4;
  const green = [0x6f9440, 0x86a54a, 0x5b8038].map((c) => m.round(kit.of("leaf", c, { translucency: 0.7, sway: 0.35 }))); // prettier-ignore
  const tufts = (site < 13 ? 330 : 90) * (kit.lean ? 0.4 : 1) * (wild ? 1.5 : 1);
  for (let i = 0; i < tufts; i++) {
    const [x, z] = [cx + roll(-reach, reach), cz + roll(-reach, reach)];
    const y = heightAt(x, z);
    if (footing(x, z) - y < PAD * 0.9 || outward(x, z) > 0.96 || bare(x, z)) continue;
    if (hills(x / 2.1, z / 2.1, 31) < -0.1 && !wild) continue;
    const high = wild ? roll(0.35, 0.75) : roll(0.14, 0.3);
    const at = green[i % 3]!;
    for (let k = 0; k < (wild ? 4 : 3); k++) {
      const a = roll(0, 6.283);
      const [w, l] = [0.035 + high * 0.03, high * roll(0.2, 0.5)];
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const foot = [x + s * 0.05, y + PAD - 0.02, z + c * 0.05] as const;
      const tip = [x + s * l, y + PAD + high, z + c * l] as const;
      at.tri([foot[0] - c * w, foot[1], foot[2] + s * w], [foot[0] + c * w, foot[1], foot[2] - s * w], tip); // prettier-ignore
      at.tri([foot[0] + c * w, foot[1], foot[2] - s * w], [foot[0] - c * w, foot[1], foot[2] + s * w], tip); // prettier-ignore
    }
    if (roll(0, 1) < (wild ? 0.2 : 0.09)) {
      const hex = [0xf4f0e4, 0xf0c04a, 0xd98ab0, 0x8aa4e0][Math.floor(hills(x / 5, z / 5, 9) * 3 + 4) % 4]!; // prettier-ignore
      m.round(kit.of("cloth", hex)).lathe([[0, 0.012], [0.015, 0.055], [0.03, 0.01]], 6, [x, y + PAD + high * 0.9, z], "y"); // prettier-ignore
    }
  }
}

export async function createFarm(kit: Kit, sim: FarmSim): Promise<Farm> {
  const { engine } = kit;
  const greens: Greens = await inTurn(() => {
    const [bush, tree, fern] = [growBush(0), growTree(3, 0), growFern(0)];
    const at = kit.lean ? 2 : 1;
    const one = (l: readonly { leaves?: MeshData | null }[]): MeshData =>
      l[Math.min(at, l.length - 1)]!.leaves!;
    const level = tree.levels[Math.min(at, tree.levels.length - 1)]!;
    return { bush: one(bush.levels), tree: { wood: level.wood!, leaves: level.leaves! }, fern: one(fern.levels) }; // prettier-ignore
  });
  const brush = kit.of("brush", 0xffffff, { baseColor: [1, 1.05, 0.75], cutout: 0.5, translucency: 0.7, sway: 1.2, tiling: 0 }); // prettier-ignore

  // ---- what is always there ----
  await breathe();
  const always = new Model();
  growSeams(always.round(kit.of("moss", 0xffffff)));
  await breathe();
  /** From the fire to all ends of her: flat stones. */
  const path: { x: number; z: number }[] = [];
  const lay = (from: { x: number; z: number }, to: { x: number; z: number }): void => {
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    for (let d = 0; d < far; d += 0.95) {
      const t = d / far;
      const o = 0.35 * Math.sin(d * 0.7);
      path.push({ x: from.x + (to.x - from.x) * t + ((to.z - from.z) / far) * o, z: from.z + (to.z - from.z) * t - ((to.x - from.x) / far) * o }); // prettier-ignore
    }
  };
  lay({ x: 0, z: -2.4 }, { x: 0, z: -7.6 });
  lay({ x: 1.4, z: -3 }, { x: LANDING.x - 2, z: LANDING.z });
  lay({ x: -1.4, z: -3 }, { x: PERCH.x + 1.5, z: PERCH.z });
  lay({ x: 4.7, z: -1 }, { x: 5.6, z: 17.5 });
  lay({ x: 5.6, z: 17.5 }, { x: 0.8, z: 21.5 });
  for (const { x, z } of path)
    stone(kit, always, [x, footing(x, z) - 0.05, z], 0.42, 0.2, 0xc4b9a4);
  await breathe();
  // Between the houses' places: bushes, small trees, boulders that she has picked up somewhere.
  const roll = dice(12);
  const wood: MeshData[] = [];
  const crowns: MeshData[] = [];
  const thicket: MeshData[] = [];
  for (const k of [1, 3, 5, 7, 9, 12, 15, 17, 19, 21, 23, 0]) {
    const p = rim(k, 0.93);
    const y = footing(p.x, p.z);
    if (k % 6 === 3 || k === 12 || k === 1) {
      const size = roll(0.42, 0.62);
      wood.push(moved(greens.tree.wood, p.x, y - 0.1, p.z, k, size));
      crowns.push(moved(greens.tree.leaves, p.x, y - 0.1, p.z, k, size));
    } else if (k) thicket.push(moved(greens.bush, p.x, y - 0.1, p.z, k, roll(0.55, 0.85)));
    stone(kit, always, [p.x + roll(-1.5, 1.5), y - 0.15, p.z + roll(-1, 1)], roll(0.25, 0.6), 1.1);
  }
  wood.push(moved(greens.tree.wood, -4.1, footing(-4.1, 2.8) - 0.1, 2.8, 1, 0.8));
  crowns.push(moved(greens.tree.leaves, -4.1, footing(-4.1, 2.8) - 0.1, 2.8, 1, 0.8));
  always.add(kit.of("beechbark", 0xffffff, { baseColor: [0.6, 0.52, 0.46], tiling: 0, sway: 0.1 }), joined(wood)); // prettier-ignore
  always.add(kit.of("twigs", 0xffffff, { baseColor: [1.7, 1.45, 0.75], cutout: 0.5, translucency: 1, sway: 0.2, tiling: 0 }), joined(crowns)); // prettier-ignore
  always.add(brush, joined(thicket));
  always.append(hutModel(kit), HUT.x, footing(0, 0) - 0.05, HUT.z, Math.PI);
  await breathe();
  always.append(hearthModel(kit), FIXED.hearth.x, footing(3, -2), FIXED.hearth.z);
  const fixed = fixedModels(kit);
  const stand = (model: Model, x: number, z: number, yaw = 0): void => always.append(model, x, footing(x, z), z, yaw); // prettier-ignore
  stand(fixed.barrel, FIXED.barrel.x, FIXED.barrel.z);
  stand(fixed.plans, FIXED.plans.x, FIXED.plans.z, 0.5);
  stand(fixed.map, FIXED.map.x, FIXED.map.z + 0.4);
  stand(fixed.chest, FIXED.chest.x, FIXED.chest.z, 0.5);
  stand(fixed.bell, FIXED.bell.x, FIXED.bell.z, 0.6);
  stand(fixed.trough, FIXED.trough.x, FIXED.trough.z);
  stand(fixed.crane, LANDING.x, LANDING.z);
  stand(fixed.perch, PERCH.x, PERCH.z, Math.PI);
  kit.place(always);

  const bare = (x: number, z: number): boolean => {
    if (Math.hypot(x - HUT.x, z - HUT.z) < 2.5 || Math.hypot(x - FIXED.hearth.x, z - FIXED.hearth.z) < 1.7) return true; // prettier-ignore
    for (const p of path) if (Math.abs(p.x - x) < 0.5 && Math.abs(p.z - z) < 0.5) return true;
    return false;
  };
  // The edge is green everywhere, from the beginning.
  await breathe();
  const edge = new Model();
  for (let i = PLATES.length; i < SITES.length; i++) {
    growPad(edge.round(kit.of("turf", 0xffffff)), i, 1.2);
    growTurf(kit, edge, i, false, bare);
    if (i % 6 === 0) await breathe();
  }
  kit.place(edge);

  // ---- plates and houses, made anew when they change ----
  const plates: { key: string; placed: Placed }[] = PLATES.map(() => ({ key: "", placed: { batches: [], meshes: [] } })); // prettier-ignore
  const makePlate = (i: number): Model => {
    const { s } = sim.world;
    const { open, kind } = s.plates[i]!;
    const { x, z } = PLATES[i]!;
    const m = new Model();
    growPad(m.round(kit.of("turf", 0xffffff)), i, open ? 1.35 : 1.7);
    const half = kind === "field" || kind === "glass" ? [4, 3.2] : null;
    growTurf(kit, m, i, !open, (px, pz) => bare(px, pz) || (half !== null && Math.abs(px - x) < half[0]! && Math.abs(pz - z) < half[1]!) || (kind === "pond" && Math.hypot(px - x, pz - z) < 2.6)); // prettier-ignore
    const y = footing(x, z);
    if (!open) {
      // Nobody has been here for a hundred years.
      const deal = dice(i * 13);
      const bushes: MeshData[] = [];
      for (let k = 0; k < 9; k++) {
        const [a, r] = [k * 2.4, 1.05 * Math.sqrt(k)];
        const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
        if (outward(px, pz) > 0.93) continue;
        if (k % 4 === 3) stone(kit, m, [px, footing(px, pz) - 0.2, pz], deal(0.6, 1.1), 1.1);
        else bushes.push(moved(k % 3 === 2 ? greens.fern : greens.bush, px, footing(px, pz) - 0.15, pz, k, k % 3 === 2 ? 1.5 : deal(0.6, 1))); // prettier-ignore
      }
      m.add(brush, joined(bushes));
      for (let k = 0; k < 14; k++) cushion(m.round(kit.of("moss", 0xffffff)), x + deal(-3.6, 3.6), y - 0.05, z + deal(-3.3, 3.3), deal(0.4, 0.8), 0.35); // prettier-ignore
    } else if (kind) m.append(workModel(kit, kind, greens), x, y, z);
    else if (i > 1) m.append(signModel(kit), x, y, z);
    return m;
  };
  const berths: { key: string; placed: Placed }[] = BERTHS.map(() => ({ key: "", placed: { batches: [], meshes: [] } })); // prettier-ignore
  const renew = (
    slot: { key: string; placed: Placed },
    key: string,
    make: () => Model | null,
  ): boolean => {
    // prettier-ignore
    if (slot.key === key) return false;
    slot.key = key;
    kit.remove(slot.placed);
    const model = make();
    if (model) slot.placed = kit.place(model);
    return true;
  };
  const plateKey = (i: number): string => `${sim.world.s.plates[i]!.open}${sim.world.s.plates[i]!.kind}`; // prettier-ignore
  const homeOf = (i: number): Model | null => {
    const who = sim.world.s.berths[i];
    if (!who) return null;
    const { x, z } = houseAt(i);
    const m = new Model();
    m.append(homeModel(kit, who), x, footing(x, z) - 0.05, z, Math.atan2(-x, -z));
    return m;
  };
  for (let i = 0; i < PLATES.length; i++) {
    await breathe();
    renew(plates[i]!, plateKey(i), () => makePlate(i));
  }
  for (let i = 0; i < BERTHS.length; i++) {
    if (!sim.world.s.berths[i]) continue;
    await breathe();
    renew(berths[i]!, `${sim.world.s.berths[i]}`, () => homeOf(i));
  }

  // ---- crops ----
  await breathe();
  const most = 72;
  const soil = [false, true].map((wet) => new Pool(kit, soilModel(kit, wet), 72, false));
  const sprouts = new Pool(kit, sproutModel(kit), most);
  const crops = {} as Record<string, readonly [Pool, Pool]>;
  for (const id of CROP_IDS) {
    await breathe();
    crops[id] = [new Pool(kit, cropModel(kit, id, 1), most), new Pool(kit, cropModel(kit, id, 2), most)]; // prettier-ignore
  }
  const pops = new Float32Array(PLATES.length * 12);
  const itches = new Pool(kit, itchModel(kit), 6);
  const finds = {} as Record<FindId, Pool>;
  for (const id of Object.keys(FINDS) as FindId[]) finds[id] = new Pool(kit, findModel(kit, id), 7);
  await breathe();
  const basket = kit.mover(basketModel(kit));
  const ducks = new Pool(kit, duckModel(kit), 4);
  const post = new Model();
  post.round(kit.of("wood", 0x4a3626)).pipe([[0, -0.1, 0], [0, 2.1, 0], [0, 2.25, 0.3]], 0.045, 6); // prettier-ignore
  lantern(kit, post, [0, 1.95, 0.32]);
  const posts = new Pool(kit, post, 12);
  const wing = new Model();
  blade(wing.round(kit.of("cloth", 0xf0b83a)), [0, 0, 0], 1.57, 0.09, 0.07, 0.3, 0);
  const wings = new Pool(kit, wing, 24, false);

  // ---- people ----
  const people = {} as Record<PersonId, Figure>;
  for (const id of PERSON_IDS) {
    await breathe();
    people[id] = new Figure(kit, id);
  }
  const you = new Figure(kit, "you");
  const poses = Object.fromEntries([...PERSON_IDS, "you"].map((id) => [id, poseOf()]));
  const tools = toolModels(kit);
  const held = { can: kit.mover(tools.can), broom: kit.mover(tools.broom), rod: kit.mover(tools.rod) }; // prettier-ignore
  const lamp = { kind: LightKind.point, position: [0, 0, 0] as [number, number, number], direction: [0, -1, 0] as const, color: [0, 0, 0] as [number, number, number], range: 9 }; // prettier-ignore
  const shine = (
    x: number,
    y: number,
    z: number,
    hex: number,
    times: number,
    range: number,
  ): void => {
    // prettier-ignore
    const { shell } = kit;
    for (let r = 0; r < 3; r++) lamp.position[r] = shell[r]! * x + shell[4 + r]! * y + shell[8 + r]! * z + shell[12 + r]!; // prettier-ignore
    const c = rgb(hex, times);
    for (let r = 0; r < 3; r++) lamp.color[r] = c[r]!;
    lamp.range = range;
    addLight(engine.lights, lamp);
  };
  let [doing, left, long]: [Gesture, number, number] = ["bend", 0, 1];
  const ways = path.filter((_, i) => i % 9 === 4);

  const farm: Farm = {
    high: footing,
    alone: false,
    gesture(what, seconds) {
      doing = what;
      left = long = seconds;
    },
    nudge(bed) {
      pops[bed] = 1;
    },
    update(dt, time, cut) {
      const { world, alpha } = sim;
      const { s } = world;
      // At most one new building in a frame: each takes a moment.
      for (let i = 0; i < PLATES.length; i++) if (renew(plates[i]!, plateKey(i), () => makePlate(i)) && !cut) break; // prettier-ignore
      for (let i = 0; i < BERTHS.length; i++) if (renew(berths[i]!, `${s.berths[i] ?? ""}`, () => homeOf(i)) && !cut) break; // prettier-ignore

      for (let i = 0; i < s.plates.length; i++) {
        const { beds, kind } = s.plates[i]!;
        const y = beds.length ? footing(PLATES[i]!.x, PLATES[i]!.z) : 0;
        for (let b = 0; b < beds.length; b++) {
          const { crop, grown, wet } = beds[b]!;
          const n = i * 12 + b;
          const { x, z } = bedAt(i, b);
          const pop = (pops[n] = Math.max(0, pops[n]! - dt * 2.4));
          const slot = soil[wet ? 1 : 0]!.take();
          if (slot >= 0) kit.put(slot, x, y, z);
          if (!crop) continue;
          const share = grown / CROPS[crop].days;
          const ripe = share >= 1;
          const pool = share < 0.3 ? sprouts : crops[crop]![ripe ? 1 : 0];
          const at = pool.take();
          if (at < 0) continue;
          const jump = Math.sin(pop * 9.4) * pop * 0.22;
          const size = ripe ? 1 : share < 0.3 ? 0.75 + share : 0.62 + 0.45 * share;
          const breeze = 0.022 * Math.sin(time * 1.6 + x * 0.6 + z * 0.4);
          kit.put(at, x, y, z, 0, breeze, breeze * 0.6, size * (1 - jump * 0.5), size * (1 + jump), size * (1 - jump * 0.5)); // prettier-ignore
        }
        if (kind === "pond")
          for (let d = 0; d < 3; d++) {
            const a = time * 0.13 + d * 2.1 + Math.sin(time * 0.21 + d) * 0.8;
            const slot = ducks.take();
            const r = 1.1 + 0.45 * Math.sin(time * 0.17 + d * 1.7);
            if (slot >= 0) kit.put(slot, PLATES[i]!.x + Math.sin(a) * r, footing(PLATES[i]!.x, PLATES[i]!.z) + 0.07 + 0.012 * Math.sin(time * 2 + d), PLATES[i]!.z + Math.cos(a) * r, a + 1.57, 0, 0, 1.25); // prettier-ignore
          }
        if (kind === "hives" && s.hour > 7 && s.hour < 19 && s.weather !== "rain")
          for (let b = 0; b < 7; b++) {
            const slot = wings.take();
            const t = time * (0.9 + b * 0.07) + b * 2;
            if (slot >= 0) kit.put(slot, PLATES[i]!.x + Math.sin(t) * 1.9, footing(PLATES[i]!.x, PLATES[i]!.z) + 0.9 + 0.35 * Math.sin(t * 2.3), PLATES[i]!.z + Math.cos(t * 0.8) * 1.6, t, 0, 0.6 * Math.sin(time * 40), 0.6); // prettier-ignore
          }
      }
      for (const p of soil) p.rest();
      sprouts.rest();
      for (const id of CROP_IDS) for (const p of crops[id]!) p.rest();
      ducks.rest();

      // Butterflies by day.
      if (s.hour > 8 && s.hour < 18.5 && s.weather === "clear" && world.place !== "snow")
        for (let i = 0; i < 4; i++) {
          const a = time * 0.11 + i * 1.9;
          const [x, z] = [Math.sin(a) * 7 + Math.sin(time * 0.9 + i) * 1.2, 9 * Math.cos(a * 1.3) + Math.cos(time * 0.7 + i * 3)]; // prettier-ignore
          const flap = 0.9 * Math.sin(time * 13 + i);
          for (const s2 of [0, Math.PI]) {
            const slot = wings.take();
            if (slot >= 0) kit.put(slot, x, footing(x, z) + 1.1 + 0.3 * Math.sin(time * 2.1 + i), z, a + s2, 0, flap, 1.4); // prettier-ignore
          }
        }
      wings.rest();

      for (const t of s.itches) {
        const slot = itches.take();
        if (slot >= 0) kit.put(slot, t.x, footing(t.x, t.z) - 0.02, t.z, t.x);
      }
      itches.rest();
      for (const f of s.finds) {
        const slot = finds[f.id].take();
        if (slot >= 0) kit.put(slot, f.x, footing(f.x, f.z) + 0.03 + 0.05 * Math.abs(Math.sin(time * 1.8 + f.x)), f.z, time * 0.4 + f.x, 0, 0, 1.15); // prettier-ignore
      }
      for (const id of Object.keys(finds) as FindId[]) finds[id].rest();
      const swing = 0.05 * Math.sin(time * 0.9);
      kit.put(basket, LANDING.x + 3.85, footing(LANDING.x, LANDING.z) + 4.05, LANDING.z, 0.3, swing, swing * 0.7); // prettier-ignore

      // ---- people ----
      const busy = left > 0 ? Math.sin((left / long) * Math.PI) : 0;
      left = Math.max(0, left - dt);
      const show = (
        figure: Figure,
        id: string,
        w: (typeof world.walkers)[PersonId],
        fast: number,
      ): void => {
        // prettier-ignore
        const pose = poses[id]!;
        const x = w.px + (w.x - w.px) * alpha;
        const z = w.pz + (w.z - w.pz) * alpha;
        const gone = Math.hypot(x - pose.x, z - pose.z);
        const to = Math.atan2(w.dx, w.dz);
        let turn = to - pose.yaw;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        pose.yaw += cut ? turn : turn * (1 - Math.exp(-dt * 11));
        if (!cut && gone < 2) pose.stride += gone * fast;
        pose.x = x;
        pose.z = z;
        const y = footing(x, z);
        pose.y += (y - pose.y) * (cut ? 1 : 1 - Math.exp(-dt * 16));
        pose.pace += ((w.moving ? 1 : 0) - pose.pace) * (1 - Math.exp(-dt * 9));
        if (id === "you") {
          pose.bend = doing === "bend" ? busy : doing === "sweep" ? 0.4 * busy : 0;
          pose.arm = world.line ? 0.72 : doing === "cheer" ? 1.9 * busy : doing === "water" ? 0.75 * busy : doing === "sweep" ? 0.6 * busy : 0; // prettier-ignore
          pose.both = doing === "sweep" || (doing === "cheer" && left > 0);
        } else {
          const late = s.hour >= 17.5 || (s.hour >= 12 && s.hour < 13);
          pose.sit = late && !w.moving && id !== "thistle" ? 1 : 0;
          const near = Math.hypot(world.me.x - w.x, world.me.z - w.z);
          pose.talk += ((near < 2.6 && !w.moving ? 1 : 0) - pose.talk) * (1 - Math.exp(-dt * 4));
        }
        figure.show(pose, time);
      };
      for (const id of PERSON_IDS) {
        if (s.friends[id].bond) show(people[id], id, world.walkers[id], id === "thistle" ? 6 : 4.4);
        else people[id].hide();
      }
      if (farm.alone) you.hide();
      else show(you, "you", world.me, 3.1);
      for (const slot of Object.values(held)) kit.hide(slot);
      if (!farm.alone) {
        const tool = world.line ? "rod" : left > 0 && doing === "sweep" ? "broom" : left > 0 && doing === "cheer" ? null : "can"; // prettier-ignore
        if (tool) kit.set(held[tool], you.hand);
      }

      // ---- lamps ----
      const { lamps } = engine.environment;
      const flicker = 0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 7.3);
      const fire = footing(3, -2);
      shine(FIXED.hearth.x, fire + 0.75, FIXED.hearth.z, 0xff7a28, (3 + 26 * lamps) * flicker, 11);
      const all = world.home("lucjan");
      if (all) for (const p of ways) { const slot = posts.take(); if (slot >= 0) kit.put(slot, p.x + 0.7, footing(p.x + 0.7, p.z + 0.5), p.z + 0.5, p.x); } // prettier-ignore
      posts.rest();
      if (lamps < 0.03) return;
      const warm = 13 * smooth(0, 0.6, lamps);
      shine(1.22, fire + 1.9, HUT.z - 2.9, 0xffa04a, warm, 9);
      shine(FIXED.map.x + 0.9, footing(0, 24) + 1.7, FIXED.map.z - 0.4, 0xffa04a, warm, 8);
      shine(LANDING.x + 0.4, footing(LANDING.x, 0) + 2.4, -0.7, 0xffa04a, warm, 9);
      for (let i = 0; i < BERTHS.length; i++) {
        if (!s.berths[i]) continue;
        const { x, z } = houseAt(i);
        const k = 1 - 2.4 / Math.hypot(x, z);
        shine(x * k, footing(x, z) + 1.5, z * k, 0xffa04a, warm * 0.8, 7);
      }
      s.plates.forEach((p, i) => {
        if (p.kind === "stage" || p.kind === "teahouse") shine(PLATES[i]!.x, footing(PLATES[i]!.x, PLATES[i]!.z) + 2.2, PLATES[i]!.z - 0.6, 0xff9a4a, warm * 1.3, 9); // prettier-ignore
      });
      if (all) for (const p of ways) shine(p.x + 0.7, footing(p.x + 0.7, p.z + 0.5) + 2, p.z + 0.7, 0xffb45c, warm * 0.6, 7); // prettier-ignore
    },
  };
  return farm;
}
