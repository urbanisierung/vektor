import { expect, test } from "vite-plus/test";
import { createRecorder, ghostAt, ghostTime, packGhost, readGhost } from "./ghost";

const drive = (seconds: number) => {
  const recorder = createRecorder();
  recorder.begin();
  for (let t = 0; t <= seconds; t += 1 / 60)
    recorder.add(t, 60 + 45 * t + 20 * Math.sin(t), 4 * Math.sin(t / 3), 0.4 * Math.sin(t));
  return recorder.done(3, seconds, 41, "Adam");
};

test("a drive of three and a half minutes fits into a link and comes back as it was", () => {
  const ghost = drive(210);
  const text = packGhost(ghost);
  expect(text.length).toBeLessThan(4000);
  const back = readGhost(text)!;
  expect(back).toMatchObject({ city: 3, time: 210, greens: 41, name: "Adam" });
  expect(back.path.length).toBe(ghost.path.length);
  back.path.forEach((v, i) => expect(Math.abs(v - ghost.path[i]!)).toBeLessThan(0.16));
});

test("what is broken, cut or not ours is refused", () => {
  const text = packGhost(drive(20));
  expect(readGhost(text)).not.toBeNull();
  for (const bad of ["", "?", "AAAA", text.slice(0, -4), `${text}AAAA`, `x${text.slice(1)}`])
    expect(readGhost(bad)).toBeNull();
  const middle = text[90] === "A" ? "B" : "A";
  expect(readGhost(text.slice(0, 90) + middle + text.slice(91))).toBeNull();
});

test("names carry no markup", () => {
  const ghost = { ...drive(5), name: "<b>Zoë</b> & friends of mine" };
  expect(readGhost(packGhost(ghost))!.name).toMatch(/^[\w .-]{1,16}$/);
});

test("it is where it was, and knows when", () => {
  const ghost = drive(30);
  const at = new Float64Array(3);
  expect(ghostAt(ghost, 10.1, at)).toBe(true);
  expect(at[0]).toBeCloseTo(60 + 454.5 + 20 * Math.sin(10.1), 0);
  expect(ghostTime(ghost, at[0]!)).toBeCloseTo(10.1, 1);
  expect(ghostAt(ghost, 99, at)).toBe(false);
});
