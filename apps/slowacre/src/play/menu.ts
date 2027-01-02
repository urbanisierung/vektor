/** All pages over the game: the beginning, the letter, talks, trade, the hearth, plans, the map, the chest, the book, the end of the road. */
import { isPhone, learned } from "@vektor/shell";
import { BUILDINGS, type BuildingId, CATCHES, CROP_IDS, CROPS, DISH_IDS, DISHES, FINDS, HOUSE, type Item, ITEMS, PLACE, STORES, TOOL_IDS, TOOLS } from "../core/goods"; // prettier-ignore
import type { Kept } from "../core/keep";
import { ALMANAC, FINALE, LETTERS } from "../core/letters";
import { leanOf } from "../core/lean";
import { PERSON_IDS, type PersonId, personOf } from "../core/people";
import { PLATES } from "../core/shell";
import { Bond, type Gifts, type Road } from "../core/state";
import { LEGS, STOPS } from "../core/tuning";
import { TRAITS, VILLAGES } from "../core/villages";
import type { What, World } from "../core/world";
import { el } from "./dom";
import { balance, icon, sign } from "./icons";
import { GAME } from "./learn";
import { drawShell } from "./plan";
import { type Card, MOST } from "./postcards";
import { count, days, feels, leanWords, number, upper, where } from "./words";

export interface Menu {
  readonly open: boolean;
  /** Escape does not close this one. */
  readonly stays: boolean;
  home(): void;
  pause(): void;
  letter(): void;
  /** Whatever the hand has reached: the id of an "open" event. */
  reach(id: string, n: number): void;
  book(): void;
  finale(): void;
  /** A new postcard: what is to be done with it. */
  card(card: HTMLCanvasElement, title: string): void;
  close(): void;
  /** One step on, as the act key does in a talk. */
  next(): void;
}
export interface Acts {
  world(): World;
  /** Is there a farm that can go on? */
  farm(): boolean;
  go(): void;
  begin(): void;
  resume(): void;
  leave(): void;
  learn(): void;
  keys(): void;
  sleep(): void;
  wake(): void;
  round(): void;
  changed(): boolean;
  sound(what: "button" | "page" | What | PersonId): void;
  /** The camera looks at somebody, or goes back. */
  watch(who: PersonId | "hob" | null): void;
  cards(): Card[];
  keepCards(cards: Card[]): boolean;
  save(card: HTMLCanvasElement | string, title: string): void;
  camera(): void;
}
type Node_ = Node | string | false | null | undefined;
const row = (...nodes: Node_[]): HTMLElement => el("div", { cls: "row" }, ...nodes);
const para = (text: string, cls = ""): HTMLElement => el("p", { cls }, text);
const price = (n: number, boards = 0): HTMLElement => el("span", { cls: "price" }, String(n), sign("button"), boards > 0 && String(boards), boards > 0 && sign("board")); // prettier-ignore

const tilt = (lean: number): SVGSVGElement => {
  const it = balance();
  it.querySelector<SVGGElement>(".tilt")!.style.transform = `rotate(${Math.max(-16, Math.min(16, -lean * 4.5))}deg)`; // prettier-ignore
  return it;
};

