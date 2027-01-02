/** What one holds, in the corner of the picture. */
import { type Item, KINDS, PLACES, type Tool, FULL, B } from "../core/blocks";
import type { World } from "../core/world";
import { bar, block, Copies, G, type Kit, Model, P, prism, R } from "./kit";
import * as make from "./things";

const EARTH: Partial<Record<number, number>> = { [B.soil]: G.soil, [B.sand]: G.sand, [B.shingle]: G.shingle, [B.clay]: G.clay, [B.reef]: G.reef }; // prettier-ignore
const STONE: Partial<Record<number, number>> = { [B.palestone]: R.pale, [B.slate]: R.slate, [B.blackstone]: R.black, [B.oldtile]: R.old, [B.plank]: R.plank, [B.dike]: R.dike, [B.brick]: R.brick, [B.thatch]: R.thatch, [B.rooftile]: R.roof, [B.limewash]: R.lime }; // prettier-ignore

/** Along +z, the grip at the origin. */
function toolModel(kit: Kit, tool: Tool | "hand"): Model {
  const m = new Model(kit);
  // A leather glove around the handle: the back of the hand, four fingers, a thumb, a red cuff.
  bar(m.props, [0.012, -0.055, -0.085], [0.008, -0.035, 0.06], 0.05, P.wood, { sides: 8 });
  for (let k = 0; k < 4; k++) {
    const z = -0.052 + k * 0.034;
    bar(m.props, [0.052, -0.03 + k * 0.004, z], [0.03, 0.036, z + 0.004], 0.0175, P.wood);
    bar(m.props, [0.036, 0.03, z + 0.003], [-0.026, 0.028, z + 0.006], 0.0165, P.wood);
  }
  bar(m.props, [-0.032, -0.05, -0.03], [-0.046, 0.012, 0.03], 0.02, P.wood);
  bar(m.props, [-0.046, 0.008, 0.026], [-0.008, 0.044, 0.07], 0.018, P.wood);
  bar(m.props, [0.01, -0.052, -0.075], [0.016, -0.075, -0.15], 0.058, P.red, {
    end: 0.066,
    sides: 8,
  });
  bar(m.props, [0.015, -0.072, -0.14], [0.03, -0.12, -0.34], 0.052, P.cream, { end: 0.07, sides: 8 }); // prettier-ignore
  if (tool === "hand") return m;
  bar(m.props, [0, -0.02, -0.12], [0, 0.06, 0.46], 0.017, P.bark);
  if (tool === "spade") {
    const from = m.props.vertices;
    prism(m.props, [{ y: -0.012, r: 0.1 }, { y: 0, r: 0.115 }, { y: 0.012, r: 0.1 }], P.shell, { squash: 1.35, sides: 8 }); // prettier-ignore
    m.props.shift(from, 0, 0.075, 0.56);
  } else if (tool === "gaff") {
    bar(m.props, [0, 0.06, 0.44], [0, 0.085, 0.66], 0.014, P.iron, { end: 0.004 });
    bar(m.props, [0, 0.07, 0.5], [0, 0.0, 0.58], 0.012, P.iron);
    bar(m.props, [0, 0.0, 0.58], [0, 0.04, 0.64], 0.012, P.iron, { end: 0.003 });
  } else {
    const head = tool === "pick" ? P.shell : P.copper;
    const s = tool === "pick" ? m.rock : m.props;
    const tile = tool === "pick" ? R.slate : head;
    bar(s, [0, 0.075, 0.42], [0, 0.19, 0.39], 0.034, tile, { end: 0.006 });
    bar(s, [0, 0.075, 0.42], [0, -0.09, 0.38], 0.034, tile, { end: 0.01 });
    prism(
      m.props,
      [
        { y: 0.03, r: 0.034 },
        { y: 0.085, r: 0.034 },
      ],
      P.rope,
      { z: 0.42 },
    );
  }
  return m;
}
function itemModel(kit: Kit, item: Item): Model {
  const m = new Model(kit);
  const b = PLACES[item];
  if (b && FULL[b]) {
    if (EARTH[b] !== undefined)
      block(m.on(kit.ground), 0.13, 0, 0.12, EARTH[b]!, { scale: 3 }, 0.018);
    else block(m.rock, 0.13, 0, 0.12, STONE[b] ?? R.pale, { scale: 3 }, 0.018);
    return m;
  }
  const by: Partial<Record<Item, () => Model>> = {
    lamp: () => make.lamp(kit, true),
    sluice: () => make.sluice(kit),
    pump: () => make.pump(kit),
    windmill: () => make.windmill(kit),
    bell: () => make.bellBody(kit),
    bridge: () => make.bridge(kit),
    ladder: () => make.ladder(kit),
    bed: () => make.bed(kit),
    bench: () => make.bench(kit),
    kiln: () => make.kiln(kit),
    pole: () => make.pole(kit),
    door: () => make.door(kit, false),
    flag: () => make.flag(kit),
    fence: () => make.fence(kit),
    pot: () => make.pot(kit),
    glass: () => make.glass(kit),
    sapling: () => make.sapling(kit),
    amber: () => make.amber(kit),
    shell: () => make.shell(kit),
    timber: () => make.drift(kit),
    reed: () => make.reeds(kit, null),
    berry: () => make.bush(kit, true),
  };
  const from = by[item]?.() ?? make.bundle(kit);
  let [low, high, wide] = [Infinity, -Infinity, 0];
  for (const s of from.parts.values()) [low, high, wide] = s.size(low, high, wide);
  const size = Math.min(0.26 / Math.max(0.05, high - low), 0.13 / Math.max(0.05, wide));
  for (const s of from.parts.values()) s.shift(0, 0, -low * size, 0, 0, size);
  return from;
}

