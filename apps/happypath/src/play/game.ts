/** The game: goes from the Ministry into a case and out again, leads the hare, and shows what the rules say. */
import type { Engine } from "@vektor/engine";
import type { GameFrame, GameParts, Session as Shell } from "@vektor/shell";
import {
  type Coach,
  createKeysCard,
  isPhone,
  type KeysCard,
  learned,
  setLearned,
  wantsLesson,
} from "@vektor/shell";
import { type CaseId, CASES, loadCase, loadMinistry } from "../cases";
import { iconSvg, ITEMS } from "../look/icons";
import { ground, project } from "../look/view";
import type { Case } from "../rules/bpmn";
import { doors as doorsOf, type Door, type Edit, inkLeft, whyNot } from "../rules/play";
import {
  change,
  go,
  idle,
  liveOf,
  type Move,
  open,
  type Session,
  stuck,
  swap,
  takeOver,
  undo,
} from "../rules/session";
import { createWorld, type World } from "../world";
import { gapTo, type Spot, spotOn, type Way, wayOf } from "../world/plan";
import { restOf, Walk } from "../world/walk";
import { button, chooseText, el, escape, ICONS, nameOf } from "./dom";
import { Eye } from "./eye";
import { createHands, type Hands, HOP } from "./hands";
import { createLesson, GAME, keyGroups } from "./learn";
import { closeCase, load, save } from "./save";
import type { PathSim } from "./sim";
import { Sound } from "./sound";
import { tell } from "./tell";
import { Troupe, turnSoft } from "./troupe";

type Screen = "ministry" | "case" | "end";
/** Metres per second. */
const RUN = 7.2;

export class Game implements GameParts {
  screen: Screen = "ministry";
  id: CaseId | "ministry" = "ministry";
  c!: Case;
  session!: Session;
  world!: World;
  troupe!: Troupe;
  walk!: Walk;
  readonly eye = new Eye();
  /** Over the diagram, with pen in hand. */
  mapped = false;
  /** How fast everybody goes: scripts that play the game have no patience. */
  rush = 1;
  /** Nothing is on the screen yet. */
  waiting = false;
  private saved = load();
  private readonly sound = new Sound(this.saved.muted);
  private readonly hud = document.getElementById("hud")!;
  private readonly canvas = document.getElementById("view") as HTMLCanvasElement;
  private readonly hands: Hands;
  private readonly card: KeysCard;
  /** The first case is played with somebody beside you. */
  private taught = false;
  private coach: Coach | null = null;
  private readonly marks = el(`<div class="marks"></div>`);
  private readonly page = el(`<div class="page"></div>`);
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private hints = 0;
  private said = "";
  /** Goes up with every change of place, so that old promises know they are late. */
  private turn = 0;
  private speed = 0;
  private heading = 0;
  private height = 0;
  private hop = 0;
  private up: number | null = null;
  private goal: { x: number; z: number } | null = null;
  wait = 0;
  private refused = "";
  private pulled: { flow: string; to: string | null } | null = null;
  private chips: { el: HTMLElement; x: number; y: number; z: number; edge: boolean }[] = [];
  /** In the Ministry: the places in their order, and the way that is being run. */
  private stops: string[] = [];
  private stop = 0;
  private trip: { way: Way; d: number; to: number } | null = null;
  private readonly spot: Spot = { x: 0, y: 0, z: 0, yaw: 0 };

