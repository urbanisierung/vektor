/** The game: what a finger or a key means, and what the page shows around the picture. */
import { type CaseId, CASES, loadCase, loadMinistry } from "../cases";
import { iconSvg, ITEMS } from "../look/icons";
import { Stage } from "../look/stage";
import type { Case, Point } from "../rules/bpmn";
import { type Edit, inkLeft, whyNot } from "../rules/play";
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
import { closeCase, load, save } from "./save";
import { Sound } from "./sound";
import { tell } from "./tell";

/** The same as in game.css. */
const WIDE = "(orientation: landscape) and (min-width: 640px)";

type Screen = "ministry" | "file" | "case" | "end";

const el = <T extends HTMLElement>(html: string): T => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild as T;
};
const escape = (text: string): string => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export class Game {
  readonly stage: Stage;
  screen: Screen = "ministry";
  id: CaseId = "letter";
  c!: Case;
  session!: Session;
  pen = false;
  /** A beat is being shown. */
  busy = false;
  private saved = load();
  private readonly sound = new Sound(this.saved.muted);
  private hints = 0;
  /** What was tapped while a beat was shown. */
  private queued: (() => void) | null = null;
  /** Goes up with every change of place, so that old promises know they are late. */
  private turn = 0;
  private said = "";

  constructor(
    canvas: HTMLCanvasElement,
    private readonly hud: HTMLElement,
  ) {
    this.stage = new Stage(canvas);
    this.stage.onSound = (name, p) => this.sound.play(name, p.y / 820);
    this.listen(canvas);
    addEventListener("resize", () => this.layout());
    this.ministry();
  }

  // Screens

  ministry(): void {
    this.turn++;
    this.screen = "ministry";
    this.pen = false;
    this.busy = false;
    document.body.className = "ministry";
    const c = loadMinistry();
    this.layout();
    this.stage.open(c, open(c).state, true);
    const { view } = this.stage;
    view.closed = new Set(CASES.filter((id) => id in this.saved.best));
    view.next = CASES.find((id) => !view.closed.has(id)) ?? null;
    // The way that has been walked is lit.
    for (const flow of c.flows.values()) {
      const from = flow.from === c.start || view.closed.has(flow.from);
      if (from) view.seen.add(flow.id);
    }
    const all = view.closed.size === CASES.length;
    const next = view.next as CaseId | null;
    const names = CASES.map((id) => c.nodes.get(id)!.name);
    this.hud.replaceChildren(
      el(`<div class="menu">
        <header><h1>Happy Path</h1><p>${
          all
            ? "Every case is closed. Only the Ministry itself still has no end."
            : "You are the token. Every story in here is stuck in its process. Bring it to its end."
        }</p></header>
        <footer>
          ${next ? `<button class="play main">Case ${CASES.indexOf(next) + 1}: ${escape(c.nodes.get(next)!.name)}</button>` : `<button class="play main" data-last>“And then?”</button>`}
          <button class="round" data-do="sound" aria-label="Sound"></button>
        </footer>
        <nav class="hidden" aria-label="All cases">${CASES.map((id, i) => `<button data-case="${id}">Case ${i + 1}: ${escape(names[i]!)}</button>`).join("")}</nav>
      </div>`),
    );
    this.hud
      .querySelector<HTMLElement>(".play")!
      .addEventListener("click", () => (next ? this.file(next) : this.outlook()));
    for (const b of this.hud.querySelectorAll<HTMLElement>("[data-case]"))
      b.addEventListener("click", () => this.file(b.dataset["case"] as CaseId));
    this.wireSound();
  }

  /** After the last case: the door that is not built yet. */
  private outlook(): void {
    this.sheet(
      `<p class="stampline">The Ministry of Loose Ends</p><h2>And then?</h2>
       <p>You follow the last line. It leads out of the drawing and into the dark, and no end event was ever put there. All these stories were stuck because the house they live in is stuck.</p>
       <p>Somebody will have to go in and decide where it ends. Not on paper.</p>`,
      [["Back", () => this.ministry()]],
    );
  }

  /** The file of a case, before one steps in. */
  file(id: CaseId): void {
    this.turn++;
    this.id = id;
    this.c = loadCase(id);
    this.screen = "file";
    const best = this.saved.best[id];
    this.sheet(
      `<p class="stampline">Case ${CASES.indexOf(id) + 1} of ${CASES.length} · open since ${escape(this.c.since)}</p>
       <h2>${escape(this.c.name)}</h2><p>${escape(this.c.story)}</p>
       ${best ? `<p class="small">Closed in ${best} beats. The happy path has ${this.c.par}.</p>` : ""}`,
      [
        ["Step in", () => this.start()],
        ["Not now", () => this.ministry()],
      ],
    );
  }

  /** Where the picture has room: under and over the words, or beside them where it is wide. */
  private layout(): void {
    const wide = matchMedia(WIDE).matches;
    if (wide)
      this.stage.inset = {
        top: 12,
        bottom: 12,
        left: Math.min(400, Math.max(300, innerWidth * 0.3)),
      };
    else if (this.screen === "ministry") this.stage.inset = { top: 140, bottom: 74, left: 0 };
    else if (this.screen === "end")
      // The closed file lies over the lower half, the lit case above it.
      this.stage.inset = { top: 60, bottom: Math.min(400, innerHeight * 0.55), left: 0 };
    else this.stage.inset = { top: 96, bottom: 176, left: 0 };
  }

  private sheet(html: string, buttons: [string, () => void][], className = ""): void {
    this.hud.querySelector(".cover")?.remove();
    const cover = el(
      `<div class="cover ${className}"><section class="sheet" role="dialog" aria-modal="true">${html}<div class="row"></div></section></div>`,
    );
    buttons.forEach(([text, run], i) => {
      const b = el<HTMLButtonElement>(`<button class="${i ? "plain" : "main"}">${text}</button>`);
      b.addEventListener("click", () => {
        this.sound.wake();
        cover.remove();
        run();
      });
      cover.querySelector(".row")!.append(b);
    });
    this.hud.append(cover);
    cover.querySelector<HTMLElement>(".main")!.focus({ preventScroll: true });
  }

  start(): void {
    this.turn++;
    this.screen = "case";
    this.busy = false;
    this.queued = null;
    this.pen = false;
    this.hints = 0;
    this.session = open(this.c);
    document.body.className = "case";
    this.layout();
    this.stage.open(this.c, this.session.state);
    this.said = this.c.nodes.get(this.c.start)!.text;
    this.hud.replaceChildren(
      el(`<header class="top">
        <button class="round" data-do="leave" aria-label="Back to the Ministry"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <div class="title"><b>${escape(this.c.name)}</b><span class="beats"></span></div>
        <button class="round" data-do="sound" aria-label="Sound"></button>
        <ul class="tray" aria-label="You carry"></ul>
      </header>`),
      el(`<footer class="foot">
        <div class="twins" hidden></div>
        <p class="voice" aria-live="polite"></p>
        <div class="tools">
          <button data-do="undo"><svg viewBox="0 0 24 24"><path d="M9 7H5V3M5 7c4-5 14-4 14 4s-7 9-12 6"/></svg>Undo</button>
          <button data-do="pen"><svg viewBox="0 0 24 24"><path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/></svg><span>Redraw</span></button>
          <button data-do="wait"><svg viewBox="0 0 24 24"><path d="M7 4h10M7 20h10M8 4c0 6 8 6 8 16M16 4c0 6-8 6-8 16"/></svg>Wait</button>
          <button data-do="swap"><svg viewBox="0 0 24 24"><path d="M4 9h14l-4-4M20 15H6l4 4"/></svg>Change over</button>
          <button data-do="hint"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v1h6v-1a6 6 0 0 0-3-11z"/></svg>Hint</button>
        </div>
      </footer>`),
    );
    const actions: Record<string, () => void> = {
      leave: () => this.ministry(),
      undo: () => this.undo(),
      pen: () => this.setPen(!this.pen),
      wait: () => this.go(null),
      swap: () => this.swap(),
      hint: () => this.hint(),
    };
    for (const [name, run] of Object.entries(actions))
      this.button(name).addEventListener("click", (e) => {
        run();
        // Space and Enter belong to the game again after a click with the mouse.
        if (e.detail) (e.currentTarget as HTMLElement).blur();
      });
    this.wireSound();
    this.refresh();
  }

  private button(name: string): HTMLButtonElement {
    return this.hud.querySelector<HTMLButtonElement>(`[data-do="${name}"]`)!;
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
    });
  }

  /** Brings the page and the picture to where the session is. */
  private refresh(): void {
    const { session: s, c, stage } = this;
    const dead = stuck(c, s);
    stage.show(s, dead);
    const live = liveOf(s);
    const doorsOpen = stage.view.doors.some((d) => d.open);
    // One twin can do no more, the other can.
    const over = !!s.split && !doorsOpen && !idle(c, s) && !dead;
    if (dead)
      this.say(
        s.split
          ? "Neither of you gets any further. Tap an earlier beat of one of the two, and lead them differently."
          : "Deadlock. Nobody is coming, and nothing here will open. You have turned to stone. Undo, or redraw.",
      );
    else if (over) this.say(`${this.said} For now there is nothing more to do here: change over.`);
    else this.say(this.said);

    this.hud.querySelector(".beats")!.textContent = `Beat ${s.state.beat} · happy path ${c.par}`;
    const bag = s.state.bag[c.pool]!;
    const tray = this.hud.querySelector(".tray")!;
    const had = new Set([...tray.children].map((e) => (e as HTMLElement).dataset["item"]));
    tray.replaceChildren(
      ...bag.map((item) =>
        el(
          `<li data-item="${item}" class="${had.has(item) ? "" : "new"}">${iconSvg(item)}<span>${escape(ITEMS[item] ?? item)}</span></li>`,
        ),
      ),
    );
    this.button("undo").disabled = !s.past;
    const pen = this.button("pen");
    pen.disabled = !!s.split;
    pen.classList.toggle("on", this.pen);
    pen.classList.toggle("call", dead && !s.split);
    pen.querySelector("span")!.textContent = this.pen ? "Done" : `Redraw · ${inkLeft(c, s.state)}`;
    this.button("wait").hidden = !s.split;
    const other = this.button("swap");
    other.hidden = !s.split;
    other.classList.toggle("call", over);
    this.button("hint").hidden = !!s.split;

    const twins = this.hud.querySelector<HTMLElement>(".twins")!;
    twins.hidden = !s.split;
    if (!s.split) return;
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
    const voice = this.hud.querySelector<HTMLElement>(".voice")!;
    if (voice.textContent === text) return;
    voice.textContent = text;
    voice.classList.remove("fresh");
    void voice.offsetWidth;
    voice.classList.add("fresh");
  }

  // What one can do

  go(move: Move): void {
    if (this.screen !== "case" || this.pen) return;
    this.sound.wake();
    if (this.busy) {
      this.queued = () => this.go(move);
      this.stage.hurry();
      return;
    }
    const before = this.session;
    const { session, events } = go(this.c, before, move);
    if (session === before) {
      this.sound.play("no");
      return;
    }
    void this.show(before, session, events);
  }

  private async show(
    before: Session,
    session: Session,
    events: ReturnType<typeof go>["events"],
  ): Promise<void> {
    const turn = this.turn;
    this.session = session;
    this.busy = true;
    const line = tell(this.c, before, session, events);
    if (line) this.said = line;
    this.say(this.said);
    await this.stage.play(events, session, stuck(this.c, session));
    if (turn !== this.turn) return;
    this.busy = false;
    this.refresh();
    if (session.state.over) return this.finish();
    const queued = this.queued;
    this.queued = null;
    if (idle(this.c, session)) {
      // Only time can help: it goes on by itself.
      setTimeout(() => turn === this.turn && session === this.session && this.go(null), 260);
    } else queued?.();
  }

  private jump(to: Session, line = ""): void {
    this.turn++;
    this.busy = false;
    this.queued = null;
    this.session = to;
    if (line) this.said = line;
    this.refresh();
  }

  undo(): void {
    if (this.screen !== "case") return;
    let to = undo(this.session);
    // Beats that passed by themselves are taken back with the one before.
    while (to.past && idle(this.c, to)) to = undo(to);
    const token = to.state.tokens.find((t) => t.id === liveOf(to))!;
    this.jump(to, this.c.nodes.get(token.at)!.text || " ");
    this.sound.play("lose");
  }

  swap(): void {
    if (!this.session.split || this.busy) return;
    const to = swap(this.c, this.session);
    this.jump(to, "Time goes back. The other one does again what you did before.");
    this.sound.play("flip");
    this.goOn();
  }

  private takeOver(id: string, at: number): void {
    if (this.busy) return;
    this.jump(
      takeOver(this.c, this.session, id, at),
      "Time goes back to this beat. What came after it is forgotten.",
    );
    this.sound.play("flip");
    this.goOn();
  }

  private goOn(): void {
    const { session, turn } = this;
    if (idle(this.c, session))
      setTimeout(() => turn === this.turn && session === this.session && this.go(null), 500);
  }

  setPen(on: boolean): void {
    if (this.screen !== "case" || this.busy || this.session.split || on === this.pen) return;
    this.sound.wake();
    this.sound.play("flip");
    this.pen = on;
    this.stage.setPen(on);
    this.stage.view.picked = null;
    this.stage.pull(null, null, null);
    document.body.classList.toggle("pen", on);
    this.refresh();
    if (on) this.say(this.penText());
  }

  private penText(): string {
    const ink = inkLeft(this.c, this.session.state);
    const turn = [...this.c.nodes.values()].some((n) => n.loose);
    const what = turn ? "Tap the red gateway to turn it." : "Drag a red end to another shape.";
    return ink
      ? `${what} You have ink for ${ink} change${ink > 1 ? "s" : ""}.`
      : "No ink left. What you put back where it was gives its ink back.";
  }

  /** Draws a line anew or turns a gateway. */
  draw(edit: Edit): void {
    const to = change(this.c, this.session, edit);
    if (typeof to === "string") {
      this.sound.play("no");
      this.refresh();
      this.say(to);
      return;
    }
    this.sound.play("tie");
    this.jump(to);
    this.say(this.penText());
  }

  hint(): void {
    const { hints } = this.c;
    this.said = `Hint ${this.hints + 1} of ${hints.length}. ${hints[this.hints]}`;
    this.hints = (this.hints + 1) % hints.length;
    this.say(this.said);
  }

  private finish(): void {
    const { over, beat } = this.session.state;
    this.screen = "end";
    const turn = ++this.turn;
    if (!over!.good) {
      this.sheet(
        `<p class="stampline wrong">An end, but not the happy one</p><p>${escape(over!.text)}</p>`,
        [
          [
            "One step back",
            () => {
              this.screen = "case";
              this.undo();
            },
          ],
          ["From the start", () => this.start()],
        ],
      );
      return;
    }
    this.layout();
    document.body.classList.add("over");
    this.saved = closeCase(this.saved, this.id, beat);
    save(this.saved);
    const next = CASES[CASES.indexOf(this.id) + 1];
    const happy = beat <= this.c.par;
    setTimeout(
      () => {
        if (turn !== this.turn) return;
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
              ? [`Case ${CASES.indexOf(next) + 1}`, () => this.file(next)]
              : ["Back to the Ministry", () => this.ministry()],
            ["Once more", () => this.start()],
            ...(next ? [["The Ministry", () => this.ministry()] as [string, () => void]] : []),
          ],
          "closed",
        );
      },
      this.stage.calm ? 0 : 500,
    );
  }

  // Fingers, mouse and keys

  private listen(canvas: HTMLCanvasElement): void {
    const down = new Map<number, Point>();
    let moved = 0;
    let line: string | null = null;
    let apart = 0;
    canvas.addEventListener("pointerdown", (e) => {
      this.sound.wake();
      canvas.setPointerCapture(e.pointerId);
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = down.size > 1 ? 99 : 0;
      apart = 0;
      const p = this.stage.toCase(e.clientX, e.clientY);
      line = this.pen && down.size === 1 ? this.stage.looseAt(p) : null;
      if (down.size > 1) this.stage.pull(null, null, null);
    });
    canvas.addEventListener("pointermove", (e) => {
      const was = down.get(e.pointerId);
      const p = this.stage.toCase(e.clientX, e.clientY);
      if (!was) {
        if (e.pointerType === "mouse") canvas.style.cursor = this.cursor(p);
        return;
      }
      const [dx, dy] = [e.clientX - was.x, e.clientY - was.y];
      moved += Math.hypot(dx, dy);
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (down.size > 1) {
        const [a, b] = [...down.values()] as [Point, Point];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (apart) this.stage.pinch(d / apart);
        apart = d;
        return;
      }
      if (line) {
        const flow = this.c.flows.get(line)!;
        const over = this.stage.nodeAt(p);
        const fits = over && !whyNot(this.c, this.session.state, flow, over);
        this.stage.pull(line, p, fits ? over : null);
      } else if (moved > 9) this.stage.drag(dx, dy);
    });
    const up = (e: PointerEvent): void => {
      if (!down.delete(e.pointerId)) return;
      const p = this.stage.toCase(e.clientX, e.clientY);
      const held = line;
      line = null;
      this.stage.pull(null, null, null);
      if (e.type === "pointercancel" || down.size) return;
      const { view } = this.stage;
      if (held && moved > 12) {
        view.picked = null;
        const node = this.stage.nodeAt(p);
        if (node) this.draw({ flow: held, to: node });
      } else if (moved <= 9) {
        if (held) view.picked = view.picked === held ? null : held;
        else this.tap(p);
      }
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.stage.pinch(Math.exp(-e.deltaY * 0.0016));
      },
      { passive: false },
    );
    // Safari zooms the page with two fingers whatever the page says.
    for (const name of ["gesturestart", "dblclick"])
      document.addEventListener(name, (e) => e.preventDefault());
    addEventListener("keydown", (e) => this.key(e));
  }

  private cursor(p: Point): string {
    const node = this.stage.nodeAt(p);
    if (this.screen === "ministry") return CASES.some((id) => id === node) ? "pointer" : "default";
    if (this.screen !== "case") return "default";
    if (this.pen) {
      if (this.stage.looseAt(p)) return "grab";
      return node && this.c.nodes.get(node)!.loose ? "pointer" : "default";
    }
    return this.stage.view.doors.some((d) => d.open && d.to === node) ? "pointer" : "default";
  }

  private tap(p: Point): void {
    const node = this.stage.nodeAt(p, 14);
    if (this.screen === "ministry") {
      if (CASES.some((id) => id === node)) this.file(node as CaseId);
      else if (node === "nobody") this.outlook();
      return;
    }
    if (this.screen !== "case") return;
    const { view } = this.stage;
    if (this.pen) {
      if (view.picked && node) {
        const flow = view.picked;
        view.picked = null;
        this.draw({ flow, to: node });
      } else if (node && this.c.nodes.get(node)!.loose) this.draw({ turn: node });
      return;
    }
    if (this.busy) {
      this.queued = () => this.tap(p);
      this.stage.hurry();
      return;
    }
    const ways = view.doors.filter((d) => d.open);
    const door = ways.find((d) => d.to === node) ?? view.doors.find((d) => d.to === node);
    // With a single way on, a tap anywhere will do.
    if (door?.open || (!door && ways.length === 1)) this.go((door ?? ways[0]!).flow.id);
    else if (door) {
      this.sound.play("no");
      const lacks = (door.flow.when ?? []).filter(
        (t) => t.has && !this.session.state.bag[this.c.pool]!.includes(t.item),
      );
      this.say(
        lacks.length
          ? `Closed. This door wants: ${lacks.map((t) => ITEMS[t.item]!.toLowerCase()).join(" and ")}.`
          : "Closed. Another door is open for you.",
      );
    } else if (ways.length > 1) this.say("Two ways are ways. Tap the one you want.");
  }

  private key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      if (this.pen) this.setPen(false);
      else if (this.screen !== "ministry") this.ministry();
      return;
    }
    if (this.screen !== "case") return;
    const onButton = document.activeElement instanceof HTMLButtonElement;
    const ways = this.stage.view.doors.filter((d) => d.open);
    const arrows: Record<string, Point> = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
    };
    const way = arrows[e.key];
    if (way) {
      e.preventDefault();
      // The way that starts out most in this direction.
      let best = 0.5;
      let found: string | null = null;
      for (const door of ways) {
        const { points } = this.stage.view.tracks.get(door.flow.id)!;
        const [a, b] = [points[0]!, points[1]!];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const fit = ((b.x - a.x) * way.x + (b.y - a.y) * way.y) / d;
        if (fit > best) [best, found] = [fit, door.flow.id];
      }
      if (found) this.go(found);
      return;
    }
    if ((e.key === " " || e.key === "Enter") && !onButton) {
      e.preventDefault();
      if (ways.length === 1) this.go(ways[0]!.flow.id);
      return;
    }
    const keys: Record<string, () => void> = {
      u: () => this.undo(),
      r: () => this.setPen(!this.pen),
      h: () => this.hint(),
      w: () => this.session.split && this.go(null),
      c: () => this.swap(),
    };
    keys[e.key.toLowerCase()]?.();
  }
}
