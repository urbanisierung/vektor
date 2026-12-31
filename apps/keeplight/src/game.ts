/** Joins the sea, the bird, the evening's cards and the harbour. */
import { createDevices, type Engine } from "@vektor/engine";
import {
  type Coach,
  createKeysCard,
  createPad,
  type GameParts,
  isPhone,
  learned,
  type Session,
  wantsLesson,
} from "@vektor/shell";
import "./play/keeplight.css";
import { createEvening, LIMITS, plan } from "./cards/evening";
import type { Library } from "./cards/library";
import { withoutSet } from "./cards/library";
import { fromHash } from "./cards/link";
import { DAY } from "./cards/memory";
import { createBird } from "./fly/bird";
import { createChase } from "./fly/camera";
import { Button, type FlightSim, Fly } from "./fly/flight";
import { createCard } from "./play/card";
import { createChart } from "./play/chart";
import { createHud } from "./play/hud";
import { createLesson, GAME, keyGroups } from "./play/learn";
import { createMenu } from "./play/menu";
import { createRound } from "./play/round";
import { type Air, createSound } from "./play/sound";
import { el } from "./play/dom";
import { createStill } from "./still";
import { createWorld } from "./world";
import { createMarks } from "./world/marks";
import { SITES } from "./world/sites";

const START = { x: 6, y: 47, z: 34, yaw: 0.9 } as const;
const dead = (v: number): number => (Math.abs(v) < 0.14 ? 0 : v);

const key = (code: string, value: string): void =>
  void dispatchEvent(new KeyboardEvent("keydown", { code, key: value }));

/** A gamepad on a card: A goes on, X, Y and B are the three answers from left to right. */
function press(down: number): void {
  if (down & (1 << 2)) key("Digit1", "1");
  if (down & (1 << 3)) key("Digit2", "2");
  if (down & (1 << 1)) key("Digit3", "3");
  if (down & 1) key("Enter", "Enter");
}

/** The lesson is a page of its own. */
const lesson = (on: boolean): void => {
  const next = new URLSearchParams(location.search);
  if (on) next.set("learn", "1");
  else next.delete("learn");
  location.search = next.toString();
};

