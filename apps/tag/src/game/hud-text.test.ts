import { NAME_BYTES, SOLID_STRIDE } from "@vektor/shell";
import { Mode, Phase } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { CueKind } from "@vektor/tag-wasm";
import { visible } from "./hud";
import * as text from "./hud-text";

const name = (seat: number) => ["Ada", "Bo", "Cy"][seat]!;
const line = (phase: number, mode: number, hunters: number) =>
  text.phaseLine(phase, mode, hunters, 0, name);

test("the clock rounds up, scores round down", () => {
  expect(text.clock(180 * 60)).toBe("3:00");
  expect(text.clock(61)).toBe("0:02");
  expect(text.duration(61)).toBe("0:01");
  expect(text.duration(75 * 60)).toBe("1:15");
  expect(text.urgent(Phase.playing, 600)).toBe(true);
  expect(text.urgent(Phase.playing, 601)).toBe(false);
  expect(text.urgent(Phase.countdown, 100)).toBe(false);
});

test("ranks: least time as It, or longest survived", () => {
  const scores = [50, 10, 90, 10];
  expect(text.rank(Mode.hotPotato, scores, 0b1111, 1)).toBe(1);
  expect(text.rank(Mode.hotPotato, scores, 0b1111, 3)).toBe(1);
  expect(text.rank(Mode.hotPotato, scores, 0b1111, 2)).toBe(4);
  expect(text.rank(Mode.lava, scores, 0b1111, 2)).toBe(1);
  expect(text.rank(Mode.lava, scores, 0b1011, 0)).toBe(1);
  const out: number[] = [];
  expect(text.standings(Mode.hotPotato, scores, 0b0111, out)).toBe(3);
  expect(out).toEqual([1, 0, 2]);
  text.standings(Mode.lava, scores, 0b0111, out);
  expect(out).toEqual([2, 0, 1]);
  expect([1, 2, 3, 4, 8].map(text.ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "8th"]);
});

test("the phase line says who is It", () => {
  expect(line(Phase.lobby, 0, 0)).toBe("Waiting for players");
  expect(line(Phase.countdown, Mode.lava, 1)).toContain("plaza burns");
  expect(line(Phase.playing, Mode.hotPotato, 0b1)).toBe("You are It");
  expect(line(Phase.playing, Mode.lava, 0b11)).toBe("You hunt");
  expect(line(Phase.playing, Mode.hotPotato, 0b10)).toBe("Bo is It");
  expect(line(Phase.playing, Mode.lava, 0b110)).toBe("2 hunters");
});

test("feed and winners lines", () => {
  expect(text.feedLine(CueKind.tag, 1, 0, 2, name)).toBe("Ada tagged Bo");
  expect(text.feedLine(CueKind.tag, 1, 0, 0, name)).toBe("You tagged Bo");
  expect(text.feedLine(CueKind.tag, 1, 0, 1, name)).toBe("Ada tagged you");
  expect(text.feedLine(CueKind.caught, 1, 0, 0, name)).toBe("Bo burned");
  expect(text.feedLine(CueKind.jump, 1, 0, 0, name)).toBeNull();
  expect(text.winnersLine(0b10, 0, name)).toBe("Bo wins");
  expect(text.winnersLine(0b1, 0, name)).toBe("You win");
  expect(text.winnersLine(0b111, 1, name)).toBe("You, Ada and Cy win");
});

test("names decode from their bytes, with a stand-in for none", () => {
  const names = new Uint8Array(8 * NAME_BYTES);
  new TextEncoder().encodeInto("Zoë <b>", names.subarray(NAME_BYTES));
  expect(text.seatName({ names }, 1)).toBe("Zoë <b>");
  expect(text.seatName({ names }, 2)).toBe("Runner 3");
});

test("the projector keeps points on screen and aims the arrow at the rest", () => {
  const p = text.createProjector();
  p.view(
    {
      position: new Float32Array([0, 0, 0]),
      target: new Float32Array([0, 0, -1]),
      fov: Math.PI / 2,
      roll: 0,
    },
    800,
    600,
  );
  p.point(0, 0, -10, 40);
  expect(p).toMatchObject({ x: 400, y: 300, off: false });
  p.point(100, 0, -1, 40);
  expect(p).toMatchObject({ x: 760, off: true, angle: 90 });
  p.point(-5, 0, 5, 40);
  expect(p).toMatchObject({ x: 40, off: true, angle: -90 });
  p.point(0, 0, 10, 40);
  expect(p).toMatchObject({ y: 560, off: true, angle: 180 });
});

test("walls hide, glass and gaps do not", () => {
  const solids = new Float32Array(SOLID_STRIDE);
  // A wall two metres wide across the Z axis, turned a quarter about Y.
  solids.set([0, 0, -5, 0.2, 2, 1, 0, Math.SQRT1_2, 0, Math.SQRT1_2, 1, 0]);
  expect(visible(solids, 1, 0, 0, 0, 0, 0, -10)).toBe(false);
  expect(visible(solids, 1, 0, 0, 0, 0, 0, -4)).toBe(true);
  expect(visible(solids, 1, 3, 0, 0, 3, 0, -10)).toBe(true);
  solids[10] = 3;
  expect(visible(solids, 1, 0, 0, 0, 0, 0, -10)).toBe(true);
});

test("the projector follows the camera's roll", () => {
  const p = text.createProjector();
  const camera = {
    position: new Float32Array(3),
    target: new Float32Array([0, 0, -1]),
    fov: Math.PI / 2,
    roll: Math.PI / 2,
  };
  p.view(camera, 800, 800);
  // Tipped to the left by a quarter turn, what is above lies to the right.
  p.point(0, 1, -10, 0);
  expect(Math.round(p.x)).toBe(440);
  expect(Math.round(p.y)).toBe(400);
});

test("off-screen arrows keep above the thumbs on a touch screen", () => {
  expect(text.clearOfThumbs(830, 300, 874, 352)).toBe(158);
  expect(text.clearOfThumbs(44, 300, 874, 352)).toBe(158);
  expect(text.clearOfThumbs(437, 308, 874, 352)).toBe(308);
  expect(text.clearOfThumbs(830, 100, 874, 352)).toBe(100);
});
