// Opens the games in the real Safari of a Mac, or in an iPhone's simulator, and prints what WebKit says against
// them: shaders and pipelines it refuses, errors, whether a picture appears. Runs in .github/workflows/safari.yml.
//   node packages/shell/safari.mjs <mac|webkit|iphone> <folder or address of the built site> <out folder> [game,game]
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const [where = "mac", site = "https://vektor-deck9.pages.dev", out = "out", only] =
  process.argv.slice(2);
const GAMES = {
  deck9: "/play/",
  tag: "/tag/play/",
  heist: "/heist/play/",
  crashloop: "/crashloop/play/",
  longshadow: "/longshadow/play/",
  formula: "/formula/play/",
  "formula-test": "/formula/play/?bench",
  hudson: "/hudson/play/",
  gallery: "/gallery/play/",
  football: "/football/play/",
  wayleave: "/wayleave/play/",
  greenwave: "/greenwave/play/",
  rugrailway: "/rugrailway/play/",
  happypath: "/happypath/play/",
  keeplight: "/keeplight/play/",
  kettlerun: "/kettlerun/play/",
  plumb: "/plumb/play/",
  secondhand: "/secondhand/play/",
  tidewright: "/tidewright/play/",
  knell: "/knell/play/",
  fairshare: "/fairshare/play/",
  tubthumpers: "/tubthumpers/play/",
  slowacre: "/slowacre/play/",
  hueandcry: "/hueandcry/play/",
  thaw: "/thaw/play/",
  nightcap: "/nightcap/play/",
  lostproperty: "/lostproperty/play/",
  shortcut: "/shortcut/play/",
};
/** `PART=2/3`: every third game, beginning with the second, so that several Macs can share the work. */
const [turn, turns] = (process.env.PART ?? "1/1").split("/").map(Number);
/** Pretends that fingers play, so that the games choose what a phone gets. */
const fingers = process.env.PHONE !== "0";
/** The simpler graphics that a phone gets after it took them away. */
const less = process.env.LESS === "1";
const SECONDS = Number(process.env.SECONDS_EACH ?? 60);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
Object.assign(TYPES, {
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".json": "application/json",
});

