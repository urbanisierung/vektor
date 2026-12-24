// Renders the key moments to WAV and prints their numbers, as nobody can listen in the cloud:
//   NODE_PATH=$(npm root -g) node src/sound/render.mjs [out-dir]     (from apps/football)
// Needs Playwright, which is not a dependency of this repo.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "vite-plus";

const out = process.argv[2] ?? "/mnt/project-files/football/clubs/sound";
const { chromium } = createRequire(import.meta.url)("playwright");
mkdirSync(out, { recursive: true });

/** In place, radix 2: the power spectrum's centre of weight in hertz. */
function centroid(mono, rate) {
  const n = 4096;
  let weight = 0;
  let sum = 0;
  for (let start = 0; start + n <= mono.length; start += n) {
    const re = Float64Array.from(
      { length: n },
      (_, i) => mono[start + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)),
    );
    const im = new Float64Array(n);
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j |= bit;
      if (i < j) [re[i], re[j]] = [re[j], re[i]];
    }
    for (let len = 2; len <= n; len *= 2)
      for (let i = 0; i < n; i += len)
        for (let k = 0; k < len / 2; k++) {
          const c = Math.cos((-2 * Math.PI * k) / len);
          const s = Math.sin((-2 * Math.PI * k) / len);
          const a = i + k;
          const b = a + len / 2;
          const x = re[b] * c - im[b] * s;
          const y = re[b] * s + im[b] * c;
          re[b] = re[a] - x;
          im[b] = im[a] - y;
          re[a] += x;
          im[a] += y;
        }
    for (let k = 1; k < n / 2; k++) {
      const p = re[k] ** 2 + im[k] ** 2;
      weight += p * ((k * rate) / n);
      sum += p;
    }
  }
  return sum ? weight / sum : 0;
}

function wav(channels, rate) {
  const n = channels[0].length;
  const file = Buffer.alloc(44 + n * 4);
  file.write("RIFF", 0);
  file.writeUInt32LE(36 + n * 4, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(2, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * 4, 28);
  file.writeUInt16LE(4, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36);
  file.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 2; c++)
      file.writeInt16LE(
        Math.round(Math.max(-1, Math.min(1, channels[c][i])) * 32767),
        44 + i * 4 + c * 2,
      );
  return file;
}

const server = await createServer({
  root: fileURLToPath(new URL("../..", import.meta.url)),
  server: { port: 0, hmr: false },
  logLevel: "silent",
  // The game itself is not loaded: no need to look for what it imports.
  optimizeDeps: { noDiscovery: true, entries: [] },
});
await server.listen();
const browser = await chromium.launch();
let failed = false;
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  const base = server.resolvedUrls.local[0];
  // Any page of the same origin that does not start the game.
  await page.goto(`${base}@vite/client`);
  const names = await page.evaluate(async () => (await import("/src/sound/offline.ts")).NAMES);
  for (const name of names) {
    const { rate, made, channels } = await page.evaluate(
      async (n) => (await import("/src/sound/offline.ts")).renderMoment(n),
      name,
    );
    let peak = 0;
    let square = 0;
    const loud = [];
    for (let i = 0; i < channels[0].length; i++) {
      for (const c of channels) {
        peak = Math.max(peak, Math.abs(c[i]));
        square += c[i] ** 2;
      }
    }
    for (let s = 0; s < channels[0].length; s += rate) {
      const part = channels[0].slice(s, s + rate);
      loud.push(
        (10 * Math.log10(part.reduce((a, v) => a + v * v, 0) / part.length + 1e-12)).toFixed(0),
      );
    }
    const mono = channels[0].map((v, i) => (v + channels[1][i]) / 2);
    writeFileSync(`${out}/${name}.wav`, wav(channels, rate));
    failed ||= peak >= 1 || peak < 0.01;
    console.log(
      `${name.padEnd(8)} peak ${peak.toFixed(3)} rms ${Math.sqrt(square / (2 * channels[0].length)).toFixed(3)} centroid ${centroid(mono, rate).toFixed(0)} Hz, made in ${made.toFixed(0)} ms, dB/s ${loud.join(" ")}`,
    );
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
