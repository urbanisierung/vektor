// End to end: two players in a private room of Parkour Tag hear each other. Real browsers, the real server and
// real sound; only Cloudflare is played by a third page, which passes the tracks on.
//   cargo build --release -p server && pnpm --filter @vektor/tag build
//   node packages/shell/voice.mjs out/
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { viewportOf } from "./phone.mjs";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "voice");
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const root = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const PORT = 8141;
const LOOP = 40_000;
const failed = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failed.push(what);
};

/** Runs in the page that plays Cloudflare: the part of its interface that crates/server/src/sfu.rs uses. */
function cloudflare() {
  const sessions = new Map();
  const sounds = [];
  globalThis.wait = (ms) => new Promise((done) => setTimeout(done, ms));
  globalThis.api = async (path, body) => {
    const [id, ...rest] = path.split("/");
    if (id === "new") {
      const sessionId = `session${sessions.size}`;
      sessions.set(sessionId, new RTCPeerConnection());
      return { sessionId };
    }
    const pc = sessions.get(id);
    const step = rest.join("/");
    if (step === "renegotiate") {
      await pc.setRemoteDescription(body.sessionDescription);
      return {};
    }
    if (step === "tracks/close") {
      for (const { mid } of body.tracks)
        pc.getTransceivers()
          .find((t) => t.mid === mid)
          ?.stop();
      return { tracks: body.tracks };
    }
    if (body.sessionDescription) {
      await pc.setRemoteDescription(body.sessionDescription);
      await pc.setLocalDescription();
      // The own addresses are there at once; "complete" can take for ever.
      await globalThis.wait(300);
      const { sdp } = pc.localDescription;
      return { sessionDescription: { type: "answer", sdp }, tracks: body.tracks };
    }
    const made = body.tracks.map((track) => {
      const { receiver } = sessions.get(track.sessionId).getTransceivers()[0];
      // Chromium passes on only what it also plays.
      const sound = new Audio();
      sound.muted = true;
      sound.srcObject = new MediaStream([receiver.track]);
      void sound.play();
      sounds.push(sound);
      return [track, pc.addTransceiver(receiver.track, { direction: "sendonly" })];
    });
    await pc.setLocalDescription();
    await globalThis.wait(300);
    const { sdp } = pc.localDescription;
    return {
      requiresImmediateRenegotiation: true,
      sessionDescription: { type: "offer", sdp },
      tracks: made.map(([track, { mid }]) => ({ ...track, mid })),
    };
  };
}

/** The games draw nothing here, but for what paints the surfaces before the first draw. */
function muteGpu() {
  let loading = true;
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ])
    for (const name of methods) {
      const real = type.prototype[name];
      type.prototype[name] = function (...args) {
        if (name.startsWith("draw")) loading = false;
        if (loading) real.apply(this, args);
      };
    }
}

const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
    // A microphone that beeps, and nobody to ask.
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--disable-features=WebRtcHideLocalIpsWithMdns",
  ],
});
const relay = await browser.newPage();
await relay.goto("about:blank");
await relay.evaluate(cloudflare);
const asked = [];
const api = createServer(async (request, response) => {
  let text = "";
  for await (const part of request) text += part;
  const path = request.url.replace("/apps/test1/sessions/", "");
  asked.push(`${path} ${request.headers.authorization}`);
  const body = text ? JSON.parse(text) : undefined;
  const answer = await relay
    .evaluate(([p, b]) => globalThis.api(p, b), [path, body])
    .catch((error) => ({ errorCode: "fake", errorDescription: String(error) }));
  if (answer.errorCode) failed.push(`${path}: ${answer.errorDescription}`);
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(answer));
});
await new Promise((done) => api.listen(0, "127.0.0.1", done));