/** Runs in the page before everything else, so everything it needs is inside. */
// oxlint-disable unicorn/consistent-function-scoping
function probe() {
  const VIEW = /opaque|prepass|glass/;
  // Of generated Metal only the compiler's words count.
  const short = (text) => {
    const wrong = text.split("\n").filter((line, i) => i === 0 || /error:/.test(line));
    return (wrong.length > 1 ? wrong.slice(0, 6).join("\n    ") : text).slice(0, 1500);
  };
  const say = (kind, text) =>
    fetch("/__say", { method: "POST", body: `${kind}: ${short(String(text))}` }).catch(() => {});
  const ask = globalThis.matchMedia.bind(globalThis);
  globalThis.matchMedia = (q) =>
    FINGERS && /pointer: coarse/.test(q)
      ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} }
      : ask(q);
  addEventListener(
    "error",
    (e) => say("page error", e.error?.stack ?? e.message ?? e.target?.src),
    true,
  );
  addEventListener("unhandledrejection", (e) => say("rejection", e.reason?.stack ?? e.reason));
  for (const level of ["error", "warn"]) {
    const old = console[level];
    console[level] = (...words) => (say(`console.${level}`, words.join(" ")), old(...words));
  }
  say("agent", navigator.userAgent);
  if (!navigator.gpu) return say("gpu", "navigator.gpu is missing");
  const wrap = (type, name, make) => {
    const old = globalThis[type].prototype[name];
    globalThis[type].prototype[name] = function (...given) {
      return make.call(this, old, given);
    };
  };
  const counts = { modules: 0, pipelines: 0, refused: 0, submits: 0, introduced: 0 };
  wrap("GPUAdapter", "requestDevice", async function (old, given) {
    say("features", [...this.features].join(" "));
    const { limits } = this;
    say(
      "limits",
      Object.keys(Object.getPrototypeOf(limits))
        .map((k) => `${k}=${limits[k]}`)
        .join(" "),
    );
    const device = await old.apply(this, given);
    device.addEventListener("uncapturederror", (e) => say("uncaptured", e.error.message));
    device.lost.then((l) => say("LOST", `${l.reason} ${l.message}`));
    return device;
  });
  wrap("GPUDevice", "createShaderModule", function (old, given) {
    const module = old.apply(this, given);
    counts.modules++;
    module.getCompilationInfo().then(({ messages }) => {
      for (const m of messages.filter(({ type }) => type === "error").slice(0, 4)) {
        const lines = given[0].code.split("\n");
        const near = lines.slice(Math.max(0, m.lineNum - 3), m.lineNum + 1).join("\n    ");
        say(
          "SHADER",
          `${given[0].label ?? "?"} ${m.lineNum}:${m.linePos} ${m.message}\n    ${near}`,
        );
      }
    });
    return module;
  });
  for (const name of [
    "createRenderPipeline",
    "createComputePipeline",
    "createBindGroupLayout",
    "createPipelineLayout",
    "createBindGroup",
    "createTexture",
    "createBuffer",
  ])
    wrap("GPUDevice", name, function (old, given) {
      if (name.endsWith("Pipeline")) counts.pipelines++;
      this.pushErrorScope("validation");
      const made = old.apply(this, given);
      this.popErrorScope().then((e) => {
        if (!e) return;
        counts.refused++;
        say(
          `REFUSED ${name}`,
          `${given[0].label ?? "?"} ${given[0].vertex?.entryPoint ?? ""} ${given[0].fragment?.entryPoint ?? given[0].compute?.entryPoint ?? ""} ${e.message}`,
        );
      });
      return made;
    });
  wrap("GPUQueue", "submit", function (old, given) {
    counts.submits++;
    old.apply(this, given);
    if (!fresh) return;
    fresh = false;
    this.onSubmittedWorkDone().finally(() => (busy = false));
  });
  // The virtual GPU of a rented Mac translates a shader at its first draw, half a second for a large one, and is
  // reset when a frame takes some seconds. So the view gets its pipelines one by one. An iPhone translates them
  // when they are made.
  const known = new WeakSet();
  const passes = new WeakMap();
  const waiting = new WeakSet();
  let busy = false;
  let fresh = false;
  wrap("GPUCommandEncoder", "beginRenderPass", function (old, given) {
    const pass = old.apply(this, given);
    passes.set(pass, VIEW.test(given[0].label ?? ""));
    return pass;
  });
  wrap("GPURenderPassEncoder", "setPipeline", function (old, given) {
    const [pipeline] = given;
    waiting.delete(this);
    if (passes.get(this) && !known.has(pipeline)) {
      if (busy) waiting.add(this);
      else {
        busy = fresh = true;
        known.add(pipeline);
        counts.introduced++;
      }
    }
    return old.apply(this, given);
  });
  for (const name of ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"])
    wrap("GPURenderPassEncoder", name, function (old, given) {
      if (!waiting.has(this)) old.apply(this, given);
    });

  let frames = 0;
  const count = () => (frames++, requestAnimationFrame(count));
  requestAnimationFrame(count);
  /** The picture's mean and largest brightness: 0 is black. */
  const look = () => {
    const view = document.getElementById("view");
    if (!view?.width) return "no canvas";
    const small = document.createElement("canvas");
    [small.width, small.height] = [64, 32];
    const pen = small.getContext("2d", { willReadFrequently: true });
    pen.drawImage(view, 0, 0, 64, 32);
    const { data } = pen.getImageData(0, 0, 64, 32);
    let [sum, most] = [0, 0];
    for (let i = 0; i < data.length; i += 4) {
      const light = (data[i] + data[i + 1] + data[i + 2]) / 3;
      sum += light;
      most = Math.max(most, light);
    }
    const tiles = [4, 12, 20, 28].map((y) =>
      [4, 12, 20, 28, 36, 44, 52, 60]
        .map((x) =>
          Array.from(data.slice((y * 64 + x) * 4, (y * 64 + x) * 4 + 3), (c) =>
            (c >> 4).toString(16),
          ).join(""),
        )
        .join(" "),
    );
    return `${tiles.join(" / ")} mean ${(sum / 2048).toFixed(1)} most ${most.toFixed(0)}`;
  };
  setInterval(() => {
    const fatal = document.getElementById("fatal");
    requestAnimationFrame(() =>
      say(
        "state",
        `${look()} | frames ${frames} ${JSON.stringify(counts)}${fatal && !fatal.hidden ? ` FATAL ${fatal.textContent}` : ""}`,
      ),
    );
  }, 10_000);
}

