import { expect, test, vi } from "vite-plus/test";
import {
  findOnce,
  howToAccelerate,
  isSoftware,
  needsCheck,
  settingsFor,
  whyNoAdapter,
} from "./ability";
import { Stopped } from "./speed";

const store = () => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
};
const FULL_HD = 1920 * 1080;
const CHROME =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0.0.0 Safari/537.36";

const asks = (query: string, robot = false) => needsCheck(new URLSearchParams(query), robot);

test("a strong card starts with everything, a weak one with little", () => {
  expect(settingsFor(20, { pixels: FULL_HD })).toEqual({ tier: "high", renderScale: 1 });
  expect(settingsFor(0.3, { pixels: FULL_HD })).toEqual({ tier: "low", renderScale: 0.5 });
  expect(settingsFor(0, { pixels: FULL_HD }).tier).toBe("low");
});

test("more speed never means less, more pixels or a heavier game never more", () => {
  const rank = { phone: 0, low: 1, medium: 2, high: 3, ultra: 4 };
  const worth = (speed: number, pixels: number, cost: number): number => {
    const { tier, renderScale = 1 } = settingsFor(speed, { pixels, cost });
    return rank[tier] * 10 + renderScale;
  };
  for (let speed = 0.2; speed < 30; speed *= 1.2) {
    const now = worth(speed, FULL_HD, 60);
    expect(worth(speed * 1.2, FULL_HD, 60)).toBeGreaterThanOrEqual(now);
    expect(worth(speed, 4 * FULL_HD, 60)).toBeLessThanOrEqual(now);
    expect(worth(speed, FULL_HD, 90)).toBeLessThanOrEqual(now);
  }
});

test("a card in the middle gets fewer effects rather than a coarse picture", () => {
  for (let speed = 2; speed < 30; speed *= 1.1)
    expect(settingsFor(speed, { pixels: FULL_HD, cost: 60 }).renderScale).toBeGreaterThanOrEqual(
      0.75,
    );
});

test("a computer with little memory does not start with everything", () => {
  expect(settingsFor(20, { pixels: FULL_HD }, 4).tier).toBe("medium");
});

test("measures once for all games, and again for another card", async () => {
  const s = store();
  const measure = vi.fn(async () => 3);
  expect((await findOnce(s, "a", measure)).speed).toBe(3);
  expect((await findOnce(s, "a", measure)).speed).toBe(3);
  expect(measure).toHaveBeenCalledTimes(1);
  await findOnce(s, "b", measure);
  expect(measure).toHaveBeenCalledTimes(2);
});

test("a check that took the browser down is not tried again", async () => {
  const s = store();
  const measure = vi.fn(() => new Promise<number>(() => {}));
  void findOnce(s, "a", measure); // never comes back
  expect((await findOnce(s, "a", measure)).speed).toBe(0);
  expect(measure).toHaveBeenCalledTimes(1);
});

test("a failed check is kept as slow, a stopped one is not kept", async () => {
  const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
  const failed = store();
  expect((await findOnce(failed, "a", () => Promise.reject(new Error("lost")))).speed).toBe(0);
  expect(failed.kept.size).toBe(1);
  const stopped = store();
  await expect(findOnce(stopped, "a", () => Promise.reject(new Stopped()))).rejects.toThrow();
  expect(stopped.kept.size).toBe(0);
  quiet.mockRestore();
});

test("nonsense in the store means a new check", async () => {
  const s = store();
  s.setItem("vektor.ability.1", "{nonsense");
  expect((await findOnce(s, "a", async () => 2)).speed).toBe(2);
});

test("knows who draws without a graphics card", () => {
  for (const name of ["google swiftshader", "llvmpipe (LLVM 19)", "Microsoft Basic Render Driver"])
    expect(isSoftware(name)).toBe(true);
  for (const name of ["nvidia lovelace", "amd rdna-3", "apple metal-3", "intel xe-2hpg"])
    expect(isSoftware(name)).toBe(false);
});

test("without an adapter it says whether acceleration is off or the card is refused", () => {
  expect(whyNoAdapter("", CHROME).join(" ")).toContain("chrome://settings/system");
  expect(whyNoAdapter("SwiftShader", CHROME).join(" ")).toContain("chrome://settings/system");
  const refused = whyNoAdapter("AMD Radeon RX 6600", CHROME).join(" ");
  expect(refused).toContain("AMD Radeon RX 6600");
  expect(refused).toContain("#enable-vulkan");
});

test("names the browser's own setting", () => {
  expect(howToAccelerate("Mozilla/5.0 Gecko/20100101 Firefox/150.0")).toContain("Firefox");
  expect(howToAccelerate(`${CHROME} Edg/161.0`)).toContain("edge://settings/system");
});

test("stills, speed tests, chosen tiers and robots are left alone, unless asked", () => {
  expect(asks("")).toBe(true);
  for (const query of ["shot=hall", "bench", "tier=low"]) expect(asks(query)).toBe(false);
  expect(asks("", true)).toBe(false);
  expect(asks("check", true)).toBe(true);
});
