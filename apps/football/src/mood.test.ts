import { CueKind, Match, Now, Phase } from "@vektor/football-wasm";
import { Cue, CUE_STRIDE } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { createMood, SONGS } from "./mood";

function rig(
  query = "",
  set: (r: { floats: Float32Array; words: Uint32Array }) => void = () => {},
) {
  const floats = new Float32Array(400);
  const words = new Uint32Array(200);
  const cues = new Float32Array(64 * CUE_STRIDE);
  words[Now.phase] = Phase.play;
  words[Now.owner] = 255;
  words[Now.last] = 255;
  set({ floats, words });
  const seen = { floats, words, replay: false };
  const mood = createMood({
    sim: { cues },
    seen,
    fixture: { home: { id: "lanterns" }, away: { id: "tramuntana" } },
    params: new URLSearchParams(query),
  } as never);
  const run = (seconds: number, n = 0): void => {
    for (let i = 0; i < Math.round(seconds * 20); i++) mood.update(0.05, 0, i ? 0 : n);
  };
  const ball = (x: number, z = 0, vx = 0, y = 0.11): void => {
    floats.set([x, y, z, vx, 0, 0], Match.pos);
  };
  const cue = (kind: number, seat: number, strength: number): void => {
    cues[Cue.kind] = kind;
    cues[Cue.seat] = seat;
    cues[Cue.strength] = strength;
  };
  return { mood, floats, words, seen, run, ball, cue };
}

test("tension swells with an attack and ebbs away", () => {
  const { mood, words, run, ball } = rig();
  words[Now.owner] = 9;
  words[Now.last] = 9;
  run(2);
  for (const t of mood.tension) expect(t).toBeGreaterThan(0.05);
  for (const t of mood.tension) expect(t).toBeLessThan(0.2);
  ball(42);
  run(0.4);
  expect(mood.tension[0]).toBeGreaterThan(0.65);
  expect(mood.tension[0]).toBeLessThan(0.92);
  expect(mood.tension[1]).toBeLessThan(mood.tension[0]!);
  words[Now.owner] = 255;
  ball(35, 0, 25);
  run(1);
  expect(mood.tension[0]).toBeGreaterThan(0.97);
  ball(0);
  run(2);
  expect(mood.tension[0]).toBeLessThan(0.25);
});

test("a replay holds the tension while the times run on", () => {
  const { mood, seen, words, run, ball, cue } = rig();
  run(1);
  words[Now.score] = 1;
  words[Now.phase] = Phase.goal;
  run(1);
  const before = mood.tension[0];
  const since = mood.stir.since;
  seen.replay = true;
  ball(45);
  words[Now.score] = 0;
  cue(CueKind.frame, 0, 20);
  run(3, 1);
  expect(mood.tension[0]).toBe(before);
  expect(mood.stir.kind).toBe("goal");
  expect(mood.stir.since).toBeCloseTo(since + 3, 1);
});

test("a goal: stir, joy, silence, and the scorers jump twelve seconds later", () => {
  const { mood, words, run, ball } = rig();
  run(30);
  expect([...mood.joy]).toEqual([0, 0]);
  ball(53, 1);
  words[Now.score + 1] = 1;
  words[Now.phase] = Phase.goal;
  run(0.05);
  expect(mood.stir).toMatchObject({ kind: "goal", camp: 1, x: 52.5, z: 1, since: 0 });
  run(4);
  expect(mood.joy[1]).toBeGreaterThan(0.4);
  expect(mood.joy[0]).toBeLessThan(-0.4);
  expect(mood.chants.map((c) => c.share)).toEqual([0, 0]);
  words[Now.phase] = Phase.play;
  ball(0);
  run(7.5);
  expect(mood.chants[1].song).toBe(-1);
  run(1);
  expect(SONGS[mood.chants[1].song]?.does).toBe("jump");
});

test("coming into a match invents nothing, but a goal just scored is one", () => {
  const late = rig("", (r) => {
    r.words[Now.score] = 1;
    r.words[Now.kicks] = 0x103;
  });
  late.run(0.1);
  expect(late.mood.stir.kind).toBe("none");
  expect(late.mood.show).toBe(0);
  const goal = rig("", (r) => {
    r.words[Now.score + 1] = 1;
    r.words[Now.phase] = Phase.goal;
    r.words[Now.since] = 120;
  });
  goal.run(0.05);
  expect(goal.mood.stir).toMatchObject({ kind: "goal", camp: 1, since: 2 });
});

test("near, save, foul; none of them takes a young goal's place", () => {
  const { mood, words, run, ball, cue } = rig();
  ball(50, 6);
  run(1);
  ball(53, 6);
  words[Now.phase] = Phase.goalKick;
  run(0.05);
  expect(mood.stir).toMatchObject({ kind: "near", camp: 1 });
  cue(CueKind.save, 11, 20);
  run(0.05, 1);
  expect(mood.stir).toMatchObject({ kind: "save", camp: 1 });
  cue(CueKind.foul, 3, 0.4);
  run(0.05, 1);
  expect(mood.stir).toMatchObject({ kind: "foul", camp: 1 });
  cue(CueKind.card, 14, 2);
  run(0.05, 1);
  expect(mood.stir).toMatchObject({ kind: "foul", camp: 0, strength: 0.8 });
  words[Now.score] = 1;
  words[Now.phase] = Phase.goal;
  run(1);
  cue(CueKind.frame, 0, 20);
  run(0.05, 1);
  expect(mood.stir.kind).toBe("goal");
  run(9);
  run(0.05, 1);
  expect(mood.stir.kind).toBe("near");
});

