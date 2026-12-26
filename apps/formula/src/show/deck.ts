/** The viewer's controls: the replay bar, the free camera and photo mode. */
import type { Mood, MoodName } from "../part";
import {
  createRig,
  FOV,
  In,
  NARROWEST,
  ROLL,
  steer,
  take,
  WIDEST,
  write,
  type FreeAir,
} from "./rig";
import {
  createShot,
  PLAYER_CAMERAS,
  type Mark,
  type Player,
  type PlayerCamera,
  type Shot,
} from "./types";
import "./deck.css";

export interface DeckDeps {
  canvas: HTMLCanvasElement;
  /** #hud. */
  root: HTMLElement;
  air: FreeAir;
  /** Read and written by the deck. */
  player: Player;
  /** "Vera Lind". */
  name(car: number): string;
  /** Cars. */
  count(): number;
  /** Next car up or down the order, not one that is gone. */
  order(car: number, by: 1 | -1): number;
  /** Photo mode lets one choose the hour, and restores the old one on close. */
  mood: Mood;
  touch(): boolean;
  /** Text size factor. */
  text(): number;
  /** Escape, B, the Close button: the owner closes the deck. */
  done(): void;
}

export interface Deck {
  /** `photo`: time stands, free camera at `from`. */
  open(kind: "replay" | "photo", from: Shot): void;
  close(): void;
  readonly active: boolean;
  /** Real seconds. Reads keys, pad, fingers; moves the free camera. */
  update(dt: number): void;
  /** Where the free camera is: used while player.camera === "free". */
  readonly shot: Shot;
  /** The game's camera of this frame, so that `free` starts from there. */
  follow(now: Shot): void;
  /** Photo's focus and opening apply to every camera while photo is open. */
  readonly photo: boolean;
}

/** Seconds before a mark that going to it starts. */
export const LEAD = 4;
const RATES = [1, 0.5, 0.25, 0.1] as const;
const RATE_TEXT = ["1×", "½×", "¼×", "⅒×"];
const RATE_LABEL = ["full", "half", "quarter", "tenth"];
const FRAME = 1 / 30;
/** Seconds of playing without input until the bar goes. */
const IDLE = 3;
/** The focal lengths of the slider, and its farthest focus. */
const SHORT = 14;
const LONG = 400;
const FAR = 300;
const STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];
/** A real opening would hardly show at 5 to 20 m: this many times as wide. */
const OPENING = 4;
const CAMERA_NAMES: Record<PlayerCamera, string> = {
  tv: "Director",
  track: "Track side",
  heli: "Helicopter",
  chase: "Chase",
  cockpit: "Helmet",
  pod: "Over the head",
  nose: "Nose",
  free: "Free",
};
const HOURS: [MoodName, string][] = [
  ["evening", "Evening"],
  ["noon", "Noon"],
  ["mist", "Mist"],
  ["overcast", "Overcast"],
  ["dusk", "Dusk"],
  ["rain", "Rain"],
];

const clamp = (v: number, low: number, high: number): number =>
  v < low ? low : v > high ? high : v;

/** m:ss.d */
export function clockText(seconds: number): string {
  const tenths = Math.floor(Math.max(0, seconds) * 10 + 1e-6);
  const s = Math.floor(tenths / 10) % 60;
  return `${Math.floor(tenths / 600)}:${s < 10 ? "0" : ""}${s}.${tenths % 10}`;
}

/** Vertical angle of a full-frame picture, 24 mm high, and the way back. */
export const fovOf = (mm: number): number => 2 * Math.atan(12 / mm);
export const focalOf = (fov: number): number => 12 / Math.tan(fov / 2);

/** The focus slider, 0..1000: all sharp, then 1 to 300 m, finer near by. */
export const focusOf = (slider: number): number => (slider <= 0 ? 0 : FAR ** ((slider - 1) / 999));
export const focusSlider = (metres: number): number =>
  metres <= 0 ? 0 : Math.round(1 + (999 * Math.log(clamp(metres, 1, FAR))) / Math.log(FAR));

