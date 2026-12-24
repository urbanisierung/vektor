/** Everything the hands lay over the city: what a command would make, zones, reach, what is selected, how full the roads are. */
import { OVERLAY_FLOATS, OverlayKind, type OverlayLayer, OverlayStyle } from "@vektor/engine";
import { PLAY, PLOT, Plot, type Point, ROAD_WIDTHS } from "@vektor/wayleave-wasm";
import type { Setup } from "../game";
import type { Curve } from "./strokes";
import type { House, Way } from "./things";

type Rgb = readonly [number, number, number];
export interface Ink {
  color: Rgb;
  fill: number;
  line: number;
  style?: number;
}
const hex = (v: number): Rgb => [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];

/** By `Zone`; 0 takes away. */
export const ZONE_COLORS = [0xc9ced4, 0x58b957, 0x1f9d92, 0x3d7fe0, 0x8f62d9, 0xdd9a22] as const;
export const GOOD: Ink = { color: hex(0x4aa8ff), fill: 0.42, line: 0.95 };
/** Striped as well: never by colour alone. */
export const BAD: Ink = { color: hex(0xf0402c), fill: 0.5, line: 1, style: OverlayStyle.stripes };
export const WAITING: Ink = { color: hex(0xffffff), fill: 0.18, line: 0.9 };
export const CHOSEN: Ink = { color: hex(0xffffff), fill: 0.1, line: 1 };
export const REACH: Ink = { color: hex(0x4aa8ff), fill: 0.1, line: 0.7 };
export const zoneInk = (zone: number, strong = false): Ink => ({
  color: hex(ZONE_COLORS[zone]!),
  fill: strong ? 0.6 : 0.34,
  line: strong ? 1 : 0.55,
  style: zone === 0 ? OverlayStyle.stripes : OverlayStyle.plain,
});
export const BRIDGE: Ink = { color: hex(0x9fd4ff), fill: 0.6, line: 1 };
export const TUNNEL: Ink = {
  color: hex(0x4aa8ff),
  fill: 0.3,
  line: 0.8,
  style: OverlayStyle.dashes,
};
export const GUIDE: Ink = {
  color: hex(0xffffff),
  fill: 0.9,
  line: 0,
  style: OverlayStyle.dashes,
};
/** Plots that a road would open. */
export const OPENED: Ink = { color: hex(0xffffff), fill: 0.12, line: 0.5 };
const EMPTY: Ink = { color: hex(0xffffff), fill: 0.1, line: 0.32 };

/** Marks lie on land that rises and falls this much under them, metres. */
const RISE = 60;

/** Writes shapes one after the other into a layer. */
export function createPen(layer: OverlayLayer, height: (x: number, z: number) => number) {
  const { data } = layer;
  const most = data.length / OVERLAY_FLOATS;
  let count = 0;
  const put = (
    kind: number,
    [a, b, c]: Curve,
    [wide, deep]: Point,
    ink: Ink,
    low: number,
    high: number,
  ): void => {
    if (count >= most) return;
    const o = count++ * OVERLAY_FLOATS;
    data[o] = a[0];
    data[o + 1] = a[1];
    data[o + 2] = b[0];
    data[o + 3] = b[1];
    data[o + 4] = c[0];
    data[o + 5] = c[1];
    data[o + 6] = wide;
    data[o + 7] = deep;
    data[o + 8] = low;
    data[o + 9] = high;
    data[o + 10] = kind;
    data[o + 11] = ink.style ?? OverlayStyle.plain;
    data.set(ink.color, o + 12);
    data[o + 15] = ink.fill;
    data.set(ink.color, o + 16);
    data[o + 19] = ink.line;
  };
  const NONE: Point = [0, 0];
  const curve = (kind: number, c: Curve, half: number, pixels: number, ink: Ink): void => {
    const [y0, y1, y2] = c.map(([x, z]) => height(x, z)) as [number, number, number];
    put(kind, c, [half, pixels], ink, Math.min(y0, y1, y2) - RISE, Math.max(y0, y1, y2) + RISE);
  };
  return {
    begin(): void {
      count = 0;
    },
    /** What has been put down since `begin` is shown. */
    end(): void {
      layer.count = count;
      layer.changed();
    },
    disc([x, z]: Point, radius: number, ink: Ink): void {
      const y = height(x, z);
      const rise = RISE + radius * 0.4;
      put(OverlayKind.disc, [[x, z], NONE, NONE], [radius, 0], ink, y - rise, y + rise);
    },
    plate([x, z]: Point, along: Point, halves: Point, ink: Ink, round = 0.6): void {
      const y = height(x, z);
      put(OverlayKind.plate, [[x, z], along, [round, 0]], halves, ink, y - RISE, y + RISE);
    },
    road: (c: Curve, width: number, ink: Ink): void => curve(OverlayKind.way, c, width / 2, 0, ink),
    /** At least `pixels` wide, from however far. */
    thread: (c: Curve, width: number, pixels: number, ink: Ink): void =>
      curve(OverlayKind.thread, c, width / 2, pixels, ink),
    house(h: House, ink: Ink): void {
      put(
        OverlayKind.body,
        [[h.x, h.z], [-h.backZ, h.backX], NONE],
        [h.wide, h.deep],
        ink,
        h.y - 1,
        h.y + h.tall + 60,
      );
    },
  };
}
export type Pen = ReturnType<typeof createPen>;

