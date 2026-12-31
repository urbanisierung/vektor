/** Everything that lies over the world except the menu and the terminals, and what of it is kept. */
import { type PageId, timeOfDay } from "@vektor/incidents";
import { type Book, createBook } from "../book/book";
import type { Right } from "../building/plan";
import type { ClusterClient } from "../cluster/client";
import { el } from "../dom";
import { createPhone, type Phone } from "../phone/phone";
import type { Sound } from "../sound/sound";
import { type Content, problemOf } from "../story/content";
import { store, type Stored } from "../story/store";
import { createBoard } from "../story/ui/board";
import { createErrands } from "../story/ui/errands";
import { createLesson, type LessonStep } from "../story/ui/lesson";
import { createMap } from "../story/ui/map";
import { createQuest, type Quest } from "../story/ui/quest";
import { createResults } from "../story/ui/results";
import type { Deed, Phase, StoryView } from "../story/view";
import { createSide, type SideTab } from "./side";

export type DialogName = "board" | "results" | "map";

export interface Hud {
  readonly quest: Quest;
  readonly book: Book;
  readonly phone: Phone;
  readonly view: StoryView | undefined;
  readonly side: SideTab | null;
  readonly dialog: DialogName | null;
  /** Opens it, or closes it when it is open. */
  toggle(tab: SideTab): void;
  open(name: DialogName, at?: { x: number; y: number; z: number; yaw: number }): void;
  /** Closes the uppermost of dialog and side panel. False when there was none. */
  close(): boolean;
  did(step: LessonStep): void;
  skipLesson(): void;
  hint(): void;
  /** Asks Bob for the badge of a door. */
  knock(right: Right): void;
  /** Pages from the building into the binder. */
  take(pages: readonly PageId[]): void;
  /** Stores the progress now. */
  save(): void;
}

export interface HudEvents {
  /** The mouse is needed, or not any more. */
  free(mouse: boolean): void;
  /** The pages that can still be found, or the phase, have changed. */
  changed(view: StoryView): void;
  /** The postmortem comes now. */
  finished(): void;
  /** Something that the lessons ask for, each time. */
  did(step: LessonStep): void;
  /** A command was copied out of the handbook. */
  copied(command: string): void;
}

/** Seconds on hold before the music starts. */
const HOLD = 3;

export function createHud(
  root: HTMLElement,
  content: Content,
  cluster: ClusterClient,
  sound: Sound,
  stored: Stored,
  on: HudEvents,
): Hud {
  let view: StoryView | undefined;
  let dialog: DialogName | null = null;
  let phase: Phase | undefined;
  let problem = "";
  let hold = 0;

  const did = (step: LessonStep): void => {
    lesson.did(step);
    on.did(step);
  };
  const deed = (what: Deed): void => {
    if (what.type === "say") did("talk");
    cluster.deed(what);
  };
  const play = sound.play.bind(sound);
  const out = { deed, sound: play };
  const save = (): void => store(stored);

  const quest = createQuest(content, out);
  const errands = createErrands(content, out);
  quest.corner.append(errands.element);
  const lesson = createLesson(stored.lessons, {
    sound: play,
    finished(steps) {
      stored.lessons = [...steps];
      save();
    },
  });
  // The words of the introduction follow what is in use.
  const words = (): void => lesson.touch(root.classList.contains("touching"));
  new MutationObserver(words).observe(root, { attributeFilter: ["class"] });
  words();
  const phone = createPhone(content, { ...out, open: () => side.show("phone") });
  const book = createBook(content, {
    sound: play,
    copied(command) {
      play("button");
      on.copied(command);
    },
  });
  book.add(stored.pages);

  const free = (): void => on.free(side.open !== null || dialog !== null);
  const closeDialog = (): void => {
    if (!dialog) return;
    dialogs[dialog].close();
    dialog = null;
    free();
  };
  const outOf = { ...out, close: closeDialog };
  const board = createBoard(content, outOf);
  const results = createResults(content, { ...outOf, board: () => open("board") });
  const map = createMap(content, outOf);
  const dialogs = { board, results, map };

  phone.toasts.classList.add("over-toasts");
  phone.calls.classList.add("over-calls");
  root.append(quest.element, lesson.element, phone.calls, phone.toasts);
  const side = createSide(
    root,
    { book: book.element, phone: phone.element },
    {
      changed(tab) {
        phone.shown(tab === "phone");
        if (tab === "book") did("handbook");
        if (tab) play("page-turn");
        free();
      },
      close: () => side.show(null),
    },
  );
  const layer = el("div", "dialogs", board.element, results.element, map.element);
  root.append(layer);

  const open: Hud["open"] = (name, at) => {
    if (!view || dialog === name) return;
    if (dialog) dialogs[dialog].close();
    dialog = name;
    if (name === "map") map.open(view, at ?? { x: 0, y: 0, z: 0, yaw: 0 });
    else dialogs[name as "board" | "results"].open(view);
    if (name === "board") did("board");
    free();
  };

  /** Elevator music for everybody who waits for an answer. */
  const listen = (now: StoryView): void => {
    const waiting = now.talks.some((t) => t.matters && t.options.length === 0);
    if (waiting && !hold) hold = window.setTimeout(() => sound.music(true), HOLD * 1000);
    else if (!waiting && hold) {
      window.clearTimeout(hold);
      hold = 0;
      sound.music(false);
    }
  };

  cluster.view.onChange(() => phone.time(timeOfDay(cluster.view.now)));
  cluster.onStory({
    said: (line) => phone.take(line),
    typing: (who, is) => phone.typing(who, is),
    view(now) {
      view = now;
      quest.update(now);
      errands.update(now);
      phone.update(now);
      if (dialog === "board") board.update(now);
      listen(now);
      const id = `${now.incident}/${now.problem}/${now.phase === "broken"}`;
      if (id !== problem) {
        problem = id;
        book.suggest(problemOf(content, now)?.pages ?? []);
      }
      if (now.phase !== phase) {
        if (now.phase === "breaking" || (now.phase === "broken" && phase === "loading"))
          play("breaks");
        if (now.phase === "solved") play("solved");
        if (now.phase === "done" && phase) {
          play("victory");
          on.finished();
          open("results");
        }
        phase = now.phase;
      }
      stored.story = now.save;
      save();
      on.changed(now);
    },
  });

  return {
    quest,
    book,
    phone,
    get view() {
      return view;
    },
    get side() {
      return side.open;
    },
    get dialog() {
      return dialog;
    },
    toggle: (tab) => side.show(side.open === tab ? null : tab),
    open,
    close() {
      if (dialog) closeDialog();
      else if (side.open) side.show(null);
      else return false;
      return true;
    },
    save,
    did,
    skipLesson: () => lesson.dismiss(),
    hint() {
      if (view?.phase === "broken" && view.hintsLeft > 0) deed({ type: "hint" });
      else play("denied");
    },
    knock(right) {
      play("denied");
      deed({ type: "knock", right });
      phone.turnTo("bob");
      side.show("phone");
    },
    take(pages) {
      const fresh = book.add(pages, true);
      if (fresh.length === 0) return;
      play("page-taken");
      stored.pages = [...book.pages];
      save();
      did("page");
      const first = content.pages.get(fresh[0]!)!;
      quest.say(
        fresh.length === 1
          ? `“${first.title}”. Into the binder it goes.`
          : `${fresh.length} pages, “${first.title}” on top. Somebody has to read this. It is me.`,
      );
      if (view) on.changed(view);
    },
  };
}
