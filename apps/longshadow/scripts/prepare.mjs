// The virtual clock of `play.mjs` and `fingers.mjs`. It is sent into the page, so it uses nothing from outside itself.

/**
 * Runs before the page. Draws and dispatches do nothing unless a picture is taken. Let through: what is dispatched before
 * the first draw, which paints the surfaces (if `paint`); the first frames, whole; and later the passes whose results are
 * kept, such as the bake of the sky, which the engine does not do again. The clock is the real one until `take`.
 */
export function prepare(paint) {
  let loading = true;
  /** Frames with draws that are still drawn whole. */
  let warm = 4;
  let drew = false;
  let kept = false;
  const KEPT = /bake|mips|probe|land shade|bounce capture|impostor (shots|reduce)/;
  let taken = false;
  let queue = [];
  let now = 0;
  const realNow = performance.now.bind(performance);
  const realFrame = window.requestAnimationFrame.bind(window);
  const submit = GPUQueue.prototype.submit;
  const run = (time) => {
    const callbacks = queue;
    queue = [];
    for (const f of callbacks) f(time);
  };
  const play = (window.play = {
    exports: null,
    device: null,
    drawing: false,
    input: null,
    /** What the page last gave the sim as its controls. */
    sent: null,
    steps: 0,
    frames: 0,
    take() {
      if (taken) return;
      now = realNow();
      taken = true;
    },
    frame(ms) {
      now += ms;
      play.frames++;
      run(now);
    },
    painted: () => new Promise((done) => realFrame(() => realFrame(done))),
    /** Lets workers and the GPU keep up. */
    async flush() {
      submit.call(play.device.queue, []);
      await play.device.queue.onSubmittedWorkDone();
      await new Promise((done) => {
        const channel = new MessageChannel();
        channel.port1.addEventListener("message", done);
        channel.port1.start();
        channel.port2.postMessage(0);
      });
    },
  });
  performance.now = () => (taken ? now : realNow());
  window.requestAnimationFrame = (f) => {
    if (queue.push(f) === 1 && !taken) realFrame((time) => taken || run(time));
    return 1;
  };

  for (const name of ["beginRenderPass", "beginComputePass"]) {
    const real = GPUCommandEncoder.prototype[name];
    GPUCommandEncoder.prototype[name] = function (descriptor) {
      const pass = real.call(this, descriptor);
      pass.kept = paint && KEPT.test(descriptor?.label ?? "");
      return pass;
    };
  }
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ]) {
    for (const name of methods) {
      const real = type.prototype[name];
      const draws = name.startsWith("draw");
      type.prototype[name] = function (...args) {
        drew ||= draws;
        // Before the first draw: the painting.
        if (!play.drawing && !this.kept && !(loading && (drew || paint))) return;
        kept ||= this.kept;
        real.apply(this, args);
      };
    }
  }
  // A buffer that has grown takes its content along.
  const copy = GPUCommandEncoder.prototype.copyBufferToBuffer;
  GPUCommandEncoder.prototype.copyBufferToBuffer = function (...args) {
    kept ||= (args[4] ?? args[2] ?? Infinity) > 65536;
    copy.apply(this, args);
  };
  // Passes that draw nothing still clear their targets, which costs much in software.
  GPUQueue.prototype.submit = function (buffers) {
    if (!taken || play.drawing || loading || kept) submit.call(this, buffers);
    kept = false;
    if (drew && loading && --warm === 0) loading = false;
  };
  const requestDevice = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (...args) {
    return (play.device = await requestDevice.apply(this, args));
  };

  // A lock that is lost pauses the game: there is none to lose. An iPhone has none at all.
  if (Element.prototype.requestPointerLock) {
    Element.prototype.requestPointerLock = () => Promise.resolve();
    Document.prototype.exitPointerLock = () => {};
  }

  for (const name of ["instantiate", "instantiateStreaming"]) {
    const real = WebAssembly[name];
    WebAssembly[name] = async (...args) => {
      const { module, instance } = await real(...args);
      const exports = { ...instance.exports };
      const { set_input, step } = exports;
      exports.set_input = (a, b) => {
        play.sent = [a, b];
        if (play.input) set_input(play.input[0], play.input[1]);
        else set_input(a, b);
      };
      exports.step = () => {
        play.steps++;
        step();
      };
      play.exports = exports;
      return { module, instance: { exports } };
    };
  }
}
