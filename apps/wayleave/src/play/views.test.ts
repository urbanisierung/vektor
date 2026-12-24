import { ITEMS } from "@vektor/wayleave-wasm";
import { describe, expect, test } from "vite-plus/test";
import { floods, legend, ramp, View, viewOfItem, viewOfTool, VIEWS, type Palette } from "./views";

type Triple = readonly [number, number, number];
const PALETTES: readonly Palette[] = ["standard", "redgreen", "blueyellow"];
const ALL = VIEWS.map((_, view) => view);

const linear = (byte: number) => {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const oklab = ([r, g, b]: Triple): Triple => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

/** Machado, Oliveira and Fernandes 2009, severity 1, on linear RGB. */
const SIGHT = {
  normal: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  protan: [
    0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998,
  ],
  deutan: [
    0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881,
  ],
  tritan: [
    1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039,
  ],
} as const;
const MADE_FOR: Record<Palette, readonly (keyof typeof SIGHT)[]> = {
  standard: ["normal"],
  redgreen: ["normal", "protan", "deutan"],
  blueyellow: ["normal", "tritan"],
};

const seen = (rgb: Triple, sight: keyof typeof SIGHT): Triple => {
  const m = SIGHT[sight];
  const [r, g, b] = [linear(rgb[0]), linear(rgb[1]), linear(rgb[2])];
  const row = (i: number) => Math.min(1, Math.max(0, m[i]! * r + m[i + 1]! * g + m[i + 2]! * b));
  return oklab([row(0), row(3), row(6)]);
};
const apart = (a: Triple, b: Triple, sight: keyof typeof SIGHT) => {
  const [x, y] = [seen(a, sight), seen(b, sight)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
const rgbOf = (color: string): Triple => {
  const [r, g, b] = color.match(/\d+/g)!.map(Number);
  return [r!, g!, b!];
};

/* A just noticeable difference is about 0.02 in OKLab. Over a moving city and at partial
   cover neighbours in a legend need three of them, and the two ends a dozen. */
const NEIGHBOURS = 0.06;
const ENDS = 0.24;

const of = (name: (typeof ITEMS)[number]) => viewOfItem(ITEMS.indexOf(name));

describe("views", () => {
  test("views with the README's numbers", () => {
    expect(VIEWS.length).toBe(17);
    expect(Object.values(View)).toEqual(ALL);
    expect([View.power, View.landValue, View.air, View.transit, View.level]).toEqual([
      0, 3, 5, 12, 15,
    ]);
    for (const info of VIEWS) {
      for (const text of [info.name, info.low, info.high]) expect(text.length).toBeGreaterThan(0);
      expect(info.about).toMatch(/^[A-Z][^.]+\.$/);
    }
    expect(ALL.filter((v) => VIEWS[v]!.kind === "supply")).toEqual([0, 1, 2]);
    expect(ALL.filter((v) => VIEWS[v]!.kind === "amount")).toEqual([3, 14, 15]);
  });

  test("ramps are cached and cover as their kind says", () => {
    for (const palette of PALETTES) {
      for (const view of ALL) {
        const r = ramp(view, palette);
        expect(r.length).toBe(1024);
        expect(ramp(view, palette)).toBe(r);
        const alpha = Array.from({ length: 256 }, (_, i) => r[i * 4 + 3]!);
        expect(Math.max(...alpha)).toBeLessThanOrEqual(205);
        if (VIEWS[view]!.kind === "amount") {
          expect(alpha[0]).toBe(0);
          expect(alpha[255]).toBeGreaterThanOrEqual(150);
          for (let i = 1; i < 256; i++) expect(alpha[i]).toBeGreaterThanOrEqual(alpha[i - 1]!);
        } else {
          expect(Math.min(...alpha)).toBeGreaterThanOrEqual(150);
        }
      }
    }
  });

  test("lightness runs one way, in even steps", () => {
    for (const palette of PALETTES) {
      for (const view of ALL) {
        const r = ramp(view, palette);
        const L = Array.from(
          { length: 256 },
          (_, i) => seen([r[i * 4]!, r[i * 4 + 1]!, r[i * 4 + 2]!], "normal")[0],
        );
        const way = Math.sign(L[255]! - L[0]!);
        expect(way).toBe(VIEWS[view]!.kind === "amount" ? -1 : 1);
        expect(Math.abs(L[255]! - L[0]!)).toBeGreaterThan(0.3);
        /* 8-bit colours wobble a little. */
        for (let i = 8; i < 256; i += 8) expect((L[i]! - L[i - 8]!) * way).toBeGreaterThan(-0.003);
      }
    }
  });

  test("ends and legend steps stay apart for the sight the palette is made for", () => {
    for (const palette of PALETTES) {
      for (const view of ALL) {
        const colors = legend(view, palette).map((s) => rgbOf(s.color));
        for (const sight of MADE_FOR[palette]) {
          const at = `${palette} ${VIEWS[view]!.name} ${sight}`;
          expect(apart(colors[0]!, colors[4]!, sight), at).toBeGreaterThan(ENDS);
          for (let i = 1; i < 5; i++)
            expect(apart(colors[i - 1]!, colors[i]!, sight), at).toBeGreaterThan(NEIGHBOURS);
        }
      }
    }
  });

  test("amount views differ in hue", () => {
    for (const palette of PALETTES) {
      const tops = [View.landValue, View.density, View.level].map((v) =>
        rgbOf(legend(v, palette)[3]!.color),
      );
      for (const [a, b] of [
        [0, 1],
        [0, 2],
        [1, 2],
      ] as const)
        expect(apart(tops[a]!, tops[b]!, "normal")).toBeGreaterThan(NEIGHBOURS);
    }
  });

  test("a legend runs from low to high", () => {
    const steps = legend(View.air, "standard", 3);
    expect(steps.map((s) => s.label)).toEqual([VIEWS[5]!.low, "", VIEWS[5]!.high]);
    expect(legend(View.air, "standard").length).toBe(5);
    const r = ramp(View.air, "standard");
    expect(steps[2]!.color).toBe(`rgb(${r[1020]} ${r[1021]} ${r[1022]})`);
  });

  test("every item of the catalogue has its view", () => {
    for (let item = 0; item < ITEMS.length; item++) {
      expect(viewOfItem(item)).toBeGreaterThanOrEqual(0);
      expect(viewOfItem(item)).toBeLessThan(16);
    }
    expect(viewOfItem(ITEMS.length)).toBe(-1);
    expect([of("wind-turbine"), of("heating-plant")]).toEqual([View.power, View.power]);
    expect([of("water-tower"), of("sewage-works")]).toEqual([View.water, View.water]);
    expect([of("landfill"), of("hospital"), of("fire-house")]).toEqual([
      View.waste,
      View.health,
      View.fire,
    ]);
    expect([of("court"), of("library"), of("observatory")]).toEqual([
      View.police,
      View.education,
      View.education,
    ]);
    expect([of("stadium"), of("tram-depot"), of("town-hall"), of("harbour")]).toEqual([
      View.leisure,
      View.transit,
      View.happiness,
      View.traffic,
    ]);
  });

  test("only placing a thing has a view of its own", () => {
    expect(viewOfTool({ do: "place", item: 1 })).toBe(View.water);
    expect(viewOfTool({ do: "zone", zone: 1 })).toBe(-1);
    expect(viewOfTool({ do: "road", kind: 0 })).toBe(-1);
    expect(viewOfTool({ do: "look" })).toBe(-1);
  });
});
const spot = (i: number, j: number) => (256 + 2 * j + 1) * 1025 + 256 + 2 * i + 1;
test("floods: what a small one reaches is darker than what only a great one does", () => {
  const out = new Uint8Array(256 * 256);
  floods((level) => {
    const wet = new Uint8Array(1025 * 1025);
    wet[spot(3, 5)] = level >= 1 ? 255 : 0;
    wet[spot(4, 5)] = level >= 3 ? 255 : 0;
    return wet;
  }, out);
  expect([...out.subarray(5 * 256 + 3, 5 * 256 + 6)]).toEqual([0, 170, 255]);
});
