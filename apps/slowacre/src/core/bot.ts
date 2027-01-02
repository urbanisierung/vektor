/** Plays by the real rules: walks, presses the one button, and uses the menus where they are. Proves that the road can be gone to its end. */
import {
  type BuildingId,
  CROP_IDS,
  CROPS,
  type CropId,
  DISH_IDS,
  DISHES,
  type DishId,
  type Item,
  ITEMS,
  PLACE,
  type ToolId,
} from "./goods";
import { leanOf } from "./lean";
import { PERSON_IDS, personOf } from "./people";
import { BERTHS, HEARTH, PLATES, type Spot } from "./shell";
import { Bond, type Gifts } from "./state";
import { type Thing, type ThingKind, World } from "./world";

/** `careful`: sees to everything. `careless`: some of it, on some days, all on one side, and never reads. */
export type Manner = "careful" | "careless";
type Steps = Generator<void, void, void>;

const PLANS: readonly (BuildingId | "house")[] = ["field", "moss", "house", "field", "shed", "cistern", "hives", "house", "field", "pond", "stage", "glass", "tubs", "loft", "teahouse", "field", "field"]; // prettier-ignore

export class Bot {
  private steps: Steps | null = null;
  constructor(
    readonly world: World,
    readonly manner: Manner,
  ) {}

  /** One step of the player, before the step of the world. */
  step(): void {
    const { world } = this;
    world.input.x = 0;
    world.input.z = 0;
    world.input.act = false;
    if (world.phase === "morning") {
      this.steps = null;
      world.wake();
      return;
    }
    this.steps ??= this.day();
    if (this.steps.next().done) {
      this.steps = null;
      world.sleep();
    }
  }

  private *walk(to: Spot, done: () => boolean): Steps {
    const { world } = this;
    for (let i = 0; i < 60 * 30 && !done(); i++) {
      const way = world.way(to);
      world.input.x = way.x;
      world.input.z = way.z;
      yield;
    }
  }
  private is(t: Thing): boolean {
    const { aim } = this.world;
    return aim?.kind === t.kind && aim.n === t.n;
  }
  /** Walks there and presses once. */
  private *use(t: Thing): Steps {
    const { world } = this;
    yield* this.walk(t, () => this.is(t));
    if (!this.is(t)) return;
    yield; // The hand is free again.
    world.input.act = true;
    yield;
  }
  private *visit(kind: ThingKind): Steps {
    const t = this.world.things.find((o) => o.kind === kind);
    if (t) yield* this.walk(t, () => this.is(t) || Math.hypot(t.x - this.world.me.x, t.z - this.world.me.z) < 2.6); // prettier-ignore
  }

  private *day(): Steps {
    const { world } = this;
    const { s } = world;
    const careful = this.manner === "careful";
    const lazy = !careful && s.day % 3 === 0;
    if (careful) yield* this.scratch();
    if (careful || s.day % 2 === 0) yield* this.collect();
    if (!lazy) yield* this.field();
    if (careful || s.day % 4 === 1) yield* this.people();
    if (careful) yield* this.kitchen();
    if (careful || !lazy) yield* this.trade();
    if (careful) {
      yield* this.kitchen();
      yield* this.trade();
    }
    yield* this.plan();
    if (careful) yield* this.people();
    yield* this.nape(careful);
    if (careful) yield* this.fish();
    // Seeds that were bought today still go into the ground.
    if (!lazy) yield* this.field();
  }

