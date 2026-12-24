/**
 * The display over the picture: reads the sim and the hands five times a second into signals. The components come with
 * the first picture already standing, in a chunk of their own.
 */
import { Fault, type City } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import { createSound } from "../sound/sound";
import type { CityCamera } from "../view/camera";
import { apply } from "./apply";
import { buildingAt, newsFrom, numbers, type Numbers } from "./data";
import { afterRender, thumbnail } from "./picture";
import type { Line, PanelHands } from "./ports";
import { createAutosave } from "./saves/autosave";
import { loadSettings, saveSettings } from "./saves/settings";
import { openStore } from "./saves/store";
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
  let autosave: ReturnType<typeof createAutosave> | undefined;
  void openStore().then((store) => {
    autosave = createAutosave(city, store, { name: "My city", picture: () => picture });
  });
  let month = -1;
  let [hearing, scene] = [0, sceneOf(city, 0, 0, camera.distance, 0)];
  const act: show.Actions = {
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
      if ((wait -= dt) > 0) return;
      wait = 0.2;
      if (!welcomed) {
        welcomed = true;
        hear({ code: "welcome", n: 0 });
      }
      const now = numbers(city);
      newsFrom(before, now).forEach(hear);
      before = now;
      show.numbers.value = now;
      // A new month: the picture first, so that the autosave has it.
      const at = Math.floor(now.day / 30);
      if (autosave && at !== month) {
        month = at;
        afterRender(() => {
          picture = thumbnail(canvas);
          autosave!.update();
        });
      }
      show.tool.value = hands.tool;
      show.says.value =
        SAYS[hands.fault] ?? (hands.cost > 0 ? `${Math.round(hands.cost)} coins` : "");
      if (lines.length && lines[0]!.until < time) {
        lines = lines.filter((l) => l.until >= time);
        show.lines.value = lines;
      }
    },
  };
}
