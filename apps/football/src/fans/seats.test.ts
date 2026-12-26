import { expect, test } from "vite-plus/test";
import { Camp, SeatFlag, SeatList, Stand } from "./seats";

test("a place keeps where it is, where it looks and whose it is", () => {
  const list = new SeatList();
  list.add({ at: [1.5, 2, -3], yaw: 0, stand: Stand.near, camp: Camp.home });
  list.add({
    at: [0, 1, 50],
    yaw: -Math.PI / 2,
    stand: Stand.farLeft,
    camp: Camp.mixed,
    flags: SeatFlag.terrace | SeatFlag.open,
  });
  const { words } = list.done();
  expect([...new Float32Array(words.buffer, 0, 3)]).toEqual([1.5, 2, -3]);
  const info = words[7]!;
  expect([info & 1023, (info >> 10) & 15, (info >> 14) & 3, info >> 16]).toEqual([768, 7, 2, 5]);
});