/** Metres of opening for a focal length in mm and an f-number. */
export const apertureOf = (mm: number, stop: number): number =>
  Math.min(1, (OPENING * mm) / stop / 1000);

/** Where on the tape one begins to watch a mark. */
export const startOf = (mark: Mark, from: number): number => Math.max(from, mark.time - LEAD);

/** The mark that begins soonest after `time`, or -1. */
export function nextMark(marks: readonly Mark[], time: number, from: number): number {
  let best = -1;
  for (let i = 0; i < marks.length; i++) {
    if (startOf(marks[i]!, from) <= time + 0.25) continue;
    if (best < 0 || marks[i]!.time < marks[best]!.time) best = i;
  }
  return best;
}

/** The last mark that began well before `time`, or -1: pressed again it goes further back. */
export function prevMark(marks: readonly Mark[], time: number, from: number): number {
  let best = -1;
  for (let i = 0; i < marks.length; i++) {
    if (startOf(marks[i]!, from) >= time - 1.5) continue;
    if (best < 0 || marks[i]!.time > marks[best]!.time) best = i;
  }
  return best;
}

/** The last mark that has happened at `time`, or -1. */
export function latestMark(marks: readonly Mark[], time: number): number {
  let best = -1;
  for (let i = 0; i < marks.length; i++) {
    if (marks[i]!.time > time + 0.05) continue;
    if (best < 0 || marks[i]!.time >= marks[best]!.time) best = i;
  }
  return best;
}

export function markText(mark: Mark, name: (car: number) => string): string {
  const family = (car: number): string => name(car).split(" ").at(-1)!;
  const who = family(mark.car);
  const other = mark.other >= 0 ? family(mark.other) : "";
  switch (mark.kind) {
    case "pass":
      return other ? `${who} passes ${other}` : `${who} gains a place`;
    case "hit":
      return other ? `Contact: ${who} and ${other}` : `Contact: ${who}`;
    case "out":
      return `Out: ${who}`;
    case "stop":
      return `Pit stop: ${who}`;
    case "fastest":
      return `Fastest lap: ${who}`;
    case "flag":
      return `Chequered flag: ${who}`;
  }
}

const icon = (d: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const PLAY = "M7 4l13 8-13 8z";
const PAUSE = "M6 4h4v16H6zM14 4h4v16h-4z";
const LEFT = "M15 4v3l-6 5 6 5v3L5 12z";
const RIGHT = "M9 4v3l6 5-6 5v3l10-8z";
const PREV = "M5 4h3v16H5zM20 4v16L9 12z";
const NEXT = "M16 4h3v16h-3zM4 4l11 8-11 8z";

const button = (act: string, label: string, inside: string, more = ""): string =>
  `<button type="button" data-do="${act}" aria-label="${label}" ${more}>${inside}</button>`;
const chooser = (what: string, title: string): string =>
  `<div class="deck-pick">${button(`${what}-`, `Previous ${what}`, icon(LEFT))}` +
  `<span><small>${title}</small><output data-k="${what}"></output></span>` +
  `${button(`${what}+`, `Next ${what}`, icon(RIGHT))}</div>`;
const slider = (key: string, title: string, min: number, max: number): string =>
  `<label><span>${title}</span><input type="range" min="${min}" max="${max}" step="1" data-k="${key}" ` +
  `aria-label="${title}"><output data-o="${key}"></output></label>`;

const MARKUP =
  `<div class="deck-view"></div><p class="deck-hint"></p>` +
  `<div class="deck-bar" role="group" aria-label="Replay">` +
  `<div class="deck-info"><output class="deck-time"></output><span class="deck-of"></span>` +
  `<span class="deck-label"></span></div>` +
  `<div class="deck-scrub"><div class="deck-marks"></div>` +
  `<input type="range" min="0" step="1" data-k="time" aria-label="Time on the tape"></div>` +
  `<div class="deck-row"><div class="deck-group deck-transport">` +
  button("play", "Play", icon(PLAY), `class="deck-main"`) +
  button("back", "Back 5 seconds", "−5") +
  button("on", "Forward 5 seconds", "+5") +
  button("rate", "Speed", "", `data-k="rate"`) +
  button("prev", "Previous mark", icon(PREV)) +
  button("next", "Next mark", icon(NEXT)) +
  `</div><div class="deck-group deck-choose">` +
  chooser("camera", "Camera") +
  chooser("car", "Car") +
  `</div><div class="deck-group deck-end">` +
  button("photo", "Photo mode", "Photo") +
  button("close", "Close the replay", "Close") +
  `</div></div></div>` +
  `<div class="deck-panel" role="group" aria-label="Photo">` +
  `<header>Photo</header>` +
  slider("focal", "Lens", 0, 1000) +
  slider("focus", "Focus", 0, 1000) +
  slider("stop", "Opening", 0, STOPS.length - 1) +
  slider("roll", "Tilt", -20, 20) +
  `<label><span>Hour</span><select data-k="hour" aria-label="Hour">` +
  HOURS.map(([value, text]) => `<option value="${value}">${text}</option>`).join("") +
  `</select></label>` +
  button("save", "Save picture", "Save picture", `class="deck-main"`) +
  `<div class="deck-two">` +
  button("hide", "Hide panel", "Hide panel") +
  button("close", "Close photo mode", "Close") +
  `</div></div>` +
  button("hide", "Show panel", "Show panel", `class="deck-show"`);

const HINTS = {
  free: "WASD move · Q E down and up · Shift faster · drag to look · wheel zooms",
  touch: "One finger looks · two fingers move · pinch zooms",
};

/** A stick with its dead middle taken out. */
const stick = (v: number | undefined): number =>
  v && Math.abs(v) > 0.15 ? (v - Math.sign(v) * 0.15) / 0.85 : 0;

/** Buttons of a standard gamepad. */
const Pad = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
};
const PAD_BUTTONS = 16;

