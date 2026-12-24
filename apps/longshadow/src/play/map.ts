/** A hand-drawn sheet of the valley: whole, as her mother drew it, corrected in Tam's hand where she has been. */
import { Flag, Hour, STREAM_STRIDE, type Valley } from "@vektor/longshadow-wasm";
import "./hud.css";
import { HOUR_NAMES } from "./hud-state";
import {
  clampView,
  createGestures,
  mapLayout,
  panView,
  sheetPoint,
  type View,
  wheelFactor,
  zoomView,
} from "./map-view";
import {
  addPin,
  COAST,
  contours,
  createShade,
  createVisited,
  parseVisited,
  serialiseVisited,
  VISITED_CELL,
  VISITED_SIDE,
  visitedAt,
  walk,
  hatching,
  LAKE,
  parsePins,
  type Pin,
  PLACES,
  removePin,
  serialisePins,
} from "./map-data";

export interface MapState {
  x: number;
  z: number;
  yaw: number;
  hour: number;
  flags: (i: number) => boolean;
}

/** Shade cells asked of the sim per frame. */
const RAYS = 2000;
/** A pin this close to a click or a tap, in pixels of the page, is removed. */
const NEAR = 14;
const NEAR_FINGER = 22;
/** No canvas is wider than this, in pixels. */
const MOST = 2048;
/** After the wheel rests this long, in milliseconds, the sheet is drawn sharp. */
const REST = 150;
const PAPER = "#e7dfc9";
const PENCIL = "#3b3833";
/** Her mother's faded brown, and Tam's blue-black. */
const MOTHER = {
  line: "#8a6b4a",
  water: "#7d8076",
  sea: "rgb(120 125 110 / 18%)",
  alpha: 0.75,
  weight: 1,
};
const TAM = {
  line: "#1f2a44",
  water: "#2f4a78",
  sea: "rgb(50 80 130 / 22%)",
  alpha: 1,
  weight: 1.6,
};

const segments = (c: CanvasRenderingContext2D, list: number[]) => {
  c.beginPath();
  for (let i = 0; i < list.length; i += 4) {
    c.moveTo(list[i]!, list[i + 1]!);
    c.lineTo(list[i + 2]!, list[i + 3]!);
  }
  c.stroke();
};

const coarse = (): boolean => matchMedia("(pointer: coarse)").matches;
/** Two paddings of an element's style, together. */
const inset = (a: string, b: string): number => (parseFloat(a) || 0) + (parseFloat(b) || 0);

