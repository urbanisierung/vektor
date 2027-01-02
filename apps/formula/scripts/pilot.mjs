// What runs in the page can use nothing from this module, so its helpers stand inside it.
/* oxlint-disable unicorn/consistent-function-scoping */
import { Car, CAR_STRIDE, Own, OWN_AT, Word } from "../../../packages/formula-wasm/src/index.ts";

// Somebody who drives with keys only, for drive.mjs and play.mjs.
/**
 * `late`: seconds until the hands do what the eyes saw. `tap`: seconds that a key is held at least. `line`: share of the
 * ideal line they find. `nerve`: speed in bends as a share of the ideal one. `early`: share of the way to a bend that they brake on.
 * `loose`: radians beside the aim that they let be. `lift`: whether they go off the throttle in a slide.
 */
const PEOPLE = {
  beginner: { late: 0.3, tap: 0.1, line: 0.35, nerve: 0.78, early: 0.7, loose: 0.035, lift: 0 },
  casual: { late: 0.22, tap: 0.07, line: 0.7, nerve: 0.88, early: 0.8, loose: 0.022, lift: 1 },
  quick: { late: 0.16, tap: 0.05, line: 0.95, nerve: 0.96, early: 0.9, loose: 0.014, lift: 1 },
};

/** For a page that is never drawn; before `prepare`. Building the shaders alone takes half a minute in software. */
export function undrawn() {
  for (const name of ["createRenderPipeline", "createComputePipeline"]) {
    const none = { getBindGroupLayout: () => ({}) };
    GPUDevice.prototype[name] = () => none;
    GPUDevice.prototype[`${name}Async`] = async () => none;
  }
  GPUDevice.prototype.createBindGroup = () => ({});
  GPUQueue.prototype.writeBuffer = GPUQueue.prototype.writeTexture = () => {};
  // Nor does the GPU's process hear of the passes: it would fall behind by minutes.
  const nothing = () => {};
  // A new one each time: the engine puts a prototype on every pass, on the same one they would pile up.
  const pass = () => new Proxy({}, { get: () => nothing });
  const encoder = GPUCommandEncoder.prototype;
  encoder.beginRenderPass = encoder.beginComputePass = pass;
  for (const name of Object.keys(encoder)) if (/^(copy|clear)/.test(name)) encoder[name] = nothing;
  const { submit } = GPUQueue.prototype;
  GPUQueue.prototype.submit = function () {
    submit.call(this, []);
  };
  GPUQueue.prototype.copyExternalImageToTexture = () => {};
  // Never busy: the game leaves frames out while the GPU is, and a fast clock would run ahead of it.
  GPUQueue.prototype.onSubmittedWorkDone = async () => {};
  const { getCurrentTexture } = GPUCanvasContext.prototype;
  const kept = new WeakMap();
  GPUCanvasContext.prototype.getCurrentTexture = function () {
    if (!kept.has(this)) kept.set(this, getCurrentTexture.call(this));
    return kept.get(this);
  };
}

/**
 * Runs in the page before its scripts: no draws but while `window.drawing`, and up to a few frames after the first
 * draw (surfaces and sky are painted then); a clock that goes a thirtieth per frame, that stands while
 * `window.halted`, see `frames`; `dry` never draws; and the sim's exports as `window.sim`.
 */