export async function create(
  engine: Engine,
  sim: FlightSim,
  session: Session,
  still: boolean,
  library: Library,
  ground: { height(x: number, z: number): number },
): Promise<GameParts> {
  if (still) return createStill(engine, sim, ground);
  const params = new URLSearchParams(location.search);
  // For the play scripts: evenings that lie days apart.
  let shift = 0;
  const now = (): number => Date.now() + shift;
  const root = document.getElementById("hud")!;
  const { settings } = library;
  const devices = createDevices();
  const sound = createSound();
  session.paused = true;
  let flying = false;
  let clock = 0;
  const learning = wantsLesson();
  library.taught ||= learned(GAME);
  const card = createKeysCard(root, {
    groups: keyGroups,
    // The evening stands still behind it.
    changed(open) {
      session.hold = open;
      pad?.release();
    },
    ...(!learning && { learn: () => lesson(true) }),
  });

  const enter = (questions: boolean): void => {
    menu.close();
    hud.show(true);
    session.paused = false;
    if (questions) {
      const evening = createEvening(library.sets, library.memories, now(), {
        typing: settings.typing,
      });
      round.start(evening.total ? evening : null);
      if (!evening.total) hud.tonight(0, 0);
    }
    if (!flying) {
      flying = true;
      sim.place(START.x, START.y, START.z, START.yaw);
      chase.cut();
      if (!library.taught && !learning)
        hud.say(
          isPhone()
            ? "Steer with your left thumb. Hold Wings to climb."
            : "Steer with A and D. Hold Space to beat your wings.",
          7,
        );
    }
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const harbour = (): void => {
    if (learning) return lesson(false);
    session.paused = true;
    hud.show(false);
    pad?.release();
    menu.home();
  };
  const menu = createMenu(root, library, {
    fly: () => enter(!round?.evening?.left),
    linger: () => enter(false),
    changed(rising) {
      if (!chart) return;
      const fresh = chart.sync(now(), rising);
      // Other cards, another evening.
      round.start(null);
      if (rising && fresh.length) {
        sound.play("rise");
        watch = fresh[0]!;
        watched = 0;
      }
    },
    settings: apply,
    learn: () => lesson(true),
    keys: () => card.show(true),
    state(set) {
      const { due } = plan([{ ...set, asleep: false }], library.memories, now());
      const fresh = set.cards.filter((c) => !library.memories.has(`${set.id}/${c.id}`)).length;
      return { glow: chart?.glow(set, now()) ?? 0, due: due.length, fresh };
    },
    now,
  });
  function apply(): void {
    sound.volume(settings.volume);
    sim.invert = settings.invert;
  }
  apply();
  /** The island that comes out of the sea while the menu is open. */
  let watch = -1;
  let watched = 0;
  let chart: ReturnType<typeof createChart> | undefined;
  let round: ReturnType<typeof createRound>;

  const gift = await fromHash(location.hash);
  if (location.hash) history.replaceState(null, "", withoutSet(location.href));
  if (learning) menu.close();
  else if (gift) menu.gift(gift);
  else menu.home();

  const texels = Number(params.get("texels")) || undefined;
  const world = await createWorld(engine, texels);
  ground.height = world.height;
  chart = createChart(library, world);
  const marks = createMarks(engine);
  const bird = createBird(engine);
  const chase = createChase(engine, world.height);
  const hud = createHud(root, {
    gate: (i) => round.gate(i),
    menu: harbour,
    home() {
      if (round.state !== "fly") return;
      sim.place(START.x, START.y, START.z, START.yaw);
      chase.cut();
    },
  });
  round = createRound({
    engine,
    sim,
    world,
    marks,
    chart,
    library,
    bird,
    chase,
    hud,
    now,
    play: (what, run) => sound.play(what, run),
    done() {
      if (learning) return round.start(null);
      sound.play("done");
      library.evenings++;
      void library.save();
      const { tally } = round.evening!;
      const next = plan(library.sets, library.memories, now() + DAY);
      const more = plan(library.sets, library.memories, now()).fresh.length > 0;
      session.paused = true;
      hud.show(false);
      pad?.release();
      menu.results(tally, Math.min(LIMITS.due, next.due.length), more);
    },
  });
  round.card = createCard(root, round);
  chart.sync(now(), false);
  round.bottles();

  const sticks = el("div", { cls: "sticks", hidden: true });
  root.append(sticks);
  const pad = isPhone()
    ? createPad(sticks, {
        stick: "Steer",
        holds: [{ name: "flap", label: "Wings", bit: Button.flap }],
      })
    : null;

  addEventListener("keydown", (e) => {
    if (e.code === "Escape") {
      if (hud.reading) hud.putAway();
      else if (menu.open) menu.back();
      else harbour();
      return;
    }
    if (menu.open) return;
    if (hud.reading) {
      if (e.code === "Enter" || e.code === "Space") {
        e.preventDefault();
        hud.putAway();
      }
      return;
    }
    // Enter on a card is not Enter for the lesson.
    if (round.card.open && round.card.key(e)) return e.stopImmediatePropagation();
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void library.save();
  });
  // The keyboard of a phone lies over the page: the card has to stay above it.
  const view = globalThis.visualViewport;
  view?.addEventListener("resize", () => {
    const hidden = Math.max(0, innerHeight - view.height - view.offsetTop);
    root.style.setProperty("--keys", `${hidden.toFixed(0)}px`);
  });

  // After the listener above, which takes Enter first.
  let coach: Coach | null = null;
  if (learning) {
    coach = createLesson(
      root,
      { sim, round, library, chart, now, cut: () => chase.cut() },
      devices.keys,
      { play: () => lesson(false), leave: () => lesson(false) },
    );
    root.classList.add("learning");
  }

  const air: Air = { speed: 0, low: 0, beat: 0, phase: 0, warm: 0 };
  const covers = { below: 0, right: 0 };
  let measure = 0;
  let buttons = 0;
  const { camera } = engine;
  /** Around the lighthouse, or to the island that is rising. */
  const drift = (dt: number): void => {
    watched += dt;
    const site = watch >= 0 && watched < 9 ? SITES[watch] : undefined;
    const a = clock * 0.035 + 0.6;
    const [cx, cz, r, h] = site ? [site.x, site.z, 215, 62] : [0, 0, 128, 27];
    const turn = site ? Math.atan2(-site.x, -site.z) + 0.25 + watched * 0.02 : a;
    const [ex, ez] = [cx + Math.sin(turn) * r, cz + Math.cos(turn) * r];
    const ease = 1 - Math.exp(-dt * 1.6);
    const to = [ex, Math.max(h, world.height(ex, ez) + 6), ez];
    // What one looks at stands right of the menu.
    const aside = site ? 40 : chase.aspect > 1.2 ? 34 : 0;
    const at = [cx - Math.cos(turn) * aside, site ? 6 : 25, cz + Math.sin(turn) * aside];
    const first = clock < 0.2;
    for (let c = 0; c < 3; c++) {
      camera.position[c]! += (to[c]! - camera.position[c]!) * (first ? 1 : ease);
      camera.target[c]! += (at[c]! - camera.target[c]!) * (first ? 1 : ease);
    }
    camera.fov = 0.86;
    camera.roll = 0;
  };

  const parts: GameParts = {
    controls(out) {
      const { keys } = devices;
      const pads = navigator.getGamepads?.().find((p) => p) ?? null;
      pad?.sync(round.state !== "fly", pads);
      const has = (a: string, b: string): number => (keys.has(a) || keys.has(b) ? 1 : 0);
      let x = has("KeyD", "ArrowRight") - has("KeyA", "ArrowLeft");
      let y = has("KeyW", "ArrowUp") - has("KeyS", "ArrowDown");
      let held = keys.has("Space") ? Button.flap : 0;
      if (keys.has("ShiftLeft") || keys.has("ShiftRight")) held |= Button.dive;
      if (pads) {
        x += dead(pads.axes[0] ?? 0);
        y -= dead(pads.axes[1] ?? 0);
        const down = pads.buttons.reduce((bits, b, i) => bits | (b.pressed ? 1 << i : 0), 0);
        if (down & 1) held |= Button.flap;
        if (down & 2) held |= Button.dive;
        const pressed = down & ~buttons;
        buttons = down;
        if (pressed & (1 << 9)) harbour();
        if (round.card.open || hud.reading) press(pressed);
      }
      if (pad) {
        x += pad.x;
        y += pad.y;
        held |= pad.buttons;
      }
      const l = Math.max(1, Math.hypot(x, y));
      out.x = x / l;
      out.y = y / l;
      out.buttons = held;
    },
    update({ dt, time }) {
      clock = time;
      const { floats } = sim;
      chase.aspect = innerWidth / innerHeight;
      if (session.paused) drift(dt);
      else {
        measure -= dt;
        if (measure <= 0) {
          measure = 0.25;
          Object.assign(covers, round.card.covers());
        }
        chase.covered = covers.below;
        chase.aside = covers.right;
        chase.update(floats, dt);
      }
      world.update(dt, time);
      marks.update(time);
      bird.update(floats, dt);
      if (!session.paused && !card.open) {
        round.update(dt);
        coach?.update(dt);
        hud.breath(floats[Fly.breath]!);
      }
      sticks.hidden = session.paused || round.state !== "fly";
      air.speed = floats[Fly.speed]!;
      air.low = floats[Fly.low]!;
      air.beat = floats[Fly.beat]!;
      air.phase = floats[Fly.flap]!;
      air.warm = floats[Fly.warm]!;
      sound.update(dt, air, session.paused);
    },
    save: () => void library.save(),
  };
  menu.ready();
  if (learning) enter(false);
  if (params.has("tour"))
    Object.assign(globalThis, {
      tour: {
        sim,
        world,
        chart,
        library,
        round,
        chase,
        engine,
        session,
        later: (days: number) => (shift += days * DAY),
      },
    });
  return parts;
}