  constructor(
    private engine: Engine,
    private readonly sim: PathSim,
    readonly shell: Shell,
  ) {
    this.hud.replaceChildren(this.marks, this.page);
    this.card = createKeysCard(this.hud, {
      groups: keyGroups,
      changed: () => {},
      learn: () => !this.shell.move && this.travel("letter", true),
    });
    this.hands = createHands(this.hud, this.canvas, {
      tap: (x, y) => this.tap(x, y),
      drag: (dx, dy) => this.eye.drag(dx, dy, innerHeight),
      pinch: (k) => this.eye.pinch(k),
      press: (name) => {
        if (name === "map") this.setMap(!this.mapped);
        else if (name === "undo") this.undo();
        else if (name === "back") this.key("Escape");
        else this.key("Enter");
      },
    });
    for (const name of ["pointerdown", "keydown"])
      addEventListener(name, () => this.sound.wake(), true);
    addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const onButton = document.activeElement instanceof HTMLButtonElement;
      if (onButton && (e.key === "Enter" || e.key === " ")) return;
      if (onButton && e.key.startsWith("Arrow") && document.activeElement!.matches(".end")) return;
      this.key(e.key);
    });
  }

  /** Fills an engine with a world. */
  async enter(engine: Engine, id: CaseId | "ministry", taught = false): Promise<void> {
    this.engine = engine;
    this.id = id;
    this.taught = taught;
    this.c = id === "ministry" ? loadMinistry() : loadCase(id);
    this.session = open(this.c);
    const world = (this.world = await createWorld(engine, this.c, id));
    this.troupe = new Troupe(engine, world, this.c);
    this.troupe.onSound = (name, z) => {
      const { min, max } = world.plan;
      this.sound.play(name, (z - min[1]) / (max[1] - min[1] || 1));
    };
    this.walk = new Walk(world.plan, world.blocks);
    this.eye.floor = world.height;
    this.mapped = false;
    this.shell.paused = true;
    this.fitMap();
    if (id === "ministry") this.ministry();
    else this.start();
    if (taught) {
      document.body.classList.add("learning");
      this.coach = createLesson(this.hud, this, this.hands.keys, () => this.travel("ministry"));
    }
  }

  /** For the lesson: to another moment of the case. */
  set(session: Session, mapped: boolean): void {
    this.page.querySelector(".cover")?.remove();
    if (this.screen === "end") this.back();
    const token = session.state.tokens[0]!;
    this.jump(session, this.c.nodes.get(token.at)!.text || " ");
    this.setMap(mapped);
  }
  private unteach(): void {
    this.taught = false;
    this.coach?.destroy();
    this.coach = null;
    document.body.classList.remove("learning");
  }

  /** To another world. The screen shows how far it is. */
  private travel(id: CaseId | "ministry", taught = false): void {
    this.turn++;
    this.unteach();
    this.card.show(false);
    this.page.replaceChildren();
    this.marks.replaceChildren();
    this.chips = [];
    history.replaceState(
      null,
      "",
      id === "ministry" ? location.pathname : taught ? "?learn" : `?case=${id}`,
    );
    this.shell.paused = true;
    this.shell.move = { arrive: (engine) => this.enter(engine, id, taught) };
  }

  // The Ministry

  private ministry(): void {
    this.turn++;
    this.screen = "ministry";
    this.dress("ministry");
    const { c, saved, world, troupe } = this;
    this.stops = [c.start, ...CASES, "nobody"];
    world.state(this.session.state, true);
    const next = CASES.find((id) => !(id in saved.best));
    this.stop = next ? this.stops.indexOf(next) : this.stops.length - 1;
    troupe.reset(this.session, false);
    this.trip = null;
    const { x, z } = this.stand(this.stop);
    const { y } = world.plan.places.get(this.stops[this.stop]!)!;
    troupe.player.put(x, y, z, 0.5);
    Object.assign(this.eye.tour, {
      x,
      y: y + 1,
      z,
      yaw: Math.PI + 0.35,
      pitch: 0.27,
      far: 12.5,
      fov: 0.75,
    });
    this.eye.set("tour", true);
    this.page.replaceChildren(
      el(
        `<header class="name"><h1>Happy Path</h1><p>${
          next
            ? "You are the token: a hare who carries stories through their process. Every one of them is stuck. Bring it to its end."
            : "Every case is closed. Only the Ministry itself still has no end."
        }</p><div class="row"></div></header>`,
      ),
      el(`<section class="stop" aria-live="polite"></section>`),
      el(
        `<div class="corner"><button class="round" data-do="sound" aria-label="Sound"></button></div>`,
      ),
    );
    this.page.querySelector(".name .row")!.append(
      button(`teach ${learned(GAME) ? "" : "first"}`, "Learn to play", () =>
        this.travel("letter", true),
      ),
      button("teach", isPhone() ? "Controls" : "Keys <kbd>?</kbd>", () => this.card.show(true)),
    );
    this.wireSound();
    this.showStop();
  }

  /** The page's own words for the screen; the shell has words of its own there. */
  private dress(name: Screen): void {
    const { classList } = document.body;
    classList.remove("ministry", "case", "over", "mapped");
    classList.add(name);
  }

  private stand(i: number): { x: number; z: number } {
    const id = this.stops[i]!;
    return restOf(this.world.plan.places.get(id)!, this.world.blocks.get(id));
  }

  /** The card of the place where the hare is. */
  private showStop(): void {
    const id = this.stops[this.stop]!;
    const card = this.page.querySelector(".stop")!;
    const i = CASES.indexOf(id as CaseId);
    const closed = CASES.filter((x) => x in this.saved.best).length;
    if (i >= 0) {
      const c = loadCase(CASES[i]!);
      const best = this.saved.best[id];
      card.innerHTML = `<p class="stampline">Case ${i + 1} of ${CASES.length} · open since ${escape(c.since)}</p>
        <h2>${escape(c.name)}</h2><p class="story">${escape(c.story)}</p>
        ${best ? `<p class="small">Closed in ${best} beats. The happy path has ${c.par}.</p>` : ""}`;
    } else if (id === "nobody")
      card.innerHTML = `<h2>And then?</h2><p class="story">${
        closed === CASES.length
          ? "The last way leads out of the diagram, and no end event was ever put there. All these stories were stuck because the house they live in is stuck. Somebody will have to decide where it ends."
          : `Here the diagram stops, without an end. ${CASES.length - closed} of ${CASES.length} cases are still open.`
      }</p>`;
    else
      card.innerHTML = `<h2>The Ministry of Loose Ends</h2><p class="story">Every island is a story that got stuck in its process. Run along the bridges and step into one.</p>`;
    const row = el(`<div class="row"></div>`);
    const step = (d: number, label: string, path: string): HTMLButtonElement => {
      const b = button("round", `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`, () =>
        this.go(d),
      );
      b.setAttribute("aria-label", label);
      b.disabled = !this.stops[this.stop + d];
      return b;
    };
    row.append(step(-1, "The place before", "M15 5l-7 7 7 7"));
    if (i >= 0) row.append(button("main", "Step in", () => this.travel(CASES[i]!)));
    row.append(step(1, "The next place", "M9 5l7 7-7 7"));
    card.append(row);
  }

  /** The hare runs to another place of the Ministry. */
  private go(d: number): void {
    const to = this.stop + d;
    if (this.trip || !this.stops[to]) return;
    this.runTo(to);
  }
  private runTo(to: number): void {
    const { plan } = this.world;
    const d = Math.sign(to - this.stop);
    if (!d || this.trip) return;
    const { player } = this.troupe;
    const points: [number, number, number][] = [[player.x, player.y, player.z]];
    for (let i = this.stop; i !== to; i += d) {
      const [a, b] = d > 0 ? [i, i + 1] : [i - 1, i];
      const flow = [...this.c.flows.values()].find(
        (f) => f.from === this.stops[a] && f.to === this.stops[b],
      )!;
      const way = plan.way(flow, flow.to);
      const line = way.xs.map((x, k): [number, number, number] => [x, way.ys[k]!, way.zs[k]!]);
      points.push(...(d > 0 ? line : line.toReversed()));
      const { x, z } = this.stand(i + d);
      points.push([x, plan.places.get(this.stops[i + d]!)!.y, z]);
    }
    this.stop = to;
    this.trip = { way: wayOf(points), d: 0, to };
    this.showStop();
  }

  private roam(dt: number, time: number): void {
    const { player } = this.troupe;
    const { trip, spot } = this;
    if (trip) {
      const left = trip.way.length - trip.d;
      this.speed += (Math.min(9.5, 1.5 + left * 2.2) - this.speed) * (1 - Math.exp(-6 * dt));
      trip.d += this.speed * dt;
      spotOn(trip.way, trip.d, spot);
      player.put(spot.x, spot.y, spot.z, turnSoft(player.yaw, spot.yaw, 10 * dt));
      player.speed = this.speed;
      if (trip.d >= trip.way.length - 0.05) {
        this.trip = null;
        this.speed = player.speed = 0;
        player.act("wave");
        this.sound.play("arrive", 0.5);
      }
    } else {
      const { position } = this.engine.camera;
      player.yaw = turnSoft(
        player.yaw,
        Math.atan2(position[0]! - player.x, position[2]! - player.z),
        2.4 * dt,
      );
    }
    const { tour } = this.eye;
    const k = 1 - Math.exp(-2.2 * dt);
    // The card covers one side of a wide screen and the foot of a narrow one.
    const wide = innerWidth > innerHeight;
    const shift = wide ? tour.far * 0.2 : 0;
    tour.x += (player.x - Math.cos(tour.yaw) * shift - tour.x) * k;
    tour.z += (player.z + Math.sin(tour.yaw) * shift - tour.z) * k;
    tour.y += (player.y + (wide ? 1 : -1.4) - tour.y) * k;
    if (!this.calm) tour.yaw += Math.cos(time * 0.11) * 0.006 * dt * 4;
  }

  // A case

  start(): void {
    this.turn++;
    const { c, world, troupe, walk, eye } = this;
    this.screen = "case";
    this.dress("case");
    this.session = open(c);
    this.hints = 0;
    this.mapped = false;
    this.page.replaceChildren();
    this.said = c.nodes.get(c.start)!.text;
    this.layOut();
    world.state(this.session.state, true);
    troupe.reset(this.session, false);
    walk.at(c.start, []);
    this.stay();
    this.refresh();
    const first = walk.lanes[0];
    if (first) this.heading = spotOn(first.way, 2, this.spot).yaw;
    troupe.player.put(walk.x, walk.y, walk.z, this.heading);
    Object.assign(eye.walk, {
      x: walk.x,
      y: walk.y + 1.25,
      z: walk.z,
      yaw: this.heading,
      pitch: 0.27,
      far: 7.4,
      fov: 0.85,
    });
    eye.set("walk", true);
    if (this.calm) return;
    // From above, where one sees the diagram, down to the hare.
    eye.set("map", true);
    eye.update(0, walk.x, walk.y + 1.25, walk.z, null);
    eye.set("walk");
  }

  private stay(): void {
    this.speed = 0;
    this.goal = null;
    this.up = null;
    this.hop = 0;
    this.height = this.walk.y;
  }

  private layOut(): void {
    const { c } = this;
    const keys = !isPhone();
    const tool = (name: string, icon: string, text: string, key: string): string =>
      `<button data-do="${name}"${keys ? ` title="${key}"` : ""}><svg viewBox="0 0 24 24"><path d="${icon}"/></svg><span>${text}</span>${keys ? `<kbd>${key}</kbd>` : ""}</button>`;
    this.page.replaceChildren(
      el(`<header class="top">
        <button class="round" data-do="leave" aria-label="Back to the Ministry"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <div class="title"><b>${escape(c.name)}</b><span class="beats"></span></div>
        <button class="round" data-do="sound" aria-label="Sound"></button>
        <button class="round" data-do="keys" aria-label="${keys ? "Keys" : "Controls"}">?</button>
      </header>`),
      el(`<ul class="tray" aria-label="You carry"></ul>`),
      el(`<nav class="tools">
        ${tool("map", ICONS.map, "Map", "M")}
        ${tool("undo", ICONS.undo, "Undo", "U")}
        ${tool("wait", ICONS.wait, "Wait", "T")}
        ${tool("swap", ICONS.swap, "Change over", "C")}
        ${tool("hint", ICONS.hint, "Hint", "H")}
      </nav>`),
      el(
        `<footer class="foot"><div class="twins" hidden></div><p class="voice" aria-live="polite"></p></footer>`,
      ),
    );
    const actions: Record<string, () => void> = {
      leave: () => this.travel("ministry"),
      undo: () => this.undo(),
      map: () => this.setMap(!this.mapped),
      wait: () => this.beat(null),
      swap: () => this.swap(),
      hint: () => this.hint(),
      keys: () => this.card.show(true),
    };
    for (const [name, run] of Object.entries(actions))
      this.button(name).addEventListener("click", (e) => {
        run();
        // The keys belong to the hare again after a click with the mouse.
        if (e.detail) (e.currentTarget as HTMLElement).blur();
      });
    this.wireSound();
  }

  private button(name: string): HTMLButtonElement {
    return this.page.querySelector<HTMLButtonElement>(`[data-do="${name}"]`)!;
  }
  private wireSound(): void {
    const b = this.button("sound");
    const draw = (): void => {
      b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z${this.sound.muted ? "M16 9l5 6M21 9l-5 6" : "M16 9c2 2 2 4 0 6M18.5 6.5c4 4 4 7 0 11"}"/></svg>`;
      b.setAttribute("aria-pressed", String(!this.sound.muted));
    };
    draw();
    b.addEventListener("click", () => {
      this.sound.wake();
      this.sound.mute(!this.sound.muted);
      this.saved = { ...this.saved, muted: this.sound.muted };
      save(this.saved);
      draw();
      b.blur();
    });
  }

  private get doors(): Door[] {
    const { state } = this.session;
    const token = state.tokens.find((t) => t.id === liveOf(this.session));
    return token ? doorsOf(this.c, state, token) : [];
  }

  /** Brings the page and the world to where the session is, between two beats. */
  private refresh(): void {
    const { session: s, c, world, walk } = this;
    const dead = stuck(c, s);
    const doors = this.doors;
    const token = s.state.tokens.find((t) => t.id === liveOf(s))!;
    world.state(s.state, false);
    world.doors(doors);
    walk.at(token.at, doors, true);
    const ways = doors.filter((d) => d.open);
    // One twin can do no more, the other can.
    const over = !!s.split && !ways.length && !idle(c, s) && !dead;
    if (dead)
      this.say(
        s.split
          ? "Neither of you gets any further. Pick an earlier beat of one of the two, and lead them differently."
          : "Deadlock. Nobody is coming, and nothing here will open. You have turned to stone. Undo, or open the map and redraw a line.",
      );
    else if (over) this.say(`${this.said} For now there is nothing more to do here: change over.`);
    else this.say(this.said);

    this.page.querySelector(".beats")!.textContent = `Beat ${s.state.beat} · happy path ${c.par}`;
    const tray = this.page.querySelector(".tray")!;
    const had = new Set([...tray.children].map((e) => (e as HTMLElement).dataset["item"]));
    tray.replaceChildren(
      ...s.state.bag[c.pool]!.map((item) =>
        el(
          `<li data-item="${item}" class="${had.has(item) ? "" : "new"}">${iconSvg(item)}<span>${escape(ITEMS[item] ?? item)}</span></li>`,
        ),
      ),
    );
    this.button("undo").disabled = !s.past;
    const map = this.button("map");
    map.classList.toggle("on", this.mapped);
    map.classList.toggle("call", dead && !s.split && !this.mapped);
    map.querySelector("span")!.textContent = this.mapped
      ? "Done"
      : `Map · ink ${inkLeft(c, s.state)}`;
    this.button("wait").hidden = !s.split;
    const other = this.button("swap");
    other.hidden = !s.split;
    other.classList.toggle("call", over);
    this.button("hint").hidden = !!s.split;
    this.showTwins();
    this.mark();
    // It looks where it can go.
    if (ways.length && !this.mapped) {
      let [sx, sz] = [0, 0];
      for (const lane of walk.lanes) {
        if (!lane.door.open) continue;
        spotOn(lane.way, Math.min(lane.way.length, 9), this.spot);
        const l = Math.hypot(this.spot.x - walk.x, this.spot.z - walk.z) || 1;
        sx += (this.spot.x - walk.x) / l;
        sz += (this.spot.z - walk.z) / l;
      }
      if (Math.hypot(sx, sz) > 0.4) this.eye.face(Math.atan2(sx, sz));
    }
  }

  private showTwins(): void {
    const { session: s } = this;
    const twins = this.page.querySelector<HTMLElement>(".twins")!;
    twins.hidden = !s.split;
    if (!s.split) return;
    const live = liveOf(s);
    twins.replaceChildren(
      ...Object.entries(s.split.moves).map(([id, moves], n) => {
        const row = el(
          `<div class="${id === live ? "live" : ""} twin${n}"><button data-at="0" aria-label="Lead this one again from the split"></button>${moves
            .map(
              (m, i) =>
                `<button data-at="${i + 1}" class="${m === null ? "rest" : ""} ${i < s.played[id]! ? "done" : ""}" aria-label="Lead this one again from beat ${i + 1}"></button>`,
            )
            .join("")}</div>`,
        );
        for (const b of row.querySelectorAll("button"))
          b.addEventListener("click", () => this.takeOver(id, Number(b.dataset["at"])));
        return row;
      }),
    );
  }

  private say(text: string): void {
    const voice = this.page.querySelector<HTMLElement>(".voice");
    if (!voice || voice.textContent === text) return;
    voice.textContent = text;
    voice.classList.remove("fresh");
    void voice.offsetWidth;
    voice.classList.add("fresh");
  }

  // What the page lays over the world

  /** Signs over the places one can go to, or on the map the names, the loose ends and the gateways that turn. */
  private mark(): void {
    const { world, c, session } = this;
    const { places } = world.plan;
    this.chips = [];
    const add = (node: HTMLElement, x: number, y: number, z: number, edge = false): void => {
      this.chips.push({ el: node, x, y, z, edge });
    };
    if (this.screen === "case" && !this.mapped && !this.troupe.busy) {
      for (const { flow, to, open: free } of this.doors) {
        const p = places.get(to)!;
        const b = button(
          `chip ${free ? "" : "shut"}`,
          `${free ? "" : `<svg viewBox="0 0 24 24"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>`}<span>${flow.name ? `<i>${escape(flow.name)}</i> ` : ""}${escape(nameOf(c, to))}</span>`,
          () => (free ? this.follow(flow.id) : this.refuse(flow.id)),
        );
        add(b, p.x, p.y + (p.form === "slab" ? 3.4 : 5.4), p.z, true);
      }
    }
    if (this.screen === "case" && this.mapped) {
      for (const p of places.values()) {
        if (!p.node.name) continue;
        const room = p.form === "slab" && !world.plan.courts.has(p.id);
        add(
          el(`<span class="tag ${room ? "room" : ""}">${escape(p.node.name)}</span>`),
          p.x,
          p.y,
          room ? p.z : p.z + p.hd + 1.6,
        );
      }
      const free = !session.split;
      if (free)
        for (const n of c.nodes.values())
          if (n.loose) {
            const p = places.get(n.id)!;
            const b = button("flip", ICONS.svg(ICONS.turn), () => this.draw({ turn: n.id }));
            b.setAttribute("aria-label", `Turn the gateway ${n.name}`);
            add(b, p.x, p.y, p.z);
          }
      if (free) for (const f of c.flows.values()) if (f.loose) this.markEnd(f.id, add);
      const here = this.troupe.player;
      add(el(`<span class="you">You</span>`), here.x, here.y + 1, here.z);
    }
    this.marks.replaceChildren(...this.chips.map((m) => m.el));
    this.place();
  }

  /** The end of a loose line: to be dragged, or led by the arrow keys. */
  private markEnd(
    flow: string,
    add: (el: HTMLElement, x: number, y: number, z: number) => void,
  ): void {
    const { world, c, session } = this;
    const f = c.flows.get(flow)!;
    const to = session.state.targets[flow] ?? f.to;
    const way = world.wayOf(flow);
    const n = way.xs.length - 1;
    // A little before its end, so that ends at the same place can be told apart.
    const at = spotOn(way, way.length - 1.2, { x: 0, y: 0, z: 0, yaw: 0 });
    const b = button("end", ICONS.svg(ICONS.pull), () => {});
    b.setAttribute(
      "aria-label",
      `Loose line to ${nameOf(c, to)}. Drag it to another shape, or choose one with the arrow keys and press Enter.`,
    );
    add(b, at.x, way.ys[n]!, at.z);
    const fits = (id: string): boolean => id !== to && !whyNot(c, session.state, f, id);
    let choice = -1;
    b.addEventListener("keydown", (e) => {
      const list = [...c.nodes.keys()].filter(fits);
      if (e.key.startsWith("Arrow") && list.length) {
        e.preventDefault();
        e.stopPropagation();
        const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
        choice =
          choice < 0 ? (d > 0 ? 0 : list.length - 1) : (choice + d + list.length) % list.length;
        const p = world.plan.places.get(list[choice]!)!;
        this.pull(flow, p.x, p.z);
        this.say(`Lead it to: ${nameOf(c, list[choice]!)}. Enter draws the line.`);
      } else if (e.key === "Enter" && choice >= 0) {
        e.preventDefault();
        e.stopPropagation();
        this.pulled = null;
        this.draw({ flow, to: list[choice]! });
      }
    });
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      b.classList.add("held");
      const move = (m: PointerEvent): void => {
        const g = ground(this.engine.camera, innerWidth, innerHeight, m.clientX, m.clientY, 2);
        if (g) this.pull(flow, g.x, g.z);
      };
      const up = (m: PointerEvent): void => {
        b.removeEventListener("pointermove", move);
        b.removeEventListener("pointerup", up);
        b.removeEventListener("pointercancel", up);
        const target = this.pulled?.to;
        this.pulled = null;
        if (target && m.type === "pointerup") this.draw({ flow, to: target });
        else {
          world.state(session.state, false);
          this.mark();
        }
      };
      b.addEventListener("pointermove", move);
      b.addEventListener("pointerup", up);
      b.addEventListener("pointercancel", up);
    });
  }

  private pull(flow: string, x: number, z: number): void {
    const { world } = this;
    world.pull(flow, x, z);
    let to: string | null = null;
    let least = 1.8;
    for (const p of world.plan.places.values()) {
      const gap = gapTo(p, x, z) + (world.plan.courts.has(p.id) ? 1 : 0);
      if (gap < least) [least, to] = [gap, p.id];
    }
    this.pulled = { flow, to };
    const end = this.marks.querySelector<HTMLElement>(".end.held, .end:focus");
    const chip = this.chips.find((m) => m.el === end);
    if (chip) [chip.x, chip.z] = [x, z];
    const f = this.c.flows.get(flow)!;
    const why = to ? whyNot(this.c, this.session.state, f, to) : null;
    end?.classList.toggle("fits", !!to && !why);
    this.say(to ? (why ?? `To: ${nameOf(this.c, to)}`) : this.penText());
  }

  /** Puts the marks to where their things are on the screen. */
  private place(): void {
    const [w, h] = [innerWidth, innerHeight];
    const top = isPhone() && w < h ? 150 : 96;
    for (const m of this.chips) {
      let { x, y, z } = project(this.engine.camera, w, h, m.x, m.y, m.z);
      if (m.edge) {
        // Behind the camera: at the edge of its side.
        if (z < 0.5) {
          x = x < w / 2 ? 0 : w;
          y = h * 0.55;
        }
        const half = m.el.offsetWidth / 2 + 10;
        x = Math.max(half, Math.min(w - half, x));
        y = Math.max(top, Math.min(h - 190, y));
        z = 1;
      }
      m.el.style.visibility = z > 0 ? "" : "hidden";
      m.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    }
    if (this.mapped) this.spread();
    // Two signs in one place: the second one goes above.
    else
      for (let i = 1; i < this.chips.length; i++) {
        const b = this.chips[i]!;
        for (let k = 0; k < i; k++) {
          const [p, q] = [this.chips[k]!.el.getBoundingClientRect(), b.el.getBoundingClientRect()];
          if (p.right < q.left || q.right < p.left || p.bottom < q.top || q.bottom < p.top)
            continue;
          b.el.style.transform += ` translateY(${(p.top - q.bottom - 6).toFixed(1)}px)`;
        }
      }
  }

  /** On a small screen the ends of two lines can lie on each other: apart, so that a finger takes the one it means. */
  private spread(): void {
    const ends = this.chips.filter(
      (m) => m.el.classList.contains("end") && !m.el.classList.contains("held"),
    );
    const at = ends.map((m) => project(this.engine.camera, innerWidth, innerHeight, m.x, m.y, m.z));
    for (let i = 1; i < ends.length; i++)
      for (let k = 0; k < i; k++) {
        const [dx, dy] = [at[i]!.x - at[k]!.x, at[i]!.y - at[k]!.y];
        const far = Math.hypot(dx, dy);
        const more = (ends[i]!.el.offsetWidth + 2 - far) / 2;
        if (more <= 0) continue;
        const [ux, uy] = far > 0.5 ? [dx / far, dy / far] : [1, 0];
        for (const [j, way] of [
          [i, more],
          [k, -more],
        ] as const) {
          at[j]!.x += ux * way;
          at[j]!.y += uy * way;
          ends[j]!.el.style.transform =
            `translate(${at[j]!.x.toFixed(1)}px, ${at[j]!.y.toFixed(1)}px) translate(-50%, -50%)`;
        }
      }
  }

  /** Where a place is on the screen, in pixels. */
  spotOf(id: string): { x: number; y: number } {
    const p = this.world.plan.places.get(id)!;
    return project(this.engine.camera, innerWidth, innerHeight, p.x, p.y, p.z);
  }

  /** For stills of the game itself: `shot=play&go=f1,f2&draw=f4:counter&map&far=9&turn=30&run=6`. */
  pose(params: URLSearchParams): void {
    const goes = params.get("go")?.split(",") ?? [];
    let s = this.session;
    for (const move of goes)
      s = move === "swap" ? swap(this.c, s) : go(this.c, s, move === "wait" ? null : move).session;
    for (const edit of params.get("draw")?.split(",") ?? []) {
      const [flow, to] = edit.split(":");
      const next = change(this.c, s, to ? { flow: flow!, to } : { turn: flow! });
      if (typeof next !== "string") s = next;
    }
    if (s !== this.session) {
      this.session = s;
      this.said = this.c.nodes.get(
        s.state.tokens.find((t) => t.id === liveOf(s))?.at ?? this.c.start,
      )!.text;
      this.troupe.reset(s, stuck(this.c, s));
      this.walk.at(s.state.tokens.find((t) => t.id === liveOf(s))!.at, []);
      this.refresh();
      this.stay();
      const lane = this.walk.lanes.find((l) => l.door.open);
      const along = Number(params.get("along") ?? 0);
      if (lane && along) {
        const at = spotOn(lane.way, along, this.spot);
        this.walk.x = at.x;
        this.walk.z = at.z;
        this.walk.move(0, 0);
        this.troupe.player.yaw = this.heading = at.yaw;
        this.height = this.walk.y;
      }
      this.eye.walk.yaw = this.heading;
    }
    if (params.has("turn")) this.eye.walk.yaw += (Number(params.get("turn")) * Math.PI) / 180;
    if (params.has("far")) this.eye.walk.far = Number(params.get("far"));
    if (params.has("tilt")) this.eye.walk.pitch = Number(params.get("tilt"));
    // Only the world, and the camera stays where it was put.
    if (params.has("bare")) document.body.classList.add("bare");
    this.eye.drag(0, 0, 1);
    if (params.has("map")) this.setMap(true);
    if (this.screen === "case") this.eye.set(this.mapped ? "map" : "walk", true);
    if (params.has("at")) {
      this.stop = this.stops.indexOf(params.get("at")!);
      const { x, z } = this.stand(this.stop);
      this.troupe.player.put(x, this.world.plan.places.get(this.stops[this.stop]!)!.y, z);
      this.showStop();
    }
  }

  // What one can do

  /** The hare goes there by itself. */
  follow(flow: string): void {
    if (this.screen !== "case" || this.mapped || this.troupe.busy) return;
    this.goal = null;
    this.walk.follow = flow;
  }

  /** A beat: along a flow whose end the hare has reached, or null to wait. */
  private beat(move: Move, walked = false): void {
    const { c, session: before, troupe, world, walk } = this;
    if (this.screen !== "case" || this.mapped || troupe.busy) return;
    const { session, events } = go(c, before, move);
    if (session === before) return this.sound.play("no");
    this.session = session;
    const turn = ++this.turn;
    const live = liveOf(before);
    const first = events.find((e) => e.type === "arrive" && e.token === live);
    if (first?.type === "arrive") {
      walk.at(first.node, [], true);
      if (walk.place.form !== "disc" || !walked) this.goal = walk.rest();
      else this.goal = { x: walk.place.x, z: walk.place.z };
    } else walk.doors([]);
    world.doors([]);
    const line = tell(c, before, session, events);
    if (line) this.said = line;
    this.say(this.said);
    this.marks.replaceChildren();
    this.chips = [];
    troupe.play(events, before, session, walked, () => {
      if (turn !== this.turn) return;
      this.land();
    });
  }

  /** After a beat has been shown. */
  private land(): void {
    const { session, troupe, walk, c } = this;
    if (session.state.over) return this.finish();
    const { player } = troupe;
    // It may have flown, or another one is led now.
    walk.x = player.x;
    walk.z = player.z;
    troupe.reset(session, stuck(c, session));
    this.refresh();
    if (Math.hypot(walk.x - player.x, walk.z - player.z) > 0.6) this.stay();
    if (idle(c, session)) this.wait = 0.35;
  }

  private jump(to: Session, line = ""): void {
    this.turn++;
    this.session = to;
    if (line) this.said = line;
    const { troupe, walk, c } = this;
    const was = troupe.player;
    const [x, z] = [walk.x, walk.z];
    troupe.reset(to, stuck(c, to));
    if (troupe.player !== was) [walk.x, walk.z] = [troupe.player.x, troupe.player.z];
    this.refresh();
    if (Math.hypot(walk.x - x, walk.z - z) > 0.5) {
      this.eye.cut();
      this.world.burst(walk.x, walk.y + 0.4, walk.z, 14);
    }
    this.stay();
    if (idle(c, to)) this.wait = 0.6;
  }

  undo(): void {
    if (this.screen !== "case" || this.troupe.busy || !this.session.past) return;
    let to = undo(this.session);
    // Beats that passed by themselves are taken back with the one before.
    while (to.past && idle(this.c, to)) to = undo(to);
    const token = to.state.tokens.find((t) => t.id === liveOf(to))!;
    this.sound.play("lose");
    this.jump(to, this.c.nodes.get(token.at)!.text || " ");
    if (this.mapped) this.say(this.penText());
  }

  swap(): void {
    if (!this.session.split || this.troupe.busy) return;
    this.sound.play("flip");
    this.flash();
    this.jump(
      swap(this.c, this.session),
      "Time goes back. The other one does again what you did before.",
    );
  }

  private takeOver(id: string, at: number): void {
    if (this.troupe.busy) return;
    this.sound.play("flip");
    this.flash();
    this.jump(
      takeOver(this.c, this.session, id, at),
      "Time goes back to this beat. What came after it is forgotten.",
    );
  }
  private flash(): void {
    const veil = el(`<div class="veil"></div>`);
    veil.addEventListener("animationend", () => veil.remove());
    this.hud.append(veil);
  }

  private refuse(flow: string): void {
    const door = this.doors.find((d) => d.flow.id === flow);
    if (!door || this.refused === flow) return;
    this.refused = flow;
    this.sound.play("no");
    this.troupe.player.act("shrug");
    const lacks = (door.flow.when ?? []).filter(
      (t) => t.has && !this.session.state.bag[this.c.pool]!.includes(t.item),
    );
    this.say(
      lacks.length
        ? `Closed. This gate wants: ${lacks.map((t) => ITEMS[t.item]!.toLowerCase()).join(" and ")}.`
        : "Closed. Another gate is open for you.",
    );
  }

  /** Up to the whole diagram, where lines can be drawn anew, or down again. */
  setMap(on: boolean): void {
    if (this.screen !== "case" || this.troupe.busy || on === this.mapped) return;
    this.sound.play("flip");
    this.mapped = on;
    this.walk.follow = this.goal = null;
    this.pulled = null;
    if (on) this.fitMap();
    this.eye.set(on ? "map" : "walk");
    document.body.classList.toggle("mapped", on);
    this.world.state(this.session.state, false);
    this.refresh();
    if (on) this.say(this.penText());
  }
  /** The whole diagram, clear of what the page shows above and below it. */
  private fitMap(): void {
    const { min, max } = this.world.plan;
    const { map } = this.eye;
    const [w, d] = [max[0] - min[0] + 6, max[1] - min[1] + 6];
    const tall = Math.max(d / 0.74, (w / innerWidth) * innerHeight);
    map.x = (min[0] + max[0]) / 2;
    map.z = (min[1] + max[1]) / 2 + tall * 0.025;
    // Beside the lesson's card, which would cover the place where the line belongs.
    if (this.taught && innerWidth > innerHeight) map.x -= (tall * 0.16 * innerWidth) / innerHeight;
    map.far = tall / 2 / Math.tan(map.fov / 2);
  }

  private penText(): string {
    const { session, c } = this;
    if (session.split)
      return "The whole diagram. Lines cannot be redrawn while there are two of you.";
    const ink = inkLeft(c, session.state);
    const loose = [...c.nodes.values()].some((n) => n.loose);
    const line = [...c.flows.values()].some((f) => f.loose);
    if (!loose && !line) return "The whole diagram.";
    const what = loose
      ? "Press the red gateway to turn it."
      : "Drag the red end of a bridge to another shape.";
    return ink
      ? `${what} You have ink for ${ink} change${ink > 1 ? "s" : ""}.`
      : "No ink left. What you put back where it was gives its ink back.";
  }

  /** Draws a line anew or turns a gateway. */
  draw(edit: Edit): void {
    const to = change(this.c, this.session, edit);
    if (typeof to === "string") {
      this.sound.play("no");
      this.world.state(this.session.state, false);
      this.refresh();
      this.say(to);
      return;
    }
    this.sound.play("tie");
    this.jump(to);
    this.say(this.penText());
  }

  hint(): void {
    if (this.screen !== "case") return;
    const { hints } = this.c;
    if (!hints.length) return;
    this.said = `Hint ${this.hints + 1} of ${hints.length}. ${hints[this.hints]}`;
    this.hints = (this.hints + 1) % hints.length;
    this.say(this.said);
  }

  private finish(): void {
    const { over, beat } = this.session.state;
    this.screen = "end";
    const turn = ++this.turn;
    const { player } = this.troupe;
    const { eye } = this;
    Object.assign(eye.tour, {
      x: player.x,
      y: player.y + 1.1,
      z: player.z,
      yaw: eye.walk.yaw,
      pitch: 0.16,
      far: 5.6,
      fov: 0.8,
    });
    eye.set("tour");
    document.body.classList.add("over");
    this.marks.replaceChildren();
    this.chips = [];
    const wait = (run: () => void): void =>
      void setTimeout(() => turn === this.turn && run(), this.calm ? 0 : over!.good ? 2100 : 1300);
    if (!over!.good) {
      wait(() =>
        this.sheet(
          `<p class="stampline wrong">An end, but not the happy one</p><p>${escape(over!.text)}</p>`,
          [
            [
              "One step back",
              () => {
                this.back();
                this.undo();
              },
            ],
            [
              "From the start",
              () => {
                this.back();
                this.start();
              },
            ],
          ],
        ),
      );
      return;
    }
    this.saved = closeCase(this.saved, this.id, beat);
    save(this.saved);
    const next = CASES[CASES.indexOf(this.id as CaseId) + 1];
    const happy = beat <= this.c.par;
    wait(() =>
      this.sheet(
        `<div class="seal" aria-hidden="true">Case<br>closed</div>
         <p class="stampline">${escape(this.c.name)} · ${escape(this.c.since)} to tonight</p>
         <p>${escape(over!.text)}</p>
         <p class="small">${
           happy
             ? `${beat} beats. That is the happy path: nobody can do it in fewer.`
             : `Closed in ${beat} beats. The happy path has ${this.c.par}.`
         }</p>`,
        [
          next
            ? [`Case ${CASES.indexOf(next) + 1}`, () => this.travel(next)]
            : ["To the Ministry", () => this.travel("ministry")],
          [
            "Once more",
            () => {
              this.back();
              this.start();
            },
          ],
          ...(next
            ? [["The Ministry", () => this.travel("ministry")] as [string, () => void]]
            : []),
        ],
        "closed",
      ),
    );
  }
  private back(): void {
    this.screen = "case";
    this.dress("case");
    this.eye.set("walk");
  }

  private sheet(html: string, buttons: [string, () => void][], className = ""): void {
    this.page.querySelector(".cover")?.remove();
    const cover = el(
      `<div class="cover ${className}"><section class="sheet" role="dialog" aria-modal="true">${html}<div class="row"></div></section></div>`,
    );
    buttons.forEach(([text, run], i) =>
      cover.querySelector(".row")!.append(
        button(i ? "plain" : "main", escape(text), () => {
          cover.remove();
          run();
        }),
      ),
    );
    this.page.append(cover);
    cover.querySelector<HTMLElement>(".main")!.focus({ preventScroll: true });
  }

  // Hands

  private tap(px: number, py: number): void {
    const { engine, world } = this;
    const { player } = this.troupe;
    const at = (id: string): boolean => {
      const p = world.plan.places.get(id)!;
      const g = ground(engine.camera, innerWidth, innerHeight, px, py, p.y);
      return !!g && gapTo(p, g.x, g.z) < 0.8;
    };
    if (this.screen === "ministry") {
      const to = this.stops.findIndex(at);
      if (to >= 0) this.runTo(to);
      return;
    }
    if (this.screen !== "case" || this.mapped) return;
    if (this.troupe.busy) {
      this.troupe.haste = 3;
      return;
    }
    for (const { flow, to, open: free } of this.doors)
      if (at(to)) {
        if (free) this.follow(flow.id);
        else {
          this.refused = "";
          this.refuse(flow.id);
        }
        return;
      }
    // Somewhere on the ground: along the way that lies there, or just there.
    const g = ground(engine.camera, innerWidth, innerHeight, px, py, player.y);
    if (!g || Math.hypot(g.x - player.x, g.z - player.z) > 40) return;
    for (const lane of this.walk.lanes)
      for (let d = 1; d < lane.way.length; d += 1) {
        spotOn(lane.way, d, this.spot);
        if (Math.hypot(this.spot.x - g.x, this.spot.z - g.z) > 1.3) continue;
        if (lane.door.open) this.follow(lane.door.flow.id);
        return;
      }
    if (gapTo(this.walk.place, g.x, g.z) < 0.5) {
      this.walk.follow = null;
      this.goal = g;
    }
  }

  private key(key: string): void {
    if (this.card.open || this.page.querySelector(".cover")) return;
    if (this.screen === "ministry") {
      if (key === "Enter" || key === " ") this.page.querySelector<HTMLElement>(".main")?.click();
      if (key === "ArrowRight" || key === "ArrowDown" || key === "d" || key === "s") this.go(1);
      if (key === "ArrowLeft" || key === "ArrowUp" || key === "a" || key === "w") this.go(-1);
      return;
    }
    if (this.screen !== "case") return;
    if (key === "Escape") return this.mapped ? this.setMap(false) : this.travel("ministry");
    const ways = this.doors.filter((d) => d.open);
    if (key === "Enter") {
      // In the lesson it skips the step.
      if (this.coach?.element.hidden === false) return;
      if (this.troupe.busy) this.troupe.haste = 3;
      else if (ways.length === 1) this.follow(ways[0]!.flow.id);
      else if (ways.length > 1) this.say(chooseText(this.c, ways));
      return;
    }
    const nth = Number(key);
    if (nth >= 1 && ways[nth - 1]) return this.follow(ways[nth - 1]!.flow.id);
    const keys: Record<string, () => void> = {
      m: () => this.setMap(!this.mapped),
      u: () => this.undo(),
      h: () => this.hint(),
      t: () => this.session.split && this.beat(null),
      c: () => this.swap(),
    };
    keys[key.toLowerCase()]?.();
  }

  // Every frame

  controls(out: Parameters<Hands["read"]>[0]): void {
    this.hands.read(out);
  }

  update({ dt: passed, time, drawn }: GameFrame): void {
    let dt = passed;
    if (this.waiting === drawn) {
      this.waiting = !drawn;
      document.body.classList.toggle("waiting", !drawn);
    }
    const { engine, eye, troupe, world } = this;
    const { player } = troupe;
    const covered = this.card.open || !!this.page.querySelector(".cover");
    if (this.card.open) dt = 0;
    if (this.coach) {
      // The sheet of a happy end says what comes next.
      if (covered && !this.card.open && this.session.state.over?.good) {
        setLearned(GAME);
        this.unteach();
      } else {
        this.coach.element.hidden = covered;
        if (!covered) this.coach.update(dt);
      }
    }
    // The shell offers its own buttons, to stop and for the graphics, where nothing is being played.
    this.shell.paused = covered || this.screen === "ministry" || !!this.shell.move;
    this.hands.sync(this.screen === "case" && !this.mapped, dt);
    if (this.screen === "ministry") for (let i = 0; i < this.rush; i++) this.roam(dt, time);
    else for (let i = 0; i < this.rush; i++) if (!troupe.flies(player)) this.lead(dt);
    if (this.screen === "end" && !this.calm) eye.tour.yaw += dt * 0.16;
    for (let i = 0; i < this.rush; i++) troupe.update(dt);
    if (this.wait > 0 && !this.mapped && (this.wait -= dt) <= 0 && this.screen === "case")
      this.beat(null);
    eye.update(
      dt,
      player.x,
      player.y - this.hop + 1.25,
      player.z,
      this.speed > 1 && this.screen === "case" ? this.heading : null,
    );
    eye.apply(engine.camera, innerWidth / innerHeight);
    const { above } = eye;
    const { environment, lens } = engine;
    environment.mist.density = world.mood.mist * (1 - above);
    environment.fogDensity = world.mood.haze * (1 - 0.8 * above);
    lens.aperture = 0;
    world.update(dt, time, player.x, player.z);
    if (this.chips.length) this.place();
  }

  /** Leads the hare by hand, along a way, or to where it comes to rest. */
  private lead(dt: number): void {
    const { walk, troupe, eye } = this;
    const { player } = troupe;
    const { hands } = this.sim;
    const free = this.screen === "case" && !this.mapped && !player.stone && !this.card.open;
    const push = free ? Math.hypot(hands.x, hands.y) : 0;
    let went: number | null = null;
    const pace = (want: number): number => {
      this.speed += (want - this.speed) * (1 - Math.exp(-(want > this.speed ? 7 : 12) * dt));
      return this.speed * dt;
    };
    if (push > 0.12) {
      walk.follow = this.goal = null;
      const { yaw } = eye.now;
      const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
      const [dx, dz] = [s * hands.y - c * hands.x, c * hands.y + s * hands.x];
      const step = pace(RUN * Math.min(1, push));
      const { x, z } = walk;
      walk.move((dx / push) * step, (dz / push) * step);
      went = Math.atan2(dx, dz);
      // Against an edge it does not run on the spot.
      const real = Math.hypot(walk.x - x, walk.z - z) / Math.max(dt, 0.001);
      if (dt > 0 && real < this.speed) this.speed = Math.max(real, this.speed * 0.4);
    } else if (walk.follow !== null) went = walk.auto(pace(RUN))?.yaw ?? null;
    else if (this.goal) {
      const { x, z } = this.goal;
      const left = Math.hypot(x - walk.x, z - walk.z);
      went = walk.to(x, z, pace(Math.min(RUN, 0.8 + left * 3)))?.yaw ?? null;
      if (left < 0.12) this.goal = null;
    } else pace(0);
    if (went !== null) {
      this.heading = went;
      player.yaw = turnSoft(player.yaw, went, 13 * dt);
    }
    if (free && hands.buttons & HOP && this.up === null) {
      this.up = 6.6;
      this.sound.play("hop");
    }
    if (this.up !== null) {
      this.up -= 19 * dt;
      this.hop += this.up * dt;
      if (this.hop <= 0) {
        this.hop = 0;
        this.up = null;
        player.land();
      }
    }
    this.height += (walk.y - this.height) * (1 - Math.exp(-16 * dt));
    player.put(walk.x, this.height + this.hop, walk.z);
    player.rise = this.up;
    player.speed = this.speed < 0.15 ? 0 : this.speed;
    if (!free) return;
    if (walk.reached !== null && !troupe.busy) return this.beat(walk.reached, true);
    let near = "";
    for (const lane of walk.lanes)
      if (!lane.door.open) {
        spotOn(lane.way, lane.end, this.spot);
        if (Math.hypot(this.spot.x - walk.x, this.spot.z - walk.z) < 0.9) near = lane.door.flow.id;
      }
    if (near) this.refuse(near);
    else if (this.refused) this.refused = "";
  }
}

export async function createGame(engine: Engine, sim: PathSim, shell: Shell): Promise<GameParts> {
  const game = new Game(engine, sim, shell);
  Object.assign(globalThis, { happypath: game });
  const wanted = new URLSearchParams(location.search).get("case");
  if (wantsLesson()) await game.enter(engine, "letter", true);
  else await game.enter(engine, CASES.includes(wanted as CaseId) ? (wanted as CaseId) : "ministry");
  game.pose(new URLSearchParams(location.search));
  return game;
}
