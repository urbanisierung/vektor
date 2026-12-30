// What browsers may do with the page, as headers: written into dist/_headers by page.mjs.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Cloudflare Pages ignores a line that is longer. */
export const LONGEST_LINE = 2000;

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const TYPE = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
/** Types that a browser runs. Others, such as JSON, are data. */
const RUNS = new Set(["", "module", "text/javascript", "application/javascript"]);

/** Hashes of the scripts that stand in the HTML itself: they run, one that somebody smuggles in does not. */
export function inlineScripts(html) {
  const hashes = [];
  for (const [, attributes, code] of html.matchAll(SCRIPT)) {
    const type =
      TYPE.exec(attributes)
        ?.slice(1)
        .find((t) => t !== undefined) ?? "";
    if (/\bsrc\s*=/i.test(attributes) || !RUNS.has(type.toLowerCase()) || code === "") continue;
    hashes.push(`'sha256-${createHash("sha256").update(code).digest("base64")}'`);
  }
  return hashes;
}

/** `server`: address of the game server, such as wss://host/ws, or "". */
export function policy(hashes, server) {
  const host = server ? new URL(server).host : "";
  const secure = server.startsWith("wss:");
  const servers = host
    ? [`${secure ? "wss" : "ws"}://${host}`, `http${secure ? "s" : ""}://${host}`]
    : [];
  return Object.entries({
    "default-src": ["'self'"],
    // The games compile WebAssembly; nothing builds JavaScript out of text.
    "script-src": ["'self'", "'wasm-unsafe-eval'", ...new Set(hashes)],
    // The loading strip and the games' displays set styles in the markup.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "media-src": ["'self'", "blob:"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", "data:", "blob:", ...servers],
    "worker-src": ["'self'", "blob:"],
    // The site shows its games in a frame of its own; nobody else may.
    "frame-src": ["'self'"],
    "frame-ancestors": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  })
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

/** The microphone is for voice in private rooms, the sensors are for games that are steered by tilting. */
const PERMISSIONS =
  "microphone=(self), accelerometer=(self), gyroscope=(self), camera=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), midi=(), bluetooth=(), display-capture=()";

/** The rule for all addresses. */
export function safetyRule(hashes, server) {
  const lines = [
    `Content-Security-Policy: ${policy(hashes, server)}`,
    `Permissions-Policy: ${PERMISSIONS}`,
    "X-Content-Type-Options: nosniff",
    "Referrer-Policy: strict-origin-when-cross-origin",
    "Cross-Origin-Opener-Policy: same-origin",
    "Strict-Transport-Security: max-age=31536000",
  ];
  const long = lines.find((line) => line.length + 2 > LONGEST_LINE);
  if (long) throw new Error(`a header is too long for Cloudflare Pages: ${long.slice(0, 80)}...`);
  return `/*\n${lines.map((line) => `  ${line}`).join("\n")}\n`;
}

/** All HTML below `dir`. */
export function hashesIn(dir) {
  return readdirSync(dir, { recursive: true })
    .filter((name) => name.endsWith(".html"))
    .flatMap((name) => inlineScripts(readFileSync(join(dir, name), "utf8")));
}