  private *scratch(): Steps {
    const { world } = this;
    for (let i = 0; i < 4 && world.s.itches.length > 0; i++) {
      const t = world.things.find((o) => o.kind === "itch");
      if (!t) return;
      yield* this.walk(t, () => this.is(t));
      const n = world.s.itches.length;
      for (let k = 0; k < 130 && world.s.itches.length === n; k++) {
        world.input.act = true;
        yield;
      }
      yield;
    }
  }
  private *collect(): Steps {
    const { world } = this;
    for (const kind of ["find", "store"] as const)
      for (let i = 0; i < 9; i++) {
        const t = world.things.find((o) => o.kind === kind);
        if (!t) break;
        yield* this.use(t);
        yield;
      }
  }
  private *field(): Steps {
    const { world, manner } = this;
    const { s } = world;
    for (const t of world.things.filter((o) => o.kind === "bed")) {
      for (let i = 0; i < 4; i++) {
        const bed = world.bed(t.n);
        if (!bed.crop) {
          const crop = this.sowing();
          if (!crop) break;
          s.pick = crop;
        } else if (bed.grown < CROPS[bed.crop].days) {
          if (bed.wet || (manner === "careless" && t.n % 3 === 0)) break;
          if (s.can === 0) {
            if (s.barrel === 0) break;
            const barrel = world.things.find((o) => o.kind === "barrel")!;
            yield* this.use(barrel);
          }
        }
        yield* this.walk(t, () => this.is(t));
        if (!this.is(t)) break;
        world.input.act = true;
        yield;
        for (let k = 0; k < 14; k++) yield;
      }
    }
  }
  private sowing(): CropId | null {
    const { world } = this;
    const have = CROP_IDS.filter((c) => world.s.seeds[c] > 0);
    if (this.manner === "careless") return have[0] ?? null;
    const worth = (c: CropId): number =>
      world.mood(c) === "thrives" ? 2 : world.mood(c) === "fine" ? 1 : 0;
    const asked = this.asked();
    return have.find((c) => c === asked) ?? have.toSorted((a, b) => worth(b) - worth(a))[0] ?? null;
  }
  /** The one crop that somebody waits for, as long as there is none of it in a bed. */
  private asked(): CropId | null {
    const { world } = this;
    for (const id of PERSON_IDS) {
      const want = world.scene(id)?.want;
      if (!want || want.items.some((i) => world.count(i) >= want.count)) continue;
      const crop = CROP_IDS.find((c) => want.items.includes(c) && world.s.seen.includes(c));
      const beds = world.s.plates.reduce((n, p) => n + p.beds.filter((b) => b.crop === crop).length, 0); // prettier-ignore
      if (crop && beds < 4) return crop;
    }
    return null;
  }
  private *people(): Steps {
    const { world } = this;
    for (const [n, id] of PERSON_IDS.entries()) {
      if (!world.hasNews(id)) continue;
      yield* this.walk(world.walkers[id], () => world.aim?.kind === "person" && world.aim.n === n);
      if (world.aim?.kind !== "person" || world.aim.n !== n) continue;
      const talk = world.talk(id);
      if (talk.want?.have) world.give(id);
      if (talk.ask) world.answer(id, world.s.day % 2);
      yield;
    }
  }
  /** What is not for sale: for the chest, for somebody who asked, for the kitchen. */
  private spare(item: Item): number {
    const { world } = this;
    let keep = 0;
    if (this.manner === "careful") {
      const gives = world.gives();
      const { gifts } = world;
      for (const kind of ["crop", "find", "catch"] as const)
        if (!gifts[kind] && (gives[kind] as Item[]).includes(item)) keep = 1;
      for (const id of PERSON_IDS) {
        const want = world.scene(id)?.want;
        if (want?.items.includes(item)) keep = Math.max(keep, want.count);
      }
      if (item === "honey" || item === "egg") keep = Math.max(keep, 2);
      if (item in DISHES && !Object.keys(world.s.bag).some((i) => i in DISHES && i !== item)) keep = Math.max(keep, 1); // prettier-ignore
    }
    return world.count(item) - keep;
  }
  private *trade(): Steps {
    const { world, manner } = this;
    const { s } = world;
    yield* this.visit("basket");
    if (s.market?.order) world.deliver();
    for (const item of Object.keys(s.bag) as Item[]) {
      const n = this.spare(item);
      if (n > 0) world.sell(item, n);
    }
    const beds = s.plates.reduce((n, p) => n + p.beds.length, 0);
    const seeds = CROP_IDS.reduce((n, c) => n + s.seeds[c], 0);
    const asked = manner === "careful" ? this.asked() : null;
    if (asked && s.seeds[asked] < 4) world.buySeeds(asked, 4 - s.seeds[asked]);
    const kinds = s.seen.toSorted((a, b) => this.gain(b) - this.gain(a));
    const crop = manner === "careless" ? s.seen[s.day % s.seen.length]! : kinds[0]!;
    for (let i = seeds; i < beds && s.buttons >= world.seedPrice(crop) + (i > 6 ? 20 : 0); i++)
      if (!world.buySeeds(crop)) break;
  }
  /** What a bed of it brings in a day here. */
  private gain(crop: CropId): number {
    const { world } = this;
    const { days, again, price } = CROPS[crop];
    const mood = world.mood(crop);
    const [n, k] = mood === "thrives" ? [3, 1.34] : mood === "fine" ? [2, 1] : [1, 0.7];
    const time = Math.ceil((again || days) / k);
    // It has to be ripe before she turns off.
    const rest = (world.onRoad.miles - world.s.miles) / 4;
    if (Math.ceil(days / k) > rest + 1) return -days;
    return (n * price - (again ? 2 : world.seedPrice(crop))) / time;
  }
  private *kitchen(): Steps {
    const { world } = this;
    yield* this.visit("hearth");
    const wanted = new Set<Item>();
    for (const id of PERSON_IDS) for (const i of world.scene(id)?.want?.items ?? []) wanted.add(i);
    const order = world.s.market?.order;
    if (order) wanted.add(order.item);
    const worth = (d: DishId): number => (wanted.has(d) && world.count(d) === 0 ? 1000 : 0) + ITEMS[d].price; // prettier-ignore
    for (const dish of DISH_IDS.toSorted((a, b) => worth(b) - worth(a)))
      for (let i = 0; i < 4 && world.uses(dish); i++) world.cook(dish);
    yield;
  }
  private *plan(): Steps {
    const { world, manner } = this;
    const { s } = world;
    const counts = new Map<string, number>();
    for (const what of PLANS) {
      const n = (counts.get(what) ?? 0) + 1;
      counts.set(what, n);
      if (what === "house") {
        const guest = PERSON_IDS.find((p) => s.friends[p].bond === Bond.guest);
        if (!guest) continue;
        const { buttons, boards } = world.costOf("house");
        if (!(yield* this.afford(buttons, boards))) return;
        world.house(guest, this.best(BERTHS.map((_, i) => i).filter((i) => !s.berths[i]), (i) => ({ plates: s.plates, berths: s.berths.with(i, guest) }))); // prettier-ignore
        return;
      }
      if (s.plates.filter((p) => p.kind === what).length >= n) continue;
      const free = s.plates.map((_, i) => i).filter((i) => i > HEARTH && s.plates[i]!.open && !s.plates[i]!.kind); // prettier-ignore
      if (free.length === 0) continue;
      const { buttons, boards } = world.costOf(what);
      if (!(yield* this.afford(buttons, boards))) return;
      yield* this.visit("plans");
      const plate = manner === "careless" ? free.toSorted((a, b) => PLATES[b]!.x - PLATES[a]!.x)[0]! : this.best(free, (i) => ({ berths: s.berths, plates: s.plates.with(i, { ...s.plates[i]!, kind: what }) })); // prettier-ignore
      world.build(plate, what);
      return;
    }
    const shed = world.things.find((t) => t.kind === "shed");
    if (!shed || manner === "careless") return;
    for (const tool of ["can", "boots", "broom", "line"] as ToolId[]) {
      const cost = world.toolCost(tool);
      if (!cost || s.buttons < cost.buttons + 60) continue;
      if (!(yield* this.afford(cost.buttons, cost.boards))) return;
      yield* this.walk(shed, () => this.is(shed));
      world.improve(tool);
      return;
    }
  }
  /** Buys the boards that are missing, when there is money for all of it. */
  private *afford(buttons: number, boards: number): Generator<void, boolean, void> {
    const { world } = this;
    const { s } = world;
    const need = Math.max(0, boards - s.boards);
    if (s.buttons < buttons + need * world.boardPrice + 25) return false;
    if (need > 0) {
      yield* this.visit("basket");
      if (!world.buyBoards(need)) return false;
    }
    return true;
  }
  private best(from: number[], what: (i: number) => Parameters<typeof leanOf>[0]): number {
    return from.toSorted((a, b) => Math.abs(leanOf(what(a))) - Math.abs(leanOf(what(b))))[0]!;
  }
  private *nape(careful: boolean): Steps {
    const { world } = this;
    const { s } = world;
    const { gifts } = world;
    const gives = world.gives();
    const kinds = ["crop", "find", "catch"] as (keyof Gifts)[];
    const some = kinds.some((k) => !gifts[k] && gives[k].length > 0);
    const choose = world.atFork && s.turn < 0;
    const tired = careful && s.tired > 72;
    if (choose || some || tired !== (s.pace === 0)) {
      yield* this.visit("map");
      if (choose) world.choose(careful ? this.turn() : s.day % s.forks.length);
      if (careful) world.setPace(tired ? 0 : 2);
      yield* this.visit("chest");
      for (const k of kinds) if (gives[k][0]) world.keep(k, gives[k][0]);
    }
    if (!careful) return;
    yield* this.visit("bell");
    const bell = world.things.find((t) => t.kind === "bell")!;
    if (!s.sung) yield* this.use(bell);
    if (s.thirst > 30) {
      if (s.can < world.canSize && s.barrel > 0) {
        yield* this.use(world.things.find((t) => t.kind === "barrel")!);
      }
      yield* this.use(world.things.find((t) => t.kind === "trough")!);
    }
    const treat = DISH_IDS.filter((d) => this.spare(d) > 0).toSorted((a, b) => DISHES[b].treat - DISHES[a].treat)[0]; // prettier-ignore
    if (treat && !s.treat) {
      yield* this.visit("trough");
      world.feed(treat);
    }
  }
  /** Where she has not been, and rather not dry. */
  private turn(): number {
    const { s } = this.world;
    const been = (i: number): number => s.roads.filter((r) => r.place === s.forks[i]!.place).length;
    const dry = (i: number): number => PLACE[s.forks[i]!.place].dry / 10;
    return s.forks.map((_, i) => i).toSorted((a, b) => been(a) + dry(a) - been(b) - dry(b))[0]!;
  }
  private *fish(): Steps {
    const { world } = this;
    if (world.gifts.catch || world.gives().catch.length || world.s.hour > 16) return;
    const edge = world.things.find((t) => t.kind === "edge")!;
    for (let i = 0; i < 6 && world.gives().catch.length === 0; i++) {
      yield* this.use(edge);
      yield;
      while (world.line) {
        const { phase, at, from, to } = world.line;
        world.input.act = phase === "bite" || (phase === "pull" && at > from + 0.05 && at < to - 0.05); // prettier-ignore
        yield;
        if (world.input.act) world.input.act = false;
        yield;
      }
    }
  }
}

