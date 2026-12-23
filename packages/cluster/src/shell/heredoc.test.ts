import { expect, test } from "vite-plus/test";
import { PLAYER } from "../baseline";
import { baseline, kubectlProgram } from "../testing";
import { createTerminal } from ".";

async function on() {
  const cluster = baseline();
  cluster.advance(90);
  const kubectl = await kubectlProgram();
  const terminal = createTerminal({ cluster, kubectl, user: PLAYER, host: "laptop" });
  let out = "";
  const run = async (line: string) => {
    out = "";
    await terminal.run(line, { write: (_, t) => (out += t) });
    return out;
  };
  return { cluster, terminal, run };
}

test("a here-document comes over several lines, with a > prompt for each", async () => {
  const { terminal, run } = await on();
  const before = terminal.prompt;
  expect(await run("X=cheese")).toBe("");
  expect(await run("cat <<EOF | tr a-z A-Z")).toBe("");
  expect(terminal.prompt).toBe("> ");
  expect(await run("one $X \\$X")).toBe("");
  expect(await run("EOF")).toBe("ONE CHEESE $X\n");
  expect(terminal.prompt).toBe(before);
});

test("a quoted delimiter keeps the text, in one piece and into a file", async () => {
  const { run } = await on();
  await run("cat > f.yaml <<'EOF'\nname: \"$X\" | a; b\n  <<: *x\nEOF");
  expect(await run("cat f.yaml")).toBe('name: "$X" | a; b\n  <<: *x\n');
  expect(await run("cat <<-END; echo after\n\tin\n\tEND")).toBe("in\nafter\n");
});

test("Ctrl-C forgets a here-document", async () => {
  const { terminal, run } = await on();
  await run("cat <<EOF");
  terminal.interrupt!();
  expect(terminal.prompt).not.toBe("> ");
  expect(await run("echo hi")).toBe("hi\n");
});

test("od -c and wc, on the machine and in a container", async () => {
  const { cluster, run } = await on();
  expect(await run("echo 'a b' | od -c")).toBe("0000000   a       b  \\n\n0000004\n");
  const inside = (script: string) =>
    cluster.exec("platform/pod/redis-0", undefined, ["sh", "-c", script], "").stdout;
  expect(inside("echo hi | wc -l")).toBe("1\n");
  expect(inside("echo hi | od -c")).toBe("0000000   h   i  \\n\n0000003\n");
});
