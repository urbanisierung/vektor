/** Plays the authors' example with the original kubectl through the protocol: what the page does, without a page. */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { APPS, BASELINE, createCluster, createTerminal, PLAYER } from "@vektor/cluster";
import type { Problem, Step } from "@vektor/incidents";
import { EXAMPLE } from "@vektor/incidents/example";
import { createKubectl } from "@vektor/kubectl";
import { afterEach, expect, test } from "vite-plus/test";
import { createClient } from "../cluster/client";
import type { MakeWorld } from "../cluster/make";
import { ports } from "../cluster/ports";
import { serve } from "../cluster/serve";
import { DOORS } from "../building/plan";
import { badgeTalk, RIGHTS } from "./badges";
import { parse } from "./store";
import { contentOf } from "./content";
import { type Said, type Save, type StoryView, starsOf } from "./view";

const kubectl = createKubectl(
  gunzipSync(
    readFileSync(new URL("../../../../packages/kubectl/dist/kubectl.wasm.gz", import.meta.url)),
  ),
);
const stops: (() => void)[] = [];
afterEach(() => stops.splice(0).forEach((stop) => stop()));

const incident = EXAMPLE.incidents[0]!;

const rest = (): Promise<void> => new Promise((done) => setTimeout(done, 5));

async function shift(save?: Save, content = contentOf([EXAMPLE])) {
  const program = await kubectl;
  const { page, worker } = ports();
  const make: MakeWorld = (_seed, progress) => {
    progress(1, 1);
    return (apps, start) => {
      const cluster = createCluster({ apps: [...APPS, ...apps], manifests: BASELINE, start });
      cluster.advance(60);
      const terminal = (user: string, host: string) =>
        createTerminal({ cluster, kubectl: program, user, host });
      return {
        cluster,
        user: PLAYER,
        terminal: (at) => terminal(PLAYER, at),
        admin: () => terminal("admin", "control-1"),
      };
    };
  };
  stops.push(serve(worker, make, () => content));
  const client = createClient(page, save ? { save } : {});
  client.pause(true); // time passes only in `pass`
  const lines: Said[] = [];
  const typists = new Set<string>();
  let view!: StoryView;
  client.onStory({
    view: (v) => (view = v),
    said: (line) => lines.push(line),
    typing: (who, on) => void (on ? typists.add(who) : typists.delete(who)),
  });
  await client.ready;
  const pass = async (seconds: number): Promise<void> => {
    for (let i = 0; i < seconds; i++) {
      client.advance(1);
      await rest();
    }
  };
  const until = async (what: (v: StoryView) => boolean, seconds = 240): Promise<void> => {
    for (let i = 0; i < seconds && !what(view); i++) {
      client.advance(1);
      await new Promise((done) => setTimeout(done, view.phase === "loading" ? 50 : 15));
    }
    expect(what(view), JSON.stringify(view)).toBe(true);
  };
  const type = async (line: string, edit?: (text: string) => string): Promise<string> => {
    let out = "";
    await client.terminal("laptop").run(line, {
      write: (_, text) => (out += text),
      ...(edit && { edit: async (_: string, text: string) => edit(text) }),
    });
    return out;
  };
  const act = async (problem: Problem, what: Step): Promise<void> => {
    if (typeof what === "string") await type(what);
    else if ("wait" in what) await pass(what.wait);
    else if ("say" in what) {
      const talk = problem.talks!.find((t) => t.options.some((o) => o.id === what.say))!;
      client.deed({ type: "say", talk: talk.id, option: what.say });
      await pass(12);
    } else if ("replace" in what)
      await type(what.type, (text) => what.replace.reduce((t, [a, b]) => t.replace(a, b), text));
    else await type(what.type);
  };
  return { client, lines, typists, pass, until, type, act, view: () => view };
}

