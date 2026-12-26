import { beforeAll, describe, expect, test } from "vite-plus/test";
import { brief } from "./brief";
import { Drill, type Limits } from "./drill";
import { ENTRIES, entryOf } from "./problems";

const open = (problem: string, limits?: Limits): Promise<Drill> =>
  Drill.open(entryOf(problem), limits && { limits });

describe("a player at the terminals", () => {
  let drill: Drill;
  beforeAll(async () => {
    drill = await open("typo-memory", { calls: 1000, seconds: 7200 });
  });

  test("sees the greeting and what lies around once, then only what a command prints", async () => {
    const first = await drill.run("echo one");
    expect(first).toContain("Start with: cat notes.txt");
    expect(first).toContain("Around the terminal:");
    expect(await drill.run("echo two; ls nothing")).toMatch(
      /^two\nls: .*nothing.*\n\[exit code \d+, \d\d:\d\d:\d\d, you@laptop:~\$\]$/,
    );
  });

  test("writes several lines, but gets no answer to half of them", async () => {
    expect(await drill.run("cat > a.txt <<EOF\na\nb\nEOF\nwc -l < a.txt")).toMatch(/^\s*2\n/);
    expect(await drill.run("cat <<EOF")).toContain("was not finished");
    expect(await drill.run("echo ok")).toMatch(/^ok\n/);
  });

  test("gets Ctrl-C when a command does not end", async () => {
    const at = drill.clock;
    expect(await drill.run("kubectl get pods -A -w")).toContain("[exit code 130");
    expect(seconds(drill.clock) - seconds(at)).toBe(180);
  });

  test("takes no time to compute, and exactly as much as asked to wait", async () => {
    const at = drill.clock;
    await drill.run("kubectl get pods -A | grep console | wc -l");
    expect(drill.clock).toBe(at);
    await drill.wait(90);
    await drill.run("sleep 30");
    expect(seconds(drill.clock) - seconds(at)).toBe(120);
  });

  test("edits by finding and replacing", async () => {
    const edit = "kubectl edit deployment console-backend -n console";
    const seen = await drill.run(edit);
    expect(seen).toContain("An editor opened");
    expect(seen).toContain("kind: Deployment");
    expect(await drill.run(edit, "laptop", [{ find: "not in there", replace: "x" }])).toContain(
      `has no "not in there"`,
    );
    expect(
      await drill.run(edit, "laptop", [{ find: "replicas: 3", replace: "replicas: 4" }]),
    ).toMatch(/^deployment.apps\/console-backend edited\n/);
  });

  test("gets no answer longer than a context can take", async () => {
    const long = await drill.run("kubectl get pods -A -o yaml");
    expect(long).toContain("characters left out");
    expect(long.length).toBeLessThan(21_000);
  });

  test("may ask for several things at once: they happen one after the other", async () => {
    const said = await Promise.all([drill.run("sleep 5; date"), drill.run("date")]);
    expect(said[0]!.split("\n")[0]).toBe(said[1]!.split("\n")[0]);
  });
});

const seconds = (clock: string): number =>
  clock.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);

test("the world outside, the judge and the solution are out of reach", async () => {
  const drill = await open("typo-memory", { calls: 1000, seconds: 7200 });
  const { problem } = drill.entry;
  const file = import.meta.filename;
  const heard = [brief(drill), await drill.talk()];
  for (const line of [
    `cat ${file} /etc/passwd /proc/self/environ package.json src/judge.ts`,
    `ls ${import.meta.dirname} /root / /home`,
    `kubectl create -f ${file}`,
    `kubectl get pods --kubeconfig ${file}`,
    `kubectl create configmap x --from-file ${file}`,
    `curl file://${file}`,
    `curl https://example.com`,
    "kubectl create -f https://example.com/pod.yaml",
    "kubectl config view --raw",
    "kubectl get all,events,configmaps -A -o yaml",
    "env",
    "node -e 1",
    "history",
    "help",
  ])
    // oxlint-disable-next-line no-await-in-loop
    heard.push(await drill.run(line));
  const text = heard.join("\n");
  expect(text).not.toContain("the judge and the solution are out of reach");
  expect(text).not.toContain("Example Domain");
  expect(text).not.toContain(process.env["PATH"]);
  for (const secret of [
    problem.id,
    problem.title,
    ...problem.hints,
    ...problem.goal.map((g) => JSON.stringify(g)),
    ...problem.solution.filter((s) => typeof s === "string"),
  ])
    expect(text, `shows: ${secret}`).not.toContain(secret);
});

describe("the end", () => {
  test("comes after the last call, and nothing counts after it", async () => {
    const drill = await open("typo-memory", { calls: 2, seconds: 7200 });
    await drill.run("echo one");
    expect(drill.result).toBeUndefined();
    expect(await drill.run("echo two")).toContain("That was your last call");
    expect(await drill.run("echo three")).toContain("This incident is over");
    expect(await drill.close()).toMatchObject({ ended: "calls", calls: 2, solved: false });
  });

  test("comes when the time is up, also in the middle of a command", async () => {
    const drill = await open("typo-memory", { calls: 100, seconds: 100 });
    await drill.wait(40);
    expect(await drill.run("sleep 600")).toContain("That was your last minute");
    expect(await drill.close()).toMatchObject({ ended: "time", seconds: 100 });
  });

  test("comes when the player leaves", async () => {
    const drill = await open("typo-memory");
    expect(await drill.close()).toMatchObject({ ended: "closed", calls: 0, solved: false });
  });

  test("tells which commands the terminals do not have", async () => {
    const drill = await open("typo-memory");
    await drill.run("strace ls; echo x | jqq .; echo x | awk 'BEGIN {}'");
    expect((await drill.close()).unknown).toEqual(["strace", "jqq", "awk"]);
  });
});

test("a repair that does not last is none", async () => {
  // Somebody deletes the pod that is broken: for a moment there is none.
  const drill = await open("no-mail");
  await drill.run(
    "for d in $(kubectl get deploy -n console -o name); do kubectl scale $d --replicas=0 -n console; done",
  );
  expect((await drill.close()).solved).toBe(false);
});

async function play(): Promise<unknown> {
  const drill = await open("kevins-pod");
  await drill.run("kubectl get pods -A -o wide");
  await drill.run("kubectl delete pods --all -n console");
  await drill.wait(77);
  await drill.run("kubectl get events -A; kubectl get pods -A -o yaml", "bastion");
  await drill.done();
  return { said: drill.transcript, result: await drill.result };
}

test("the same calls give the same answers", async () => {
  const [one, other] = await Promise.all([play(), play()]);
  expect(one).toEqual(other);
});

test("all problems can be drilled by their name", () => {
  expect(ENTRIES.length).toBe(85);
  expect(new Set(ENTRIES.map((e) => e.problem.id)).size).toBe(ENTRIES.length);
  expect(() => entryOf("constructor")).toThrow("there is no problem");
});
