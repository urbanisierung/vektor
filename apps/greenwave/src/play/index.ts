/** Everything between the hands and the race: controls, cameras, display, menu, ghosts. */
import { createDevices } from "@vektor/engine";
import {
  Button,
  Car,
  CAR_STRIDE,
  CARS,
  CueKind,
  Flag,
  gearOf,
  lightAt,
  Own,
  Phase,
  placeOf,
  Word,
} from "@vektor/greenwave-wasm";
import { chaseCamera, cockpitCamera, createHands, type Followed, planOf } from "@vektor/racing";
import {
  buzz,
  type Coach,
  type Controls,
  createKeysCard,
  createPad,
  Cue,
  CUE_STRIDE,
  type GameFrame,
  isPhone,
  type KeysCard,
  wantsLesson,
} from "@vektor/shell";
import { CITIES } from "../cities";
import { placeAt } from "../course/course";
import type { Part, Stage } from "../part";
import { createSound } from "../sound";
import { clock, gap } from "./clock";
import {
  createRecorder,
  type Ghost,
  ghostAt,
  ghostTime,
  ghostOfLink,
  packGhost,
  readGhost,
} from "./ghost";
import { KEYS } from "./keys";
import { createLesson, keyGroups } from "./learn";
import { createPanel, NAMES, ordinal, type Page } from "./panel";
import type { Phantom } from "./phantom";
import { load, save } from "./save";
import { advise } from "./wave";
import "./play.css";

export interface Play extends Part {
  controls(out: Controls): void;
}
/** Bits of the pad that are not the sim's. */
const BRAKE = 1 << 8;
const LEVELS = [0.1, 0.5, 1] as const;
const SAYS = { good: "On the wave", early: "Too early", late: "Too late" } as const;
const COLOURS = ["#ff4433", "#ffb224", "#2dff8c"] as const;

