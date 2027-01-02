/** Joins the rules, the picture, the hands, the sound and the pages. */
import type { Engine } from "@vektor/engine";
import {
  type Coach,
  createKeysCard,
  type GameParts,
  type Session,
  wantsLesson,
} from "@vektor/shell";
import "./play/slowacre.css";
import { CROP_IDS, ITEMS, type Item } from "./core/goods";
import { load, save } from "./core/keep";
import { PERSON_IDS } from "./core/people";
import type { FarmSim } from "./core/sim";
import { VILLAGES } from "./core/villages";
import { FIXED } from "./core/world";
import { createEffects } from "./look/effects";
import { createEye } from "./play/eye";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { icon } from "./play/icons";
import { createLesson, keyGroups, LESSON, lessonWorld } from "./play/learn";
import { createMenu } from "./play/menu";
import { develop, download, loadCards, saveCards } from "./play/postcards";
import { createSound, type Heard } from "./play/sound";
import { count, upper, where } from "./play/words";
import { createScene } from "./scene";
import { createStill } from "./still";

/** Seconds for which a night is dark at least. */
const NIGHT = 1.9;

export async function create(
  engine: Engine,
  farm: FarmSim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  // prettier-ignore
  if (still) return createStill(engine, farm);
  const params = new URLSearchParams(location.search);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const kept = load();
  let stored = true;
  const sound = createSound();
  sound.volume(kept.sound, kept.music);
  session.paused = true;
  // Whoever is new sees the farm of the lesson: its land is there when they learn.
  farm.begin(kept.farm ?? LESSON);
  /** A farm is there that has been lived on, and it is on screen. */
  let mine = kept.farm !== null;
  let begun = false;
  let night = 0;
  let after: (() => void) | null = null;
  let coach: Coach | null = null;

  const keep = (): boolean => {
    if (mine && !coach) kept.farm = farm.world.s;
    stored = save(kept);
    return stored;
  };
  const go = (): void => {
    menu.close();
    hud.show(true);
    session.paused = false;
    (document.activeElement as HTMLElement | null)?.blur();
    // Whatever was pressed to get here is no work yet.
    farm.world.wake();
  };
  const halt = (): void => {
    session.paused = true;
    hud.show(false);
    hands.release();
  };
  const unlearn = (): void => {
    coach?.destroy();
    coach = null;
  };
  /** Another farm, or the same after a night: everything where it belongs. */
  const arrive = (): void => {
    begun = true;
    eye.idle = false;
    scene.cut();
    sharp = true;
  };
  /** Dark for a while, and until the land of the road is there. */
  const cover = (seconds: number, then: () => void): void => {
    halt();
    menu.close();
    dark.hidden = false;
    dark.classList.remove("gone");
    night = seconds;
    after = then;
    void scene.travel();
  };
  const uncover = (): void => {
    dark.classList.add("gone");
    setTimeout(() => night <= 0 && (dark.hidden = true), 900);
    after?.();
  };
  const morning = (): void => cover(NIGHT, menu.letter);
  const say = (text: string): void =>
    dark.replaceChildren(Object.assign(document.createElement("p"), { textContent: text }));
  const lines = (): void => {
    const { world } = farm;
    say(world.s.day === 1 ? "You lay down on a small hill to wait for the ferry." : `She walks on a little, and sleeps, and so does everybody. Day ${world.s.day}.`); // prettier-ignore
  };
  const begin = (): void => {
    unlearn();
    farm.begin(Math.floor(Math.random() * 1e9));
    mine = true;
    keep();
    lines();
    arrive();
    eye.zoom = 0.26;
    eye.turn = 0;
    morning();
  };
  const resume = (): void => {
    arrive();
    if (!scene.there) {
      say("She shakes herself awake.");
      return cover(0.4, resume);
    }
    const { world } = farm;
    if (world.s.arrived) {
      halt();
      menu.finale();
    } else if (world.phase === "morning") menu.letter();
    else go();
  };
  const learn = (): void => {
    unlearn();
    keep();
    farm.begin(1);
    farm.world = lessonWorld();
    arrive();
    eye.zoom = 0.3;
    eye.turn = 0;
    const stage = {
      get world() {
        return farm.world;
      },
      get zoom() {
        return eye.zoom;
      },
      get turn() {
        return eye.turn;
      },
    };
    coach = createLesson(root, stage, {
      play() {
        kept.taught = true;
        if (kept.farm) {
          leave();
          resume();
        } else begin();
      },
      leave,
    });
    if (scene.there) return go();
    say("A field, a hut, and under them somebody.");
    cover(0.4, go);
  };
  const leave = (): void => {
    const taught = coach !== null;
    unlearn();
    if (taught) farm.begin(kept.farm ?? 3);
    else keep();
    void scene.travel();
    scene.cut();
    halt();
    begun = false;
    eye.idle = true;
    menu.home();
  };
  const rest = (): void => {
    if (session.paused || !begun || night > 0) return;
    halt();
    keep();
    menu.pause();
  };
  /** The next picture becomes a postcard. */
  let snap = false;
  const camera = (): void => {
    if (night > 0 || coach) return;
    snap = true;
  };
  // Before the hands and the pages: its Esc is its own.
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      if (menu.open) return;
      if (open) halt();
      else go();
    },
    learn,
  });
  const pick = (crop: (typeof CROP_IDS)[number]): void => {
    farm.world.s.pick = crop;
    sound.play("button");
  };
  const seed = (by: number): void => {
    const { s } = farm.world;
    const have = CROP_IDS.filter((c) => s.seeds[c] > 0 || c === s.pick);
    pick(have[(have.indexOf(s.pick) + by + have.length) % have.length]!);
  };
  const book = (): void => {
    if (coach) return;
    halt();
    menu.book();
  };
  const hud = createHud(root, { pause: rest, book, card: camera, pick });
  const dark = document.createElement("div");
  dark.className = "dark";
  dark.hidden = true;
  root.append(dark);
  const scene = await createScene(engine, farm, Number(params.get("texels")) || undefined);
  const effects = createEffects(engine, scene, farm);
  const eye = createEye(engine, scene.tortoise, () => scene.land);
  let sharp = true;
  const back = (): void => {
    const { world } = farm;
    if (!menu.open) rest();
    else if (menu.stays) return;
    else if (begun && !world.s.arrived) go();
    else if (!begun) menu.home();
  };
  const hands = createHands(root, canvas, eye, { pause: back, seed, book, card: camera });
  const menu = createMenu(root, kept, {
    world: () => farm.world,
    farm: () => mine,
    go,
    begin,
    resume,
    leave,
    learn,
    keys: () => card.show(true),
    sleep() {
      farm.world.sleep();
    },
    wake() {
      const { world } = farm;
      world.wake();
      go();
    },
    round() {
      farm.world.nextRound();
    },
    changed() {
      sound.volume(kept.sound, kept.music);
      return keep();
    },
    sound: (what) => sound.play(what),
    watch(who) {
      const { walkers, me } = farm.world;
      scene.mood = who === "hob" ? "sleep" : null;
      scene.hob.awake = who === "hob" ? 1 : 0;
      eye.hob = who === "hob" ? scene.hob.eye : null;
      if (!who || who === "hob") return void (eye.watch = null);
      const w = walkers[who];
      const way = Math.atan2(w.x - me.x, w.z - me.z);
      const beside = Math.hypot(w.x - me.x, w.z - me.z) > 6;
      // From the side, both of them in the picture, room for the words below.
      eye.watch = beside ? { x: w.x, z: w.z, zoom: 0.02, turn: Math.atan2(w.dx, w.dz) + Math.PI + 0.5 } : { x: (w.x + me.x) / 2, z: (w.z + me.z) / 2, zoom: 0.02, turn: way + 0.75 }; // prettier-ignore
    },
    cards: loadCards,
    keepCards: saveCards,
    save(picture, title) {
      if (typeof picture !== "string") return download(picture, title);
      const a = document.createElement("a");
      a.href = picture;
      a.download = `${title}.jpg`;
      a.click();
    },
    camera,
  });
  addEventListener("keydown", (e) => {
    if (e.repeat || e.target instanceof HTMLInputElement) return;
    const { code } = e;
    if (code === "Escape" || code === "KeyP") return back();
    if (menu.open) {
      if ((code === "Space" || code === "KeyE") && !(e.target instanceof HTMLButtonElement)) menu.next(); // prettier-ignore
      return;
    }
    if (!begun || night > 0) return;
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
    if (n) {
      const { s } = farm.world;
      const crop = CROP_IDS.filter((c) => s.seeds[c] > 0 || c === s.pick)[Number(n) - 1];
      if (crop) pick(crop);
    } else if (code === "KeyF") seed(1);
    else if (code === "KeyB") book();
    else if (code === "KeyT") camera();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    rest();
    keep();
  });
  const home = (): void => {
    eye.idle = true;
    eye.zoom = 0.8;
    eye.turn = -0.7;
    menu.home();
  };
  if (wantsLesson()) learn();
  else home();
  if (params.has("tour")) Object.assign(globalThis, { tour: { sim: farm, session, engine, menu, eye, scene } }); // prettier-ignore

  const heard: Heard = {
    place: "marsh",
    weather: "clear",
    hour: 8,
    playing: false,
    fire: 0,
    far: 0,
  };
  let trod = 0;
  const follow = (): void => {
    const { world } = farm;
    const { events, s } = world;
    for (let i = 0; i < events.length; i++) {
      const e = events[i]!;
      const { what, n, id } = e;
      if (what !== "open" || id !== "person") sound.play(what, n);
      effects.show(e);
      switch (what) {
        case "sow":
        case "pick":
          scene.farm.gesture("bend", 0.42);
          if (what === "sow") scene.farm.nudge(n);
          else hud.toast(ITEMS[id as Item].name, icon(id as Item));
          break;
        case "water":
          scene.farm.gesture("water", 0.4);
          break;
        case "harvest":
          scene.farm.gesture("bend", 0.35);
          hud.toast(count(id as Item, n), icon(id as Item));
          break;
        case "gather":
        case "catch":
          scene.farm.gesture("cheer", 0.9);
          hud.toast(what === "catch" ? `${ITEMS[id as Item].name}. ${ITEMS[id as Item].says}` : count(id as Item, n), icon(id as Item)); // prettier-ignore
          break;
        case "scratch":
          scene.farm.gesture("sweep", 0.5);
          break;
        case "sigh":
          hud.toast("Marrow sighs. Somewhere a cup moves.");
          break;
        case "sing":
          scene.farm.gesture("cheer", 5);
          hud.toast("You sing. Below you something very large hums along.");
          break;
        case "pour":
          hud.toast(n > 0 ? "She drinks in one long, thoughtful pull." : "");
          break;
        case "slip":
          hud.toast("Gone. It waves, or that was the tail.");
          break;
        case "eat":
          hud.toast(
            n >= 8 ? "She chews with her eyes closed." : "She eats it. She isn't one to complain.",
          );
          break;
        case "build":
          scene.farm.gesture("cheer", 0.8);
          keep();
          break;
        case "village":
          hud.toast(
            `${VILLAGES[world.place][n]!.name} is by the road. The basket is on its way up.`,
          );
          if (PERSON_IDS.some((p) => s.friends[p].bond === 1)) hud.toast("Somebody has come aboard with a suitcase."); // prettier-ignore
          break;
        case "leave":
          hud.toast("The basket is up. She walks on.");
          break;
        case "rest":
          hud.toast("She is tired, and stops. It's nice here, too.");
          break;
        case "fork":
          hud.toast(s.turn >= 0 ? "The road parts. In the morning she takes the one that you have chosen." : "The road parts. Look at the map at the Nape."); // prettier-ignore
          break;
        case "gift":
          if (e.x !== FIXED.chest.x)
            hud.toast(`${n} buttons and three boards. They were very pleased.`);
          break;
        case "arrive":
          halt();
          keep();
          menu.finale();
          break;
        case "morning":
          keep();
          lines();
          arrive();
          morning();
          break;
        case "open":
          if (coach) break;
          halt();
          menu.reach(id, n);
      }
    }
    events.length = 0;
  };
  return {
    controls: hands.read,
    update({ dt, time }) {
      const { world } = farm;
      follow();
      const playing = begun && !session.paused;
      hands.sync(playing, dt);
      if (night > 0) {
        night -= dt;
        if (night <= 0) {
          if (scene.there) uncover();
          else night = 0.05;
        }
      }
      if (playing) {
        hud.update(world, dt, hands.with);
        if (world.me.moving && (trod += dt) > 0.33) {
          trod = 0;
          sound.play("step");
        }
      }
      if (coach) {
        coach.element.hidden = !playing;
        if (playing) coach.update(dt);
      }
      scene.farm.alone = !begun;
      scene.update(dt, time);
      const { x, z } = world.me;
      const px = world.me.px + (x - world.me.px) * farm.alpha;
      const pz = world.me.pz + (z - world.me.pz) * farm.alpha;
      eye.update(
        dt,
        time,
        { x: begun ? px : 0, y: scene.farm.high(px, pz), z: begun ? pz : 0 },
        sharp,
      );
      sharp = false;
      effects.update(dt, time);
      const { landed } = scene.tortoise;
      for (let i = 0; i < 4; i++) if (landed[i]) sound.play("foot", 0.45 + 0.55 * eye.zoom);
      heard.place = world.place;
      heard.weather = world.s.weather;
      heard.hour = world.s.hour;
      heard.playing = playing;
      heard.fire = Math.max(0, 1 - Math.hypot(x - FIXED.hearth.x, z - FIXED.hearth.z) / 7) * (1 - eye.zoom); // prettier-ignore
      heard.far = eye.zoom;
      sound.update(heard);
      if (!snap) return;
      snap = false;
      const title = upper(where(world));
      // After the render, in the same task: only then the canvas still has its picture.
      queueMicrotask(() => {
        const picture = develop(
          canvas,
          title,
          world.s.day,
          Math.min(1600, Math.max(960, canvas.width)),
        );
        sound.play("camera");
        halt();
        menu.card(picture, title);
      });
    },
    save: () => void keep(),
  };
}