/** The first gamepad there is. */
const gamepad = (): Gamepad | null => {
  const pads = navigator.getGamepads?.();
  if (pads) for (let i = 0; i < pads.length; i++) if (pads[i]) return pads[i]!;
  return null;
};

/** 1 when one of the two keys is down. */
const either = (held: Set<string>, a: string, b: string): number =>
  held.has(a) || held.has(b) ? 1 : 0;

export function createDeck(deps: DeckDeps): Deck {
  const { canvas, root, air, player, mood } = deps;
  const shot = createShot();
  /** The game's camera as last seen. */
  const seen = createShot();
  const rig = createRig();
  /** The free camera of the replay, kept while photo has it. */
  const kept = createRig();
  const input = new Float32Array(In.size);
  const held = new Set<string>();
  /** Gamepad buttons that are down, and those that were down on opening and do not count yet. */
  const down = new Uint8Array(PAD_BUTTONS);
  const stale = new Uint8Array(PAD_BUTTONS);
  /** Up to two fingers or the mouse, by pointer id. */
  const pointers = new Map<number, { x: number; y: number }>();

  const box = document.createElement("div");
  box.className = "deck";
  box.innerHTML = MARKUP;
  const find = <E extends Element = HTMLElement>(q: string): E => box.querySelector<E>(q)!;
  const view = find(".deck-view");
  const hint = find(".deck-hint");
  const bar = find(".deck-bar");
  const panel = find(".deck-panel");
  const show = find(".deck-show");
  const marks = find(".deck-marks");
  const time = find<HTMLOutputElement>(".deck-time");
  const of = find(".deck-of");
  const label = find(".deck-label");
  const playButton = find("[data-do=play]");
  const rateButton = find("[data-do=rate]");
  const cameraName = find("[data-k=camera]");
  const carName = find("[data-k=car]");
  const range = (key: string): HTMLInputElement => find<HTMLInputElement>(`[data-k=${key}]`);
  const out = (key: string): HTMLElement => find(`[data-o=${key}]`);
  const scrub = range("time");
  const focal = range("focal");
  const focus = range("focus");
  const stop = range("stop");
  const roll = range("roll");
  const hour = find<HTMLSelectElement>("[data-k=hour]");

  let listening: AbortController | null = null;
  let photo = false;
  /** Photo was opened from the replay, and goes back there. */
  let fromReplay = false;
  let wasFree = false;
  let saving = false;
  let idle = 0;
  /** H: away until the next input. */
  let hidden = false;
  let scrubbing = false;
  let focused = 0;
  let opening = 2;
  let oldMood: MoodName = mood.name;
  let oldCamera: PlayerCamera = player.camera;
  let oldPlaying = player.playing;

  // What is on screen, so that only changes are written.
  let shownTenth = -1;
  let shownLength = -1;
  let shownPlaying: boolean | null = null;
  let shownRate = -1;
  let shownCamera = "";
  let shownCar = -1;
  let shownMark = -2;
  let shownMarks = -1;
  let shownFocal = -1;
  let shownAway: boolean | null = null;

  const awake = (): void => {
    idle = 0;
    hidden = false;
  };

  const seek = (to: number): void => {
    player.time = clamp(to, player.from, player.to);
  };

  const play = (): void => {
    if (!player.playing && player.time >= player.to - 0.01) player.time = player.from;
    player.playing = !player.playing;
  };

  const rate = (by: number): void => {
    const at = Math.max(0, RATES.indexOf(player.rate as (typeof RATES)[number]));
    player.rate = RATES[clamp(at + by, 0, RATES.length - 1)]!;
  };

  const goto = (i: number): void => {
    const mark = player.marks[i];
    if (!mark) return;
    seek(startOf(mark, player.from));
    player.car = mark.car;
    player.playing = true;
  };

  const setCamera = (camera: PlayerCamera): void => {
    if (camera === "free" && player.camera !== "free") {
      take(rig, seen, air);
      write(rig, shot);
    }
    player.camera = camera;
    wasFree = camera === "free";
    hint.textContent = wasFree ? (deps.touch() ? HINTS.touch : HINTS.free) : "";
  };

  const camera = (by: 1 | -1): void => {
    const n = PLAYER_CAMERAS.length;
    setCamera(PLAYER_CAMERAS[(PLAYER_CAMERAS.indexOf(player.camera) + by + n) % n]!);
  };

  const car = (by: 1 | -1): void => {
    player.car = deps.order(player.car, by);
  };

  const panelShown = (on: boolean): void => {
    panel.hidden = !on;
    show.hidden = on;
  };

  const values = (): void => {
    focal.value = String(
      Math.round((1000 * Math.log(focalOf(rig.want[FOV]!) / SHORT)) / Math.log(LONG / SHORT)),
    );
    const mm = `${Math.round(focalOf(rig.want[FOV]!))} mm`;
    out("focal").textContent = mm;
    focal.setAttribute("aria-valuetext", mm);
    const metres = focused ? `${focused.toFixed(focused < 10 ? 1 : 0)} m` : "All sharp";
    out("focus").textContent = metres;
    focus.setAttribute("aria-valuetext", metres);
    const f = `f/${STOPS[opening]}`;
    out("stop").textContent = f;
    stop.setAttribute("aria-valuetext", f);
    const degrees = Math.round((rig.want[ROLL]! * 180) / Math.PI);
    roll.value = String(degrees);
    out("roll").textContent = `${degrees}°`;
  };

  const kind = (next: "replay" | "photo"): void => {
    photo = next === "photo";
    box.dataset.kind = next;
    bar.hidden = photo;
    panel.hidden = !photo;
    show.hidden = true;
  };

  const enterPhoto = (from: Shot): void => {
    oldMood = mood.name;
    oldCamera = player.camera;
    oldPlaying = player.playing;
    kept.want.set(rig.want);
    kept.far = rig.far;
    kept.focus = rig.focus;
    kept.aperture = rig.aperture;
    take(rig, from, air);
    write(rig, shot);
    player.playing = false;
    player.camera = "free";
    wasFree = true;
    focused = from.focus;
    opening = 2;
    focus.value = String(focusSlider(focused));
    stop.value = String(opening);
    hour.value = mood.name;
    kind("photo");
    shownFocal = -1;
    values();
    hint.textContent = deps.touch() ? HINTS.touch : HINTS.free;
    // Restarts the fading of the hint.
    hint.style.animation = "none";
    void hint.offsetWidth;
    hint.style.animation = "";
  };

  const leavePhoto = (): void => {
    if (!photo) return;
    mood.name = oldMood;
    player.camera = oldCamera;
    player.playing = oldPlaying;
    rig.want.set(kept.want);
    rig.now.set(kept.want);
    rig.last.set(kept.want);
    rig.far = kept.far;
    rig.focus = kept.focus;
    rig.aperture = kept.aperture;
    write(rig, shot);
    wasFree = oldCamera === "free";
    photo = false;
    saving = false;
  };

  /** Escape, B and Close. */
  const back = (): void => {
    if (photo && fromReplay) {
      leavePhoto();
      kind("replay");
      setCamera(player.camera);
      awake();
    } else deps.done();
  };

  const startPhoto = (): void => {
    fromReplay = true;
    // Time stands, so the free camera starts from what is on screen.
    enterPhoto(player.camera === "free" ? shot : seen);
  };

  const act = (what: string): void => {
    if (what === "play") play();
    else if (what === "back") seek(player.time - 5);
    else if (what === "on") seek(player.time + 5);
    else if (what === "rate") {
      const at = RATES.indexOf(player.rate as (typeof RATES)[number]);
      player.rate = RATES[(at + 1) % RATES.length]!;
    } else if (what === "prev") goto(prevMark(player.marks, player.time, player.from));
    else if (what === "next") goto(nextMark(player.marks, player.time, player.from));
    else if (what === "camera-") camera(-1);
    else if (what === "camera+") camera(1);
    else if (what === "car-") car(-1);
    else if (what === "car+") car(1);
    else if (what === "photo") startPhoto();
    else if (what === "close") back();
    else if (what === "save") saving = true;
    else if (what === "hide") panelShown(panel.hidden !== false);
  };

  const save = (): void => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
    const file = `purple-sector-${stamp}.png`;
    canvas.toBlob((blob) => {
      if (!blob) return;
      // iOS does not download a blob in place; it shares it.
      const ios =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
      if (ios) {
        const data = { files: [new File([blob], file, { type: "image/png" })] };
        if (navigator.canShare?.(data)) {
          // A share sheet that is closed rejects: nothing to do.
          navigator.share(data).catch(() => {});
          return;
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }, "image/png");
  };

  const key = (e: KeyboardEvent): void => {
    e.stopImmediatePropagation();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const { code } = e;
    // Space presses no button: it plays. Enter presses the focused one, once.
    if (code === "Space" || ((code === "Enter" || code === "NumpadEnter") && e.repeat))
      e.preventDefault();
    const target = e.target as Element | null;
    // A slider or list that has the focus takes its own keys.
    if (target?.matches?.("input, select") && /^(Arrow|Home|End|Page)/.test(code)) return;
    // Held from before: not a press.
    if (e.repeat && !held.has(code)) return;
    held.add(code);
    if (code !== "KeyH") awake();
    const free = player.camera === "free";
    // Tab changes cars; in photo mode it walks through the panel.
    if ((code === "Tab" && !photo) || code.startsWith("Arrow")) e.preventDefault();
    if (code === "Escape") {
      e.preventDefault();
      if (!e.repeat) back();
    } else if (code === "KeyH") {
      if (e.repeat) return;
      if (photo) panelShown(panel.hidden !== false);
      else if (hidden) awake();
      else hidden = true;
    } else if (code === "KeyP") {
      if (e.repeat) return;
      if (photo) back();
      else startPhoto();
    } else if (photo) return;
    else if (code === "Space") {
      if (!e.repeat) play();
    } else if (code === "Comma" || code === "Period") {
      if (!player.playing) seek(player.time + (code === "Comma" ? -FRAME : FRAME));
    } else if (code === "BracketLeft") car(-1);
    else if (code === "BracketRight") car(1);
    else if (code === "Tab") car(e.shiftKey ? -1 : 1);
    else if (e.repeat) return;
    else if (code === "KeyC") camera(e.shiftKey ? -1 : 1);
    else if (code === "KeyN") act("prev");
    else if (code === "KeyM") act("next");
    else if (free) return;
    else if (code === "ArrowLeft") act("back");
    else if (code === "ArrowRight") act("on");
    else if (code === "ArrowUp") rate(-1);
    else if (code === "ArrowDown") rate(1);
  };

  const drag = (e: PointerEvent): void => {
    awake();
    const mine = pointers.get(e.pointerId);
    if (!mine) return;
    const dx = e.clientX - mine.x;
    const dy = e.clientY - mine.y;
    const high = view.clientHeight || 1;
    if (pointers.size === 1) {
      // The picture follows the hand.
      input[In.turn]! += (dx * rig.now[FOV]!) / high;
      input[In.tilt]! += (dy * rig.now[FOV]!) / high;
    } else {
      for (const [id, other] of pointers) {
        if (id === e.pointerId) continue;
        const before = Math.hypot(mine.x - other.x, mine.y - other.y);
        const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (before > 1 && after > 1) input[In.zoom]! += Math.log(before / after);
      }
      // Each finger is half of the pair's middle.
      input[In.slide]! -= (dx / high) * 10;
      input[In.rise]! += (dy / high) * 10;
    }
    mine.x = e.clientX;
    mine.y = e.clientY;
  };

  const scrubbed = (): void => {
    seek(player.from + Number(scrub.value) / 10);
    awake();
  };

  const listen = (signal: AbortSignal): void => {
    const on = { signal };
    const first = { capture: true, signal };
    addEventListener("keydown", key, first);
    // Not stopped: the game must hear the release of what it saw pressed.
    addEventListener(
      "keyup",
      (e) => {
        held.delete(e.code);
        if (e.code === "Space") e.preventDefault();
      },
      first,
    );
    addEventListener(
      "blur",
      () => {
        held.clear();
        pointers.clear();
      },
      on,
    );
    box.addEventListener(
      "pointerdown",
      (e) => {
        e.stopPropagation();
        awake();
      },
      on,
    );
    box.addEventListener("pointermove", awake, on);
    box.addEventListener(
      "click",
      (e) => {
        const pressed = (e.target as Element).closest("button");
        if (!pressed) return;
        awake();
        // A pointer leaves no focus behind, or Enter would press again later.
        if (e.detail > 0) pressed.blur();
        if (pressed.dataset.mark) goto(Number(pressed.dataset.mark));
        else act(pressed.dataset.do!);
      },
      on,
    );
    view.addEventListener(
      "pointerdown",
      (e) => {
        if (player.camera !== "free" || pointers.size >= 2) return;
        view.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      },
      on,
    );
    view.addEventListener("pointermove", drag, on);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
      view.addEventListener(type, (e) => pointers.delete(e.pointerId), on);
    view.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        awake();
        if (player.camera === "free") input[In.zoom]! += e.deltaY * (e.deltaMode ? 0.03 : 0.001);
      },
      { passive: false, signal },
    );
    // While the thumb is on the slider, time waits for it.
    let ran = false;
    scrub.addEventListener(
      "pointerdown",
      () => {
        scrubbing = true;
        ran = player.playing;
        player.playing = false;
      },
      on,
    );
    for (const type of ["pointerup", "pointercancel"] as const)
      addEventListener(
        type,
        () => {
          if (!scrubbing) return;
          scrubbing = false;
          player.playing = ran;
        },
        on,
      );
    scrub.addEventListener("input", scrubbed, on);
    focal.addEventListener(
      "input",
      () => {
        const mm = SHORT * (LONG / SHORT) ** (Number(focal.value) / 1000);
        rig.want[FOV] = clamp(fovOf(mm), NARROWEST, WIDEST);
      },
      on,
    );
    focus.addEventListener(
      "input",
      () => {
        focused = focusOf(Number(focus.value));
        values();
      },
      on,
    );
    stop.addEventListener(
      "input",
      () => {
        opening = Number(stop.value);
        values();
      },
      on,
    );
    roll.addEventListener(
      "input",
      () => {
        rig.want[ROLL] = (Number(roll.value) * Math.PI) / 180;
        values();
      },
      on,
    );
    hour.addEventListener("change", () => (mood.name = hour.value as MoodName), on);
  };

  const press = (i: number): void => {
    awake();
    const free = player.camera === "free";
    if (i === Pad.b) back();
    else if (i === Pad.y) {
      if (photo) back();
      else startPhoto();
    } else if (photo) {
      if (i === Pad.a) saving = true;
    } else if (i === Pad.a) play();
    else if (i === Pad.x) camera(1);
    else if (i === Pad.left) act("back");
    else if (i === Pad.right) act("on");
    else if (i === Pad.up) rate(-1);
    else if (i === Pad.down) rate(1);
    else if (free) return;
    else if (i === Pad.lb) car(-1);
    else if (i === Pad.rb) car(1);
    else if (i === Pad.lt) act("prev");
    else if (i === Pad.rt) act("next");
  };

  /** How far a trigger or bumper is pressed. */
  const analog = (pad: Gamepad, i: number): number => (stale[i] ? 0 : (pad.buttons[i]?.value ?? 0));

  const hands = (dt: number): void => {
    const pad = gamepad();
    for (let i = 0; i < PAD_BUTTONS; i++) {
      const is = pad?.buttons[i]?.pressed ? 1 : 0;
      if (!is) stale[i] = 0;
      const fresh = is && !down[i] && !stale[i];
      down[i] = is;
      if (fresh) press(i);
    }
    let forward = either(held, "KeyW", "ArrowUp") - either(held, "KeyS", "ArrowDown");
    let right = either(held, "KeyD", "ArrowRight") - either(held, "KeyA", "ArrowLeft");
    let up = either(held, "KeyE", "KeyE") - either(held, "KeyQ", "KeyQ");
    if (pad && player.camera === "free") {
      right += stick(pad.axes[0]);
      forward -= stick(pad.axes[1]);
      up += analog(pad, Pad.rt) - analog(pad, Pad.lt);
      input[In.turn]! -= stick(pad.axes[2]) * rig.now[FOV]! * 2 * dt;
      input[In.tilt]! -= stick(pad.axes[3]) * rig.now[FOV]! * 2 * dt;
      input[In.zoom]! += (analog(pad, Pad.lb) - analog(pad, Pad.rb)) * dt;
      if (right || forward || up || stick(pad.axes[2]) || stick(pad.axes[3])) awake();
    }
    input[In.forward] = forward;
    input[In.right] = right;
    input[In.up] = up;
    input[In.fast] = either(held, "ShiftLeft", "ShiftRight");
  };

  /** The ticks over the slider. */
  const ticks = (): void => {
    const length = player.to - player.from || 1;
    marks.textContent = "";
    for (let i = 0; i < player.marks.length; i++) {
      const mark = player.marks[i]!;
      const tick = document.createElement("button");
      tick.type = "button";
      tick.dataset.mark = String(i);
      tick.dataset.kind = mark.kind;
      tick.ariaLabel = `${clockText(mark.time - player.from)} ${markText(mark, deps.name)}`;
      tick.title = tick.ariaLabel;
      tick.style.setProperty("--x", String(clamp((mark.time - player.from) / length, 0, 1)));
      tick.append(document.createElement("i"));
      marks.append(tick);
    }
  };

  const refresh = (dt: number): void => {
    idle += dt;
    const away = !photo && (hidden || (player.playing && idle > IDLE && !scrubbing));
    if (away !== shownAway) box.classList.toggle("away", (shownAway = away));
    if (photo) {
      const mm = Math.round(focalOf(rig.want[FOV]!));
      if (mm !== shownFocal) {
        shownFocal = mm;
        values();
      }
      return;
    }
    const length = Math.round((player.to - player.from) * 10);
    if (length !== shownLength || player.marks.length !== shownMarks) {
      shownLength = length;
      shownMarks = player.marks.length;
      shownTenth = -1;
      shownMark = -2;
      scrub.max = String(length);
      of.textContent = `/ ${clockText(length / 10)}`;
      ticks();
    }
    const tenth = Math.round((player.time - player.from) * 10);
    if (tenth !== shownTenth) {
      shownTenth = tenth;
      time.value = clockText(tenth / 10);
      scrub.value = String(tenth);
      scrub.setAttribute("aria-valuetext", time.value);
      scrub.style.setProperty("--at", String(length ? tenth / length : 0));
    }
    if (player.playing !== shownPlaying) {
      shownPlaying = player.playing;
      playButton.innerHTML = icon(shownPlaying ? PAUSE : PLAY);
      playButton.ariaLabel = shownPlaying ? "Pause" : "Play";
    }
    if (player.rate !== shownRate) {
      shownRate = player.rate;
      const at = Math.max(0, RATES.indexOf(shownRate as (typeof RATES)[number]));
      rateButton.textContent = RATE_TEXT[at]!;
      rateButton.ariaLabel = `Speed: ${RATE_LABEL[at]}`;
      rateButton.classList.toggle("on", at > 0);
    }
    if (player.camera !== shownCamera) {
      shownCamera = player.camera;
      cameraName.textContent = CAMERA_NAMES[player.camera];
      box.classList.toggle("free", player.camera === "free");
    }
    if (player.car !== shownCar) {
      shownCar = player.car;
      carName.textContent = deps.name(shownCar);
    }
    const mark = latestMark(player.marks, player.time);
    if (mark !== shownMark) {
      shownMark = mark;
      label.textContent = mark < 0 ? "" : markText(player.marks[mark]!, deps.name);
      label.dataset.kind = mark < 0 ? "" : player.marks[mark]!.kind;
    }
  };

  const follow = (now: Shot): void => {
    seen.eye.set(now.eye);
    seen.at.set(now.at);
    seen.fov = now.fov;
    seen.roll = now.roll;
    seen.focus = now.focus;
    seen.aperture = now.aperture;
  };

  const close = (): void => {
    if (!listening) return;
    leavePhoto();
    listening.abort();
    listening = null;
    held.clear();
    pointers.clear();
    scrubbing = false;
    box.remove();
    root.classList.remove("deck-open");
  };

  return {
    shot,
    get active() {
      return listening !== null;
    },
    get photo() {
      return photo;
    },
    follow,
    open(next, from) {
      close();
      follow(from);
      take(rig, from, air);
      write(rig, shot);
      input.fill(0);
      awake();
      fromReplay = false;
      wasFree = player.camera === "free";
      const pad = gamepad();
      for (let i = 0; i < PAD_BUTTONS; i++) stale[i] = down[i] = pad?.buttons[i]?.pressed ? 1 : 0;
      shownTenth = shownLength = shownRate = shownCar = shownMarks = -1;
      shownPlaying = shownAway = null;
      shownCamera = "";
      box.classList.toggle("touch", deps.touch());
      box.classList.remove("away");
      box.style.setProperty("--k", String(deps.text()));
      root.classList.add("deck-open");
      root.append(box);
      listening = new AbortController();
      listen(listening.signal);
      if (next === "photo") enterPhoto(from);
      else {
        kind("replay");
        setCamera(player.camera);
        refresh(0);
      }
    },
    close,
    update(dt) {
      if (!listening) return;
      hands(dt);
      // Back or done() may have closed it.
      if (!listening) return;
      const free = player.camera === "free";
      if (free && !wasFree) take(rig, seen, air);
      wasFree = free;
      if (free) {
        steer(rig, input, air, dt);
        write(rig, shot);
      } else input.fill(0, In.turn);
      if (photo) {
        player.playing = false;
        shot.focus = focused;
        shot.aperture = focused ? apertureOf(focalOf(shot.fov), STOPS[opening]!) : 0;
        if (saving) {
          saving = false;
          // After this frame's render, in the same task: the canvas still holds the picture.
          queueMicrotask(save);
        }
      }
      refresh(dt);
    },
  };
}