export function createPlay(stage: Stage, phantom: Phantom): Play {
  const { engine, sim, desk, session, still, course, city, late, view, params } = stage;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saved = load(globalThis.localStorage);
  view.inside = params.has("camera") ? params.get("camera") === "cockpit" : saved.inside;
  const cameras = {
    chase: chaseCamera({ back: 5.3, up: 1.75, fov: 56, fovFast: 78, fast: 75 }),
    cockpit: cockpitCamera({ eye: [0, 0.66, 0.9], fov: 66 }),
  };
  const car: Followed = {
    pos: new Float32Array(3),
    rot: new Float32Array(4),
    vel: new Float32Array(3),
    steer: 0,
  };
  const hands = createHands();
  const devices = createDevices();
  const key = (codes: readonly string[]): number => {
    for (let i = 0; i < codes.length; i++) if (devices.keys.has(codes[i]!)) return 1;
    return 0;
  };
  /** What the player asked for last. */
  const asked: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  const sound = still ? undefined : createSound(stage);
  if (sound) sound.volume = saved.volume;

  const root = document.getElementById("hud")!;
  const box = document.createElement("div");
  box.className = "gw";
  box.innerHTML = `<div class="gw-place"><b data-place></b><span data-gap></span><output data-time></output><span data-ghost></span></div>
<div class="gw-light"><i></i><div><b data-says></b><span data-way></span></div></div>
<div class="gw-shout" data-shout aria-live="polite"></div>
<div class="gw-speed"><div class="gw-boost">${"<i><b></b></i>".repeat(4)}</div><b data-speed></b><span>km/h</span><em data-gear></em></div>
<svg viewBox="0 0 150 200" aria-hidden="true"><path/><g></g></svg>`;
  if (!still || params.has("hud")) root.append(box);
  const put = (name: string): ((text: string) => void) => {
    const node = box.querySelector(`[data-${name}]`)!;
    let shown = "";
    return (text) => {
      if (text !== shown) node.textContent = shown = text;
    };
  };
  const shows = {
    place: put("place"),
    gap: put("gap"),
    time: put("time"),
    ghost: put("ghost"),
    says: put("says"),
    way: put("way"),
    speed: put("speed"),
    gear: put("gear"),
  };
  const shout = box.querySelector<HTMLElement>("[data-shout]")!;
  const signal = box.querySelector<HTMLElement>(".gw-light")!;
  const cells = [...box.querySelectorAll<HTMLElement>(".gw-boost i b")];
  const plan = planOf(
    course.points.map((p) => ({ pos: [p.x, p.y, p.z] as const })),
    false,
    200,
    10,
  );
  const map = box.querySelector("svg")!;
  box.querySelector("path")!.setAttribute("d", plan.path);
  const dots = Array.from({ length: CARS + 1 }, (_, i) => {
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("r", i === 0 ? "5" : "3.6");
    dot.setAttribute("class", i === 0 ? "own" : i === CARS ? "ghost" : "");
    return dot;
  });
  box.querySelector("g")!.append(...dots.toReversed());
  // As narrow as the way through the city is.
  {
    const at: [number, number] = [0, 0];
    let [low, high] = [200, 0];
    for (const p of course.points) {
      plan.place(p.x, p.z, at);
      low = Math.min(low, at[0]);
      high = Math.max(high, at[0]);
    }
    map.setAttribute("viewBox", `${low - 10} 0 ${high - low + 20} 200`);
  }

  // The ghost: of the link one came by, or one's own best.
  const rival = ghostOfLink();
  const recorder = createRecorder();
  let last: Ghost | null = null;
  let page: Page = still ? null : "menu";
  let menuTime = 0;
  let resultAt = Infinity;

  let coach: Coach | null = null;
  let card: KeysCard | null = null;
  const endLesson = (): void => {
    coach?.destroy();
    coach = null;
    root.classList.remove("learning");
  };
  const learn = (): void => {
    endLesson();
    sound?.unlock();
    phantom.ghost = null;
    desk.autopilot(false);
    resultAt = Infinity;
    root.classList.add("learning");
    coach = createLesson(
      root,
      { sim, desk, course, hands: asked, keys: devices.keys },
      { play: () => start(), leave: () => home() },
    );
    open(null);
  };
  const home = (): void => {
    endLesson();
    desk.race(CARS - 1, LEVELS[saved.level as 0 | 1 | 2]);
    open("menu");
  };
  const start = (): void => {
    endLesson();
    sound?.unlock();
    phantom.ghost = rival ?? saved.bests[city] ?? null;
    desk.autopilot(params.has("auto"));
    desk.race(Number(params.get("rivals") ?? CARS - 1), LEVELS[saved.level as 0 | 1 | 2]);
    // For tests: `?auto&s=9000` begins there.
    if (params.has("s")) desk.put(Number(params.get("s")), 40);
    recorder.begin();
    last = null;
    open(null);
  };
  const open = (next: Page): void => {
    page = next;
    session.paused = next === "menu" || next === "pause";
    box.dataset["page"] = next ?? "";
    if (next !== "result") panel.show(next);
  };
  const panel = createPanel(root, {
    saved,
    city,
    travel(next) {
      saved.city = next;
      save(saved, globalThis.localStorage);
      const query = new URLSearchParams(location.search);
      query.set("city", CITIES[next]!.id);
      // A new page: the old city's memory is free before the next one needs it.
      location.assign(`${location.pathname}?${query}`);
    },
    rival,
    changed() {
      if (sound) sound.volume = saved.volume;
      save(saved, globalThis.localStorage);
    },
    start,
    resume: () => open(null),
    menu: home,
    learn,
    learning: () => coach !== null,
    keys: () => card!.show(true),
    link: () =>
      `${location.origin}${location.pathname}#ghost=${last ? packGhost({ ...last, name: saved.name }) : ""}`,
  });
  const swap = (): void => {
    view.inside = !view.inside;
    saved.inside = view.inside;
    save(saved, globalThis.localStorage);
  };
  const pause = (): void => {
    if (page === null) open("pause");
    else if (page === "pause") open(null);
  };
  const pad = still
    ? undefined
    : createPad(root, {
        stick: "Steer",
        holds: [
          { name: "boost", label: "Boost", bit: Button.boost },
          { name: "brake", label: "Brake", bit: BRAKE },
          { name: "drift", label: "Drift", bit: Button.handbrake },
        ],
        taps: [
          { name: "view", label: "View", run: swap },
          { name: "back", label: "Reset", run: () => void (tapReset = 12) },
          { name: "pause", label: "Pause", run: pause },
        ],
      });
  let tapReset = 0;

  if (still) {
    const text = params.get("ghost");
    if (text) phantom.ghost = readGhost(text);
  } else {
    /** When the page of keys was opened. */
    let before: { page: Page; paused: boolean } = { page: null, paused: false };
    card = createKeysCard(root, {
      groups: keyGroups,
      changed(on) {
        if (on) before = { page, paused: session.paused };
        // Hidden meanwhile, the page has opened the pause under it.
        if (on || before.page === page) session.paused = on || before.paused;
      },
      learn,
    });
    if (wantsLesson()) learn();
    else open("menu");
    addEventListener("keydown", (e) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return;
      if (KEYS.camera.some((code) => code === e.code)) swap();
      if (KEYS.pause.some((code) => code === e.code)) pause();
      if (page === null && (e.code === "Space" || e.code.startsWith("Arrow"))) e.preventDefault();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && page === null) open("pause");
    });
  }

  let shoutUntil = 0;
  const say = (text: string, kind: string, seconds: number, time: number): void => {
    shout.textContent = text;
    shout.className = `gw-shout ${kind}`;
    // Begins the animation anew.
    void shout.offsetWidth;
    shout.classList.add("on");
    shoutUntil = time + seconds;
  };
  const finish = (): void => {
    const { floats, words } = sim;
    const time = floats[Own.finish]!;
    const greens = words[Word.greens]!;
    last = recorder.done(city, time, greens, saved.name);
    const before = saved.bests[city];
    const best = !params.has("auto") && (!before || time < before.time);
    if (best) {
      saved.bests[city] = last;
      save(saved, globalThis.localStorage);
    }
    const count = words[Word.count]!;
    const table = Array.from({ length: count }, (_, i) => ({
      name: i === 0 ? saved.name || "You" : NAMES[i]!,
      time: floats[Own.finish + i]!,
      own: i === 0,
      place: placeOf(words[Word.carsAt + i]!),
    })).toSorted((a, b) => a.place - b.place);
    page = "result";
    box.dataset["page"] = "result";
    panel.show("result", {
      place: placeOf(words[Word.carsAt]!) + 1,
      count,
      time,
      greens,
      lights: course.signals.length,
      best,
      table,
    });
  };

  const at: [number, number] = [0, 0];
  const spot: [number, number, number, number] = [0, 0, 0, 0];
  const spirit = new Float64Array(3);
  let beat = 1;

  const camera = (dt: number): void => {
    if (page !== "menu") {
      cameras[view.inside ? "cockpit" : "chase"].update(
        engine.camera,
        car,
        dt,
        key(KEYS.back) > 0,
        calm,
      );
      return;
    }
    // Slowly around the car on the grid.
    menuTime += calm ? 0 : dt;
    const eye = engine.camera;
    const angle = 2.2 + 0.5 * Math.sin(menuTime * 0.12);
    placeAt(course, sim.floats[Car.s]!, spot);
    const way = spot[3] + angle;
    eye.position[0] = car.pos[0]! + Math.sin(way) * 5.6;
    eye.position[1] = car.pos[1]! + 0.55 + 0.25 * Math.sin(menuTime * 0.17);
    eye.position[2] = car.pos[2]! + Math.cos(way) * 5.6;
    eye.target[0] = car.pos[0]!;
    eye.target[1] = car.pos[1]! + 0.5;
    eye.target[2] = car.pos[2]!;
    eye.fov = 0.85;
    eye.roll = 0;
  };

  const display = (): void => {
    const { floats, words } = sim;
    const word = words[Word.carsAt]!;
    const count = words[Word.count]!;
    const place = placeOf(word);
    shows.place(`${ordinal(place + 1)}/${count}`);
    const speed = Math.hypot(car.vel[0]!, car.vel[2]!);
    shows.speed(String(Math.round(speed * 3.6)));
    const gear = gearOf(word);
    shows.gear(gear < 0 ? "R" : String(gear));
    // To the car ahead, or from the one behind.
    let near = Infinity;
    const own = floats[Car.s]!;
    for (let i = 1; i < count; i++) {
      const way = floats[i * CAR_STRIDE + Car.s]! - own;
      if (place === 0 ? way < 0 : way > 0) near = Math.min(near, Math.abs(way));
    }
    shows.gap(
      near < Infinity && speed > 5 ? `${gap(((place === 0 ? -1 : 1) * near) / speed)} s` : "",
    );
    const store = floats[Car.store]! * 4;
    cells.forEach((cell, i) => {
      cell.style.transform = `scaleX(${Math.max(0, Math.min(1, store - i)).toFixed(2)})`;
    });
    box.classList.toggle("burns", floats[Car.flow]! > 0.02);

    const next = words[Word.next]!;
    const junction = course.signals[next];
    signal.hidden = !junction || page === "menu";
    if (junction) {
      const tick = words[Word.race]!;
      const way = junction.s - own;
      const advice = advise(late[next]!, tick, way, speed);
      signal.style.setProperty("--light", COLOURS[lightAt(late[next]!, tick) as 0 | 1 | 2]);
      signal.dataset["advice"] = advice;
      shows.says(words[Word.phase] === Phase.countdown ? "Next light" : SAYS[advice]);
      shows.way(`${Math.max(0, Math.round(way / 10) * 10)} m`);
    }
    const { ghost } = phantom;
    const time = floats[Own.time]!;
    shows.ghost(
      ghost && time > 1 ? `${ghost.name || "Ghost"} ${gap(time - ghostTime(ghost, own))} s` : "",
    );
    dots.forEach((dot, i) => {
      const there = i < CARS ? i < count : !!ghost && ghostAt(ghost, time, spirit);
      dot.style.display = there ? "" : "none";
      if (!there) return;
      if (i < CARS) plan.place(floats[i * CAR_STRIDE]!, floats[i * CAR_STRIDE + 2]!, at);
      else {
        placeAt(course, spirit[0]!, spot);
        plan.place(spot[0], spot[2], at);
      }
      dot.setAttribute("cx", at[0].toFixed(1));
      dot.setAttribute("cy", at[1].toFixed(1));
    });
  };

  const tell = ({ cues, time }: GameFrame): void => {
    for (let i = 0; i < cues; i++) {
      const o = i * CUE_STRIDE;
      const strength = sim.cues[o + Cue.strength]!;
      const seat = sim.cues[o + Cue.seat]!;
      switch (sim.cues[o + Cue.kind]) {
        case CueKind.count:
          say(String(Math.round(strength)), "count", 0.9, time);
          break;
        case CueKind.go:
          say("Go", "go", 1, time);
          break;
        case CueKind.green:
          say(strength > 1 ? `Green ×${strength}` : "Green", "green", 1, time);
          buzz(12);
          break;
        case CueKind.missed:
          say("Red", "red", 0.7, time);
          break;
        case CueKind.hit:
          if (seat === 0) buzz(30);
          break;
        case CueKind.finish:
          say(ordinal(strength), "go", 3, time);
          resultAt = time + 2.2;
          break;
      }
    }
    if (time > resultAt && page === null) {
      resultAt = Infinity;
      finish();
    }
    if (time > shoutUntil && shoutUntil > 0) {
      shoutUntil = 0;
      shout.classList.remove("on");
    }
    if (page === null && sim.words[Word.flags]! & Flag.wrong && shoutUntil === 0)
      say("Wrong way", "red", 1, time);
  };

  return {
    controls(out) {
      const gamepad = devices.gamepad();
      const touch = pad?.shown ?? false;
      const thumb = touch ? pad!.buttons : 0;
      const steer = key(KEYS.right) - key(KEYS.left);
      const pedal = key(KEYS.go) - key(KEYS.brake);
      const stick = gamepad?.axes[0] ?? 0;
      const pull = (gamepad?.buttons[7]?.value ?? 0) - (gamepad?.buttons[6]?.value ?? 0);
      const held = (i: number): boolean => gamepad?.buttons[i]?.pressed ?? false;
      const speed = Math.hypot(car.vel[0]!, car.vel[2]!);
      if (steer || pedal || (!touch && Math.abs(stick) < 0.06 && Math.abs(pull) < 0.03))
        hands.update(steer, pedal, true, speed, 1 / 60);
      // By finger the car drives on by itself: one thumb steers, the other boosts and brakes.
      else if (touch) hands.update(pad!.x, thumb & BRAKE ? -1 : 1, false, speed, 1 / 60);
      else hands.update(stick, pull, false, speed, 1 / 60);
      out.x = hands.steer;
      out.y = hands.pedal;
      out.buttons =
        (key(KEYS.boost) || held(0) ? Button.boost : 0) |
        (key(KEYS.drift) || held(1) ? Button.handbrake : 0) |
        (key(KEYS.reset) || held(3) || tapReset > 0 ? Button.reset : 0) |
        (thumb & (Button.boost | Button.handbrake));
      if (tapReset > 0) tapReset--;
      asked.x = out.x;
      asked.y = out.y;
      asked.buttons = out.buttons;
    },
    update(frame) {
      const { floats, words } = sim;
      for (let k = 0; k < 3; k++) {
        car.pos[k] = floats[Car.pos + k]!;
        car.vel[k] = floats[Car.vel + k]!;
      }
      for (let k = 0; k < 4; k++) car.rot[k] = floats[Car.rot + k]!;
      car.steer = floats[Car.steer]! / 0.62;
      camera(frame.dt);
      pad?.sync(page !== null || card?.open === true, devices.gamepad());
      sound?.update(frame, session.paused);
      tell(frame);
      if (coach) {
        coach.element.hidden = page !== null;
        if (page === null && !session.paused) coach.update(frame.dt);
      }
      if (words[Word.phase] === Phase.race && page === null) {
        placeAt(course, floats[Car.s]!, spot);
        // The nose: -z of the car, turned by its quaternion, against the course.
        const [x, y, z, w] = [car.rot[0]!, car.rot[1]!, car.rot[2]!, car.rot[3]!];
        const nose = Math.atan2(-2 * (x * z + w * y), -(1 - 2 * (x * x + y * y)));
        const off = nose - spot[3];
        recorder.add(
          floats[Own.time]!,
          floats[Car.s]!,
          floats[Car.d]!,
          Math.atan2(Math.sin(off), Math.cos(off)),
        );
      }
      if (page !== "menu") shows.time(clock(floats[Own.time]!));
      beat += frame.dt;
      if (beat < (isPhone() ? 0.15 : 0.08) && !still) return;
      beat = 0;
      display();
    },
  };
}