export function createMenu(root: HTMLElement, kept: Kept, acts: Acts): Menu {
  const page = el("div", { cls: "page" });
  const all = el("div", { cls: "menu", hidden: true }, page);
  root.append(all);
  let kind = "";
  let onward: (() => void) | null = null;
  /** Where "Back" goes. */
  let from = (): void => menu.home();

  const button = (text: string, run: () => void, cls = "", off = false): HTMLButtonElement =>
    el("button", { type: "button", cls: `btn ${cls}`.trim(), disabled: off, onclick() { acts.sound("button"); run(); } }, text); // prettier-ignore
  const show = (name: string, ...nodes: Node_[]): void => {
    const same = kind === name && !all.hidden;
    const at = same ? page.scrollTop : 0;
    // Whoever sells one by the keyboard wants to sell the next one, too.
    const pressed = same ? [...page.querySelectorAll("button")].indexOf(document.activeElement as HTMLButtonElement) : -1; // prettier-ignore
    kind = name;
    onward = null;
    page.replaceChildren(...nodes.filter((n): n is Node | string => Boolean(n)));
    all.className = `menu ${name}`;
    all.hidden = false;
    page.scrollTop = at;
    if (pressed >= 0) {
      const now = [...page.querySelectorAll("button")];
      const next = now.slice(pressed).find((b) => !b.disabled) ?? now.findLast((b) => !b.disabled);
      next?.focus({ preventScroll: true });
    }
    if (!isPhone() && !same) page.querySelector<HTMLElement>(".main")?.focus({ preventScroll: true }); // prettier-ignore
  };
  const done = (text = "Back to work"): HTMLButtonElement => button(text, () => acts.go(), "main");
  const purse = (): HTMLElement => {
    const { s } = acts.world();
    return el("div", { cls: "purse" }, sign("button"), el("b", {}, String(s.buttons)), sign("board"), el("b", {}, String(s.boards))); // prettier-ignore
  };
  const head = (title: string, says?: string): HTMLElement => el("header", {}, el("div", {}, el("h2", {}, title), Boolean(says) && para(says!, "says")), purse()); // prettier-ignore

  // ---- a talk, line by line ----
  /** Shows lines one after the other, then what one can answer. */
  const speak = (
    who: { name: string; craft: string; id: PersonId | null },
    lines: readonly string[],
    end: () => Node_[],
  ): void => {
    // prettier-ignore
    let i = 0;
    const step = (): void => {
      const last = i >= lines.length - 1;
      const text = lines[i] ?? "";
      const options = last ? end() : [];
      show(
        "talk",
        el("div", { cls: "who" }, el("b", {}, who.name), el("span", {}, who.craft)),
        para(text, "line"),
        row(...(options.length ? options : [button(last ? "Goodbye" : "Go on", () => (last ? acts.go() : (i++, step())), "main")])), // prettier-ignore
      );
      if (!last)
        onward = () => { i++; step(); }; // prettier-ignore
      else if (!options.length) onward = () => acts.go();
      if (who.id) acts.sound(who.id);
    };
    step();
  };
  const talk = (id: PersonId): void => {
    const world = acts.world();
    const { name, craft, home, gift } = personOf(id);
    const who = { name, craft, id };
    acts.watch(id);
    const { lines, want, ask, house } = world.talk(id);
    speak(who, lines, () => {
      if (want)
        return want.have
          ? [button(`Give ${count(want.have, want.count)}`, () => speak(who, world.give(id) ?? [], () => []), "main"), button("Later", () => acts.go())] // prettier-ignore
          : [el("span", { cls: "wants" }, icon(want.items[0]!), `Wants ${want.say}`), button("I'll see", () => acts.go(), "main")]; // prettier-ignore
      if (ask) return ask.map(([answer], n) => button(answer, () => speak(who, [world.answer(id, n) ?? ""], () => []), "answer")); // prettier-ignore
      if (house) {
        const cost = world.costOf("house");
        const poor = world.s.buttons < cost.buttons || world.s.boards < cost.boards;
        return [
          button("Build a house here", () => berth(id, home, gift), "main", poor),
          price(cost.buttons, cost.boards),
          button(poor ? "I'm saving up for it" : "Not yet", () => acts.go()),
        ];
      }
      return [];
    });
  };
  const berth = (id: PersonId, home: readonly string[], gift: string): void => {
    const world = acts.world();
    let chosen = world.s.berths.findIndex((b) => b === null);
    const draw = (): void => {
      const berths = world.s.berths.map((b, i) => (i === chosen ? id : b));
      const lean = leanOf({ plates: world.s.plates, berths });
      const { name } = personOf(id);
      show(
        "plans",
        head(
          `Where shall ${name} live?`,
          "Every house weighs something. She likes to stand level.",
        ),
        el("div", { cls: "split" }, drawShell(world, { what: "berths", chosen, choose(n) { chosen = n; acts.sound("button"); draw(); } }), el("div", { cls: "side" }, tilt(lean), para(leanWords(lean).replace("She ", "Then she ")), para(gift, "gift"), row(button("Build it here", () => { // prettier-ignore
          if (!world.house(id, chosen)) return acts.go();
          acts.watch(id);
          speak({ name, craft: personOf(id).craft, id }, home, () => []);
        }, "main"), price(world.costOf("house").buttons, world.costOf("house").boards), button("Not yet", () => acts.go())))), // prettier-ignore
      );
    };
    draw();
  };

  // ---- the basket ----
  const again = (ok: boolean): void => {
    if (ok) trade();
  };
  const trade = (): void => {
    const world = acts.world();
    const { s } = world;
    const { market } = s;
    const village = market && VILLAGES[market.place][market.village]!;
    const bag = (Object.keys(s.bag) as Item[]).toSorted((a, b) => world.priceOf(b) - world.priceOf(a)); // prettier-ignore
    const order = market?.order;
    const seeds = s.seen.toSorted((a, b) => Number(world.mood(b) === "thrives") - Number(world.mood(a) === "thrives") || CROPS[a].price - CROPS[b].price); // prettier-ignore
    const said = village ? village.talk[(s.day + s.round) % village.talk.length]! : "";
    show(
      "wide",
      head(village ? village.name : "The basket", village ? village.says : "No village today. The gull carries parcels: it pays two thirds, and seeds cost half as much again."), // prettier-ignore
      village && para(`"${said}"`, "said"),
      order && el("div", { cls: "order" }, icon(order.item), el("div", {}, el("b", {}, `Wanted: ${count(order.item, order.count)}`), el("span", {}, `${order.why}. You have ${world.count(order.item)}.`)), button("Hand over", () => again(world.deliver()), "main", world.count(order.item) < order.count), el("span", { cls: "price" }, String(order.pays), sign("button"), "3", sign("board"))), // prettier-ignore
      el(
        "div",
        { cls: "split even" },
        el(
          "section",
          {},
          el("h3", {}, "From your bag"),
          bag.length === 0 && para("Nothing in it yet. Harvest, pick up, fish.", "says"),
          el(
            "ul",
            { cls: "list" },
            ...bag.map((item) => {
              // prettier-ignore
              const n = world.count(item);
              return el("li", { title: ITEMS[item].says }, icon(item), el("span", { cls: "name" }, `${ITEMS[item].name}`, el("em", {}, ` × ${n}`)), price(world.priceOf(item)), button("Sell 1", () => again(world.sell(item, 1)), "small"), n > 1 && button("All", () => again(world.sell(item, n)), "small")); // prettier-ignore
            }),
          ),
        ),
        el("section", {}, el("h3", {}, village ? "They have brought" : "By post"), el("ul", { cls: "list" }, ...seeds.map((c) => { // prettier-ignore
          const cost = world.seedPrice(c);
          const likes = world.mood(c);
          return el("li", { title: CROPS[c].says }, icon(c), el("span", { cls: "name" }, CROPS[c].name, el("em", { cls: likes }, `${days(CROPS[c].days)}, ${likes === "thrives" ? "thrives here" : likes === "sulks" ? "sulks here" : `loves ${PLACE[CROPS[c].thrives].name}`}. You have ${s.seeds[c]}.`)), price(cost), ...[1, 6].map((n) => button(`${n}`, () => again(world.buySeeds(c, n)), "small", s.buttons < cost * n))); // prettier-ignore
        }), el("li", {}, sign("board"), el("span", { cls: "name" }, "Boards", el("em", {}, market ? `${market.boards} left. For building.` : "For building.")), price(world.boardPrice), ...[1, 5].map((n) => button(`${n}`, () => again(world.buyBoards(n)), "small", s.buttons < world.boardPrice * n || (market !== null && market.boards < n)))))), // prettier-ignore
      ),
      row(done()),
    );
  };

  // ---- the hearth ----
  const kitchen = (): void => {
    const world = acts.world();
    const { s } = world;
    const known = DISH_IDS.filter((d) => DISHES[d].from.some(([w]) => w === "fish" || s.found.includes(w as Item) || (w in CROPS && s.seen.includes(w as (typeof CROP_IDS)[number])))); // prettier-ignore
    const sorted = known.toSorted((a, b) => Number(world.uses(b) !== null) - Number(world.uses(a) !== null)); // prettier-ignore
    show(
      "wide",
      head("The hearth", "A dish sells for more than what is in it. And Marrow eats, too."),
      el("ul", { cls: "list dishes" }, ...sorted.map((d) => {
        const can = world.uses(d) !== null;
        const { name, says, from: need, treat } = DISHES[d];
        return el(
          "li",
          { cls: can ? "can" : "" },
          icon(d),
          el("span", { cls: "name" }, name, world.count(d) > 0 && el("em", {}, ` × ${world.count(d)}`), el("em", { cls: "tale" }, says), el("span", { cls: "needs" }, ...need.map(([what, n]) => el("span", { cls: what !== "fish" && world.count(what) < n ? "short" : "" }, what === "fish" ? "any fish" : `${n} ${ITEMS[what].name}`)))), // prettier-ignore
          el("span", { cls: "treat", title: "How much Marrow likes it" }, sign("heart"), String(treat)),
          price(world.priceOf(d)),
          button("Cook", () => world.cook(d) && kitchen(), "small", !can),
        );
      })), // prettier-ignore
      sorted.length < DISH_IDS.length && para(`More recipes will come to you when you know what goes into them: ${number(DISH_IDS.length - sorted.length)} are left.`, "says"), // prettier-ignore
      row(done()),
    );
  };
  // ---- plans ----
  let plate = 2;
  const plans = (): void => {
    const world = acts.world();
    const { s } = world;
    const { kind: now } = s.plates[plate]!;
    const more = world.nextPlate;
    const choices = (Object.keys(BUILDINGS) as BuildingId[]).filter((k) => world.canBuild(k));
    show(
      "plans wide",
      head("The plans", more === null ? "All of the shell is open." : "She opens another plate when she trusts you more. Comfort does it."), // prettier-ignore
      el(
        "div",
        { cls: "split" },
        drawShell(world, { what: "plates", chosen: plate, choose(n) { plate = n; acts.sound("button"); plans(); } }), // prettier-ignore
        el("div", { cls: "side" }, el("div", { cls: "level" }, tilt(world.lean), para(leanWords(world.lean))), el("h3", {}, `${PLATES[plate]!.name[0]!.toUpperCase()}${PLATES[plate]!.name.slice(1)}`), now // prettier-ignore
          ? el("div", {}, el("b", {}, BUILDINGS[now].name), para(BUILDINGS[now].says, "says"), plate > 2 && button("Take it down", () => world.clear(plate) && plans(), "small"), plate > 2 && para("Half of what it cost comes back.", "says")) // prettier-ignore
          : el("ul", { cls: "list" }, ...choices.map((k) => {
              const cost = world.costOf(k);
              const poor = s.buttons < cost.buttons || s.boards < cost.boards;
              const lean = leanOf({ plates: s.plates.map((p, i) => (i === plate ? { ...p, kind: k } : p)), berths: s.berths }); // prettier-ignore
              return el("li", { title: leanWords(lean) }, el("span", { cls: "name" }, BUILDINGS[k].name, el("em", { cls: "tale" }, `${BUILDINGS[k].says} ${Math.abs(lean) > Math.abs(world.lean) + 0.3 ? leanWords(lean).replace("She ", "She then ") : ""}`)), price(cost.buttons, cost.boards), button("Build", () => { if (world.build(plate, k)) acts.go(); }, "small", poor)); // prettier-ignore
            }))), // prettier-ignore
      ),
      row(done()),
    );
  };
  const tools = (): void => {
    const world = acts.world();
    const { s } = world;
    show(
      "",
      head(
        "The workshop",
        "Everything here has been repaired at least once. That's how one knows it's good.",
      ),
      el("ul", { cls: "list" }, ...TOOL_IDS.map((t) => {
        const cost = world.toolCost(t);
        const next = TOOLS[t].steps[s.tools[t] + 1];
        return el("li", {}, el("span", { cls: "name" }, TOOLS[t].name, el("em", { cls: "tale" }, next ? next.says : `${TOOLS[t].steps[s.tools[t]]!.says} It can't get any better.`)), cost && price(cost.buttons, cost.boards), cost && button("Make it", () => world.improve(t) && tools(), "small", s.buttons < cost.buttons || s.boards < cost.boards)); // prettier-ignore
      })), // prettier-ignore
      row(done()),
    );
  };
  const trough = (): void => {
    const world = acts.world();
    const { s } = world;
    const dishes = DISH_IDS.filter((d) => world.count(d) > 0).toSorted((a, b) => DISHES[b].treat - DISHES[a].treat); // prettier-ignore
    const raw = CROP_IDS.filter((c) => world.count(c) > 0);
    show(
      "",
      head("Something for Marrow?", s.treat > 0 ? "She has had something good today. More of it won't be noticed, only eaten." : "She takes one thing a day seriously. The better the dish, the better her night."), // prettier-ignore
      dishes.length + raw.length === 0 && para("There is nothing in your bag that she would call food.", "says"), // prettier-ignore
      el("ul", { cls: "list" }, ...[...dishes, ...raw].map((d) => el("li", {}, icon(d), el("span", { cls: "name" }, ITEMS[d].name, el("em", {}, ` × ${world.count(d)}`)), el("span", { cls: "treat" }, sign("heart"), String(d in DISHES ? DISHES[d as (typeof DISH_IDS)[number]].treat : 2)), button("Give", () => { if (world.feed(d)) acts.go(); }, "small")))), // prettier-ignore
      row(done()),
    );
  };

  // ---- the map ----
  const fork = (r: Road, n: number, world: World): HTMLElement => {
    const { s } = world;
    const trait = TRAITS[r.trait];
    const crops = CROP_IDS.filter((c) => CROPS[c].thrives === r.place);
    const been = s.roads.some((old) => old.place === r.place);
    const people = PERSON_IDS.filter((p) => personOf(p).from === r.place && !s.friends[p].bond);
    return el(
      "div",
      { cls: `fork ${r.place}${s.turn === n ? " on" : ""}` },
      el("h3", {}, r.name),
      el("b", {}, PLACE[r.place].name),
      para(PLACE[r.place].says, "says"),
      el("div", { cls: "likes" }, "Likes it there: ", ...crops.map((c) => icon(c))),
      para(r.known ? `They say it is ${trait.name}: ${trait.says}` : "Nobody has told you anything about this road yet. Villages know."), // prettier-ignore
      para(`${r.miles} miles.${been ? " You have been there on this round." : ""}${people.length && !been ? " Somebody lives there who would like to get away." : ""}`, "says"), // prettier-ignore
      s.forks.length > 1 && button(s.turn === n ? "She'll go this way" : "Take this road", () => { if (world.choose(n)) map(); }, s.turn === n ? "main" : ""), // prettier-ignore
    );
  };
  const map = (): void => {
    const world = acts.world();
    const { s, onRoad, leg } = world;
    const { villages } = onRoad;
    const track = el("div", { cls: "way" });
    const her = el("i");
    her.style.left = `${(s.miles / onRoad.miles) * 100}%`;
    track.append(her, ...STOPS.map((at, i) => { const dot = el("span", { cls: i < s.next ? "past" : "" }, VILLAGES[onRoad.place][villages[i]!]!.name); dot.style.left = `${at * 100}%`; return dot; })); // prettier-ignore
    show(
      "wide map",
      head(upper(where(world)), `The ${["first", "second", "third", "fourth", "fifth", "sixth", "last"][leg]} of seven roads. ${onRoad.known || s.next > 0 ? TRAITS[onRoad.trait].says : ""}`), // prettier-ignore
      track,
      row(el("b", {}, "She goes"), ...["not at all", "gently", "as she likes"].map((t, i) => button(t, () => { world.setPace(i); map(); }, s.pace === i ? "small main" : "small")), el("span", { cls: "says" }, s.resting ? "She rests, whatever you say." : s.tired > 70 ? "She is tired." : "")), // prettier-ignore
      s.forks.length > 0 && el("h3", {}, s.forks.length > 1 ? (world.atFork ? "The road parts here" : "Where the road parts") : "After this road"), // prettier-ignore
      el("div", { cls: "forks" }, ...s.forks.map((r, i) => fork(r, i, world))),
      leg === LEGS - 1 &&
        para("After this there is no more road. She walks faster every day.", "says"),
      row(done()),
    );
  };
  const SLOTS = [["crop", "something grown"], ["find", "something found"], ["catch", "something from the line"]] as const; // prettier-ignore
  const chest = (): void => {
    const world = acts.world();
    const { s } = world;
    const gives = world.gives();
    const cells = Array.from({ length: LEGS }, (_, leg) => {
      const r = s.roads[leg];
      const g: Gifts | undefined = s.chest[leg];
      return el("div", { cls: `leg${leg === world.leg ? " now" : ""}` }, el("small", {}, r ? PLACE[r.place].name.replace("the ", "") : "?"), ...SLOTS.map(([k]) => { const item = g?.[k]; return el("div", { cls: "slot", title: item ? ITEMS[item].name : "" }, item ? icon(item) : null); })); // prettier-ignore
    });
    show(
      "wide",
      head("The chest for Hob", "HOB is burnt into the lid. From each country one thing grown, one found, one fished. Nobody has said why. She turns her head when it is opened."), // prettier-ignore
      el("div", { cls: "legs" }, ...cells),
      ...SLOTS.map(([k, name]) => {
        const items = gives[k] as Item[];
        if (world.gifts[k]) return null;
        return row(el("b", {}, `From here, ${name}:`), ...(items.length ? items.map((i) => { const b = button(ITEMS[i].name, () => world.keep(k, i) && chest(), "small"); b.prepend(icon(i)); return b; }) : [el("span", { cls: "says" }, k === "crop" ? `a crop that thrives here, and has been harvested here (${CROP_IDS.filter((c) => CROPS[c].thrives === world.place).map((c) => CROPS[c].name).join(" or ")})` : k === "find" ? "look around on the shell in the mornings" : "cast a line from her right side")])); // prettier-ignore
      }),
      row(done()),
    );
  };

  // ---- the letter ----
  const letter = (): void => {
    const { s, news } = acts.world();
    const found = LETTERS.find((l) => l.id === s.letter);
    const text = found?.text ?? [ALMANAC[s.day % ALMANAC.length]!];
    show(
      "letter",
      el("div", { cls: "sheet" }, el("small", {}, `Day ${s.day}, ${where(acts.world())}`), ...text.map((t) => para(t)), para(found ? found.from : "The Slowacre Almanac", "from")), // prettier-ignore
      news.length > 0 && el("ul", { cls: "news" }, ...news.map((n) => el("li", {}, n))),
      row(button("Get up", () => acts.wake(), "main")),
    );
    onward = () => acts.wake();
    acts.sound("page");
  };
  const bed = (): void => {
    const world = acts.world();
    const { s } = world;
    const dry = s.plates.flatMap((p) => p.beds).filter((b) => b.crop && !b.wet && b.grown < CROPS[b.crop].days).length; // prettier-ignore
    const left = [
      dry > 0 && `${dry === 1 ? "One bed is" : `${number(dry)} beds are`} still dry.`,
      s.itches.length > 0 && "Marrow still itches somewhere.",
      !s.sung && "Nobody has sung to her today.",
      world.atFork && s.turn < 0 && !s.arrived && "She stands at the fork and waits for your word.",
      s.can > 0 && s.thirst > 60 && "She is thirsty.",
    ].filter((t): t is string => Boolean(t));
    show(
      "small",
      el("h2", {}, s.hour < 18 ? "To bed already?" : "Good night?"),
      para(s.hour < 18 ? "Why not. She walks on, and the farm grows by itself." : "The kettle is empty, the lamp is low."), // prettier-ignore
      left.length > 0 && el("ul", { cls: "news" }, ...left.map((t) => el("li", {}, t[0]!.toUpperCase() + t.slice(1)))), // prettier-ignore
      row(button("Sleep until morning", () => acts.sleep(), "main"), button("Not yet", () => acts.go()), button("Read in the book", () => { from = bed; book(); }, "quiet")), // prettier-ignore
    );
  };

  // ---- the book ----
  let tab = 0;
  const book = (): void => {
    const world = acts.world();
    const { s } = world;
    const tabs = ["Marrow", "People", "Things", "Letters", "Postcards"];
    const body = (): Node_[] => {
      if (tab === 0)
        return [
          el("div", { cls: "level" }, tilt(world.lean), el("div", {}, para(`Marrow is ${feels(s)}. ${leanWords(world.lean)}`), para(world.nextPlate === null ? "All her plates are open to you." : `Trust: ${Math.floor(s.trust)}. At ${world.nextPlate} she opens another plate.`, "says"))), // prettier-ignore
          el("ul", { cls: "news" }, el("li", {}, `Day ${s.day} on her back. She has walked ${Math.round(s.walked)} miles with you${s.round > 0 ? `, and this is round ${number(s.round + 1)}` : ""}.`), el("li", {}, `She has eaten ${s.eaten} of your dishes, and you have earned ${s.earned} buttons.`), el("li", {}, `In the chest for Hob: ${world.filled} of 21.`)), // prettier-ignore
          para("Comfort comes from scratching where she itches, one song a day at the bell, something good in the trough, enough water, rest, and a load that lies level.", "says"), // prettier-ignore
        ];
      if (tab === 1) {
        const met = PERSON_IDS.filter((p) => s.friends[p].bond > 0);
        return [
          met.length === 0 && para("So far only you, Marrow and the gull.", "says"),
          el("ul", { cls: "list" }, ...met.map((p) => {
            const { name, craft, gift, scenes } = personOf(p);
            const f = s.friends[p];
            const at = world.home(p) ? (f.scene >= scenes.length ? "Has told you everything, and stays." : f.asked && scenes[f.scene]?.want ? `Waits for: ${scenes[f.scene]!.want!.any ?? count(scenes[f.scene]!.want!.items[0]!, scenes[f.scene]!.want!.count)}.` : `${number(f.scene)} of ${number(scenes.length)} evenings told.`) : `Sits on a suitcase at the basket and needs a house: ${HOUSE.buttons} buttons or more, and boards.`; // prettier-ignore
            return el("li", {}, el("span", { cls: "name" }, name, el("em", { cls: "tale" }, `${craft}. ${gift}`), el("em", { cls: "tale strong" }, at[0]!.toUpperCase() + at.slice(1)))); // prettier-ignore
          })), // prettier-ignore
          para(
            `${number(PERSON_IDS.length - met.length)} of the ten you have not met yet.`,
            "says",
          ),
        ];
      }
      if (tab === 2) {
        const group = (title: string, of: object): HTMLElement => el("section", {}, el("h3", {}, title), el("div", { cls: "shelf" }, ...(Object.keys(of) as Item[]).map((i) => s.found.includes(i) ? el("div", { cls: "thing", title: ITEMS[i].says }, icon(i), el("b", {}, ITEMS[i].name), el("small", {}, ITEMS[i].says)) : el("div", { cls: "thing none" }, "?")))); // prettier-ignore
        return [group("Grown", CROPS), group("Found", FINDS), group("Hooked", CATCHES), group("Cooked", DISHES), group("From the yard", STORES)]; // prettier-ignore
      }
      if (tab === 3)
        return s.read.toReversed().map((id) => { const l = LETTERS.find((x) => x.id === id); return l && el("details", {}, el("summary", {}, `${l.from}: ${l.text[0]!.slice(0, 62)}${l.text[0]!.length > 62 ? "…" : ""}`), el("div", { cls: "sheet" }, ...l.text.map((t) => para(t)))); }); // prettier-ignore
      const cards = acts.cards();
      return [
        cards.length === 0 && para("No postcards yet. The camera is in the corner of the picture, and T on the keyboard. It waits for a good evening.", "says"), // prettier-ignore
        el("div", { cls: "album" }, ...cards.map((c, i) => el("figure", {}, el("img", { src: c.picture, alt: c.title }), row(button("Save", () => acts.save(c.picture, c.title), "small"), button("Throw away", () => { acts.keepCards(cards.filter((_, k) => k !== i)); book(); }, "small quiet"))))), // prettier-ignore
      ];
    };
    show("wide book", el("div", { cls: "tabs", role: "tablist" }, ...tabs.map((t, i) => button(t, () => { tab = i; page.scrollTop = 0; book(); }, `tab${i === tab ? " on" : ""}`))), ...body(), row(button("Back", () => from(), "main"))); // prettier-ignore
  };

  // ---- the end of the road ----
  const finale = (): void => {
    const world = acts.world();
    const { s } = world;
    const filled = world.filled;
    const given = s.chest.flatMap((g): (Item | null)[] => [g.crop, g.find, g.catch]).filter((i): i is Item => i !== null); // prettier-ignore
    const names = [...new Set(given)].slice(0, 6).map((i) => ITEMS[i].name.toLowerCase());
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? ""); // prettier-ignore
    const chestText =
      FINALE.chest[filled === 0 ? "none" : filled < 12 ? "some" : filled < 21 ? "most" : "all"];
    const friends = PERSON_IDS.filter((p) => world.home(p));
    const parts: { text: string; who?: PersonId; look?: "hob" | null }[] = [
      ...FINALE.arrive.map((text) => ({ text, look: null })),
      ...FINALE.eye.map((text) => ({ text, look: "hob" as const })),
      ...FINALE.hob.map((text) => ({ text, look: "hob" as const })),
      { text: chestText.replace("{list}", list).replace(/^(.)|(\. )([a-z])/g, (_, a: string, b: string, c: string) => a ?? b + c.toUpperCase()), look: null }, // prettier-ignore
      ...(friends.length ? friends.map((who) => ({ text: personOf(who).coast, who })) : [{ text: FINALE.alone, look: null }]), // prettier-ignore
      ...FINALE.night.map((text) => ({ text, look: "hob" as const })),
      ...FINALE.morning.map((text) => ({ text, look: null })),
    ];
    let i = 0;
    const step = (): void => {
      const part = parts[i];
      if (!part) return summary(filled);
      acts.watch(part.who ?? part.look ?? null);
      show("tale", part.who && el("div", { cls: "who" }, el("b", {}, personOf(part.who).name)), para(part.text, "line"), row(button("Go on", () => { i++; step(); }, "main"))); // prettier-ignore
      onward = () => { i++; step(); }; // prettier-ignore
      acts.sound(part.who ?? "page");
    };
    step();
  };
  const summary = (filled: number): void => {
    const world = acts.world();
    const { s } = world;
    show(
      "results",
      el("h2", {}, s.round === 0 ? "Once around the country" : `Round ${number(s.round + 1)}`),
      el("div", { cls: "sums" }, ...([[Math.round(s.walked), "miles, at a dog's trot at most"], [s.day, "days"], [filled, "of 21 things for Hob"], [PERSON_IDS.filter((p) => world.home(p)).length, "neighbours who have a door"], [world.told, "stories told to their end"], [s.found.length, "kinds of thing in the book"]] as const).map(([n, t]) => el("div", {}, el("b", {}, String(n)), el("span", {}, t)))), // prettier-ignore
      para("The farm stays as it is: every bed, every house, everybody. The roads will be others, and there are people who have not met you yet."), // prettier-ignore
      row(button("Go round again", () => acts.round(), "main"), button("A postcard first", () => acts.camera()), button("To the title", () => acts.leave(), "quiet")), // prettier-ignore
    );
  };

  // ---- around it all ----
  const slider = (name: "sound" | "music", text: string): HTMLElement =>
    el("label", { cls: "slider" }, text, el("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(kept[name]), oninput(e) { kept[name] = Number((e.target as HTMLInputElement).value); acts.changed(); } })); // prettier-ignore
  const settings = (): void => {
    const stored = acts.changed();
    show("small", el("h2", {}, "Settings"), slider("sound", "Sound"), slider("music", "Music"), !stored && para("This browser does not keep anything: the farm lasts as long as this page.", "says"), acts.farm() && row(button("Give the farm away and start anew", sure, "quiet")), row(button("Back", () => from(), "main"))); // prettier-ignore
  };
  const sure = (): void =>
    show("small", el("h2", {}, "Really?"), para("Beds, houses, neighbours: all of it would be somebody else's. Marrow would get over it. Would you?"), row(button("Keep the farm", settings, "main"), button("Start anew", () => acts.begin(), "quiet"))); // prettier-ignore
  let fresh: { card: HTMLCanvasElement; title: string } | null = null;
  const card = (): void => {
    if (!fresh) return;
    const { card: picture, title } = fresh;
    const cards = acts.cards();
    let entries = false;
    const keep = button(cards.length >= MOST ? "Keep it (the oldest goes)" : "Keep it in the book", () => {
      if (entries) return;
      const small = document.createElement("canvas");
      small.width = 640;
      small.height = Math.round((picture.height / picture.width) * 640);
      small.getContext("2d")!.drawImage(picture, 0, 0, small.width, small.height);
      entries = acts.keepCards([{ picture: small.toDataURL("image/jpeg", 0.8), title, day: acts.world().s.day }, ...cards].slice(0, MOST)); // prettier-ignore
      keep.textContent = entries ? "It is in the book" : "The book is full";
      keep.disabled = true;
      (keep.parentElement?.lastElementChild as HTMLElement | null)?.focus();
    }, "main"); // prettier-ignore
    picture.classList.add("postcard");
    show("picture", picture, row(keep, button("Save the large one", () => acts.save(picture, title)), button("Back", () => (acts.world().s.arrived ? summary(acts.world().filled) : acts.go()), "quiet"))); // prettier-ignore
  };

  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    get stays() {
      return ["home", "letter", "tale", "results"].includes(kind);
    },
    home() {
      from = menu.home;
      acts.watch(null);
      const world = acts.world();
      const goes = acts.farm();
      const first = !learned(GAME);
      show(
        "home",
        el("h1", {}, "Slowacre"),
        para(
          "A small farm on the back of a very old tortoise, who is on her way somewhere.",
          "lead",
        ),
        row(goes ? button("Go on", () => acts.resume(), "main") : button(first ? "Learn to play" : "Set off", () => (first ? acts.learn() : acts.begin()), "main"), goes ? para(`Day ${world.s.day}, ${where(world)}. She has been asleep.`, "says") : first && button("Set off", () => acts.begin())), // prettier-ignore
        row((goes || !first) && button("Learn to play", () => acts.learn(), "quiet"), button("Keys", () => acts.keys(), "quiet"), goes && button("The book", book, "quiet"), button("Settings", settings, "quiet")), // prettier-ignore
      );
    },
    pause() {
      from = menu.pause;
      const world = acts.world();
      show("small", el("h2", {}, "She has stopped, too"), para(`Day ${world.s.day}, ${where(world)}. Everything is kept, down to the last seed.`), row(button("Go on", () => acts.go(), "main")), row(button("The book", book, "quiet"), button("Settings", settings, "quiet"), button("Keys", () => acts.keys(), "quiet"), button("Learn to play", () => acts.learn(), "quiet"), button("To the title", () => acts.leave(), "quiet"))); // prettier-ignore
    },
    letter,
    reach(id, n) {
      const { s } = acts.world();
      if (id === "person") talk(PERSON_IDS[n]!);
      else if (id === "door") bed();
      else if (id === "hearth") kitchen();
      else if (id === "plans") plans();
      else if (id === "sign") {
        plate = n;
        plans();
      } else if (id === "map") map();
      else if (id === "chest") chest();
      else if (id === "basket") trade();
      else if (id === "shed") tools();
      else if (id === "trough") trough();
      else if (id === "sung") show("small", el("h2", {}, "She is still humming it"), para(s.friends.halloran.bond === Bond.home ? "One song a day is enough. Sister Halloran sees to the rest." : "One song a day. Two, and she gets it mixed up."), row(done("All right"))); // prettier-ignore
    },
    book() {
      from = () => acts.go();
      book();
    },
    finale,
    card(picture, title) {
      fresh = { card: picture, title };
      card();
    },
    close() {
      all.hidden = true;
      kind = "";
      acts.watch(null);
    },
    next: () => onward?.(),
  };
  return menu;
}