test("the choreography at kick-off, then start and end", () => {
  const { mood, words, run } = rig("", (r) => {
    r.words[Now.phase] = Phase.kickOff;
  });
  run(2.5);
  expect(mood.show).toBe(1);
  words[Now.phase] = Phase.play;
  run(0.05);
  expect(mood.stir).toMatchObject({ kind: "start", camp: 2 });
  run(3);
  expect(mood.show).toBe(1);
  run(2.6);
  expect(mood.show).toBe(0);
  words[Now.phase] = Phase.fullTime;
  run(0.05);
  expect(mood.stir).toMatchObject({ kind: "end", camp: 2 });
});

test("chants: pauses and songs in turn, the same for the same clubs", () => {
  const a = rig();
  const b = rig();
  const lengths = { song: [] as number[], pause: [] as number[] };
  let song = -1;
  let length = 0;
  for (let i = 0; i < 6000; i++) {
    a.run(0.05);
    b.run(0.05);
    const c = a.mood.chants[0];
    expect(c.share).toBeLessThanOrEqual(0.95);
    if (c.song >= 0 !== song >= 0) {
      lengths[song >= 0 ? "song" : "pause"].push(length);
      length = 0;
    }
    song = c.song;
    length += 0.05;
  }
  expect(a.mood.chants).toEqual(b.mood.chants);
  for (const s of lengths.song) expect(s > 23.8 && s < 50.2).toBe(true);
  for (const p of lengths.pause.slice(1)) expect(p > 5.8 && p < 20.2).toBe(true);
  expect(lengths.song.length).toBeGreaterThan(3);
});

test("a wave when the match is decided, and not again soon", () => {
  const { mood, words, floats, run } = rig("", (r) => {
    r.words[Now.score] = 3;
  });
  run(1);
  expect(mood.wave.strength).toBe(0);
  floats[Match.clock] = 2000;
  run(10);
  expect(mood.wave.strength).toBe(1);
  expect(words[Now.score]).toBe(3);
  let starts = 0;
  let on = true;
  for (let i = 0; i < 149; i++) {
    run(1);
    if (mood.wave.strength > 0 && !on) starts++;
    on = mood.wave.strength > 0;
  }
  expect(starts).toBeLessThanOrEqual(1);
});

test("the beaten go home", () => {
  const { mood, words, floats, run } = rig("", (r) => {
    r.words[Now.score] = 2;
  });
  floats[Match.clock] = 4700;
  run(5);
  expect([...mood.left]).toEqual([0, 0]);
  floats[Match.clock] = 5000;
  run(200);
  expect(mood.left[1]).toBeCloseTo(0.35);
  expect(mood.left[0]).toBe(0);
  words[Now.phase] = Phase.fullTime;
  run(59);
  expect(mood.left[0]).toBe(0);
  run(120);
  expect(mood.left[1]).toBeCloseTo(0.8);
  expect(mood.left[0]).toBeCloseTo(0.3);
});

test("forced for stills", () => {
  const goal = rig("mood=goalAway&show=0.5");
  goal.words[Now.score] = 4;
  goal.run(1);
  expect(goal.mood.stir).toMatchObject({ kind: "goal", camp: 1, x: -52.5 });
  expect(goal.mood.stir.since).toBeCloseTo(3);
  expect(goal.mood.show).toBe(0.5);
  const jump = rig("mood=jump");
  jump.run(100);
  expect(jump.mood.chants[0].song).toBe(1);
  expect(jump.mood.chants[0].share).toBeCloseTo(0.95);
  const wave = rig("mood=wave");
  wave.run(100);
  expect(wave.mood.wave).toEqual({ at: 0.75, strength: 1 });
});

test("a shootout: every kick stirs, the winner is glad", () => {
  const { mood, words, run, ball } = rig("", (r) => {
    r.words[Now.phase] = Phase.shootout;
    r.words[Now.winner] = 255;
  });
  ball(41.5);
  run(2);
  expect(mood.tension[0]).toBeGreaterThan(0.85);
  words[Now.kicks] = 0x101;
  run(0.05);
  expect(mood.stir).toMatchObject({ kind: "near", camp: 0, x: 52.5 });
  words[Now.kicks + 1] = 1;
  run(0.05);
  expect(mood.stir).toMatchObject({ kind: "save", camp: 0 });
  words[Now.phase] = Phase.fullTime;
  words[Now.winner] = 0;
  run(0.05);
  expect(mood.stir).toMatchObject({ kind: "end", camp: 0 });
});

test("in extra time the ends are changed again", () => {
  const { mood, words, run, ball } = rig("", (r) => {
    r.words[Now.half] = 3;
  });
  ball(-50, 6);
  run(0.1);
  ball(-53, 6);
  words[Now.phase] = Phase.goalKick;
  run(0.05);
  expect(mood.stir).toMatchObject({ kind: "near", camp: 1 });
});
