import { expect, test } from "vite-plus/test";
import { applyChip, createSuggest, type Row } from "./suggest";

const VERBS = ["annotate", "apply", "delete", "describe", "edit", "get", "logs", "scale", "top"];
const FLAGS = ["--as", "--namespace", "-n", "--all-namespaces", "-A", "--watch", "-w"];

function setup(
  over: { loading?: number; history?: string[]; answers?: Record<string, string[]> } = {},
) {
  const asked: string[] = [];
  const waiting: (() => void)[] = [];
  const answers: Record<string, string[]> = {
    "": ["cat", "grep", "kubectl", "ls", "wc"],
    "kubectl ": VERBS,
    "kubectl -": FLAGS,
    "kubectl get ": ["configmaps", "deployments", "pods", "services"],
    "kubectl get -": FLAGS,
    "kubectl get pods ": ["web-2", "db-0", "web-1"],
    "kubectl scale --replicas=": [],
    "kubectl logs deploy/": ["deploy/web"],
    "kubectl get pods | ": ["cat", "grep", "kubectl", "ls", "wc"],
    ...over.answers,
  };
  const source = {
    loading: over.loading ?? 1,
    history: over.history ?? [],
    context: "you@bastion:~$ ",
  };
  let row: Row = { chips: [] };
  const suggest = createSuggest(
    {
      complete: (line) => {
        asked.push(line);
        return new Promise((done) => waiting.push(() => done(answers[line] ?? [])));
      },
      history: () => source.history,
      loading: () => source.loading,
      context: () => source.context,
    },
    (next) => (row = next),
  );
  const settle = async (): Promise<void> => {
    while (waiting.length > 0) {
      waiting.shift()!();
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  const type = async (before: string): Promise<string[]> => {
    suggest.update(before, false);
    await settle();
    return row.chips.map((c) => c.label);
  };
  return { suggest, source, asked, waiting, type, settle, row: () => row };
}

test("an empty line offers kubectl, what was run, and the programs", async () => {
  const history = ["ls", "kubectl get pods", "ls ", "cat a"];
  const { type, row } = setup({ history });
  expect(await type("")).toEqual([
    "kubectl",
    "cat a",
    "ls",
    "kubectl get pods",
    "cat",
    "grep",
    "ls",
    "wc",
  ]);
  expect(applyChip(row().chips[1]!, "", 0)).toEqual({ text: "cat a", cursor: 5 });
});

test("orders verbs by use, then flags behind them, asking one thing at a time", async () => {
  const { suggest, asked, waiting, type, settle } = setup();
  suggest.update("kubectl ", false);
  suggest.update("kubectl g", false);
  expect(waiting.length).toBe(1);
  await settle();
  expect(await type("kubectl ")).toEqual([
    "get",
    "describe",
    "logs",
    "edit",
    "delete",
    "scale",
    "apply",
    "top",
    "annotate",
    "-n",
    "-A",
    "-w",
    "--as",
  ]);
  expect(asked).toEqual(["kubectl ", "kubectl -"]);
});

test("asks once per word and filters by what is typed", async () => {
  const { asked, type } = setup();
  await type("kubectl get ");
  expect(await type("kubectl get p")).toEqual(["pods"]);
  expect(await type("kubectl get s")).toEqual(["services"]);
  expect(await type("kubectl get --na")).toEqual([]);
  expect(await type("kubectl get -")).toEqual(["-n", "-A", "-w", "--as"]);
  expect(asked).toEqual(["kubectl get ", "kubectl get -"]);
});

test("names are alphabetical and forgotten after a command; verbs and types stay", async () => {
  const { suggest, asked, type } = setup();
  await type("kubectl ");
  await type("kubectl get ");
  expect((await type("kubectl get pods ")).slice(0, 3)).toEqual(["db-0", "web-1", "web-2"]);
  asked.length = 0;
  suggest.ran();
  await type("kubectl ");
  await type("kubectl get ");
  await type("kubectl get pods ");
  expect(asked).toEqual(["kubectl get pods "]);
});

test("drops an answer that a command made old", async () => {
  const { suggest, asked, settle, row } = setup();
  suggest.update("kubectl get pods ", false);
  suggest.ran();
  suggest.update("kubectl get pods ", true);
  await settle();
  expect(row().chips).toEqual([]);
  expect(asked).toEqual(["kubectl get pods "]);
  suggest.update("kubectl get pods ", false);
  expect(asked.length).toBe(2);
});

test("numbers, filters after a pipe, and names with a type before them", async () => {
  const { asked, type } = setup();
  expect(await type("kubectl scale --replicas=")).toEqual(["0", "1", "2", "3", "5"]);
  expect(await type("kubectl scale --replicas ")).toEqual(["0", "1", "2", "3", "5"]);
  expect(asked).toEqual([]);
  expect(await type("kubectl get pods | ")).toEqual(["grep", "wc", "cat", "kubectl", "ls"]);
  expect(await type("kubectl logs deploy/w")).toEqual(["deploy/web"]);
});

test("waits for kubectl, and says so", async () => {
  const { asked, type, row } = setup({ loading: 0.4 });
  await type("kubectl ");
  expect(row().note).toMatch(/40 %/);
  expect(asked).toEqual([]);
  expect(await type("")).toContain("kubectl");
});

test("offers at most sixty", async () => {
  const { type } = setup({ history: Array.from({ length: 100 }, (_, i) => `echo ${i}`) });
  expect((await type("")).length).toBeLessThanOrEqual(60);
});

const chip = (word: string) => ({ label: word, word });

test("a chip does what Tab does", () => {
  expect(applyChip(chip("pods"), "kubectl get p", 13)).toEqual({
    text: "kubectl get pods ",
    cursor: 17,
  });
  expect(applyChip(chip("deploy/"), "logs d -f", 6)).toEqual({
    text: "logs deploy/ -f",
    cursor: 12,
  });
  expect(applyChip(chip("--replicas=2"), "x --replicas=", 13).text).toBe("x --replicas=2 ");
  expect(applyChip(chip("grep"), "ls |", 4).text).toBe("ls | grep ");
});

test("flags and their values before the verb do not mix commands up", async () => {
  const { asked, type } = setup({
    answers: {
      "kubectl -n console get ": ["pods"],
      "kubectl -n console get -": ["-A"],
      "kubectl -n console logs ": ["web-1"],
      "kubectl -n console logs -": ["-f", "--previous"],
    },
  });
  await type("kubectl -n console get ");
  expect(await type("kubectl -n console logs ")).toEqual(["web-1", "-f", "--previous"]);
  expect(asked).toContain("kubectl -n console logs -");
});

test("verbs and resource types are known behind flags", async () => {
  const { asked, type, suggest } = setup({
    answers: {
      "kubectl -n console ": ["logs", "get"],
      "kubectl -n console get ": ["configmaps", "pods"],
    },
  });
  expect(await type("kubectl -n console ")).toEqual(["get", "logs"]);
  expect((await type("kubectl -n console get ")).slice(0, 2)).toEqual(["pods", "configmaps"]);
  asked.length = 0;
  suggest.ran();
  await type("kubectl -n console ");
  await type("kubectl -n console get ");
  expect(asked.filter((line) => !line.endsWith("-"))).toEqual([]);
});

test("no flags after a lone --", async () => {
  const { asked, type } = setup();
  expect(await type("kubectl exec web-1 -- ")).toEqual([]);
  expect(await type("kubectl exec web-1 -- ls -")).toEqual([]);
  expect(asked).not.toContain("kubectl exec web-1 -- -");
});

test("an empty answer is asked again after a command, also for types", async () => {
  const { suggest, asked, type } = setup({ answers: { "kubectl get ": [] } });
  await type("kubectl get ");
  await type("kubectl get ");
  const times = (): number => asked.filter((line) => line === "kubectl get ").length;
  expect(times()).toBe(1);
  suggest.ran();
  await type("kubectl get ");
  expect(times()).toBe(2);
});

const NAMES = ["a-1", "a-2", "a-3", "a-4", "a-5", "a-6"];
const POD_FLAGS = ["--namespace", "-n", "--selector", "-l", "--output", "-o", "--watch"];

test("before many names stand the flags that narrow them, without those on the line", async () => {
  const { type } = setup({
    answers: {
      "kubectl describe ": ["pods"],
      "kubectl describe -": [],
      "kubectl describe pods ": NAMES,
      "kubectl describe pods -": POD_FLAGS,
      "kubectl describe pods -n web ": NAMES,
      "kubectl describe pods -n web -": POD_FLAGS,
    },
  });
  await type("kubectl describe pods ");
  expect(await type("kubectl describe pods ")).toEqual(["-n", "-l", "-o", ...NAMES, "--watch"]);
  await type("kubectl describe pods -n web ");
  expect(await type("kubectl describe pods -n web ")).toEqual(["-l", "-o", ...NAMES, "--watch"]);
});

test("a common type is offered by its short name", async () => {
  const { type } = setup({
    answers: {
      "kubectl get ": ["apiservices.x.io", "deployments.apps", "pods", "jobs.batch"],
      "kubectl get -": [],
    },
  });
  expect(await type("kubectl get ")).toEqual(["pods", "deployments", "jobs", "apiservices.x.io"]);
});

test("the everyday forms of output come first", async () => {
  const { type } = setup({
    answers: {
      "kubectl get pods -o ": ["custom-columns", "go-template", "json", "name", "wide", "yaml"],
    },
  });
  await type("kubectl get pods -o ");
  expect(await type("kubectl get pods -o ")).toEqual([
    "yaml",
    "wide",
    "json",
    "name",
    "custom-columns",
    "go-template",
  ]);
});

test("after -l stand the labels of the apps in that namespace", async () => {
  const { type, asked, row } = setup({
    answers: { "kubectl get deployments -n web ": ["api", "shop", "--watch"] },
  });
  await type("kubectl get pods -n web -l ");
  expect(await type("kubectl get pods -n web -l ")).toEqual(["app=api", "app=shop"]);
  expect(await type("kubectl get pods -n web -l app=s")).toEqual(["app=shop"]);
  expect(asked).toEqual(["kubectl get deployments -n web "]);
  expect(applyChip(row().chips[0]!, "kubectl get pods -l app=s", 25).text).toBe(
    "kubectl get pods -l app=shop ",
  );
});

test("what stands before the names is there when the names are: nothing jumps under a thumb", async () => {
  const names = ["a-1", "a-2", "a-3", "a-4", "a-5"];
  const { suggest, row, settle, waiting, type } = setup({
    answers: {
      "kubectl describe ": ["pods"],
      "kubectl describe -": ["-n"],
      "kubectl describe pods ": names,
      "kubectl describe pods -": ["-n"],
      "kubectl rollout ": ["history", "pause", "restart", "resume", "status", "undo"],
      "kubectl rollout -": ["-n"],
    },
  });
  suggest.update("kubectl describe pods ", false);
  waiting.shift()!();
  await Promise.resolve();
  await Promise.resolve();
  expect(row().chips).toEqual([]);
  await settle();
  expect(row().chips[0]!.label).toBe("-n");
  // What follows `rollout` are no names of things: they keep their place.
  await type("kubectl ");
  expect((await type("kubectl rollout "))[0]).toBe("history");
});

test("`set image` offers the container that is named like its deployment", async () => {
  const { type, row } = setup({
    answers: { "kubectl set image deployment/web ": [], "kubectl set image -": [] },
  });
  await type("kubectl set image deployment/web ");
  expect(await type("kubectl set image deployment/web ")).toEqual(["web=", "*="]);
  expect(applyChip(row().chips[0]!, "kubectl set image deployment/web ", 33).text).toBe(
    "kubectl set image deployment/web web=",
  );
});

test("sizes are offered for requests and limits", async () => {
  const { type } = setup();
  expect(await type("kubectl set resources deployment web --limits=memory=5")).toEqual([
    "memory=512Mi",
  ]);
  expect(await type("kubectl set resources deployment web --requests ")).toContain("memory=256Mi");
});