test("the example can be played from the pager to the postmortem", async () => {
  const s = await shift();
  expect(s.view()).toMatchObject({ phase: "roam", incident: null });
  s.client.deed({ type: "choose", incident: incident.id });
  await s.until((v) => v.phase === "broken");
  await s.pass(10);
  expect(s.lines.map((l) => l.text)).toContain(incident.problems[0]!.alert);
  expect(s.lines[0]).toMatchObject({ who: "dana", via: "page" });

  // Without the right nothing goes.
  expect(await s.type("kubectl get secret console-secrets -n loaf-grandma")).toMatch(/Forbidden/);
  for (const [i, problem] of incident.problems.entries()) {
    await s.until((v) => v.phase === "broken" && v.problem === i);
    for (const what of problem.solution) await s.act(problem, what);
    await s.until((v) => v.phase !== "broken");
    expect(s.view().phase).toBe("solved");
  }
  await s.until((v) => v.phase === "done");
  const texts = s.lines.map((l) => l.text);
  for (const line of [...incident.problems.flatMap((p) => p.solved), ...incident.ending])
    expect(texts).toContain(line.text);
  const score = s.view().save.done[incident.id]!;
  expect(score).toMatchObject({ hints: 0, harmed: [], par: 7 });
  expect(starsOf(score)).toBe(4);
  expect(s.view().save.current).toBeNull();
}, 120_000);

test("whoever starts to type says it or stops", async () => {
  const s = await shift();
  s.client.deed({ type: "choose", incident: incident.id });
  await s.until((v) => v.phase === "broken");
  // Long enough for all the chatter.
  await s.pass(150);
  expect([...s.typists]).toEqual([]);
});

test("hints count, a reset breaks it again, leaving makes it whole", async () => {
  const s = await shift();
  s.client.deed({ type: "choose", incident: incident.id });
  await s.until((v) => v.phase === "broken");
  s.client.deed({ type: "hint" });
  await s.pass(1);
  expect(s.view()).toMatchObject({ hints: [incident.problems[0]!.hints[0]], hintsLeft: 2 });
  const laptop = s.client.terminal("laptop");
  await laptop.opened;
  let reboots = 0;
  laptop.onReboot(() => reboots++);
  await s.type("kubectl delete deployment console-frontend -n console");
  s.client.deed({ type: "reset" });
  await s.until(() => reboots === 1);
  await s.until((v) => v.phase === "broken");
  expect(s.view().score).toMatchObject({ hints: 1, commands: 1 });
  expect(s.client.view.get("console/deployment/console-frontend")).toBeDefined();
  s.client.deed({ type: "leave" });
  await s.until((v) => v.phase === "roam");
  await s.pass(1);
  expect(s.client.view.get("console/deployment/console-backend")?.["status"].readyReplicas).toBe(3);
}, 120_000);

test("goes on at the second problem after a reload, with what the first one gave", async () => {
  const score = { hints: 1, commands: 9, par: 7, seconds: 300, harmed: [] };
  const s = await shift({
    done: {},
    current: { incident: incident.id, problem: 1, score },
    errands: {},
    badges: [],
  });
  s.client.deed({ type: "choose", incident: incident.id, problem: 1 });
  await s.until((v) => v.phase === "broken");
  expect(s.view()).toMatchObject({ problem: 1, score: { hints: 1, commands: 9 } });
  expect(await s.type("kubectl auth can-i update services -n console")).toMatch(/yes/);
  expect(s.client.view.get("console/service/console-backend")?.["spec"].selector.app).toBe(
    "console-backand",
  );
}, 120_000);

test("the building's clock shows what the problem says", async () => {
  const problems = incident.problems.map((p, i) => ({ ...p, clock: ["16:47", "17:30"][i]! }));
  const pack = { ...EXAMPLE, incidents: [{ ...incident, problems }] };
  const s = await shift(undefined, contentOf([pack]));
  for (const [problem, minutes] of [
    [0, 16 * 60 + 47],
    [1, 17 * 60 + 30],
  ] as const) {
    s.client.deed({ type: "choose", incident: incident.id, problem });
    await s.until((v) => v.phase === "broken" && v.problem === problem);
    await s.pass(20);
    const page = s.lines.findLast((l) => l.text === problems[problem]!.alert)!;
    expect(Math.floor(page.clock / 60)).toBe(minutes);
    // The machines and the logs have the same clock.
    const [, hours, mins] = /(\d\d):(\d\d):/.exec(await s.type("date"))!;
    expect(Math.abs(Number(hours) * 60 + Number(mins) - minutes)).toBeLessThanOrEqual(1);
    const lease = s.client.view.get("kube-system/lease/kube-scheduler")!;
    expect(lease["spec"].renewTime.slice(0, 13)).toBe(`2026-03-13T${hours}`);
  }
}, 120_000);

