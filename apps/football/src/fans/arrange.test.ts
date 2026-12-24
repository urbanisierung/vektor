import { FanSeat } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { arrange, paintPicture, workers } from "./arrange";
import { Camp, SEAT_WORDS, SeatFlag, SeatList, Stand } from "./seats";

const places = {
  free: { x: 60, z: 41, roof: 20 },
  benches: [
    [-14, 0, -39.5],
    [14, 0, -39.5],
  ] as [[number, number, number], [number, number, number]],
};

test("cards in the home end alone, flags with both camps, workers behind the seats", () => {
  const list = new SeatList();
  for (let i = 0; i < 4000; i++) {
    const home = i % 2 === 0;
    list.add({
      at: [home ? -60 : 60, (i / 4000) * 20, (i % 80) - 40],
      yaw: 0,
      stand: home ? Stand.left : Stand.right,
      camp: home ? Camp.home : Camp.away,
      flags: home ? SeatFlag.terrace : 0,
    });
  }
  const seats = list.done();
  const staff = workers(places);
  const out = arrange(seats, (u) => (u < 0.5 ? 1 : 2), staff);
  expect(out.length).toBe(seats.words.length + staff.length * SEAT_WORDS);
  const flags = [0, 0];
  for (let i = 0; i < 4000; i++) {
    const info = out[i * SEAT_WORDS + 3]!;
    // -z is right as the pitch sees it.
    if (i % 2 === 0) expect(info >>> 24).toBe((i % 80) - 40 > -1 ? 1 : 2);
    else expect(info >>> 24).toBe(0);
    if ((info >>> 16) & FanSeat.flag) flags[i % 2]!++;
  }
  for (const n of flags) {
    expect(n).toBeGreaterThan(8);
    expect(n).toBeLessThan(60);
  }
  expect((out.at(-1)! >>> 16) & 0xff).toBe(FanSeat.staff);
});

test("nobody works on the pitch", () => {
  for (const { at } of workers(places))
    expect(Math.abs(at[0]) > 55 || Math.abs(at[2]) > 36.5).toBe(true);
});

test("rays stand in for letters where there is no canvas", () => {
  const picture = paintPicture("LAN", 1);
  expect(new Set([0.1, 0.3, 0.5, 0.7, 0.9].map((u) => picture(u, 0.4))).size).toBeGreaterThan(1);
});
