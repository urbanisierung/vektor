import {
  Act,
  Button,
  Foe,
  FoeAct,
  FOE_STRIDE,
  FOES_AT,
  Hero,
  LAYOUT,
  UseKind,
} from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import {
  createFight,
  createLatches,
  createSaveClock,
  fighting,
  padFor,
  type Moment,
} from "./controls-state";

const moment = (over: Partial<Moment> = {}): Moment => ({
  use: UseKind.none,
  near: "",
  lamp: false,
  parasol: false,
  striker: false,
  hour: false,
  act: Act.ground,
  fight: false,
  locked: false,
  spent: false,
  talking: false,
  ...over,
});
const all = { lamp: true, parasol: true, striker: true, hour: true };
const shown = (m: Moment): string[] =>
  Object.entries(padFor(m))
    .filter(([, on]) => on === true)
    .map(([name]) => name)
    .toSorted();

test("walking shows jump and sprint, tools from the moment she has them", () => {
  expect(shown(moment())).toEqual(["jump", "sprint"]);
  expect(shown(moment(all))).toEqual(["hour", "jump", "lamp", "parasol", "sprint", "strike"]);
});

test("use is there when there is something, and says what it does", () => {
  expect(padFor(moment({ use: UseKind.bell }))).toMatchObject({
    use: true,
    label: "Ring the bell",
  });
  expect(padFor(moment({ near: "Talk to Bram" }))).toMatchObject({ use: true, label: "Talk" });
  expect(padFor(moment({ near: "Look at Ines" })).label).toBe("Look");
  expect(padFor(moment({ near: "Read: A sign", use: UseKind.lamp })).label).toBe("Read");
  expect(padFor(moment()).use).toBe(false);
});

test("a fight adds guard, dodge and lock, water makes dodge a dive, air makes the parasol large", () => {
  expect(shown(moment({ ...all, fight: true }))).toEqual(
    expect.arrayContaining(["dodge", "guard", "lock"]),
  );
  // Guard is the parasol's.
  expect(padFor(moment({ fight: true })).guard).toBe(false);
  for (const act of [Act.swim, Act.dive])
    expect(padFor(moment({ act }))).toMatchObject({ dodge: true, dive: true, lock: false });
  for (const act of [Act.air, Act.glide, Act.leap])
    expect(padFor(moment({ act, parasol: true })).air).toBe(true);
  expect(padFor(moment({ act: Act.air })).air).toBe(false);
});

test("nothing is over a talk", () => {
  expect(shown(moment({ ...all, fight: true, use: UseKind.talk, talking: true }))).toEqual([]);
});

function world(foe: Partial<Record<keyof typeof Foe, number>> = {}, away = 10) {
  const floats = new Float32Array(LAYOUT.floats);
  floats[Hero.lock] = -1;
  const at = FOES_AT + 3 * FOE_STRIDE;
  const set = { kind: 1, act: FoeAct.chase, alarm: 0.5, held: 0, ...foe };
  for (const [name, v] of Object.entries(set)) floats[at + Foe[name as keyof typeof Foe]] = v;
  floats[at + Foe.pos] = away;
  return floats;
}

test("a fight is a near foe that knows of her, or a lock", () => {
  expect(fighting(world())).toBe(true);
  expect(fighting(world({}, 16.5))).toBe(false);
  for (const calm of [
    { alarm: 0.4 },
    { act: FoeAct.sleep },
    { act: FoeAct.broken },
    { held: 1 },
    { kind: 0 },
  ])
    expect(fighting(world(calm))).toBe(false);
  const floats = world({ kind: 0 });
  floats[Hero.lock] = 0;
  expect(fighting(floats)).toBe(true);
});

test("a fight lasts three seconds longer, so nothing flickers", () => {
  const fight = createFight();
  expect(fight.step(world(), 0.1)).toBe(true);
  const calm = world({ alarm: 0 });
  expect(fight.step(calm, 2.9)).toBe(true);
  expect(fight.step(calm, 0.2)).toBe(false);
  fight.step(world(), 0.1);
  fight.reset();
  expect(fight.step(calm, 0.1)).toBe(false);
});

test("a tap on sprint holds it until the stick is let go or she is out of breath", () => {
  const l = createLatches();
  l.sprint();
  expect(l.bits).toBe(Button.sprint);
  l.stick(true);
  expect(l.bits).toBe(Button.sprint);
  l.stick(false);
  expect(l.bits).toBe(0);
  l.sprint();
  l.see(moment({ spent: true }), 0);
  expect(l.bits).toBe(0);
});

test("after everything is let go, a sprint tapped before the stick moves stays", () => {
  const l = createLatches();
  l.stick(true);
  l.release();
  l.sprint();
  l.stick(false);
  expect(l.bits).toBe(Button.sprint);
});

test("a blow in a fight locks on first; lock lets go and stays off until the fight ends", () => {
  const l = createLatches();
  l.strike();
  expect(l.bits).toBe(0);
  l.see(moment({ fight: true }), 0.016);
  l.strike();
  expect(l.bits).toBe(Button.lock);
  // Held over frames without a tick it is still one press, and it goes once she is locked on.
  l.see(moment({ fight: true }), 0.016);
  expect(l.bits).toBe(Button.lock);
  l.see(moment({ fight: true, locked: true }), 0.016);
  expect(l.bits).toBe(0);
  l.lock();
  l.see(moment({ fight: true }), 0.016);
  l.strike();
  expect(l.bits).toBe(0);
  l.see(moment(), 0.016);
  l.see(moment({ fight: true }), 0.016);
  l.strike();
  expect(l.bits).toBe(Button.lock);
  // With nobody to lock on to it gives up.
  l.see(moment({ fight: true }), 0.2);
  expect(l.bits).toBe(0);
});

test("saves every minute of play and after a fight, once she is safe or stands", () => {
  const clock = createSaveClock();
  expect(clock.step(59, false, true)).toBe(false);
  expect(clock.step(2, false, false)).toBe(false);
  expect(clock.step(0.1, false, true)).toBe(true);
  expect(clock.step(1, false, true)).toBe(false);
  clock.step(1, true, true);
  expect(clock.step(1, false, false)).toBe(false);
  expect(clock.step(1, false, true)).toBe(true);
  clock.step(59, false, true);
  clock.saved();
  expect(clock.step(2, false, true)).toBe(false);
});