// oxlint-enable unicorn/consistent-function-scoping

let log = [];
const remote = site.startsWith("http");
const read = async (path) => {
  if (remote) {
    const got = await fetch(site + path);
    return {
      status: got.status,
      type: got.headers.get("content-type"),
      body: Buffer.from(await got.arrayBuffer()),
    };
  }
  let file = join(site, decodeURIComponent(path.split("?")[0]));
  try {
    if (statSync(file).isDirectory()) file = join(file, "index.html");
    return {
      status: 200,
      type: TYPES[extname(file)] ?? "application/octet-stream",
      body: readFileSync(file),
    };
  } catch {
    return { status: 404, type: "text/plain", body: Buffer.from("missing") };
  }
};
const server = createServer(async (request, response) => {
  if (request.url === "/__say") {
    let text = "";
    for await (const part of request) text += part;
    log.push(text);
    return response.end();
  }
  try {
    let { status, type, body } = await read(request.url);
    if (type?.includes("text/html"))
      body = Buffer.from(
        body
          .toString()
          .replace(
            "<head>",
            `<head><script>(${String(probe).replace("FINGERS", String(fingers))})()</script>`,
          ),
      );
    response.writeHead(status, { "content-type": type ?? "application/octet-stream" }).end(body);
  } catch (error) {
    response.writeHead(502).end(String(error));
  }
});
await new Promise((done) => server.listen(8123, "127.0.0.1", done));