export interface Tour {
  days: number;
  buttons: number;
  earned: number;
  homes: number;
  told: number;
  plates: number;
  built: number;
  filled: number;
  comfort: number;
  /** Hours of play, were one as quick. */
  hours: number;
  log: string[];
}
export function tour(seed: number, manner: Manner, most = 160, from?: World): Tour {
  const world = from ?? new World(seed);
  const bot = new Bot(world, manner);
  const log: string[] = [];
  let [ticks, comfort, nights] = [0, 0, 0];
  let { day } = world.s;
  const first = day;
  while (!world.s.arrived && world.s.day - first < most) {
    bot.step();
    world.step();
    ticks++;
    world.events.length = 0;
    if (world.s.day !== day) {
      day = world.s.day;
      comfort += world.s.comfort;
      nights++;
      const { s } = world;
      log.push(
        `${s.day - 1} ${world.place} ${world.leg}:${s.miles.toFixed(0)}/${world.onRoad.miles} b${s.buttons} w${s.boards} c${s.comfort.toFixed(0)} t${s.tired.toFixed(0)} d${s.thirst.toFixed(0)} trust${s.trust.toFixed(0)} open${s.plates.filter((p) => p.open).length} built${s.plates.filter((p) => p.kind).length} homes${s.berths.filter(Boolean).length} told${world.told} chest${world.filled} lean${world.lean.toFixed(1)} water${s.barrel}`,
      );
    }
  }
  const { s } = world;
  return {
    days: s.day - first,
    buttons: s.buttons,
    earned: s.earned,
    homes: s.berths.filter(Boolean).length,
    told: world.told,
    plates: s.plates.filter((p) => p.open).length,
    built: s.plates.filter((p) => p.kind).length,
    filled: world.filled,
    comfort: comfort / Math.max(1, nights),
    hours: ticks / 60 / 3600,
    log,
  };
}
export const nameOf = (id: (typeof PERSON_IDS)[number]): string => personOf(id).name;