export class Hand {
  private readonly tools = new Map<Tool | "hand", Copies>();
  private readonly items = new Map<Item, Copies>();
  private swing = 1;
  private reach = 1;
  private shown: Tool | "hand" = "hand";
  private item: Item | null = null;
  private rise = 0;
  visible = true;
  constructor(
    private readonly kit: Kit,
    private readonly world: World,
  ) {
    for (const t of ["hand", "spade", "pick", "copperpick", "gaff"] as const) this.tools.set(t, new Copies(kit, toolModel(kit, t), 1, { castsShadow: false })); // prettier-ignore
  }
  strike(): void {
    this.swing = 0;
  }
  give(): void {
    this.reach = 0;
  }
  private pick(): Tool | "hand" {
    const { world } = this;
    const { tools, aim } = world;
    const best = tools.has("copperpick") ? "copperpick" : tools.has("pick") ? "pick" : null;
    if (aim.foe >= 0 || world.night > 0.8) return tools.has("gaff") ? "gaff" : (best ?? "hand");
    if (aim.cell >= 0) {
      const b = world.blocks[aim.cell]!;
      const soft = (KINDS[b]?.hard ?? 9) <= 1.05 && FULL[b];
      if (soft && tools.has("spade") && !tools.has("copperpick")) return "spade";
    }
    return best ?? (tools.has("spade") ? "spade" : "hand");
  }
  update(dt: number, time: number, moving: number): void {
    const { world, kit } = this;
    const { camera } = kit.engine;
    this.swing = Math.min(1, this.swing + dt * 3.6);
    this.reach = Math.min(1, this.reach + dt * 5);
    const wanted = this.pick();
    if (wanted !== this.shown && this.swing >= 0.95) this.shown = wanted;
    const item = world.holding && world.count(world.holding) > 0 ? world.holding : null;
    if (item !== this.item) {
      this.rise = Math.max(0, this.rise - dt * 7);
      if (this.rise === 0) this.item = item;
    } else this.rise = Math.min(1, this.rise + dt * 6);
    for (const [name, copies] of this.tools)
      if (name !== this.shown || !this.visible) copies.hide(0);
    for (const [name, copies] of this.items) if (name !== this.item || !this.visible) copies.hide(0); // prettier-ignore
    if (this.visible) {
      const { yaw, pitch } = world.input;
      const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
      const f = [-sy * cp, sp, -cy * cp] as const;
      const r = [cy, 0, -sy] as const;
      const u = [sy * sp, cp, cy * sp] as const;
      const bob = Math.sin(time * 8.2) * 0.012 * moving;
      const lift = Math.abs(Math.cos(time * 8.2)) * 0.012 * moving;
      const place = (
        copies: Copies,
        right: number,
        up: number,
        ahead: number,
        turn: number,
        tip: number,
        roll: number,
        size: number,
      ): void => {
        // prettier-ignore
        const at = camera.position;
        const px = at[0]! + f[0] * ahead + r[0] * right + u[0] * up;
        const py = at[1]! + f[1] * ahead + u[1] * up;
        const pz = at[2]! + f[2] * ahead + r[2] * right + u[2] * up;
        copies.put(0, px, py, pz, yaw + Math.PI + turn, size, size, size, -pitch + tip, roll);
      };
      const s = this.swing < 1 ? Math.sin(Math.min(1, this.swing * 1.35) * Math.PI) : 0;
      place(this.tools.get(this.shown)!, 0.25 + bob - 0.08 * s, -0.2 - lift + 0.05 * s, 0.34 + 0.08 * s, 0.24, -0.62 + 1.0 * s, 0.18 - 0.2 * s, 0.62); // prettier-ignore
      if (this.item) {
        let copies = this.items.get(this.item);
        if (!copies) this.items.set(this.item, (copies = new Copies(kit, itemModel(kit, this.item), 1, { castsShadow: false }))); // prettier-ignore
        const g = Math.sin(this.reach * Math.PI) * (this.reach < 1 ? 1 : 0);
        place(copies, -0.27 - bob, -0.3 - lift - 0.2 * (1 - this.rise), 0.5 + 0.12 * g, 0.5, 0.05 + 0.3 * g, 0, 0.62); // prettier-ignore
      }
    }
    for (const c of this.tools.values()) c.flush();
    for (const c of this.items.values()) c.flush();
  }
}