test("what the player broke is in the score", async () => {
  const s = await shift();
  s.client.deed({ type: "choose", incident: incident.id, problem: 1 });
  await s.until((v) => v.phase === "broken");
  await s.type("kubectl delete deployment mailer -n console");
  for (const what of incident.problems[1]!.solution) await s.act(incident.problems[1]!, what);
  await s.until((v) => v.phase === "done");
  expect(s.view().save.done[incident.id]!.harmed).toEqual(["console/deployment/mailer"]);
}, 120_000);

test("the pager offers an incident, errands and small talk go on without one", async () => {
  const errand = {
    id: "donut-1",
    title: "The Donut Affair",
    from: 1,
    reward: "A crumb.",
    steps: [
      { text: "Go to the kitchen", visit: "kitchen" },
      { text: "Read the note", find: "donut-note" },
      { text: "List the suspects", type: "kubectl get pods" },
    ],
  } as const;
  const s = await shift(
    undefined,
    contentOf([{ ...EXAMPLE, errands: [errand, { ...errand, id: "donut-2" }] }]),
  );
  expect(s.view().save.errands).toEqual({ "donut-1": 0 });
  s.client.deed({ type: "visit", place: "kitchen" });
  s.client.deed({ type: "find", prop: "donut-note" });
  await s.type("kubectl  get pods -n console");
  await s.pass(1);
  expect(s.view().save.errands).toEqual({ "donut-1": 3, "donut-2": 0 });
  const small = s.view().talks.find((t) => t.with === "botty")!;
  expect(small.matters).toBe(false);
  s.client.deed({ type: "say", talk: small.id, option: small.options[0]!.id });
  await s.pass(15);
  expect(s.lines[0]).toMatchObject({ mine: true, dm: "botty" });
  expect(s.lines.length).toBeGreaterThan(1);
  await s.pass(60);
  expect(s.view().offer).toBe(incident.id);
}, 60_000);

test("Bob opens each door once he is asked, and it stays open", async () => {
  const s = await shift();
  for (const right of RIGHTS) {
    s.client.deed({ type: "knock", right });
    await s.pass(1);
    const [talk] = s.view().talks.filter((t) => t.id === badgeTalk(right).id);
    s.client.deed({ type: "say", talk: talk!.id, option: talk!.options[0]!.id });
    await s.until((v) => v.save.badges.includes(right));
    expect(s.view().talks.map((t) => t.id)).not.toContain(talk!.id);
  }
  expect(parse(JSON.stringify({ story: s.view().save })).story?.badges).toEqual(RIGHTS);

  // An answer that a new incident cuts off is not lost: one can ask again.
  const late = await shift();
  late.client.deed({ type: "knock", right: "vault" });
  await late.pass(1);
  late.client.deed({ type: "say", talk: "badge-vault", option: "badge-vault" });
  late.client.deed({ type: "choose", incident: incident.id });
  await late.until((v) => v.phase === "broken");
  expect(late.view().talks.find((t) => t.id === "badge-vault")?.options).toHaveLength(1);
}, 60_000);

test("only the doors that Bob knows of can be closed", () => {
  expect(new Set(DOORS.flatMap((d) => d.needs ?? []))).toEqual(new Set(RIGHTS));
});

test("what was fixed before it broke is shown as that, and nobody praises a repair", async () => {
  const [first, second] = incident.problems;
  const again = { ...second!, fault: [{ wait: 1 }], symptoms: first!.symptoms, goal: first!.goal };
  const pack = { ...EXAMPLE, incidents: [{ ...incident, problems: [first!, again] }] };
  const s = await shift(undefined, contentOf([pack]));
  s.client.deed({ type: "choose", incident: incident.id });
  await s.until((v) => v.phase === "broken");
  for (const what of first!.solution) await s.act(first!, what);
  await s.until((v) => v.problem === 1 && v.phase === "solved");
  expect(s.view().already).toBe(true);
  await s.until((v) => v.phase === "done");
  const texts = s.lines.map((l) => l.text);
  expect(texts).toContain(`${again.title}: you had fixed this before it broke.`);
  expect(texts).not.toContain(again.alert);
  for (const line of again.solved) expect(texts).not.toContain(line.text);
}, 120_000);