export function prepare(dry = false) {
  // The pilot's thumbs are not the browser's own, see `pilot`.
  const capture = Element.prototype.setPointerCapture;
  Element.prototype.setPointerCapture = function (id) {
    if (id < 1000) capture.call(this, id);
  };
  window.drawing = false;
  window.halted = false;
  let loading = !dry;
  let first = true;
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ])
    for (const name of methods) {
      const real = type.prototype[name];
      type.prototype[name] = function (...args) {
        if (first && name.startsWith("draw")) {
          first = false;
          let left = 3;
          // The first draws come while the pipelines are made; the scene is painted once the bar is gone.
          const made = () => document.querySelector("#start")?.hidden ?? true;
          const settle = () =>
            !made() || left-- > 0 ? requestAnimationFrame(settle) : (loading = false);
          settle();
        }
        if (window.drawing || loading) real.apply(this, args);
      };
    }
  // Passes without draws still clear and store whole pictures, seconds of work.
  const { submit } = GPUQueue.prototype;
  GPUQueue.prototype.submit = function (buffers) {
    // An empty one lets go of what `writeBuffer` holds.
    submit.call(this, window.drawing || loading ? buffers : []);
  };
  // Nor is the GPU busy then, see `undrawn`.
  const { onSubmittedWorkDone } = GPUQueue.prototype;
  GPUQueue.prototype.onSubmittedWorkDone = function () {
    return window.drawing || loading ? onSubmittedWorkDone.call(this) : Promise.resolve();
  };
  // Nor are pictures copied, or shown.
  const { copyExternalImageToTexture } = GPUQueue.prototype;
  GPUQueue.prototype.copyExternalImageToTexture = function (...args) {
    if (window.drawing || loading) copyExternalImageToTexture.apply(this, args);
  };
  const { getCurrentTexture } = GPUCanvasContext.prototype;
  const kept = new WeakMap();
  GPUCanvasContext.prototype.getCurrentTexture = function () {
    if (window.drawing || loading || !kept.has(this)) kept.set(this, getCurrentTexture.call(this));
    return kept.get(this);
  };
  let clock = performance.now();
  const { port1, port2 } = new MessageChannel();
  const waiting = [];
  let allowed = 0;
  let after = null;
  port1.addEventListener("message", () => {
    if (window.halted && allowed <= 0) {
      after?.();
      after = null;
      return;
    }
    allowed--;
    clock += 1000 / 30;
    for (const then of waiting.splice(0)) then(clock);
  });
  port1.start();
  window.requestAnimationFrame = (then) => {
    if (waiting.push(then) === 1) port2.postMessage(0);
    return 1;
  };
  /** Lets so many frames run, then halts. */
  window.frames = (n) =>
    new Promise((done) => {
      after = done;
      allowed = n;
      window.halted = true;
      port2.postMessage(0);
    });
  window.go = () => {
    window.halted = false;
    port2.postMessage(0);
  };
  performance.now = () => clock;
  const stream = WebAssembly.instantiateStreaming;
  WebAssembly.instantiateStreaming = async (...args) => {
    const made = await stream(...args);
    if (made.instance.exports.command) window.sim = made.instance.exports;
    return made;
  };
}

/** What `pilot` is given: who drives, how far, and where the numbers are. */
export const ordersFor = (name, more) => ({
  who: PEOPLE[name],
  laps: 1,
  seconds: 300,
  stride: CAR_STRIDE,
  car: Car,
  own: Own,
  word: Word,
  ownAt: OWN_AT,
  ...more,
});