/** Reads the 0..255 of a view into the overlay's field; false when the sim has no such view yet. */
export function createGhost({ engine, city }: Setup) {
  const layer = (capacity: number) => engine.addOverlay(capacity);
  const zones = layer(12_000);
  const roads = layer(4_000);
  const marks = layer(16);
  const plan = layer(8_000);
  zones.visible = roads.visible = false;
  const pen = (of: OverlayLayer) => createPen(of, city.height);
  const [zonePen, roadPen] = [pen(zones), pen(roads)];
  const { overlayField: field } = engine;
  field.corner[0] = field.corner[1] = -PLAY;
  field.side = 2 * PLAY;

  return {
    field,
    /** Of the command under the pointer. */
    plan: pen(plan),
    /** Of what is chosen or named. */
    marks: pen(marks),
    hide(): void {
      plan.visible = false;
    },
    show(): void {
      plan.visible = true;
    },
    showZones(shown: boolean): void {
      zones.visible = shown;
    },
    /** All plots and their zones, those near a place first. */
    paintZones(x: number, z: number): void {
      const { words, floats } = city.plots();
      zonePen.begin();
      const inks = ZONE_COLORS.map((_, zone) => (zone === 0 ? EMPTY : zoneInk(zone)));
      const halves: Point = [PLOT / 2, PLOT / 2];
      const all = words.length / Plot.words;
      for (const near of all * OVERLAY_FLOATS > zones.data.length ? [true, false] : [null])
        for (let o = 0; o < words.length; o += Plot.words) {
          const [px, pz] = [floats[o + Plot.xF]!, floats[o + Plot.zF]!];
          if (near !== null && Math.abs(px - x) + Math.abs(pz - z) < 700 !== near) continue;
          const zone = words[o + Plot.zone]!;
          // A house already says what it is.
          if (zone >> 8) continue;
          const bearing = floats[o + Plot.bearingF]!;
          zonePen.plate(
            [px, pz],
            [Math.cos(bearing), Math.sin(bearing)],
            halves,
            inks[zone & 0xff]!,
            0.2,
          );
        }
      zonePen.end();
    },
    showRoads(shown: boolean): void {
      roads.visible = shown;
    },
    /** Every road in the colour that `ramp` has for how freely it flows. */
    paintRoads(ways: readonly Way[], ramp: Uint8Array): void {
      roadPen.begin();
      for (const way of ways) {
        const free = Math.round(255 * Math.min(1, Math.max(0, 1 - way.load)));
        roadPen.thread(way.curve, ROAD_WIDTHS[way.kind]!, 3, {
          color: [ramp[free * 4]! / 255, ramp[free * 4 + 1]! / 255, ramp[free * 4 + 2]! / 255],
          fill: 0.85,
          line: 0,
          style: way.load > 0.02 ? OverlayStyle.arrows : OverlayStyle.plain,
        });
      }
      roadPen.end();
    },
  };
}
export type Ghost = ReturnType<typeof createGhost>;
