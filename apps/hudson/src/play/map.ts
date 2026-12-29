/** The real map, drawn from the city's own files: land and water, parks, streets when close, names, sights, goal. */
import {
  Area,
  cornerOf,
  COVER_SIDE,
  HALF,
  LAND_SIDE,
  readTile,
  type Tile,
  TILE,
  UNIT,
  unpack,
} from "@vektor/newyork";
import { isPhone } from "@vektor/engine";
import { HERE } from "../places";
import type { Sight } from "./api";
import { QUIET_SIGHTS } from "./sights";
import "./map.css";
import {
  clampView,
  clearOfQuiet,
  doubleTap,
  nearest,
  panBy,
  pinch,
  type Tap,
  toCanvas,
  toCity,
  type View,
  visibleTiles,
  zoomAt,
} from "./map-data";
import { touch } from "./touch";

export interface MapOptions {
  /** Where one is; read while the map is open. Heading in radians clockwise from north. */
  state(): { x: number; z: number; heading: number };
  sights: readonly Sight[];
  found(id: string): boolean;
  onGoal(goal: { x: number; z: number } | null): void;
  /** Without it there is no "Fly there". */
  onTravel?(x: number, z: number): void;
  /** The map was closed, by button, key or journey. */
  onClose?(): void;
}

/** In the order of `Area`; town first. */
const COLOURS = [
  "#e8e4da",
  "#9fc0d4",
  "#bfd6a4",
  "#a9c78f",
  "#e9dcae",
  "#c5d9a0",
  "#ddd8cc",
  "#d3cabb",
  "#b3c6a0",
  "#b9ccaa",
  "#d5cfc6",
  "#cbc6bb",
  "#8fc7de",
  "#b8b6b6",
  // Kinds that only some cities have.
  "#c9c6c0",
  "#c5d9a0",
  "#c5d9a0",
  "#d8d5cd",
  "#ece4b8",
  "#c9cfa0",
  "#c5d9a0",
  "#c5d9a0",
  "#d6d0c4",
  "#cbb89a",
  "#d0cbc0",
  "#cfcac0",
  "#d5cfc6",
  "#d3d08f",
  "#c3d69a",
  "#cfdcae",
  "#eef4f8",
];
/** Road kinds of tool/build.py, drawn in this order: width in pixels of the page, colour, pixels per metre from which on. */
const ROADS: readonly { kinds: number[]; width: number; colour: string; from: number }[] = [
  { kinds: [8, 9], width: 0.6, colour: "#c9bfae", from: 0.35 },
  { kinds: [10], width: 0.8, colour: "#8d8894", from: 0.08 },
  { kinds: [6, 7], width: 1.2, colour: "#fffdf8", from: 0.12 },
  { kinds: [3, 4, 5], width: 1.8, colour: "#ffffff", from: 0.06 },
  { kinds: [1, 2], width: 2.4, colour: "#e3b46a", from: 0.02 },
  { kinds: [11, 12], width: 2, colour: "#9d9a9a", from: 0.06 },
];
/** Tiles are fetched from this many pixels per metre on, and at most this many are drawn and kept. */
const DETAIL = 0.06;
const KEPT = 220;
const KEPT_PHONE = 120;
/** Rows of the land painted per frame. */
const ROWS = 128;
/** Pointer travel, in pixels of the page, that is still a click. */
const CLICK = 6;
const CLICK_FINGER = 12;
/** CSS pixels around a sight that still mean it. */
const REACH = 10;
const REACH_FINGER = 24;

interface Shapes {
  areas: { kind: number; path: Path2D }[];
  /** As `ROADS`. */
  roads: Path2D[];
}

const trace = (path: Path2D, points: Int16Array, from: number, count: number) => {
  path.moveTo(points[from * 2]! / UNIT, points[from * 2 + 1]! / UNIT);
  for (let k = from + 1; k < from + count; k++)
    path.lineTo(points[k * 2]! / UNIT, points[k * 2 + 1]! / UNIT);
};

/** Paths in metres from the tile's corner. */
function shapesOf(tile: Tile): Shapes {
  const { areas, roads } = tile;
  const out: Shapes = { areas: [], roads: ROADS.map(() => new Path2D()) };
  let ring = 0;
  let at = 0;
  for (let p = 0; p < areas.rings.length; p++) {
    const path = new Path2D();
    for (let r = 0; r < areas.rings[p]!; r++, ring++) {
      trace(path, areas.points, at, areas.sizes[ring]!);
      path.closePath();
      at += areas.sizes[ring]!;
    }
    out.areas.push({ kind: areas.kind[p]!, path });
  }
  at = 0;
  for (let i = 0; i < roads.sizes.length; i++) {
    const layer = ROADS.findIndex((r) => r.kinds.includes(roads.kind[i]!));
    if (layer >= 0) trace(out.roads[layer]!, roads.points, at, roads.sizes[i]!);
    at += roads.sizes[i]!;
  }
  return out;
}