/** Drives until `laps` are done, or the flag, or `seconds`; then presses `key` in the same frame, if there is one. Everything it knows a person sees: the road ahead, the speed, how the car stands. */
/** With `thumbs` on the screen's controls instead of on keys; `key` is then the button to tap, a selector. */
export function pilot({
  thumbs,
  who,
  laps,
  seconds,
  key: press,
  stride,
  car: C,
  own: O,
  word: W,
  ownAt,
  track = 0,
}) {
  const x = globalThis.sim;
  const { buffer } = x.memory;
  const f = new Float32Array(buffer, x.floats(), ownAt + 31);
  const w = new Uint32Array(buffer, x.words(), 74);
  const desk = new Float32Array(buffer, x.desk(), 4096 * 8);
  if (globalThis.document)
    track = Number(new URLSearchParams(globalThis.location.search).get("track") ?? 0);
  const ROAD = x.track_length(track);
  /** Once every 5 m: the ideal line's d and speed. */
  const N = Math.floor(ROAD / 5);
  for (let i = 0; i < N; i++) desk[i * 2] = i * 5;
  x.ideal(track, N);
  const ideal = desk.slice(0, N * 2);
  const at = (s) => (((Math.round(s / 5) % N) + N) % N) * 2;
  /** Seconds between two looks: a page shows 30 pictures a second here, see `prepare`. */
  const dt = globalThis.document ? 1 / 30 : 1 / 60;
  const down = new Map();
  let now = 0;
  const key = (code, on) => {
    const held = down.get(code);
    if (on === (held !== undefined)) return;
    if (!on && now - held < who.tap) return;
    if (on) down.set(code, now);
    else down.delete(code);
    dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code }));
  };
  /** Fingers from 1000 on: left thumb on the wheel, right one on the brake, a tap. */
  const boxes = new Map();
  const finger = (type, pointerId, target, clientX = 0) => {
    // Asked once: every time would lay out the page anew.
    if (!boxes.has(target)) boxes.set(target, target.getBoundingClientRect());
    const { left, width, top, height } = boxes.get(target);
    target.dispatchEvent(
      new PointerEvent(type, {
        pointerId,
        pointerType: "touch",
        bubbles: true,
        clientX: clientX || left + width / 2,
        clientY: top + height * 0.6,
      }),
    );
  };
  const wheelZone = thumbs && document.querySelector(".touchpad .steer");
  const brakePad = thumbs && document.querySelector(".touchpad .pedal.brake");
  const middle = wheelZone && wheelZone.getBoundingClientRect().left + 110;
  let braking = false;
  // A thumb goes there in one move, and further for more.
  const gain = thumbs ? 3 : 7;
  if (thumbs) finger("pointerdown", 1000, wheelZone, middle);
  const steerBy = (turn, foot) => {
    finger("pointermove", 1000, wheelZone, middle + Math.sign(turn) * Math.abs(turn) ** 0.667 * 56);
    if (foot < 0 === braking) return;
    braking = foot < 0;
    finger(braking ? "pointerdown" : "pointerup", 1001, brakePad);
  };
  const plans = [];
  const report = { laps: [], wrongs: [], top: 0, shares: { left: 0, right: 0, full: 0, brake: 0 } };
  /** What came by: `Pit` phases, compounds, race control's words, the greatest wear and water. */
  const seen = { pits: [], compounds: [], says: [], wear: 0, wet: 0, delta: false };
  const note = (list, v) => v !== "" && v !== undefined && !list.includes(v) && list.push(v);
  let lap = { off: 0, spins: 0, hits: 0, counts: true };
  let last = f[ownAt + O.last];
  let spun = 0;
  let still = 0;
  let off = false;
  let hitAt = -9;
  let speedBefore = 0;
  let wayBefore = 0;
  return new Promise((done) => {
    const step = () => {
      now += dt;
      const o = w[W.own] * stride;
      const [px, pz] = [f[o], f[o + 2]];
      const [qx, qy, qz, qw] = f.subarray(o + C.rot, o + C.rot + 4);
      const nose = Math.atan2(-2 * (qx * qz + qw * qy), 1 - 2 * (qx * qx + qy * qy));
      const v = Math.hypot(f[o + C.vel], f[o + C.vel + 2]);
      const way = v > 3 ? Math.atan2(f[o + C.vel], -f[o + C.vel + 2]) : nose;
      // It runs in the page, so it has to stand here.
      // oxlint-disable-next-line unicorn/consistent-function-scoping
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      const slide = wrap(way - nose);
      const s = f[o + C.s];
      // Where to: a second ahead, on their idea of the line.
      const ahead = Math.max(9, v * 0.62);
      const to = s + ahead;
      desk[0] = to;
      let aim = ideal[at(to)] * who.line;
      // The car in the way: past it on the side with more room, and off the throttle until there is some.
      let room = Infinity;
      let closing = 0;
      for (let i = 0; i < w[W.count]; i++) {
        const c = i * stride;
        const gap = (f[c + C.s] - s + ROAD) % ROAD;
        if (
          c === o ||
          gap > Math.min(room, 6 + v * 0.5) ||
          Math.abs(f[c + C.pos + 1] - f[o + 1]) > 3
        )
          continue;
        const beside = f[c + C.d] - f[o + C.d];
        if (Math.abs(beside) > 2.4) {
          // Beside them: leave it its place.
          if (gap < 7)
            aim = beside > 0 ? Math.min(aim, f[c + C.d] - 2.6) : Math.max(aim, f[c + C.d] + 2.6);
          continue;
        }
        room = gap;
        closing = v - f[c + C.speed];
        aim = f[c + C.d] + (f[c + C.d] > 0 ? -2.8 : 2.8);
      }
      aim = Math.max(-5, Math.min(5, aim));
      desk[1] = aim;
      x.road(track, 1);
      const bearing = Math.atan2(desk[0] - px, -(desk[2] - pz));
      // They know that the car goes on turning until their hands follow.
      const turning = wrap(way - wayBefore) / dt;
      wayBefore = way;
      const aside = wrap(bearing - way) - turning * (who.late + 0.13);
      // The bend with the least room to brake.
      let pedal = 1;
      const nerve = who.nerve * (1 - 0.28 * f[ownAt + O.wet]);
      for (let d = 5; d < 260; d += 5) {
        const there = ideal[at(s + d) + 1] * nerve;
        const slows = 14 + 0.0032 * v * v;
        if (v > there && (v * v - there * there) / (2 * slows) > d * who.early - 4) pedal = -1;
      }
      if (pedal > 0 && v > ideal[at(s) + 1] * nerve * 1.02) pedal = 0;
      if (room - 6 < closing * 1.2) pedal = room - 6 < closing * 0.6 ? -1 : Math.min(pedal, 0);
      if (who.lift && Math.abs(slide) > 0.16) pedal = Math.min(pedal, 0);
      // How far they want the wheel round; the way to there is by tapping.
      const want = Math.abs(aside) < who.loose ? 0 : Math.max(-1, Math.min(1, aside * gain));
      plans.push([want, pedal]);
      const [turn, foot] = plans.length > who.late / dt ? plans.shift() : plans[0];
      const wheel = f[ownAt + O.steer];
      if (thumbs) steerBy(turn, foot);
      else {
        key("ArrowRight", turn > 0.05 && turn > wheel - 0.08);
        key("ArrowLeft", turn < -0.05 && turn < wheel + 0.08);
        key("ArrowUp", foot > 0);
        key("ArrowDown", foot < 0);
      }
      if (down.has("ArrowLeft")) report.shares.left++;
      if (down.has("ArrowRight")) report.shares.right++;
      if (down.has("ArrowUp")) report.shares.full++;
      if (down.has("ArrowDown")) report.shares.brake++;
      report.top = Math.max(report.top, v * 3.6);

      const wrong = (what) =>
        report.wrongs.push(`${what} at ${Math.round(s)} m, ${Math.round(v * 3.6)} km/h`);
      const wide = (w[W.flags] & 1) !== 0;
      if (wide) lap.off += dt;
      if (wide && !off) wrong("off");
      off = wide;
      if (w[W.flags] & 2) lap.counts = false;
      if (Math.abs(slide) > 1 && v > 5 && now > spun) {
        lap.spins++;
        wrong("spin");
        spun = now + 3;
      }
      if (speedBefore - v > (dt > 0.02 ? 5 : 4) && now - hitAt > 1) {
        lap.hits++;
        hitAt = now;
        wrong("hit");
      }
      speedBefore = v;
      still = v < 2 && w[W.phase] !== 0 ? still + dt : 0;
      if (still > 3) {
        still = 0;
        wrong("stuck");
        // Its place is asked anew: the button was not there before.
        const reset = thumbs && document.querySelector("#hud .reset");
        if (thumbs) boxes.delete(reset);
        if (thumbs) for (const type of ["pointerdown", "pointerup"]) finger(type, 1003, reset);
        else dispatchEvent(new KeyboardEvent("keydown", { code: "KeyR" }));
      }
      const status = w[W.status + w[W.own]];
      note(seen.pits, (status >> 10) & 7);
      note(seen.compounds, status & 7);
      seen.wear = Math.max(seen.wear, f[o + C.wear]);
      seen.wet = Math.max(seen.wet, f[ownAt + O.wet]);
      if (globalThis.document) {
        note(seen.says, document.querySelector("[data-message]")?.textContent);
        seen.delta ||= !!document.querySelector(".delta:not(.empty)");
      }

      const time = f[ownAt + O.last];
      if (time !== last) {
        last = time;
        report.laps.push({ time, ...lap });
        lap = { off: 0, spins: 0, hits: 0, counts: true };
      }
      if (report.laps.length >= laps || now > seconds || w[W.phase] === 2) {
        for (const k in report.shares) report.shares[k] /= now / dt;
        report.time = now;
        report.unfinished = lap;
        report.seen = seen;
        report.place = (w[W.cars + w[W.own]] & 31) + 1;
        report.flagged = w[W.phase] === 2;
        for (const code of down.keys()) dispatchEvent(new KeyboardEvent("keyup", { code }));
        if (thumbs) {
          finger("pointerup", 1000, wheelZone);
          if (braking) finger("pointerup", 1001, brakePad);
          const button = press && document.querySelector(press);
          if (button) for (const type of ["pointerdown", "pointerup"]) finger(type, 1002, button);
        } else if (press)
          for (const type of ["keydown", "keyup"])
            dispatchEvent(new KeyboardEvent(type, { code: press }));
        done(report);
        globalThis.halted = true;
      } else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    if (globalThis.halted) globalThis.go();
  });
}
