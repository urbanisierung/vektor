import { createHash } from "node:crypto";
import { expect, test } from "vite-plus/test";
import { inlineScripts, LONGEST_LINE, policy, safetyRule } from "./headers.mjs";

const hash = (code) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`;

test("scripts in the page are named by their content, files and data are not", () => {
  const html = `<script>one()</script><script type="module">two()</script>
    <script src="a.js"></script><script type="application/json">{"a":1}</script>
    <SCRIPT defer>three()\n</SCRIPT>`;
  expect(inlineScripts(html)).toEqual([hash("one()"), hash("two()"), hash("three()\n")]);
});

test("no page may run a script that is not known, and only the game's server is called", () => {
  const rule = policy(["'sha256-x'", "'sha256-x'"], "wss://deck9.fly.dev/ws");
  expect(rule).toContain("script-src 'self' 'wasm-unsafe-eval' 'sha256-x';");
  expect(rule).toContain(
    "connect-src 'self' data: blob: wss://deck9.fly.dev https://deck9.fly.dev;",
  );
  expect(policy([], "ws://localhost:8080/ws")).toContain(
    "ws://localhost:8080 http://localhost:8080",
  );
  expect(policy([], "")).toContain("connect-src 'self' data: blob:;");
});

test("a rule that Cloudflare would drop without a word stops the build", () => {
  const many = Array.from({ length: 40 }, (_, i) => hash(String(i)));
  expect(() => safetyRule(many, "")).toThrow(/too long/);
  const rule = safetyRule(many.slice(0, 5), "wss://deck9.fly.dev/ws");
  expect(rule.startsWith("/*\n  Content-Security-Policy: ")).toBe(true);
  for (const line of rule.split("\n")) expect(line.length).toBeLessThanOrEqual(LONGEST_LINE);
});