const file = async (name: string) =>
  unpack(await fetch(new URL(`${HERE.base}${name}`, document.baseURI)));

export function createMap(root: HTMLElement, options: MapOptions) {
  const box = document.createElement("div");
  box.className = "hd-map";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Map");
  const canvas = document.createElement("canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute(
    "aria-label",
    `Map of ${HERE.name}. Arrows move, plus and minus zoom, Enter sets the goal at the middle.`,
  );
  const bar = document.createElement("nav");
  const credit = document.createElement("a");
  credit.href = "https://www.openstreetmap.org/copyright";
  credit.target = "_blank";
  credit.rel = "noopener";
  credit.textContent = "© OpenStreetMap contributors, Overture Maps Foundation";
  box.append(canvas, bar, credit);
  root.append(box);
  const ctx = canvas.getContext("2d")!;
  box.tabIndex = -1;
  const phone = isPhone();
  const keptTiles = phone ? KEPT_PHONE : KEPT;
  /** A phone paints the coarse land at half the size: 4 MB, not 17. */
  const every = phone ? 2 : 1;
  const side = Math.ceil(COVER_SIDE / every);

  const view: View = { x: 0, z: 0, scale: 0.05, width: 1, height: 1 };
  let ratio = 1;
  let goal: { x: number; z: number } | null = null;
  let frame = 0;
  let dirty = false;
  let lastX = NaN;
  let lastZ = NaN;
  let lastHeading = NaN;

  // The coarse land, painted a few rows a frame once it is here.
  const ground = document.createElement("canvas");
  let cover: Uint8Array | undefined;
  let painted = 0;
  let asked = false;
  const fetchLand = () => {
    if (asked) return;
    asked = true;
    file("land.bin").then(
      (bytes) => {
        ground.width = ground.height = side;
        cover = bytes.subarray(LAND_SIDE * LAND_SIDE * 2);
      },
      (error: unknown) => {
        console.warn(error);
        asked = false;
      },
    );
  };
  const paintLand = () => {
    if (!cover || painted >= side) return;
    const rows = Math.min(ROWS, side - painted);
    const image = new ImageData(side, rows);
    const colours = COLOURS.map((c) => Number.parseInt(c.slice(1), 16));
    for (let i = 0; i < side * rows; i++) {
      const at = (painted + Math.floor(i / side)) * every * COVER_SIDE + (i % side) * every;
      const c = colours[cover[at]!] ?? colours[Area.town]!;
      image.data[i * 4] = c >> 16;
      image.data[i * 4 + 1] = (c >> 8) & 255;
      image.data[i * 4 + 2] = c & 255;
      image.data[i * 4 + 3] = 255;
    }
    ground.getContext("2d")!.putImageData(image, 0, painted);
    painted += rows;
    // The file's bytes are not needed once painted.
    if (painted >= side) cover = undefined;
    dirty = true;
  };

  /** By tile id, oldest use first; null while loading or failed. */
  const tiles = new Map<number, Shapes | null>();
  let loading = false;
  const load = (id: number, column: number, row: number) => {
    loading = true;
    tiles.set(id, null);
    file(`tiles/${column}_${row}.bin`)
      .then((bytes) => {
        tiles.set(id, shapesOf(readTile(bytes)));
        dirty = true;
      })
      .catch((error: unknown) => console.warn(error))
      .finally(() => {
        loading = false;
        dirty = true;
      });
  };

  const drawTiles = () => {
    if (view.scale < DETAIL * ratio) return;
    const seen = visibleTiles(view).slice(0, keptTiles);
    const shown: [number, number, Shapes][] = [];
    for (const { column, row } of seen) {
      const id = row * 1000 + column;
      const shapes = tiles.get(id);
      if (shapes === undefined) {
        // One at a time: nearest first, and never two decodes in a frame.
        if (!loading) load(id, column, row);
      } else if (shapes) {
        tiles.delete(id);
        tiles.set(id, shapes);
        const [x, z] = cornerOf(column, row);
        shown.push([x, z, shapes]);
      }
    }
    for (const id of tiles.keys()) {
      if (tiles.size <= keptTiles) break;
      tiles.delete(id);
    }
    const place = (x: number, z: number) => {
      const [px, py] = toCanvas(view, x, z);
      ctx.setTransform(view.scale, 0, 0, view.scale, px, py);
    };
    for (const [x, z, shapes] of shown) {
      place(x, z);
      for (const { kind, path } of shapes.areas) {
        ctx.fillStyle = COLOURS[kind] ?? COLOURS[Area.town]!;
        ctx.fill(path, "evenodd");
      }
    }
    ctx.lineCap = ctx.lineJoin = "round";
    ROADS.forEach((road, layer) => {
      if (view.scale < road.from * ratio) return;
      ctx.strokeStyle = road.colour;
      for (const [x, z, shapes] of shown) {
        place(x, z);
        const wider = Math.max(1, view.scale / ratio / 0.25);
        ctx.lineWidth = (road.width * wider * ratio) / view.scale;
        ctx.stroke(shapes.roads[layer]!);
      }
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  const label = (text: string, x: number, y: number, colour: string) => {
    ctx.lineWidth = 3 * ratio;
    ctx.strokeStyle = "rgb(255 255 255 / 85%)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
  };

  const dot = (x: number, y: number, radius: number, fill: string) => {
    ctx.beginPath();
    ctx.arc(x, y, radius * ratio, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = "#35322c";
    ctx.lineWidth = 1.5 * ratio;
    ctx.stroke();
  };

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLOURS[Area.water]!;
    ctx.fillRect(0, 0, view.width, view.height);
    if (painted > 0) {
      const [px, py] = toCanvas(view, -HALF, -HALF);
      const size = (2 * HALF + TILE / 64) * view.scale;
      ctx.drawImage(ground, px, py, size, size);
    }
    drawTiles();

    const text = Number(getComputedStyle(box).getPropertyValue("--text")) || 1;
    const size = 13 * ratio * text;
    const small = touch.active ? Math.max(12 * ratio, size * 0.9) : size * 0.9;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    /** Boxes taken by names, so that none lies on another. */
    const taken: [number, number, number][] = [];
    for (const p of HERE.labels) {
      const [x, y] = toCanvas(view, p.x, p.z);
      ctx.font = `${p.water ? "italic " : ""}${size}px Georgia, serif`;
      const half = ctx.measureText(p.name).width / 2;
      if (taken.some((t) => Math.abs(t[0] - x) < t[2] + half && Math.abs(t[1] - y) < size))
        continue;
      taken.push([x, y, half]);
      label(p.name, x, y, p.water ? "#2c5672" : "#4a463d");
    }
    for (const s of options.sights) {
      const [x, y] = toCanvas(view, s.x, s.z);
      const found = options.found(s.id);
      dot(x, y, 5, found ? "#d9a32b" : "#fff");
      if (view.scale < 0.1 * ratio) continue;
      ctx.font = `600 ${small}px system-ui, sans-serif`;
      label(s.name, x, y - 12 * ratio, found ? "#6b4a05" : "#35322c");
    }

    // Named and nothing more: no marker, not one to find.
    for (const s of QUIET_SIGHTS) {
      if (view.scale < 0.1 * ratio) break;
      const [x, y] = toCanvas(view, s.x, s.z);
      ctx.font = `${small}px system-ui, sans-serif`;
      label(s.name, x, y, "#35322c");
    }

    const own = options.state();
    const [ox, oy] = toCanvas(view, own.x, own.z);
    if (goal) {
      const [x, y] = toCanvas(view, goal.x, goal.z);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(x, y);
      ctx.setLineDash([6 * ratio, 6 * ratio]);
      ctx.strokeStyle = "#8a3d2b";
      ctx.lineWidth = 1.5 * ratio;
      ctx.stroke();
      ctx.setLineDash([]);
      dot(x, y, 7, "#c4553a");
    }
    ctx.translate(ox, oy);
    ctx.rotate(own.heading);
    ctx.scale(ratio, ratio);
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(8, 9);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fillStyle = "#1f2a44";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
  };

  const tick = () => {
    if (box.hidden) return;
    frame = requestAnimationFrame(tick);
    paintLand();
    const { x, z, heading } = options.state();
    // Redrawn only when something shows: a metre is at most two pixels.
    if (Math.hypot(x - lastX, z - lastZ) * view.scale < 1 && Math.abs(heading - lastHeading) < 0.03)
      if (!dirty) return;
    lastX = x;
    lastZ = z;
    lastHeading = heading;
    dirty = false;
    draw();
  };

  const layout = () => {
    if (box.hidden) return;
    ratio = Math.min(2, devicePixelRatio);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    canvas.width = view.width = width;
    canvas.height = view.height = height;
    clampView(view);
    dirty = true;
  };

  const setGoal = (next: { x: number; z: number } | null) => {
    goal = next;
    fly.disabled = !goal;
    clear.disabled = !goal;
    dirty = true;
    options.onGoal(goal);
  };
  /** A goal at a canvas pixel; a sight close by is meant by it. */
  const pick = (px: number, py: number, reach = REACH) => {
    const sight = nearest(view, options.sights, px, py, reach * ratio);
    let [x, z] = sight ? [sight.x, sight.z] : toCity(view, px, py);
    [x, z] = clearOfQuiet(x, z);
    setGoal({ x, z });
  };
  const zoom = (factor: number, px = view.width / 2, py = view.height / 2) => {
    zoomAt(view, px, py, factor);
    dirty = true;
  };
  const centre = () => {
    const own = options.state();
    view.x = own.x;
    view.z = own.z;
    clampView(view);
    dirty = true;
  };
  const close = () => {
    if (box.hidden) return;
    cancelAnimationFrame(frame);
    box.hidden = true;
    removeEventListener("resize", layout);
    held.clear();
    if (phone) {
      canvas.width = canvas.height = 1;
      tiles.clear();
    }
    options.onClose?.();
  };

  const button = (text: string, press: () => void, name = text): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.setAttribute("aria-label", name);
    b.addEventListener("click", press);
    bar.append(b);
    return b;
  };
  button("+", () => zoom(1.6), "Zoom in");
  button("−", () => zoom(1 / 1.6), "Zoom out");
  const me = button("Where am I", centre, "Where am I");
  const fly = button("Fly there", () => {
    if (!goal) return;
    options.onTravel?.(goal.x, goal.z);
    close();
  });
  fly.hidden = !options.onTravel;
  const clear = button("Clear goal", () => setGoal(null));
  button("Close", close);
  fly.disabled = clear.disabled = true;

  /** Fingers or mouse held down, in canvas pixels. */
  const held = new Map<number, [number, number]>();
  let travel = 0;
  let lastTap: Tap | null = null;
  /** The goal before the last tap, which a second tap takes back. */
  let before: { x: number; z: number } | null = null;
  const tap = (e: PointerEvent) => {
    const [px, py] = here(e);
    if (e.pointerType !== "touch") return pick(px, py);
    const next = { x: e.offsetX, y: e.offsetY, time: e.timeStamp };
    if (doubleTap(lastTap, next)) {
      lastTap = null;
      setGoal(before);
      zoom(2, px, py);
    } else {
      lastTap = next;
      before = goal;
      pick(px, py, REACH_FINGER);
    }
  };
  const here = (e: PointerEvent): [number, number] => [e.offsetX * ratio, e.offsetY * ratio];
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (held.size === 0) travel = 0;
    else travel = Infinity;
    held.set(e.pointerId, here(e));
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    const from = held.get(e.pointerId);
    if (!from) return;
    const to = here(e);
    travel += Math.hypot(to[0] - from[0], to[1] - from[1]);
    const other = [...held].find(([id]) => id !== e.pointerId)?.[1];
    if (other) pinch(view, from, to, other);
    else panBy(view, from[0] - to[0], from[1] - to[1]);
    held.set(e.pointerId, to);
    dirty = true;
  });
  canvas.addEventListener("pointerup", (e) => {
    const click = e.pointerType === "touch" ? CLICK_FINGER : CLICK;
    if (held.delete(e.pointerId) && travel < click * ratio) tap(e);
  });
  canvas.addEventListener("pointercancel", (e) => held.delete(e.pointerId));
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom(Math.exp(-e.deltaY / 400), e.offsetX * ratio, e.offsetY * ratio);
    },
    { passive: false },
  );
  // While the map has the keys, none of them flies the aircraft.
  box.addEventListener("keydown", (e) => {
    // Closed, it keeps the focus until the next frame.
    if (box.hidden) return;
    e.stopPropagation();
    if (e.key === "Escape") close();
    else if (e.key === "+" || e.key === "=") zoom(1.6);
    else if (e.key === "-") zoom(1 / 1.6);
    else if (e.target !== canvas && e.target !== box) return;
    else if (e.key === "Enter") pick(view.width / 2, view.height / 2);
    else if (e.key.startsWith("Arrow")) {
      const step = 60 * ratio;
      panBy(
        view,
        e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0,
        e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0,
      );
      dirty = true;
    } else return;
    e.preventDefault();
  });

  let opened = false;
  return {
    open(): void {
      if (!box.hidden) return;
      box.hidden = false;
      fetchLand();
      addEventListener("resize", layout);
      // The first time about twelve kilometres across; later the zoom that was left.
      if (!opened) view.scale = 0;
      layout();
      if (!opened) view.scale = view.width / 12_000;
      opened = true;
      centre();
      me.textContent = touch.active ? "Me" : "Where am I";
      // By touch no ring around the picture.
      (touch.active ? box : canvas).focus();
      tick();
    },
    close,
    get isOpen(): boolean {
      return !box.hidden;
    },
  };
}
