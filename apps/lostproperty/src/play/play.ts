/**
 * The game as one plays it: what the hand is over, what a click means, who is being talked to. The rules go ahead and are saved at once; the
 * picture follows, line by line (`director.ts`).
 */
import { type Action, apply, copy as copyState, fill, Game, type State } from "../core/rules";
import type { Beat } from "../core/parse";
import { pick, thought } from "../core/marbles";
import { type SceneId, STORY } from "../core/story";
import type { Gesture } from "../look/figures";
import type { Vec, World } from "../scene";
import { Director, reading } from "./director";
import type { Choice, Hud, Spot } from "./hud";
import type { Sound } from "./sound";

/** What has been done so far: the lesson looks at it. */
export interface Counts {
  walked: number;
  look: number;
  usual: number;
  topic: number;
  bye: number;
  with: number;
  hint: number;
  reveal: number;
  ring: number;
}
export const noCounts = (): Counts => ({ walked: 0, look: 0, usual: 0, topic: 0, bye: 0, with: 0, hint: 0, reveal: 0, ring: 0 }); // prettier-ignore
export interface Told {
  /** The rules have changed: time to save. */
  changed(state: State): void;
  /** Everybody has said everything, in the picture called Tomorrow. */
  ended(): void;
  /** 0 slow to 3 only on a click. */
  speed(): number;
  journal(): void;
  menu(): void;
}
export type Command = "do" | "ring" | "bag" | "back" | "next" | "prev" | "hint" | "journal";
/** So many pictures later. A page in the background draws none and does not wait for them. */
export const drawn = (n: number): Promise<void> =>
  new Promise((go) => {
    const late = setTimeout(go, 600);
    const next = (left: number): void => {
      if (left > 0) requestAnimationFrame(() => next(left - 1));
      else {
        clearTimeout(late);
        go();
      }
    };
    next(n);
  });
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** "Give the bun to Mr Halt". Exported for its test. */
export function phrase(game: Game, verb: Action["verb"], id: string, item = ""): string {
  const { name, sort } = game.entry(id);
  if (item) return sort === "person" ? `Give ${game.entry(item).name} to ${name}` : `${cap(game.entry(item).name)} and ${name}`; // prettier-ignore
  if (sort === "exit") return cap(name);
  if (verb === "talk") return `Talk to ${name}`;
  if (verb === "take") return `Take ${name}`;
  return verb === "use" ? `Use ${name}` : cap(name);
}
const NONE = [
  "On second thought, I can't think of anything either. Let's just look about.",
  "Nothing occurs to me. That's rare. Enjoy it.",
];
const AFTER = [
  "On second thought, it's all done. There may be a marble or two lying about still.",
  "You could see who's at the counter today. Somebody always is.",
];
const TITLES: Readonly<Record<string, readonly [string, string]>> = {
  act2: ["Act two", "In Town"],
  act3: ["Act three", "The Grand Hotel Meanwhile"],
  act4: ["Act four", "Nowhere on the Timetable"],
  act5: ["Act five", "One Minute to Twelve"],
};

export class Play {
  /** The rules. */
  real = new Game(STORY);
  /** What the picture knows of them. */
  readonly shown = new Game(STORY);
  readonly director: Director;
  /** The item in the hand. */
  held = "";
  talker = "";
  counts = noCounts();
  /** What a click would mean now. */
  cursor = "";
  playing = false;
  private pending: Action | null = null;
  private marble = -1;
  /** The mouse in pixels, or nowhere. */
  private mouse: { x: number; y: number } | null = null;
  private revealing = false;
  private keyed = false;
  private ids: string[] = [];
  private readonly spots: Spot[] = [];
  private since = 0;
  private turned = false;
  private readonly asked = new Map<string, number>();
  private advice = "";
  private readonly at: Vec = [0, 0, 0];

