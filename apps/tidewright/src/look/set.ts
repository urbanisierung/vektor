/** Puts everything that stands on the ground where the world says it is, and moves what moves. */
import { addLight, BEAM_FLOATS, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import { inTurn } from "@vektor/shell";
import { B, T } from "../core/blocks";
import { hash } from "../core/chance";
import { MOST_FOES } from "../core/foes";
import { COURT } from "../core/gen";
import { around, cellOf, COLUMNS, HIGH, inside, STEP, xOf, yOf, zOf } from "../core/grid"; // prettier-ignore
import type { Part, World } from "../core/world";
import { Copies, type Kit, Model } from "./kit";
import * as make from "./things";
import type { Sea } from "./sea";

/** Lamps that really light at the same time: the nearest ones. */
const LAMPS = 40;
interface Kind {
  copies: Copies[];
  /** Metres that the size may differ from one. */
  vary: number;
}
type PartLook = { on: Copies; off?: Copies };

export class Stage {
  private readonly kinds: (Kind[] | undefined)[] = [];
  /** Slot and look of each column's thing: kind * 8 + look, then the slots of its copies. */
  private readonly slots = new Map<number, { kind: Kind; slots: number[] }>();
  private readonly grass: Copies[] = [];
  private readonly grassAt = new Map<number, [Copies, number]>();
  private readonly partLooks = new Map<number, PartLook>();
  private readonly partSlots = new Map<number, { copies: Copies; slot: number; on: boolean; yaw: number }>(); // prettier-ignore
  private readonly levers: Copies;
  private readonly wings: Copies;
  private readonly bells: Copies;
  private readonly cloths: Copies[] = [];
  private readonly movers: Copies[] = [];
  private readonly all: Copies[] = [];
  private readonly lamps: number[] = [];
  private readonly fire: number;
  private readonly bigLight: number;
  private readonly flames: Copies;
  private readonly tower: Copies[] = [];
  private readonly foes: { body: Copies; limb: Copies; more: Copies | null }[] = [];
  private readonly swung = new Map<number, number>();
  private stage = -1;
  private readonly wanted = new Set<number>();

  private constructor(
    private readonly kit: Kit,
    private readonly world: World,
  ) {
    const { engine } = kit;
    this.levers = this.copies(make.pumpLever(kit), 48);
    this.wings = this.copies(make.sails(kit), 32);
    this.bells = this.copies(make.bellBody(kit), 32);
    for (let k = 0; k < 6; k++) this.cloths.push(this.copies(make.cloth(kit, k), 40));
    const tongue = new Model(kit);
    const s = tongue.on(kit.glow(0xff8a26, 16));
    for (const [r, high] of [[0.13, 0.5], [0.08, 0.34]] as const) make.flame(s, r, high); // prettier-ignore
    this.flames = this.copies(tongue, 8, false);
    const light = (range: number): number =>
      addLight(engine.lights, { kind: LightKind.point, position: [0, -90, 0], direction: [0, 1, 0], color: [0, 0, 0], range }) * LIGHT_FLOATS; // prettier-ignore
    for (let i = 0; i < LAMPS; i++) this.lamps.push(light(10));
    this.fire = light(13);
    this.bigLight = light(42);
  }
  private copies(
    model: Model,
    count: number,
    castsShadow = true,
    near = 0,
    far = Infinity,
  ): Copies {
    const c = new Copies(this.kit, model, count, { castsShadow, near, far });
    this.all.push(c);
    return c;
  }
  static async create(kit: Kit, world: World): Promise<Stage> {
    const s = await inTurn(() => new Stage(kit, world));
    await s.models();
    await s.fill();
    return s;
  }
  private async models(): Promise<void> {
    const { kit, world, kinds } = this;
    const counts = new Uint32Array(64);
    for (let c = 0; c < COLUMNS; c++) counts[world.thing[c]!]!++;
    const { phone } = kit;
    const shadow = !kit.lean;
    /** `looks` of one kind; a thing takes one of them by its column. */
    const add = async (
      kind: number,
      looks: (() => { model: Model; near?: number; far?: number }[])[],
      spare: number,
      vary = 0.2,
      shadows = true,
    ): Promise<void> => {
      // prettier-ignore
      const some = Math.ceil((counts[kind]! / looks.length) * 1.35) + spare;
      const made: Kind[] = [];
      for (const look of looks)
        made.push(await inTurn(() => ({ vary, copies: look().map(({ model, near = 0, far = Infinity }) => this.copies(model, some, shadows, near, far)) }))); // prettier-ignore
      kinds[kind] = made;
    };
    const tree = phone ? 15 : kit.lean ? 26 : 48;
    const small = phone ? 16 : kit.lean ? 26 : 42;
    const mid = phone ? 34 : 70;
    await add(T.pine, [() => [{ model: make.pine(kit, false), far: tree }, { model: make.pine(kit, true), near: tree }]], 160, 0.45); // prettier-ignore
    await add(T.oak, [() => [{ model: make.oak(kit, false), far: tree }, { model: make.oak(kit, true), near: tree }]], 160, 0.4); // prettier-ignore
    await add(T.stump, [() => [{ model: make.stump(kit), far: mid }]], 260, 0.2, shadow);
    await add(T.bush, [() => [{ model: make.bush(kit, true), far: mid }]], 90, 0.25);
    await add(T.bare, [() => [{ model: make.bush(kit, false), far: mid }]], 120, 0.25);
    await add(T.reed, [() => [{ model: make.reeds(kit, null), far: small }]], 200, 0.3, false);
    await add(T.flax, [() => [{ model: make.reeds(kit, 3), far: small }]], 200, 0.2, false);
    await add(T.flower, [0, 1, 2].map((k) => () => [{ model: make.flower(kit, k), far: small }]), 160, 0.3, false); // prettier-ignore
    await add(T.kelp, [() => [{ model: make.kelp(kit), far: small }]], 60, 0.4, false);
    await add(T.coral, [() => [{ model: make.coral(kit), far: small }]], 40, 0.4, false);
    await add(T.shell, [() => [{ model: make.shell(kit), far: small }]], 260, 0.4, false);
    await add(T.drift, [() => [{ model: make.drift(kit), far: mid }]], 180, 0.2, shadow);
    await add(T.amber, [() => [{ model: make.amber(kit), far: mid }]], 160, 0.3, false);
    await add(T.mushroom, [() => [{ model: make.mushroom(kit), far: small }]], 20, 0.4, false);
    await add(T.bottle, [() => [{ model: make.bottle(kit), far: mid }]], 4, 0);
    await add(T.bundle, [() => [{ model: make.bundle(kit), far: mid }]], 60, 0.1);
    await add(T.sapling, [() => [{ model: make.sapling(kit), far: small }]], 160, 0.2, false);
    await add(T.stones, [() => [{ model: make.stones(kit), far: mid }]], 20, 0.4, shadow);
    await add(T.tidestone, [() => [{ model: make.tidestone(kit) }]], 2, 0);
    await add(T.hearth, [() => [{ model: make.hearth(kit) }]], 1, 0);
    kinds[T.relic] = [];
    for (let i = 0; i < 6; i++) kinds[T.relic]!.push(await inTurn(() => ({ vary: 0, copies: [this.copies(make.relic(kit, i), 1)] }))); // prettier-ignore
    const part = async (
      block: number,
      on: () => Model,
      count: number,
      off?: () => Model,
    ): Promise<void> => {
      // prettier-ignore
      const look: PartLook = { on: await inTurn(() => this.copies(on(), count, true, 0, 120)) };
      if (off) look.off = await inTurn(() => this.copies(off(), count, true, 0, 120));
      this.partLooks.set(block, look);
    };
    await part(
      B.lamp,
      () => make.lamp(kit, true),
      220,
      () => make.lamp(kit, false),
    );
    await part(B.sluice, () => make.sluice(kit), 60);
    await part(B.pump, () => make.pump(kit), 48);
    await part(B.windmill, () => make.windmill(kit), 32);
    await part(B.bell, () => make.bell(kit), 32);
    await part(B.bridge, () => make.bridge(kit), 500);
    await part(B.ladder, () => make.ladder(kit), 300);
    await part(B.bed, () => make.bed(kit), 24);
    await part(B.bench, () => make.bench(kit), 24);
    await part(B.kiln, () => make.kiln(kit), 24);
    await part(B.pole, () => make.pole(kit), 40);
    await part(B.door, () => make.door(kit, false), 80);
    await part(B.opened, () => make.door(kit, true), 80);
    await part(B.flag, () => make.flag(kit), 40);
    await part(B.fence, () => make.fence(kit), 400);
    await part(B.pot, () => make.pot(kit), 160);
    await part(B.glass, () => make.glass(kit), 600);
    for (let k = 0; k < (phone ? 1 : 3); k++) this.grass.push(await inTurn(() => this.copies(make.tuft(kit), 3400, false, 0, phone ? 13 : kit.lean ? 22 : 36))); // prettier-ignore
    for (const [body, limb, limbs, more] of [
      [make.nipper, make.nipperLeg, 6, make.nipperClaw],
      [make.drifter, make.tentacle, 6, null],
      [make.siltback, null, 0, null],
    ] as const)
      this.foes.push(await inTurn(() => ({ body: this.copies(body(kit), MOST_FOES), limb: limb ? this.copies(limb(kit), MOST_FOES * limbs) : this.levers, more: more ? this.copies(more(kit), MOST_FOES * 2) : null }))); // prettier-ignore
    for (const model of await inTurn(() => [make.wheelBig(kit), make.bellBody(kit, 2.1), make.roof(kit), make.beacon(kit)])) this.tower.push(this.copies(model, 1)); // prettier-ignore
  }
  private async fill(): Promise<void> {
    for (let c = 0; c < COLUMNS; c++) {
      if (this.world.thing[c]) this.thing(c);
      else this.tuft(c);
      if (c % 3000 === 0) await inTurn(() => 0);
    }
    for (const cell of this.world.parts.keys()) this.part(cell);
    for (const [cell] of this.world.origin) this.part(cell);
  }

  /** What stands on a column has changed. */
  thing(c: number): void {
    const { world } = this;
    const had = this.slots.get(c);
    if (had) {
      for (const [i, copies] of had.kind.copies.entries()) copies.drop(had.slots[i]!);
      this.slots.delete(c);
    }
    this.tuft(c);
    const kind = world.thing[c]!;
    const looks = this.kinds[kind];
    if (!kind || !looks) return;
    const luck = hash(c, 1, 7);
    const which = kind === T.relic ? Math.max(0, world.land.ruins.indexOf(c)) : Math.floor(luck * looks.length); // prettier-ignore
    const look = looks[which]!;
    const y = yOf(world.thingAt[c]!);
    const size = 1 + (hash(c, 2, 7) - 0.45) * look.vary;
    const slots = look.copies.map((copies) => {
      const slot = copies.take();
      const off = look.vary > 0 && kind !== T.pine && kind !== T.oak ? 0.12 : 0;
      copies.put(slot, xOf(c) + (hash(c, 3, 7) - 0.5) * off, y, zOf(c) + (hash(c, 4, 7) - 0.5) * off, luck * 43, size, size * (1 + (hash(c, 5, 7) - 0.5) * look.vary * 0.4)); // prettier-ignore
      return slot;
    });
    this.slots.set(c, { kind: look, slots });
  }
  /** Loose grass on turf that nothing else stands on. */
  private tuft(c: number): void {
    const { world } = this;
    const had = this.grassAt.get(c);
    if (had) {
      had[0].drop(had[1]);
      this.grassAt.delete(c);
    }
    if (world.thing[c] || !inside(c) || hash(c, 6, 7) > (this.kit.phone ? 0.3 : 0.55)) return;
    const y = world.topOf(c);
    const on = world.blocks[cellOf(c, y - 1)];
    if ((on !== B.turf && on !== B.polder) || world.blocks[cellOf(c, y)]) return;
    const copies = this.grass[c % this.grass.length]!;
    const slot = copies.take();
    if (slot < 0) return;
    copies.put(slot, xOf(c) + (hash(c, 7, 7) - 0.5) * 0.3, yOf(y), zOf(c) + (hash(c, 8, 7) - 0.5) * 0.3, hash(c, 9, 7) * 6.28, 0.8 + hash(c, 10, 7) * 0.7); // prettier-ignore
    this.grassAt.set(c, [copies, slot]);
  }
  /** A cell is another one. */
  change(cell: number): void {
    this.part(cell);
    const c = Math.floor(cell / HIGH);
    if (!this.world.thing[c]) this.tuft(c);
  }
  private part(cell: number): void {
    const { world } = this;
    const had = this.partSlots.get(cell);
    if (had) {
      had.copies.drop(had.slot);
      this.partSlots.delete(cell);
    }
    const block = world.blocks[cell]!;
    const look = this.partLooks.get(block);
    if (!look) return;
    const p = world.parts.get(cell);
    const on = p?.on ?? true;
    const copies = block === B.lamp && !on ? look.off! : look.on;
    const slot = copies.take();
    const c = Math.floor(cell / HIGH);
    const yaw = p?.yaw ?? 0;
    copies.put(slot, xOf(c), yOf(cell % HIGH), zOf(c), this.angle(block, c, cell % HIGH, yaw));
    this.partSlots.set(cell, { copies, slot, on, yaw });
  }
  /** Parts look to whoever put them there, but a ladder leans on a wall and a door closes a gap. */
  private angle(block: number, c: number, y: number, yaw: number): number {
    const turn = -(yaw * Math.PI) / 3;
    if (block === B.ladder) {
      const by = around(c);
      for (let i = 0; i < 6; i++) {
        const k = (yaw + 3 + (i % 2 ? -Math.ceil(i / 2) : i / 2) + 12) % 6;
        const b = this.world.blocks[cellOf(c + by[k]!, y)]!;
        if (b && b < B.lamp) return -(k * Math.PI) / 3;
      }
    }
    // Models look to +z, sides are counted from +x.
    return block === B.door || block === B.opened || block === B.ladder ? turn : turn + Math.PI / 2;
  }
  /** Somebody has rung a bell. */
  ring(x: number, z: number): void {
    for (const p of this.world.parts.values()) {
      const c = Math.floor(p.cell / HIGH);
      if (p.kind === B.bell && Math.hypot(xOf(c) - x, zOf(c) - z) < 1) this.swung.set(p.cell, 1);
    }
  }
  /** The great bell. */
  tolls = 0;

  update(dt: number, time: number, sea: Sea, eye: Float32Array): void {
    const { world, kit } = this;
    const { lights, environment } = kit.engine;
    const lit: Part[] = this.near;
    lit.length = 0;
    let [levers, wings, bells, flags] = [0, 0, 0, 0];
    const wind = Math.atan2(environment.wind[0], environment.wind[1]);
    const blows = Math.hypot(environment.wind[0], environment.wind[1]);
    for (const p of world.parts.values()) {
      const c = Math.floor(p.cell / HIGH);
      const [x, y, z] = [xOf(c), yOf(p.cell % HIGH), zOf(c)];
      switch (p.kind) {
        case B.lamp: {
          const s = this.partSlots.get(p.cell);
          if (s && s.on !== p.on) this.part(p.cell);
          if (p.on) lit.push(p);
          break;
        }
        case B.pump: {
          if (levers >= 48) break;
          const goes = p.rest > 0 || p.on ? Math.sin(time * 5.5) * 0.4 : 0;
          this.levers.put(levers++, x, y + 0.8, z, -(p.yaw * Math.PI) / 3 + Math.PI / 2, 1, 1, 1, 0, goes); // prettier-ignore
          break;
        }
        case B.windmill:
          if (wings >= 32) break;
          this.wings.put(wings++, x + Math.sin(wind) * 0.56, y + 2.45, z + Math.cos(wind) * 0.56, wind, 1, 1, 1, 0, time * (0.4 + blows * 0.16) + c); // prettier-ignore
          break;
        case B.bell: {
          if (bells >= 32) break;
          const swing = this.swung.get(p.cell) ?? 0;
          if (swing > 0) this.swung.set(p.cell, swing - dt / 7);
          this.bells.put(bells++, x, y + 1.0, z, -(p.yaw * Math.PI) / 3 + Math.PI / 2, 1, 1, 1, swing > 0 ? 0.55 * swing * Math.sin((1 - swing) * 34) : 0); // prettier-ignore
          break;
        }
        case B.flag:
          if (flags >= 40) break;
          this.wave(flags++, x, y + 2.25, z, wind, blows, time + c);
          break;
        default:
      }
    }
    for (let i = levers; i < 48; i++) this.levers.hide(i);
    for (let i = wings; i < 32; i++) this.wings.hide(i);
    for (let i = bells; i < 32; i++) this.bells.hide(i);
    for (const copies of this.cloths) for (let i = flags; i < 40; i++) copies.hide(i);

    // The nearest lamps get a light.
    if (lit.length > LAMPS) lit.sort((a, b) => this.away(a, eye) - this.away(b, eye));
    const { data } = lights;
    for (let i = 0; i < LAMPS; i++) {
      const o = this.lamps[i]!;
      const p = lit[i];
      if (!p) {
        data[o + 1] = -90;
        data[o + 4] = data[o + 5] = data[o + 6] = 0;
        continue;
      }
      const c = Math.floor(p.cell / HIGH);
      const flicker = 1 + 0.06 * Math.sin(time * 9 + c) + 0.04 * Math.sin(time * 17 + c * 3);
      data[o] = xOf(c);
      data[o + 1] = yOf(p.cell % HIGH) + 0.98;
      data[o + 2] = zOf(c);
      data[o + 4] = 19 * flicker;
      data[o + 5] = 9.4 * flicker;
      data[o + 6] = 3 * flicker;
    }
    this.hearthAndTower(time, dt);
    this.creatures(time, sea);
    for (const c of this.all) c.flush();
  }
  private readonly near: Part[] = [];
  private away(p: Part, eye: Float32Array): number {
    const c = Math.floor(p.cell / HIGH);
    return (xOf(c) - eye[0]!) ** 2 + (zOf(c) - eye[2]!) ** 2;
  }
  private wave(
    i: number,
    x: number,
    y: number,
    z: number,
    wind: number,
    blows: number,
    t: number,
  ): void {
    // prettier-ignore
    let [px, py, pz] = [x, y, z];
    for (const [k, copies] of this.cloths.entries()) {
      const a = wind + (0.12 + 0.07 * k) * Math.sin(t * (2.5 + blows * 0.5) - k * 0.9);
      const sink = Math.max(0, 0.5 - blows * 0.08);
      copies.put(i, px, py, pz, a - Math.PI / 2, 1, 1, 1, 0, -sink);
      px += Math.sin(a) * 0.15 * Math.cos(sink);
      pz += Math.cos(a) * 0.15 * Math.cos(sink);
      py -= Math.sin(sink) * 0.15;
    }
  }
  private hearthAndTower(time: number, dt: number): void {
    const { world, kit } = this;
    const { tower } = world.land;
    const [x, z, y] = [xOf(tower), zOf(tower), yOf(COURT)];
    const { data } = kit.engine.lights;
    const burns = world.flameBurns;
    for (let i = 0; i < 4; i++) {
      if (!burns) {
        this.flames.hide(i);
        continue;
      }
      const s = 0.8 + 0.25 * Math.sin(time * (7 + i * 1.7) + i * 2);
      this.flames.put(i, x + 0.13 * Math.cos(i * 1.9), y + 0.18, z + 0.13 * Math.sin(i * 1.9), time * (0.7 + i * 0.3), 0.9 - i * 0.12, s * (1 - i * 0.12), 0.9 - i * 0.12, 0.1 * Math.sin(time * 5 + i)); // prettier-ignore
    }
    const flicker = 1 + 0.1 * Math.sin(time * 11) + 0.07 * Math.sin(time * 23);
    const f = this.fire;
    data[f] = x;
    data[f + 1] = burns ? y + 0.8 : -90;
    data[f + 2] = z;
    data[f + 4] = burns ? 30 * flicker : 0;
    data[f + 5] = burns ? 13 * flicker : 0;
    data[f + 6] = burns ? 3.6 * flicker : 0;
    // The wheel, the bell, the roof and the light, each from its chapter on.
    const top = y + 17 * STEP;
    const { chapter } = world;
    const [wheel, bell, roof, beacon] = this.tower as [Copies, Copies, Copies, Copies];
    if (chapter !== this.stage) {
      this.stage = chapter;
      if (chapter >= 5) roof.put(0, x, y + 20 * STEP, z);
      else roof.hide(0);
      if (chapter >= 7) beacon.put(0, x, top, z);
      else beacon.hide(0);
    }
    if (this.tolls > 0) this.tolls = Math.max(0, this.tolls - dt / 9);
    const swing = this.tolls > 0 ? 0.6 * this.tolls * Math.sin((1 - this.tolls) * 40) : 0;
    if (chapter >= 4) wheel.put(0, x + 1.05, top + 2.35, z, Math.PI / 2, 1, 1, 1, 0, swing * 1.6);
    else wheel.hide(0);
    if (chapter >= 6) bell.put(0, x, top + 2.35, z, 0, 1, 1, 1, swing);
    else bell.hide(0);
    const b = this.bigLight;
    const shines = chapter >= 7 && world.night > 0.02 ? world.night : 0;
    data[b] = x;
    data[b + 1] = shines ? top + 3.6 : -90;
    data[b + 2] = z;
    data[b + 4] = 190 * shines * flicker;
    data[b + 5] = 110 * shines * flicker;
    data[b + 6] = 40 * shines * flicker;
    // Two soft arms of light that go around once in twenty seconds.
    const { beams } = kit.engine;
    beams.count = shines > 0.05 ? 2 : 0;
    for (let i = 0; i < beams.count; i++) {
      const [o, a] = [i * BEAM_FLOATS, time * 0.31 + i * Math.PI];
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      const { data: ray } = beams;
      ray[o] = x + dx * 1.2;
      ray[o + 1] = top + 3.2;
      ray[o + 2] = z + dz * 1.2;
      ray[o + 3] = 0.65;
      ray[o + 4] = x + dx * 70;
      ray[o + 5] = top - 1;
      ray[o + 6] = z + dz * 70;
      ray[o + 7] = 1;
      ray[o + 8] = 1.5 * shines;
      ray[o + 9] = 0.96 * shines;
      ray[o + 10] = 0.42 * shines;
    }
  }
  private creatures(time: number, sea: Sea): void {
    const { all } = this.world.foes;
    for (let i = 0; i < MOST_FOES; i++) {
      const f = all[i]!;
      for (const [k, look] of this.foes.entries()) {
        const limbs = k === 2 ? 0 : 6;
        if (!f.alive || f.kind !== k) {
          look.body.hide(i);
          for (let l = 0; l < limbs; l++) look.limb.hide(i * 6 + l);
          if (look.more) for (let l = 0; l < 2; l++) look.more.hide(i * 2 + l);
          continue;
        }
        const grown = Math.min(1, f.age / 50);
        const speed = Math.hypot(f.vx, f.vz);
        const t = time * (3 + speed * 6) + i;
        // Hurt or afraid it leans back.
        const y = f.y + (k === 1 ? 0.12 * Math.sin(time * 1.7 + i) : 0.03 * Math.abs(Math.sin(t)));
        look.body.put(i, f.x, y, f.z, f.yaw, grown, grown * (k === 1 ? 1 + 0.09 * Math.sin(time * 2.6 + i) : 1), grown, 0, 0.06 * Math.sin(t)); // prettier-ignore
        const [c, s] = [Math.cos(f.yaw), Math.sin(f.yaw)];
        for (let l = 0; l < limbs; l++) {
          if (k === 0) {
            const side = l % 2 ? 1 : -1;
            const row = (Math.floor(l / 2) - 1) * 0.17;
            const [lx, lz] = [side * 0.22, row - 0.03];
            const step = Math.sin(t * 1.6 + l * 2.1);
            look.limb.put(i * 6 + l, f.x + lx * c + lz * s, y + 0.2 + 0.03 * Math.max(0, step), f.z - lx * s + lz * c, f.yaw + (side < 0 ? Math.PI : 0) + (row * 1.6 * -side) + 0.25 * step * -side, grown); // prettier-ignore
          } else {
            const a = (l * Math.PI) / 3;
            look.limb.put(i * 6 + l, f.x + Math.cos(a) * 0.2, y + 0.2, f.z + Math.sin(a) * 0.2, -a, grown, grown, grown, 0.25 * Math.sin(time * 2 + l), 0.2 + 0.2 * Math.sin(time * 1.6 + l * 1.3)); // prettier-ignore
          }
        }
        if (look.more)
          for (let l = 0; l < 2; l++) {
            const side = l ? 1 : -1;
            const lx = side * 0.24;
            const up = f.rest > 60 ? 0.6 : 0.15 + 0.1 * Math.sin(time * 3 + l);
            look.more.put(i * 2 + l, f.x + lx * c + 0.16 * s, y + 0.24, f.z - lx * s + 0.16 * c, f.yaw + side * 0.25, grown * side, grown, grown, -up); // prettier-ignore
          }
      }
    }
    void sea;
  }
  /** Lamps and fires, for sparks and insects around them. */
  get lights(): readonly Part[] {
    return this.near;
  }
}
