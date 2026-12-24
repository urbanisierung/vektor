/**
 * The display over the picture: reads the sim and the hands five times a second into signals. The components come with
 * the first picture already standing, in a chunk of their own.
 */
import { Fault, Stat, type City } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import { createSound } from "../sound/sound";
import type { CityCamera } from "../view/camera";
import { apply } from "./apply";
import { record } from "./history";
import { buildingAt, newsFrom, numbers, type Numbers } from "./data";
import { escape } from "./escape";
import { createGameState, type GameState } from "./game-state";
import { afterRender, thumbnail } from "./picture";
import type { Line, PanelHands } from "./ports";
import { downloadPicture, downloadSave } from "./saves/file";
import { loadSettings, saveSettings } from "./saves/settings";
import { later, openStore, type SlotId } from "./saves/store";
import { heard, sceneOf } from "./scene";
import * as show from "./ui/store";
import { createVoices } from "./voices";

const SAYS: Readonly<Record<number, string>> = {
  [Fault.short]: "Too short",
  [Fault.outside]: "Outside the city limits",
  [Fault.water]: "Water in the way",
  [Fault.steep]: "Too steep",
  [Fault.occupied]: "Something is in the way",
  [Fault.money]: "Not enough money",
  [Fault.noRoad]: "Needs a road next to it",
  [Fault.locked]: "Not available here, or not yet",
  [Fault.council]: "The council will not pay that much at once",
  [Fault.nothing]: "Nothing here to change",
};
/** Lines on screen at once, and how long each stays. */
const LINES = 3;
const STAYS = 12;

function goTo(camera: CityCamera, target: ArrayLike<number>, x: number, z: number): void {
  camera.pan(x - target[0]!, z - target[2]!);
}

/** A click that did not move, with nothing in the hand, asks what stands there. */
function ask(city: City, camera: CityCamera, hands: PanelHands): void {
  const view = document.getElementById("view")!;
  const spot = { x: 0, z: 0 };
  let down: PointerEvent | null = null;
  view.addEventListener("pointerdown", (e) => (down = e.isPrimary ? e : null));
  view.addEventListener("pointerup", (e) => {
    const from = down;
    down = null;
    if (!from || e.button !== 0 || hands.tool.do !== "look") return;
    if (Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 8) return;
    const [u, v] = [e.clientX / view.clientWidth, e.clientY / view.clientHeight];
    show.card.value = camera.pick(u, v, spot) ? buildingAt(city, spot.x, spot.z) : null;
  });
}