  constructor(
    readonly world: World,
    readonly hud: Hud,
    readonly sound: Sound,
    readonly told: Told,
  ) {
    world.game = this.shown;
    world.steps = () => sound.play("step");
    this.director = new Director({
      say: (who, text) => this.say(who, text),
      quiet: () => {
        hud.quiet();
        sound.hush();
        world.speaking = "";
      },
      act: (op, args) => this.act(op, args),
      done: () => this.done(),
      seconds: (text) => reading(text, told.speed()),
    });
  }
  get busy(): boolean {
    return this.director.active || this.turned;
  }
  /** Goes on with a game, or begins it. */
  async begin(state: State): Promise<void> {
    this.leave();
    this.real.state = state;
    this.shown.state = copyState(state);
    this.asked.clear();
    // Whoever was asked something when the page was closed is asked again.
    state.node = "";
    await this.turn(state.at, state.came);
    this.playing = true;
    if (state.at === "tomorrow" && state.facts.has("tomorrow.home")) this.told.ended();
    else if (!state.facts.has("begun") || state.at === "tomorrow") this.run(this.arrive([], true));
    else this.done();
  }
  /** Nothing is played any more. */
  leave(): void {
    this.playing = false;
    this.director.drop();
    this.forget();
    this.hud.ask("", null);
    this.hud.name(null);
    this.hud.marks(null);
    this.talker = "";
    this.revealing = false;
  }
  private forget(): void {
    this.pending = null;
    this.marble = -1;
    this.held = "";
    this.hud.ring(0, 0, "", null);
    this.hud.second(null, []);
  }
  /** The picture of another scene, behind a sheet of paper. */
  private async turn(scene: string, from: string): Promise<void> {
    const { world, hud, sound } = this;
    this.turned = true;
    hud.name(null);
    hud.marks(null);
    await hud.page(true);
    await world.enter(scene as SceneId, from);
    sound.place(scene as SceneId, scene === "office" && this.shown.state.facts.has("boiler"));
    hud.scene(cap(STORY.scenes.get(scene)!.name));
    this.refresh();
    await drawn(3);
    await hud.page(false);
    this.turned = false;
  }
  private say(who: string, line: string): void {
    const { world, hud, sound, shown } = this;
    const text = fill(line, shown.state);
    this.since = 0;
    hud.say(who, who && who !== "me" ? cap(shown.entry(who).name) : "", text);
    world.speaking = who;
    this.follow();
    sound.play("line");
    if (who) sound.babble(who, text.split(/\s+/).length);
  }
  /** Words stay above whoever says them. */
  private follow(): void {
    const { world, at } = this;
    if (!world.speaking) return;
    at[0] = at[1] = at[2] = 0;
    const there = world.anchor(world.speaking, at, true) > 0 && world.project(at);
    this.hud.place(there ? at : null);
  }
  private act(op: string, args: readonly string[]): number | Promise<void> {
    const { world, hud, sound, shown } = this;
    const [a = "", b = ""] = args;
    if (op === "go") {
      const from = shown.state.at;
      apply({ kind: "do", op, args }, shown.state);
      sound.play("page");
      return this.turn(a, from);
    }
    const had = shown.state.bag.includes(a);
    const noted = shown.state.notes.includes(a);
    apply({ kind: "do", op, args }, shown.state);
    switch (op) {
      case "get":
        if (had) return 0;
        sound.play("get");
        hud.toast(a, cap(STORY.all.get(a)!.name));
        this.bag();
        return 0.35;
      case "lose":
        if (!had) return 0;
        sound.play("lose");
        this.bag();
        return 0.15;
      case "note":
        if (noted) return 0;
        sound.play("note");
        hud.toast("journal", STORY.notes.get(a)!.name);
        this.corner();
        return 0;
      case "set":
        this.refresh();
        if (a === "second") this.corner();
        if (a === "boiler") sound.place(world.scene, true);
        return 0;
      case "sound":
        sound.play(a);
        return 0;
      case "fx":
        world.fx(a);
        return 0;
      case "anim":
        world.gesture(a, b as Gesture);
        return 0;
      case "shake":
        world.shake();
        return 0;
      case "wait":
        return Number(a) || 0.5;
      case "card": {
        const [small, large] = TITLES[a] ?? ["", ""];
        sound.play("card");
        return hud.card(small, large);
      }
    }
    return 0;
  }
  private refresh(): void {
    this.ids = this.shown.things();
  }
  private corner(): void {
    const { facts, notes } = this.shown.state;
    this.hud.corner(facts.has("second"), notes.length > 0);
  }
  private bag(): void {
    const items = this.shown.state.bag.map((id) => ({ id, name: cap(STORY.all.get(id)!.name) }));
    this.hud.bag(items, this.held, !this.busy);
  }
  private done(): void {
    this.shown.state = copyState(this.real.state);
    this.refresh();
    this.bag();
    this.corner();
    if (!this.playing) return;
    const { facts, at } = this.real.state;
    if (at === "tomorrow" && facts.has("tomorrow.home")) {
      this.told.ended();
      return;
    }
    if (this.talker) this.ask();
    else {
      this.world.partner = "";
      this.world.close = 0;
    }
  }
  private ask(): void {
    const { real, hud, talker, world } = this;
    const topics = real.here(talker) || talker === "pane" ? real.topics(talker) : [];
    if (topics.length === 0) {
      real.state.node = "";
      this.endTalk();
      return;
    }
    world.close = 1;
    world.partner = talker;
    const list: Choice[] = topics.map(({ block, old }) => ({
      text: block.label,
      old,
      run: () => {
        this.counts.topic++;
        this.perform({ verb: "topic", target: talker, item: block.what });
      },
    }));
    if (real.state.node === "") list.push({ text: "Good day to you.", bye: true, run: () => this.goodbye() }); // prettier-ignore
    hud.ask(cap(real.entry(talker).name), list);
    if (this.keyed) this.focus(".talk button");
  }
  focus(selector: string): void {
    this.hud.element.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }
  private endTalk(): void {
    this.talker = "";
    this.world.partner = "";
    this.world.close = 0;
    this.hud.ask("", null);
    (document.activeElement as HTMLElement | null)?.blur();
  }
  private goodbye(): void {
    const { talker } = this;
    if (!talker || this.real.state.node !== "") return;
    this.counts.bye++;
    this.endTalk();
    this.run(this.real.bye(talker));
  }
  /** Goes there and does it. */
  intend(action: Action): void {
    const { world, sound } = this;
    if (this.busy || !this.playing) return;
    if (this.talker) this.endTalk();
    this.hud.ring(0, 0, "", null);
    this.hud.second(null, []);
    this.marble = -1;
    this.pending = null;
    sound.play("button");
    const { sort } = this.real.entry(action.target);
    if (sort === "item" || action.target === "me" || action.target === "second") {
      this.perform(action);
      return;
    }
    const to = world.reach(action.target);
    // One looks from where one stands.
    if (!to || action.verb === "look") {
      if (to) world.facing = to.face;
      world.way = [];
      this.perform(action);
    } else if (world.walk(to.x, to.z, to.face)) this.pending = action;
    else this.perform(action);
  }
  private perform(action: Action): void {
    const { real, world, counts } = this;
    const { verb, target } = action;
    if (verb === "look") counts.look++;
    if (verb === "with") counts.with++;
    counts.usual++;
    this.held = "";
    this.hud.ask("", null);
    const person = real.entry(target).sort === "person" && target !== "me" && target !== "second";
    if (person) {
      world.partner = target;
      if (verb === "talk") this.talker = target;
    }
    if (verb === "take" || verb === "with")
      world.gesture("me", verb === "with" && person ? "give" : "reach"); // prettier-ignore
    else if (verb === "use" && real.entry(target).sort === "thing") world.gesture("me", "reach");
    this.run(this.arrive(real.act(action)));
  }
  /** A new scene may have something to say, too. */
  private arrive(beats: Beat[], first = false): Beat[] {
    const all = [...beats];
    let more = beats;
    for (let i = 0; i < 6; i++) {
      if (!first && !more.some((b) => b.kind === "do" && b.op === "go")) break;
      first = false;
      this.talker = "";
      more = this.real.enter();
      all.push(...more);
    }
    return all;
  }
  private run(beats: readonly Beat[]): void {
    this.told.changed(this.real.state);
    this.bag();
    if (beats.length > 0) this.director.play(beats);
    else this.done();
  }
  /** After the end: back to the office, where somebody has rung the bell. */
  home(): void {
    this.playing = true;
    const go: Beat = { kind: "do", op: "go", args: ["office"] };
    apply(go, this.real.state);
    this.run(this.arrive([go]));
  }