async function call(method, path, body) {
  const got = await fetch(`http://127.0.0.1:4444${path}`, {
    method,
    ...(body && { body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
  });
  const { value } = await got.json();
  if (value?.error) throw new Error(`${path}: ${value.error} ${value.message}`);
  return value;
}
const simctl = (...words) => execFileSync("xcrun", ["simctl", ...words], { encoding: "utf8" });

async function mac() {
  const driver = spawn("safaridriver", ["-p", "4444"], { stdio: "inherit" });
  await sleep(3000);
  let id;
  return {
    async open(url) {
      ({ sessionId: id } = await call("POST", "/session", {
        capabilities: { alwaysMatch: { browserName: "safari" } },
      }));
      await call("POST", `/session/${id}/window/rect`, { width: 874, height: 480 });
      await call("POST", `/session/${id}/url`, { url });
    },
    async shut(picture) {
      writeFileSync(picture, Buffer.from(await call("GET", `/session/${id}/screenshot`), "base64"));
      await call("DELETE", `/session/${id}`);
    },
    end: () => driver.kill(),
  };
}

/** Playwright's own build of WebKit, installed beside this repository. */
async function webkit() {
  const { webkit: engine } = createRequire(import.meta.url)(
    process.env.PLAYWRIGHT ? resolve(process.env.PLAYWRIGHT) : "playwright",
  );
  let browser;
  let page;
  return {
    // A browser for each game: its memory is then that game's alone.
    async open(url) {
      browser = await engine.launch({ headless: process.env.HEADED !== "1" });
      page = await browser.newPage({
        viewport: { width: 874, height: 402 },
        deviceScaleFactor: fingers ? 3 : 1,
      });
      await page.goto(url);
    },
    async shut(picture) {
      try {
        await page.screenshot({ path: picture });
      } finally {
        await browser.close();
      }
    },
    end() {},
  };
}

function iphone() {
  const { devices } = JSON.parse(simctl("list", "devices", "available", "-j"));
  const phones = Object.entries(devices)
    .filter(([runtime]) => runtime.includes("iOS"))
    .toSorted(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
    .flatMap(([runtime, all]) => all.map((d) => ({ ...d, runtime })))
    .filter((d) => /iPhone \d+ Pro$/.test(d.name));
  const phone = phones.at(-1);
  console.log(phone.runtime, phone.name);
  simctl("boot", phone.udid);
  execFileSync("xcrun", ["simctl", "bootstatus", phone.udid, "-b"], { stdio: "inherit" });
  return {
    async open(url) {
      simctl("openurl", phone.udid, url);
    },
    async shut(picture) {
      simctl("io", phone.udid, "screenshot", picture);
      simctl("terminate", phone.udid, "com.apple.mobilesafari");
    },
    end: () => simctl("shutdown", phone.udid),
  };
}

/** What the processes of WebKit take now and took at most, in MB. An iPhone ends the one for graphics at about 300. */
function footprint() {
  const processes = execFileSync("ps", ["-axo", "pid=,comm="], { encoding: "utf8" }).split("\n");
  const of = (name) => {
    let [now, peak] = [0, 0];
    for (const line of processes.filter((l) => l.includes(name))) {
      let text = "";
      try {
        const words = ["footprint", line.trim().split(" ")[0]];
        text = execFileSync("sudo", words, {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        });
      } catch {
        continue; // it has just ended
      }
      const word = (what) => {
        const [, value = 0, unit] = text.match(new RegExp(`${what}: ([\\d.]+) (\\w+)`)) ?? [];
        return Number(value) * ({ KB: 1 / 1024, GB: 1024 }[unit] ?? 1);
      };
      now = Math.max(now, word("phys_footprint"));
      peak = Math.max(peak, word("phys_footprint_peak"));
    }
    return `${now.toFixed(0)}/${peak.toFixed(0)}`;
  };
  return `MEMORY graphics ${of("WebKit.GPU")} page ${of("WebKit.WebContent")}`;
}

/** What the process for graphics holds, by kind, the largest first. */
function kinds() {
  const pid = execFileSync("ps", ["-axo", "pid=,comm="], { encoding: "utf8" })
    .split("\n")
    .find((l) => l.includes("WebKit.GPU"))
    ?.trim()
    .split(" ")[0];
  if (!pid) return "";
  const text = execFileSync("sudo", ["footprint", pid], { encoding: "utf8" });
  const from = text.indexOf("Dirty");
  return text
    .slice(from)
    .split("\n")
    .slice(0, 14)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .join("\n    ");
}

mkdirSync(out, { recursive: true });
const browser = await { mac, webkit, iphone }[where]();
let bad = 0;
for (const [i, [game, path]] of Object.entries(GAMES).entries()) {
  if (i % turns !== turn - 1) continue;
  if (only && !only.split(",").includes(game)) continue;
  log = [];
  console.log(`\n===== ${game}`);
  try {
    await browser.open(
      `http://127.0.0.1:8123${path}${less ? (path.includes("?") ? "&less" : "?less") : ""}`,
    );
    for (let waited = 0; waited < SECONDS; waited += 5) {
      await sleep(5000);
      if (process.platform === "darwin") console.log(`${waited + 5} s ${footprint()}`);
    }
    if (process.platform === "darwin") console.log(`MEMORY by kind: ${kinds()}`);
    await browser.shut(join(out, `${where}-${game}.png`));
  } catch (error) {
    log.push(`driver: ${error}`);
  }
  const seen = new Map();
  for (const line of log.filter((l) => !l.startsWith("state")))
    seen.set(line, (seen.get(line) ?? 0) + 1);
  for (const [line, times] of [...seen].slice(0, 60))
    console.log(times > 1 ? `${line} (${times} times)` : line);
  for (const state of log.filter((l) => l.startsWith("state")).slice(-2)) console.log(state);
  const wrong = log.some((l) =>
    /^(SHADER|REFUSED|LOST|uncaptured|page error|rejection|driver|gpu)|FATAL/.test(l),
  );
  const last = log.findLast((l) => l.startsWith("state"));
  if (wrong || !last || / most [0-9] /.test(last)) bad++;
}
browser.end();
server.close();
console.log(`\n${bad} games with something wrong`);
process.exit(bad ? 1 : 0);
