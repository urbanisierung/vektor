// Renders the key moments to WAV with a spectrogram each and prints their numbers, as nobody can
// listen in the cloud:
//   NODE_PATH=$(npm root -g) node src/sound/render.mjs [out-dir] [moment ...]     (from apps/formula)
// Needs Playwright, which is not a dependency of this repo.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "vite-plus";

const [out = "/mnt/project-files/formula/sound", ...only] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)("playwright");
mkdirSync(out, { recursive: true });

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
  optimizeDeps: { noDiscovery: true, entries: [] },
});
await server.listen();
const browser = await chromium.launch();
let failed = false;
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  // Any page of the same origin that does not start the game.
  await page.goto(`${server.resolvedUrls.local[0]}@vite/client`);
  const names = await page.evaluate(async () => (await import("/src/sound/offline.ts")).NAMES);
  for (const name of only.length ? only : names) {
    const { rate, made, channels, picture } = await page.evaluate(async (n) => {
      const { renderMoment, spectrogram } = await import("/src/sound/offline.ts");
      const it = await renderMoment(n);
      const mono = it.channels[0].map((v, i) => (v + it.channels[1][i]) / 2);
      return { ...it, picture: spectrogram(mono, it.rate) };
    }, name);
    let peak = 0;
    let square = 0;
    const loud = [];
    for (const c of channels)
      for (const v of c) {
        peak = Math.max(peak, Math.abs(v));
        square += v * v;
      }
    for (let s = 0; s < channels[0].length; s += rate) {
      const part = channels[0].slice(s, s + rate);
      loud.push(
        (10 * Math.log10(part.reduce((a, v) => a + v * v, 0) / part.length + 1e-12)).toFixed(0),
      );
    }
    writeFileSync(`${out}/${name}.wav`, wav(channels, rate));
    writeFileSync(`${out}/${name}.png`, Buffer.from(picture.split(",")[1], "base64"));
    failed ||= peak >= 1 || peak < 0.02;
    console.log(
      `${name.padEnd(8)} peak ${peak.toFixed(3)} rms ${Math.sqrt(square / (2 * channels[0].length)).toFixed(3)} made in ${made.toFixed(0)} ms, dB/s ${loud.join(" ")}`,
    );
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