  // ---- hands ----
  /** What lies under a point, in pixels. The nearest to its middle, measured by its own size. */
  under(x: number, y: number): string {
    let best = "";
    let least = 1;
    for (const s of this.spots) {
      const person = this.real.story.all.get(s.id)?.sort === "person";
      const d = Math.hypot((x - s.x) / (person ? 0.55 : 1), y - s.y) / s.r + s.r * 0.0006;
      if (d < least) [best, least] = [s.id, d];
    }
    return best;
  }
  spot(id: string): Spot | undefined {
    return this.spots.find((s) => s.id === id);
  }
  /** Where everything is on the screen now. */
  private see(): void {
    const { world, at, spots } = this;
    const { clientWidth: wide, clientHeight: high } = document.getElementById("view")!;
    let n = 0;
    const put = (id: string, r: number): void => {
      if (r <= 0 || !world.project(at)) return;
      const s = (spots[n] ??= { id: "", x: 0, y: 0, r: 0 });
      n++;
      s.id = id;
      s.r = Math.max(this.keyed ? 20 : 24, r * at[2] * high);
      // A door at the edge of the picture can still be reached.
      s.x = Math.max(26, Math.min(wide - 26, at[0] * wide));
      s.y = Math.max(26, Math.min(high - 26, at[1] * high));
    };
    for (const id of this.ids) put(id, world.anchor(id, at));
    put("me", world.anchor("me", at));
    if (this.shown.state.facts.has("second")) put("second", world.anchor("second", at) * 0.8);
    for (const m of world.lost()) {
      [at[0], at[1], at[2]] = m.at;
      put(`m.${m.n}`, 0.07);
    }
    spots.length = n;
  }
  /** The mouse goes over the picture; null: it has left. */
  hover(x: number | null, y = 0): void {
    this.mouse = x === null ? null : { x, y };
    if (x !== null) this.keyed = false;
  }
  skip(): void {
    if (this.since > 0.22) this.director.skip();
  }
  tap(x: number, y: number, twice: boolean): void {
    if (!this.playing) return;
    this.keyed = false;
    if (twice && (this.pending || this.marble >= 0 || this.world.way.length > 0)) {
      this.world.hurry = true;
      return;
    }
    if (this.director.active) {
      this.skip();
      return;
    }
    if (this.turned) return;
    if (this.hud.ringOpen) {
      this.hud.ring(0, 0, "", null);
      return;
    }
    this.see();
    const id = this.under(x, y);
    // A tap on nothing says goodbye; one on something does not go through a talk by accident.
    if (this.talker) {
      if (id !== this.talker) this.goodbye();
      return;
    }
    if (id && id !== "me") {
      this.choose(id);
      return;
    }
    if (id === "me" && this.held) {
      this.choose("me");
      return;
    }
    this.held = "";
    this.bag();
    this.hud.second(null, []);
    const { clientWidth, clientHeight } = document.getElementById("view")!;
    const floor = this.world.ground(x / clientWidth, y / clientHeight);
    if (!floor) return;
    this.pending = null;
    this.marble = -1;
    this.world.hurry = false;
    const [tx, tz] = this.world.floor.nearest(floor[0], floor[1]);
    if (this.world.walk(tx, tz)) this.counts.walked += 1.5;
  }
  /** The sensible thing with what is there. */
  private choose(id: string): void {
    this.world.hurry = false;
    if (id.startsWith("m.")) {
      this.fetch(Number(id.slice(2)));
      return;
    }
    if (this.held) this.intend({ verb: "with", target: id, item: this.held });
    else this.intend({ verb: id === "me" || id === "second" ? "look" : this.real.usual(id), target: id, item: "" }); // prettier-ignore
  }
  private fetch(n: number): void {
    const { world } = this;
    for (const m of world.lost()) {
      if (m.n !== n) continue;
      this.pending = null;
      this.marble = n;
      const [x, z] = world.floor.nearest(m.at[0], m.at[2]);
      if (!world.walk(x, z, [m.at[0], m.at[2]])) this.pickUp();
    }
  }
  private pickUp(): void {
    const n = this.marble;
    this.marble = -1;
    if (!pick(this.real.state, n)) return;
    this.world.gesture("me", "bend");
    this.sound.play("marble");
    this.shown.state = copyState(this.real.state);
    this.run([{ kind: "say", who: "me", text: thought(this.real.state.marbles.size) }]);
  }
  /** All that can be done with one thing. */
  ring(id: string): void {
    if (this.busy || !this.playing || !id || id.startsWith("m.")) return;
    if (this.talker) return;
    this.see();
    const s = this.spot(id);
    if (!s) return;
    this.counts.ring++;
    const { sort, name } = this.real.entry(id);
    const go = (verb: Action["verb"]) => (): void => this.intend({ verb, target: id, item: "" });
    const slices = [{ icon: "look", text: "Look", run: go("look") }];
    if (sort === "person" && id !== "me" && id !== "second")
      slices.push({ icon: "talk", text: "Talk", run: go("talk") }); // prettier-ignore
    else if (sort === "exit") slices.push({ icon: "go", text: "Go", run: go("use") });
    else slices.push({ icon: "use", text: "Use", run: go("use") });
    slices.push({ icon: "take", text: "Take", run: go("take") });
    if (this.real.state.bag.length > 0)
      slices.push({ icon: "give", text: sort === "person" ? "Give" : "Try with", run: () => this.offer(id) }); // prettier-ignore
    this.hud.ring(s.x, s.y, cap(name), slices);
    this.sound.play("button");
    if (this.keyed) this.focus(".ring button");
  }
  /** Which of the things one carries? */
  private offer(id: string): void {
    const s = this.spot(id);
    if (!s) return;
    const list = this.real.state.bag.map((item) => ({ text: cap(this.real.entry(item).name), run: () => this.intend({ verb: "with", target: id, item }) })); // prettier-ignore
    list.push({ text: "Nothing, after all.", run: () => this.hud.ask("", null) });
    this.hud.ring(0, 0, "", null);
    this.hud.ask(`${this.real.entry(id).sort === "person" ? "Give" : "Try with"} ${this.real.entry(id).name}`, list.map((c, i) => ({ ...c, bye: i === list.length - 1 }))); // prettier-ignore
    if (this.keyed) this.focus(".talk button");
  }
  ringAt(x: number, y: number): void {
    this.see();
    this.ring(this.under(x, y));
  }
  item(id: string): void {
    if (this.busy) {
      this.skip();
      return;
    }
    this.sound.play("button");
    this.hud.ring(0, 0, "", null);
    if (this.held && this.held !== id) this.intend({ verb: "with", target: id, item: this.held });
    else {
      this.held = this.held === id ? "" : id;
      this.bag();
      if (this.held && this.keyed) {
        (document.activeElement as HTMLElement | null)?.blur();
        this.cycle(0);
      }
    }
  }
  withItem(verb: "look" | "use", id: string): void {
    this.intend({ verb, target: id, item: "" });
  }
  reveal(on: boolean): void {
    if (on && !this.revealing) this.counts.reveal++;
    this.revealing = on;
  }
  /** From one thing to the next, from left to right. */
  private cycle(by: number): void {
    this.keyed = true;
    this.see();
    const row = this.spots.filter((s) => (s.id !== "me" || this.held !== "") && this.known(s.id)).toSorted((a, b) => a.x - b.x || a.y - b.y); // prettier-ignore
    if (row.length === 0) return;
    const at = row.findIndex((s) => s.id === this.cursor);
    if (by === 0) this.nearest();
    else this.cursor = row[at < 0 ? 0 : (at + by + row.length) % row.length]!.id;
    this.sound.play("line");
  }
  /** Marbles hide until they are seen, and are shown to those who are looking for them now. */
  private known(id: string): boolean {
    return !id.startsWith("m.") || this.shown.state.facts.has("finished");
  }
  private nearest(): void {
    const { world, at } = this;
    const { x, z, yaw } = world.me.pose;
    let least = 3.2;
    this.cursor = "";
    for (const s of this.spots) {
      if (s.id === "me" || s.id === "second") continue;
      if (s.id.startsWith("m.")) {
        for (const m of world.lost()) if (`m.${m.n}` === s.id) [at[0], at[1], at[2]] = m.at;
      } else world.anchor(s.id, at);
      const [dx, dz] = [at[0] - x, at[2] - z];
      const d = Math.hypot(dx, dz);
      const ahead = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / Math.max(0.01, d);
      const cost = d * (1.5 - 0.5 * ahead);
      if (cost < least) [this.cursor, least] = [s.id, cost];
    }
  }
  command(c: Command): void {
    if (!this.playing) return;
    if (c === "journal") {
      this.told.journal();
      return;
    }
    if (c === "back") {
      this.back();
      return;
    }
    this.keyed = true;
    if (this.director.active) {
      if (c === "do") this.skip();
      return;
    }
    if (this.turned) return;
    if (c === "hint") this.think();
    else if (this.talker || this.hud.asking || this.hud.ringOpen) return;
    else if (c === "next" || c === "prev") this.cycle(c === "next" ? 1 : -1);
    else if (c === "do" && this.cursor) this.choose(this.cursor);
    else if (c === "ring" && this.cursor) this.ring(this.cursor);
    else if (c === "bag" && this.real.state.bag.length > 0) this.focus(".bag .item");
  }
  private back(): void {
    const { hud } = this;
    if (hud.ringOpen) hud.ring(0, 0, "", null);
    else if (this.talker) {
      if (!this.busy) this.goodbye();
    } else if (hud.asking) hud.ask("", null);
    else if (this.advice) this.quit();
    else if (hud.element.contains(document.activeElement))
      (document.activeElement as HTMLElement).blur(); // prettier-ignore
    else if (this.held) {
      this.held = "";
      this.bag();
    } else this.told.menu();
  }

