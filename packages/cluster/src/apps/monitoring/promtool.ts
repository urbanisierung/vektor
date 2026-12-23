/** `promtool check rules` and `promtool query instant`, inside the Prometheus container. */
import type { Container, Output } from "../../api";
import { goError, err, out, parseUrl } from "../lib";
import type { Json } from "../../util/json";
import { loadRules } from "./rules";
import { show } from "./eval";

function check(c: Container, files: readonly string[]): Output {
  let stdout = "";
  let code = 0;
  for (const file of files) {
    stdout += `Checking ${file}\n`;
    const text = c.file(file);
    try {
      if (text === undefined) throw new Error(`open ${file}: no such file or directory`);
      const found = loadRules(file, text).reduce((n, g) => n + g.rules.length, 0);
      stdout += `  SUCCESS: ${found} rules found\n\n`;
    } catch (error) {
      stdout += `  FAILED:\n${(error as Error).message}\n\n`;
      code = 1;
    }
  }
  return out(stdout, code);
}

function query(c: Container, server: string, expr: string): Output {
  const at = parseUrl(server);
  if (!at) return err("promtool: error: invalid URL\n");
  const path = `/api/v1/query?query=${encodeURIComponent(expr)}`;
  const reply = c.dial(at.host, at.port, { protocol: "http", method: "GET", path });
  if (reply.error !== undefined)
    return err(`query error: Post "${server}/api/v1/query": ${goError(reply, at.host, at.port)}\n`);
  const body: Json = JSON.parse(reply.body);
  if (body.status !== "success") return err(`query error: ${body.errorType}: ${body.error}\n`);
  const { resultType, result } = body.data;
  if (resultType !== "vector") return out(`scalar: ${result[1]} @[${result[0]}]\n`);
  return out(
    result.map((r: Json) => `${show(r.metric)} => ${r.value[1]} @[${r.value[0]}]`).join("\n") +
      (result.length ? "\n" : ""),
  );
}

export function promtool(c: Container, args: readonly string[]): Output {
  const [group, verb, ...rest] = args.filter((a) => !a.startsWith("-"));
  if (group === "check" && verb === "rules" && rest.length) return check(c, rest);
  if (group === "query" && verb === "instant" && rest.length === 2)
    return query(c, rest[0]!, rest[1]!);
  return err("promtool: error: expected command, try --help\n");
}
