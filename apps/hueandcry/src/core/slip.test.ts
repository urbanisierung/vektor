import { expect, test } from "vite-plus/test";
import { nothing, type Seen } from "./sight";
import { Slip } from "./slip";
import { coat, HZ, kindOf, paint } from "./tuning";

const seen = (more: Partial<Seen> = {}): Seen => ({ ...nothing(), ...more });
const say = (slip: Slip, what: Partial<Seen>, tick = 0, street = "Copper Street"): void =>
  slip.add({ tick, who: "A baker", from: "walker", street, x: 0, z: 0, deed: "job", seen: seen(what) }); // prettier-ignore
const VAN = { kind: 1 << kindOf("van") };
const RED = { colour: 1 << paint("red") };
const GREEN = { coat: 1 << coat("green") };

test("it reads like a policeman writes", () => {
  const s = new Slip();
  say(s, { ...VAN, ...RED, ...GREEN, way: 6 });
  expect(s.text).toBe("a red van, driver in a green coat, going north, Copper Street");
});
test("two witnesses together know more than each alone", () => {
  const s = new Slip();
  say(s, VAN);
  say(s, RED, 10);
  expect([s.kind, s.colour]).toEqual([VAN.kind, RED.colour]);
});
test("who differs for certain in one thing is let go", () => {
  const s = new Slip();
  say(s, { ...VAN, ...RED, plate: "AB123" });
  const me = { ...VAN, ...RED, plate: "AB123" };
  expect(s.fits(seen(me))).toBeGreaterThan(5);
  expect(s.fits(seen({ ...me, colour: 1 << paint("blue") }))).toBe(0);
  expect(s.fits(seen({ ...me, kind: 1 << kindOf("bus") }))).toBe(0);
  expect(s.fits(seen({ ...me, plate: "AB124" }))).toBe(0);
});
test("it says why it fits", () => {
  const s = new Slip();
  say(s, { ...VAN, ...RED });
  const why: string[] = [];
  s.fits(seen({ ...VAN, ...RED }), why);
  expect(why).toEqual(["red", "van"]);
});
test("on foot only the coat tells, and another coat is another person", () => {
  const s = new Slip();
  say(s, { ...VAN, ...RED, ...GREEN });
  expect(s.fits(seen({ foot: true, ...GREEN }))).toBeGreaterThanOrEqual(2);
  expect(s.fits(seen({ foot: true, coat: 1 << coat("red") }))).toBe(0);
});
test("what is old gets vague, then it is gone", () => {
  const s = new Slip();
  say(s, { ...VAN, ...RED });
  s.tick = 70 * HZ;
  expect(s.colour).not.toBe(RED.colour);
  expect(s.colour & RED.colour).toBe(RED.colour);
  s.tick = 200 * HZ;
  expect(s.fits(seen({ colour: 1 << paint("blue"), kind: 1 << kindOf("bus") }))).toBe(0);
  expect(s.text).toContain("car");
});
test("a newer word that contradicts replaces the older one", () => {
  const s = new Slip();
  say(s, { ...VAN, ...RED });
  say(s, { ...VAN, colour: 1 << paint("blue") }, 60);
  expect(s.colour).toBe(1 << paint("blue"));
});