  // ---- the Second Thought ----
  private quit(): void {
    this.advice = "";
    this.hud.second(null, []);
    (document.activeElement as HTMLElement | null)?.blur();
  }
  think(other = false): void {
    const { real, asked, hud, sound } = this;
    if (this.busy || !this.playing || !real.state.facts.has("second")) return;
    if (this.talker) this.goodbye();
    if (this.busy) return;
    this.counts.hint++;
    sound.play("hint");
    sound.babble("second", 6);
    const steps = real.steps();
    const hints = real.hints(steps);
    if (hints.length === 0) {
      const lines = real.state.facts.has("finished") ? AFTER : NONE;
      this.advice = "none";
      hud.second(lines[this.counts.hint % lines.length]!, [{ text: "Never mind", bye: true, run: () => this.quit() }]); // prettier-ignore
      if (this.keyed) this.focus(".second button");
      return;
    }
    // Goes on with what one was told about; else with what is nearest.
    let i = hints.findIndex((h) => h.id === this.last);
    if (other) i = (i + 1) % hints.length;
    else if (i < 0) {
      const here = new Set(steps.filter((s) => s.scene === real.state.at).map((s) => s.act.target));
      i = Math.max(0, hints.findIndex((h) => here.has(h.words[1]!))); // prettier-ignore
    }
    const hint = hints[i]!;
    // Asked again while it is still there, it says more.
    const again = !other && this.advice === hint.id ? 1 : 0;
    this.last = this.advice = hint.id;
    const n = Math.min(hint.takes.length - 1, (asked.get(hint.id) ?? 0) + again);
    const tell = (k: number): void => {
      asked.set(hint.id, k);
      const beat = hint.takes[k]![0]!;
      const more: Choice[] = [];
      if (k + 1 < hint.takes.length)
        more.push({ text: k === 0 ? "Go on" : "Just tell me", run: () => {
          sound.babble("second", 6);
          tell(k + 1);
        } }); // prettier-ignore
      if (hints.length > 1) more.push({ text: "Something else", run: () => this.think(true) });
      more.push({ text: "Thanks", bye: true, run: () => this.quit() });
      hud.second(beat.kind === "say" ? beat.text : "", more);
      if (this.keyed) this.focus(".second button");
    };
    tell(n);
  }
  private last = "";

