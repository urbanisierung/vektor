import type { Json } from "../util/json";
import { equal } from "../util/json";

const parts = (pointer: string): string[] =>
  pointer
    .split("/")
    .slice(1)
    .map((p) => p.replaceAll("~1", "/").replaceAll("~0", "~"));

function at(object: Json, path: string[], pointer: string): Json {
  let found = object;
  for (const part of path) {
    found = found?.[part];
    if (found === undefined || found === null)
      throw new Error(`doc is missing path: "${pointer}": missing value`);
  }
  return found;
}

/** RFC 6902. Changes `object`; throws with the words of the library that Kubernetes uses. */
export function jsonPatch(object: Json, operations: Json[]): Json {
  for (const { op, path, from, value } of operations) {
    const way = parts(path);
    const last = way.pop() ?? "";
    const parent = op === "test" ? undefined : at(object, way, `/${way.join("/")}`);
    switch (op) {
      case "add":
        put(parent, last, value);
        break;
      case "replace":
        if (parent[last] === undefined)
          throw new Error(
            `replace operation does not apply: doc is missing key: ${path}: missing value`,
          );
        parent[last] = value;
        break;
      case "remove":
        if (parent[last] === undefined)
          throw new Error(
            `remove operation does not apply: doc is missing key: ${path}: missing value`,
          );
        take(parent, last);
        break;
      case "test": {
        let found = object;
        for (const part of parts(path)) found = found?.[part];
        if (!equal(found ?? null, value ?? null))
          throw new Error(`testing path ${path} failed: test failed`);
        break;
      }
      case "move":
      case "copy": {
        const source = parts(from);
        const name = source.pop()!;
        const holder = at(object, source, from);
        const moved = holder[name];
        if (op === "move") take(holder, name);
        put(parent, last, moved);
        break;
      }
      default:
        throw new Error(`Unexpected kind: ${op}`);
    }
  }
  return object;
}

function put(parent: Json, name: string, value: Json): void {
  if (!Array.isArray(parent)) parent[name] = value;
  else if (name === "-") parent.push(value);
  else parent.splice(Number(name), 0, value);
}
function take(parent: Json, name: string): void {
  if (Array.isArray(parent)) parent.splice(Number(name), 1);
  else delete parent[name];
}