const server = spawn(root("target/release/server"), {
  env: {
    PORT: String(PORT),
    STATIC_DIR: root("apps/tag/dist"),
    LOG_LEVEL: "warn",
    VOICE_API: `http://127.0.0.1:${api.address().port}`,
    VOICE_APP_ID: "test1",
    VOICE_APP_SECRET: "test",
  },
  stdio: "inherit",
});
const url = `http://127.0.0.1:${PORT}/`;
const pages = [];
const open = async (address, viewport = { width: 960, height: 640 }) => {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  pages.push(page);
  page.on("pageerror", (e) => failed.push(String(e)));
  await page.addInitScript(muteGpu);
  await page.goto(address);
  await page.locator("#hud .menu").waitFor({ timeout: LOOP });
  return page;
};
const row = (page, name) => page.locator(".party-list li", { hasText: name });
const talks = (page, name, note = "talking") =>
  row(page, name).filter({ hasText: note }).waitFor({ timeout: LOOP });

try {
  for (let i = 0; i < 50; i++) {
    const up = await fetch(`${url}healthz`).then(
      (r) => r.ok,
      () => false,
    );
    if (up) break;
    await new Promise((done) => setTimeout(done, 200));
  }
  const a = await open(`${url}?scale=0.25&tier=low`);
  await a.locator('.where [data-value="2"]').click();
  await a.locator(".party-name").fill("Ada");
  await a.locator(".party-create").click();
  await row(a, "Ada").waitFor({ timeout: LOOP });
  const b = await open(`${a.url()}`, viewportOf("iphone-18-pro", false));
  await b.locator(".party-name").fill("Grace");
  await row(a, "Grace").waitFor({ timeout: LOOP });

  await a.locator(".party-talk").click();
  await talks(b, "Ada");
  check(true, "Grace hears Ada");
  check(
    (await b.locator(".party-talk").innerText()) === "Talk",
    "and hears without a microphone of the own",
  );
  await b.locator(".party-talk").click();
  await talks(a, "Grace");
  check(true, "Ada hears Grace");
  await a.screenshot({ path: join(out, "voice-host.png") });
  await b.screenshot({ path: join(out, "voice-phone.png") });

  await a.locator(".party-talk").click();
  await talks(b, "Ada", "muted");
  await a.locator(".party-talk").click();
  await talks(b, "Ada");
  check(true, "muting stops it, and it comes back");
  await row(b, "Ada").getByRole("button", { name: "Mute Ada" }).click();
  await row(b, "Ada").getByRole("button", { name: "Hear Ada" }).click();
  await talks(b, "Ada");
  check(true, "one player can be muted for oneself");

  await a.locator(".party-start").click();
  await a.locator("#hud .menu").waitFor({ state: "hidden", timeout: LOOP });
  await a.locator(".voice-chip li", { hasText: "Grace" }).waitFor({ timeout: LOOP });
  check(true, "in the match the display says who talks");
  await a.screenshot({ path: join(out, "voice-match.png") });
  await a.keyboard.press("KeyM");
  await a.locator(".voice-chip .muted").waitFor({ timeout: LOOP });
  check(true, "M mutes");
  await a.keyboard.press("Escape");
  await a.locator(".party-stop").click();
  await b.locator(".party-status", { hasText: "starts the match" }).waitFor({ timeout: LOOP });

  asked.length = 0;
  await row(a, "Grace").getByRole("button", { name: "Remove Grace" }).click();
  await b.locator(".party-status", { hasText: "removed" }).waitFor({ timeout: LOOP });
  await new Promise((done) => setTimeout(done, 1500));
  const closed = asked.filter((line) => line.includes("tracks/close")).length;
  check(
    closed === 2,
    `who is removed neither talks nor hears any more (${closed} sessions closed)`,
  );
} catch (error) {
  failed.push(String(error));
  for (const [i, page] of pages.entries())
    await page.screenshot({ path: join(out, `voice-failed-${i}.png`) }).catch(() => undefined);
} finally {
  server.kill();
  api.close();
  await browser.close();
}
if (failed.length > 0) {
  console.error(failed.slice(0, 12).join("\n"));
  process.exit(1);
}