  /** `x`, `y`: which way the clerk is steered. */
  update(dt: number, x: number, y: number): void {
    const { world, hud } = this;
    this.since += dt;
    if (!this.playing || world.loading) return;
    this.director.update(dt);
    if (world.loading || !this.playing) return;
    this.follow();
    const free = !this.busy && !this.talker && !hud.ringOpen && !hud.asking;
    if (free && (x !== 0 || y !== 0)) {
      this.keyed = true;
      this.pending = null;
      this.marble = -1;
      if (world.steer(x, y, dt)) this.counts.walked += dt * 2.7;
      this.see();
      this.nearest();
    } else this.see();
    if (free && world.way.length === 0) {
      if (this.pending) {
        const action = this.pending;
        this.pending = null;
        this.perform(action);
      } else if (this.marble >= 0) this.pickUp();
    }
    if (free && !this.keyed) this.cursor = this.mouse ? this.under(this.mouse.x, this.mouse.y) : "";
    const s = free && this.cursor ? this.spot(this.cursor) : undefined;
    const say = s && (this.pending === null || this.mouse) && (s.id !== "me" || this.held) ? s : undefined; // prettier-ignore
    if (say) hud.name(this.words(say.id), say.x, say.y, Math.min(say.r, 70), this.keyed);
    else hud.name(null);
    document.getElementById("view")!.style.cursor = say && !this.keyed ? "pointer" : "";
    if (this.revealing && free)
      hud.marks(this.spots.filter((q) => q.id !== "me" && q.id !== "second" && this.known(q.id)), (id) => (id.startsWith("m.") ? "marble" : this.real.entry(id).sort), (id) => (id.startsWith("m.") ? "a marble" : this.real.entry(id).name)); // prettier-ignore
    else hud.marks(null);
    hud.element.classList.toggle("talking", this.busy);
  }
  private words(id: string): string {
    if (id.startsWith("m.")) return "A marble";
    if (this.held) return phrase(this.real, "with", id, this.held);
    return phrase(this.real, id === "second" ? "look" : this.real.usual(id), id);
  }
}
