/** A hand-drawn sheet of the valley: whole, as her mother drew it, corrected in Tam's hand where she has been. */
import { Flag, Hour, STREAM_STRIDE, type Valley } from "@vektor/longshadow-wasm";
import "./hud.css";
import { HOUR_NAMES } from "./hud-state";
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
/** A pin this close to a click, in pixels of the page, is removed. */
const NEAR = 14;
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

  /** Metres of the valley on a context that is `size` pixels wide. */
  const inMetres = (c: CanvasRenderingContext2D, size: number) =>
    c.setTransform(size / extent, 0, 0, size / extent, size / 2, size / 2);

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
    c.fillStyle = "#e7dfc9";
    c.fillRect(0, 0, size, size);
    // The grain of the paper, the same every time.
    c.fillStyle = "rgb(90 75 50 / 9%)";
    for (let i = 0; i < size * 8; i++)
      c.fillRect((i * 7919.37) % size, (i * 104.729 * 1.618) % size, 1.5, 1.5);

    const px = extent / size;
    c.save();
    inMetres(c, size);
    ink(c, MOTHER, px);
    clipVisited(c);
    // Redrawn a hair beside the old lines.
    c.translate(1.5 * px, -px);
    ink(c, TAM, px);
    c.restore();

    c.textAlign = "center";
    c.font = `italic ${Math.round((size / 55) * text)}px Georgia, serif`;
    for (const p of PLACES) {
      c.fillStyle = visitedAt(visited, p.x, p.z) ? TAM.line : MOTHER.line;
      c.fillText(
        p.name,
        ((p.x + extent / 2) / extent) * size,
        ((p.z + extent / 2) / extent) * size - size / 45,
      );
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
    const unit = size / Math.max(1, canvas.clientWidth);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sheet, 0, 0);
    inMetres(ctx, size);
    if (hour >= 0) ctx.drawImage(shadows, -extent / 2, -extent / 2, extent, extent);
    const px = (extent / size) * unit;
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
    const css = Math.floor(Math.min(box.clientWidth * 0.94, box.clientHeight * 0.84));
    const size = Math.max(1, Math.round(css * Math.min(2, devicePixelRatio)));
    const text = Number(getComputedStyle(box).getPropertyValue("--text")) || 1;
    canvas.style.width = canvas.style.height = `${css}px`;
    canvas.width = canvas.height = size;
    const key = [size, text, walked].join();
    if (key !== drawn) {
      drawn = key;
      drawSheet(size, text);
    }
    draw();
  };
  addEventListener("resize", layout);

  canvas.addEventListener("pointerdown", (e) => {
    const perPixel = extent / canvas.clientWidth;
    const x = e.offsetX * perPixel - extent / 2;
    const z = e.offsetY * perPixel - extent / 2;
    // The head of a pin stands above its point.
    pins = removePin(pins, x, z + 8 * perPixel, NEAR * perPixel) ?? addPin(pins, x, z);
    store();
    draw();
  });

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