export function createHud(setup: Setup, hands: PanelHands, camera: CityCamera): Part {
  const { city, engine } = setup;
  const voices = createVoices();
  let before: Numbers = numbers(city);
  let lines: (Line & { key: number } & { until: number })[] = [];
  let [time, wait, key] = [0, 0, 0];
  ask(city, camera, hands);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const sound = createSound();
  show.settings.value = loadSettings();
  apply(show.settings.value, sound, voices, root);
  heard(city, sound.play);
  let picture: string | undefined;
  let month = -1;
  /** To do right after the next render, while the canvas still holds it. */
  let shots: (() => void)[] = [];
  const shoot = (then?: () => void): void =>
    void shots.push(() => {
      picture = thumbnail(canvas);
      then?.();
    });
  const fresh = (): void => {
    before = numbers(city);
    [lines, month] = [[], -1];
    show.lines.value = lines;
    show.card.value = null;
    show.history.value = { money: [], people: [] };
  };
  const toPlay = (): void => {
    game.close();
    show.screen.value = "play";
    show.page.value = "main";
    show.note.value = "";
  };
  const listSlots = (): void => void game.slots().then((all) => (show.slots.value = all));
  const openMenu = (): void => {
    if (show.screen.value !== "play") return;
    shoot();
    game.open();
    show.page.value = "main";
    show.note.value = "";
    show.screen.value = "menu";
    listSlots();
  };
  const titled = !setup.params.has("play");
  if (titled) show.screen.value = "title";
  const opening = openStore();
  const game: GameState = createGameState({
    city,
    session: setup.session,
    store: later(opening),
    fresh,
    titled,
    picture: () => picture,
  });
  void opening.then((store) => {
    if (!store.lasting) show.note.value = "This browser keeps no saves: use Save to file.";
    listSlots();
  });
  const done = (why: string): void => {
    if (why) show.note.value = why;
    else toPlay();
  };
  addEventListener(
    "keydown",
    (e) => {
      if (e.code !== "Escape" || e.repeat || show.screen.value !== "play") return;
      const next = escape(
        hands.tool.do !== "look",
        show.card.value !== null || show.panel.value !== "none",
      );
      if (next === "tool") return;
      e.preventDefault();
      if (next === "menu") openMenu();
      else if (show.panel.value !== "none") show.panel.value = "none";
      else show.card.value = null;
    },
    // Before the hands put the tool down.
    { capture: true },
  );
  let [hearing, scene] = [0, sceneOf(city, 0, 0, camera.distance, 0)];
  const act: show.Actions = {
    panel(next) {
      show.panel.value = next;
      if (next !== "none") show.card.value = null;
    },
    tax: (zone, percent) => void city.act({ do: "tax", zone, percent }),
    view(next) {
      hands.view = next;
      show.view.value = next;
    },
    openMenu,
    closeMenu: toPlay,
    page(next) {
      show.page.value = next;
      show.note.value = "";
    },
    resume() {
      void game.latest().then(async (save) => save && done(await game.load(save.slot)));
    },
    found() {
      game.found();
      toPlay();
    },
    save(slot) {
      void game.save(slot, picture).then(() => {
        show.note.value = `Saved to slot ${slot + 1}.`;
        listSlots();
      });
    },
    load(slot: SlotId) {
      void game.load(slot).then(done);
    },
    toFile() {
      downloadSave(game.data(picture));
    },
    fromFile(file) {
      void file.arrayBuffer().then((data) => done(game.loadFile(new Uint8Array(data))));
    },
    screenshot() {
      shoot(() => void downloadPicture(canvas, game.name));
      toPlay();
    },
    settings(next) {
      show.settings.value = next;
      saveSettings(next);
      apply(next, sound, voices, root);
    },
    pick(tool) {
      sound.play("pick");
      hands.tool = tool;
      show.tool.value = tool;
      show.card.value = null;
    },
    speed: (speed) => void city.act({ do: "speed", speed }),
    close: () => (show.card.value = null),
    go: (x, z) => goTo(camera, engine.camera.target, x, z),
  };
  void import("./ui/mount").then(({ mount }) => mount(root, act));
  const hear = (item: Parameters<typeof voices.say>[0]): void => {
    const line = voices.say(item, time);
    if (!line) return;
    sound.play(line.code === "milestone" ? "milestone" : "news");
    lines = [...lines, { ...line, key: key++, until: time + STAYS }].slice(-LINES);
    show.lines.value = lines;
  };
  let welcomed = false;
  return {
    update(dt) {
      time += dt;
      if ((hearing -= dt) <= 0) {
        hearing = 1;
        const { target } = engine.camera;
        const rain = engine.environment.rain;
        scene = sceneOf(city, target[0]!, target[2]!, camera.distance, rain);
      }
      scene.height = camera.distance;
      sound.update(dt, scene);
      if (shots.length > 0) {
        const due = shots;
        shots = [];
        afterRender(() => due.forEach((shot) => shot()));
      }
      if ((wait -= dt) > 0) return;
      wait = 0.2;
      if (!welcomed && show.screen.value !== "title") {
        welcomed = true;
        hear({ code: "welcome", n: 0 });
      }
      const now = numbers(city);
      newsFrom(before, now).forEach(hear);
      before = now;
      show.numbers.value = now;
      // A new month: the picture first, so that the autosave has it.
      const at = Math.floor(now.day / 30);
      if (!game.titled && at !== month) {
        month = at;
        show.history.value = record(show.history.value, now.money, now.people);
        shoot(() => game.month());
      }
      show.tool.value = hands.tool;
      show.view.value = hands.view ?? -1;
      show.taxes.value = Array.from(city.stats.subarray(Stat.tax, Stat.tax + 5), Math.round);
      show.says.value =
        SAYS[hands.fault] ?? (hands.cost > 0 ? `${Math.round(hands.cost)} coins` : "");
      if (lines.length && lines[0]!.until < time) {
        lines = lines.filter((l) => l.until >= time);
        show.lines.value = lines;
      }
    },
  };
}
