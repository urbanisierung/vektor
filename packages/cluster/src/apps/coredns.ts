import type { App, Container } from "../api";
import { OPEN } from "./lib";

const FILE = "/etc/coredns/Corefile";
const PLUGINS = new Set(
  "acl any autopath bind bufsize cache cancel chaos debug dns64 dnssec errors erratic etcd file forward grpc_server header health hosts import k8s_external kubernetes loadbalance local log loop metadata minimal multisocket nsid pprof prometheus ready reload rewrite root sign template timeouts tls trace transfer tsig view whoami".split(
    " ",
  ),
);

/** Undefined for a good Corefile. */
function mistake(text: string): string | undefined {
  let depth = 0;
  const lines = text.split("\n");
  for (const [i, line] of lines.entries()) {
    const words = line.replace(/#.*/, "").trim().split(/\s+/);
    const [first = ""] = words;
    if (depth === 1 && first && first !== "}" && !PLUGINS.has(first))
      return `${FILE}:${i + 1} - Error during parsing: Unknown directive '${first}'`;
    depth += words.filter((w) => w === "{").length - words.filter((w) => w === "}").length;
    if (depth < 0)
      return `${FILE}:${i + 1} - Error during parsing: Unexpected '}' because no matching opening brace`;
  }
  return depth === 0 ? undefined : `${FILE}:${lines.length} - Error during parsing: Unexpected EOF`;
}

const corefile = (c: Container): string => c.memory["file"] as string;

export const coredns: App & { tags: readonly string[] } = {
  image: "coredns/coredns",
  bare: true,
  tags: ["v1.14.0", "v1.13.1", "v1.12.4"],
  start(c) {
    const text = c.file(FILE) ?? ".:53 {\n    whoami\n    log\n}\n";
    c.memory["file"] = text;
    const wrong = mistake(text);
    if (wrong) {
      c.log(wrong);
      c.exit(1);
      return;
    }
    const reload = /^\s*reload\b/m.test(text)
      ? "[INFO] plugin/reload: Running configuration SHA512 = 591cf328cccc12bc490481273e738df59329c62c0b729d94e8b61db9961c2fa5\n"
      : "";
    c.log(`.:53\n${reload}CoreDNS-${c.tag.slice(1)}\nlinux/amd64, go1.26.0`);
  },
  serve(c, port, { protocol, path = "" }) {
    if (port !== 53) return null;
    if (protocol === "tcp") return OPEN;
    if (protocol !== "dns") return { error: "reset" };
    const zone = new RegExp(`^\\s*kubernetes\\b.*\\b${path.replaceAll(".", "\\.")}\\b`, "m");
    return { status: zone.test(corefile(c)) ? 200 : 502, body: "" };
  },
};