export function createMap(root: HTMLElement, valley: Valley) {
  const box = document.createElement("div");
  box.className = "ls-map";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Map");
  const canvas = document.createElement("canvas");
  const bar = document.createElement("nav");
  box.append(canvas, bar);
  root.append(box);

  const extent = (valley.side - 1) * valley.spacing;
  const sheet = document.createElement("canvas");
  const shadows = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  let lines: ReturnType<typeof contours> | undefined;
  let hatches: number[] = [];
  let drawn = "";
  let state: MapState | undefined;
  let visited = createVisited();
  /** Counts what she has added, so that the sheet is drawn anew. */
  let walked = 0;
  /** The hour whose shadow is drawn, -1 for none. */
  let hour = -1;
  let shade = createShade(valley.ray, valley.heights, valley.side, valley.spacing);
  let frame = 0;
  let slot = 0;
  let pins: Pin[] = [];
  let view: View = { zoom: 1, x: 0, z: 0 };
  /** What the sheet was last drawn at: a gesture only stretches it. */
  let sheetView = view;
  /** Width of the canvas on the page. */
  let css = 1;
  let gestures = createGestures();
  let resting = 0;

  const storageKey = () => `longshadow.pins.${slot}`;
  const visitedKey = () => `longshadow.visited.${slot}`;
  const load = () => {
    walked++;
    try {
      visited = parseVisited(localStorage.getItem(visitedKey()));
    } catch {
      visited = createVisited();
    }
    try {
      pins = parsePins(localStorage.getItem(storageKey()));
    } catch {
      pins = [];
    }
  };
  const store = () => {
    try {
      localStorage.setItem(storageKey(), serialisePins(pins));
    } catch {
      // Without storage the pins last as long as the page.
    }
  };
  load();

  /** Metres of the valley on a context that is `size` pixels wide, as `of` looks at them. */
  const inMetres = (c: CanvasRenderingContext2D, size: number, of: View) => {
    const s = (size / extent) * of.zoom;
    c.setTransform(s, 0, 0, s, size / 2 - of.x * s, size / 2 - of.z * s);
  };

  /** The cells she has been in, as one rounded region. */
  const clipVisited = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    for (let i = 0; i < visited.length; i++) {
      if (visited[i] === 0) continue;
      const x = ((i % VISITED_SIDE) - VISITED_SIDE / 2 + 0.5) * VISITED_CELL;
      const z = (Math.floor(i / VISITED_SIDE) - VISITED_SIDE / 2 + 0.5) * VISITED_CELL;
      c.moveTo(x + VISITED_CELL * 0.75, z);
      c.arc(x, z, VISITED_CELL * 0.75, 0, 2 * Math.PI);
    }
    c.clip();
  };

  /** Coast, lake, heights and streams in one hand. */
  const ink = (c: CanvasRenderingContext2D, hand: typeof TAM, px: number) => {
    c.strokeStyle = hand.line;
    c.lineCap = "round";
    c.lineWidth = px * hand.weight;

    c.globalAlpha = hand.alpha;
    c.fillStyle = hand.sea;
    c.fillRect(-extent / 2, COAST, extent, extent / 2 - COAST);
    c.beginPath();
    c.ellipse(LAKE.x, LAKE.z, LAKE.halfX, LAKE.halfZ, 0, 0, 2 * Math.PI);
    c.fill();
    c.stroke();

    c.globalAlpha = 0.3 * hand.alpha;
    segments(c, lines!.minor);
    c.globalAlpha = 0.6 * hand.alpha;
    c.lineWidth = 1.6 * px * hand.weight;
    segments(c, lines!.major);

    c.lineWidth = 0.8 * px * hand.weight;
    for (let i = 0; i < hatches.length; i += 5) {
      const x = hatches[i]!;
      const z = hatches[i + 1]!;
      const dx = hatches[i + 2]!;
      const dz = hatches[i + 3]!;
      const strength = hatches[i + 4]!;
      const long = 4 + 8 * strength;
      // A little unevenly, as by hand.
      const off = Math.sin(x * 12.9898 + z * 78.233) * 3;
      c.globalAlpha = (0.2 + 0.4 * strength) * hand.alpha;
      c.beginPath();
      c.moveTo(x + off, z - off);
      c.lineTo(x + off + dx * long, z - off + dz * long);
      c.stroke();
    }

    c.globalAlpha = 0.9 * hand.alpha;
    c.strokeStyle = hand.water;
    c.lineWidth = 2 * px * hand.weight;
    const s = valley.streams;
    c.beginPath();
    for (let i = 0; i < s.length; i += STREAM_STRIDE) {
      if (s[i + 5] === 1) c.moveTo(s[i]!, s[i + 1]!);
      else c.lineTo(s[i]!, s[i + 1]!);
    }
    c.stroke();
  };

  /** Everything that stays: drawn anew only when she has been further or the size changes. */
  const drawSheet = (size: number, text: number) => {
    lines ??= contours(valley.heights, valley.side, valley.spacing, 20, 100, 4);
    if (hatches.length === 0) hatches = hatching(valley.heights, valley.side, valley.spacing, 8);
    sheet.width = sheet.height = size;
    const c = sheet.getContext("2d")!;
    c.fillStyle = PAPER;
    c.fillRect(0, 0, size, size);
    // The grain of the paper, the same every time.
    c.fillStyle = "rgb(90 75 50 / 9%)";
    for (let i = 0; i < size * 8; i++)
      c.fillRect((i * 7919.37) % size, (i * 104.729 * 1.618) % size, 1.5, 1.5);

    sheetView = view;
    const px = extent / size / view.zoom;
    c.save();
    inMetres(c, size, view);
    ink(c, MOTHER, px);
    clipVisited(c);
    // Redrawn a hair beside the old lines.
    c.translate(1.5 * px, -px);
    ink(c, TAM, px);
    c.restore();

    c.textAlign = "center";
    const unit = size / css;
    const small = coarse() ? 12 * unit : 0;
    const letters = Math.round(Math.max(small, (size / 55) * text));
    c.font = `italic ${letters}px Georgia, serif`;
    const s = (size / extent) * view.zoom;
    for (const p of PLACES) {
      c.fillStyle = visitedAt(visited, p.x, p.z) ? TAM.line : MOTHER.line;
      c.fillText(p.name, (p.x - view.x) * s + size / 2, (p.z - view.z) * s + size / 2 - size / 45);
    }
  };

  const paintShade = () => {
    shadows.width = shadows.height = shade.n;
    const c = shadows.getContext("2d")!;
    const image = c.createImageData(shade.n, shade.n);
    for (let i = 0; i < shade.data.length; i++)
      if (shade.data[i]) image.data.set([60, 70, 100, 90], i * 4);
    c.putImageData(image, 0, 0);
  };

  const draw = () => {
    if (!state) return;
    const size = canvas.width;
    const unit = size / css;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, size, size);
    // While fingers move, the sheet as it was, stretched to where it now lies.
    const k = view.zoom / sheetView.zoom;
    const s = (size / extent) * view.zoom;
    ctx.setTransform(
      k,
      0,
      0,
      k,
      (size / 2) * (1 - k) + (sheetView.x - view.x) * s,
      (size / 2) * (1 - k) + (sheetView.z - view.z) * s,
    );
    ctx.drawImage(sheet, 0, 0);
    inMetres(ctx, size, view);
    if (hour >= 0) ctx.drawImage(shadows, -extent / 2, -extent / 2, extent, extent);
    const px = (extent / size / view.zoom) * unit;
    ctx.strokeStyle = PENCIL;
    ctx.lineWidth = 1.5 * px;
    for (const pin of pins) {
      ctx.beginPath();
      ctx.moveTo(pin.x, pin.z);
      ctx.lineTo(pin.x, pin.z - 12 * px);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pin.x, pin.z - 14 * px, 4 * px, 0, 2 * Math.PI);
      ctx.fillStyle = "#9a4a35";
      ctx.fill();
      ctx.stroke();
    }
    // Tam: a pencil arrowhead. Yaw 0 looks north and grows to the left.
    ctx.translate(state.x, state.z);
    ctx.rotate(-state.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -11 * px);
    ctx.lineTo(7 * px, 8 * px);
    ctx.lineTo(0, 4 * px);
    ctx.lineTo(-7 * px, 8 * px);
    ctx.closePath();
    ctx.fillStyle = PENCIL;
    ctx.fill();
  };

  const work = () => {
    if (hour < 0 || box.hidden) return;
    const done = shade.step(hour, RAYS);
    paintShade();
    draw();
    if (!done) frame = requestAnimationFrame(work);
  };

  const showHour = (next: number) => {
    cancelAnimationFrame(frame);
    hour = next;
    for (const button of bar.querySelectorAll<HTMLButtonElement>("button[data-hour]"))
      button.setAttribute("aria-pressed", String(Number(button.dataset.hour) === hour));
    if (hour >= 0) {
      shade = createShade(valley.ray, valley.heights, valley.side, valley.spacing);
      work();
    } else draw();
  };

  const layout = () => {
    if (box.hidden || !state) return;
    const style = getComputedStyle(box);
    const stands = mapLayout(
      box.clientWidth - inset(style.paddingLeft, style.paddingRight),
      box.clientHeight - inset(style.paddingTop, style.paddingBottom),
      coarse(),
    );
    box.classList.toggle("side", stands.side);
    css = Math.max(1, stands.css);
    const size = Math.min(MOST, Math.max(1, Math.round(css * Math.min(2, devicePixelRatio))));
    const text = Number(style.getPropertyValue("--text")) || 1;
    canvas.style.width = canvas.style.height = `${css}px`;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    const key = [size, text, walked, view.zoom, view.x, view.z].join();
    if (key !== drawn) {
      drawn = key;
      drawSheet(size, text);
    }
    draw();
  };
  addEventListener("resize", layout);

  /** A click or a tap on a pixel of the canvas: a pin goes, or comes. */
  const pin = (px: number, py: number, finger: boolean) => {
    const { x, z } = sheetPoint(view, extent, css, px, py);
    const perPixel = extent / css / view.zoom;
    const near = (finger ? NEAR_FINGER : NEAR) * perPixel;
    // The head of a pin stands above its point.
    pins = removePin(pins, x, z + 8 * perPixel, near) ?? addPin(pins, x, z);
    store();
    draw();
  };

  const where = (e: MouseEvent): [number, number] => {
    const at = canvas.getBoundingClientRect();
    return [e.clientX - at.left, e.clientY - at.top];
  };
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    gestures.down(e.pointerId, ...where(e), e.timeStamp, e.pointerType !== "mouse");
  });
  canvas.addEventListener("pointermove", (e) => {
    const change = gestures.move(e.pointerId, ...where(e));
    if (!change) return;
    const moved = panView(view, extent, css, change.dx, change.dy);
    view = zoomView(moved, extent, css, change.x, change.y, change.factor);
    draw();
  });
  canvas.addEventListener("pointerup", (e) => {
    const tap = gestures.up(e.pointerId, e.timeStamp);
    if (tap) pin(tap.x, tap.y, tap.touch);
    else if (gestures.size === 0) layout();
  });
  canvas.addEventListener("pointercancel", (e) => {
    gestures.cancel(e.pointerId);
    layout();
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      // Lines, as some mice count, are about 40 pixels.
      const delta = e.deltaY * (e.deltaMode === 1 ? 40 : 1);
      view = zoomView(view, extent, css, ...where(e), wheelFactor(delta));
      draw();
      clearTimeout(resting);
      resting = window.setTimeout(layout, REST);
    },
    { passive: false },
  );

  const button = (label: string, press: () => void): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", press);
    bar.append(b);
    return b;
  };

  const close = () => {
    cancelAnimationFrame(frame);
    clearTimeout(resting);
    gestures = createGestures();
    box.hidden = true;
  };

  return {
    open(next: MapState): void {
      state = next;
      bar.replaceChildren();
      for (let h = Hour.held as number; h <= Hour.midnight; h++) {
        if (h !== Hour.held && !next.flags(Flag.HOURS + h)) continue;
        const b = button(HOUR_NAMES[h]!, () => showHour(hour === h ? -1 : h));
        b.dataset.hour = String(h);
      }
      button("Close", close);
      box.hidden = false;
      hour = -1;
      // Whole, as it is taken out.
      view = clampView({ zoom: 1, x: 0, z: 0 }, extent);
      layout();
      showHour(next.hour);
      bar.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus();
    },
    close,
    /** While playing: where she is. Allocates only when that is new ground, and then keeps it. */
    walk(x: number, z: number): void {
      if (!walk(visited, x, z)) return;
      walked++;
      try {
        localStorage.setItem(visitedKey(), serialiseVisited(visited));
      } catch {
        // Without storage it lasts as long as the page.
      }
    },
    get isOpen(): boolean {
      return !box.hidden;
    },
    /** Pins and where she has been are kept per save slot. */
    setSlot(n: number): void {
      slot = n;
      load();
      draw();
    },
  };
}
