/**
 * The canvas that the picture goes to. WebKit can leave its context without textures for good: a busy GPU process
 * answers a resize too late, and from then on every frame is black, with no more than a validation error ("not
 * configured correctly", "device mismatch"). Seen in Deck 9, 2026-12-27. So the first frames are checked, later one in
 * sixty, and a broken canvas is configured again.
 */
const FIRST = 30;
const EVERY = 60;
/** After so many attempts, about ten seconds, somebody has to load the page again. */
const TRIES = 8;
const BROKEN = /GPUCanvasContext|device mismatch/;

export function createSurface(
  canvas: HTMLCanvasElement,
  device: GPUDevice,
  format: GPUTextureFormat,
  /** Nothing helped. */
  gone: (why: string) => void,
  now: () => number = () => performance.now(),
) {
  const found = canvas.getContext("webgpu");
  if (!found) throw new Error("The canvas has no WebGPU context.");
  const context = found;
  const configure = (): void => context.configure({ device, format });
  configure();

  let first = FIRST;
  let frames = 0;
  let checking = false;
  let tries = 0;
  /** Until then errors are those of frames before the last attempt. */
  let deaf = 0;
  let repair = false;
  const broken = (why: string): void => {
    const at = now();
    if (at < deaf || tries > TRIES) return;
    // A repair that held for a while was one.
    if (at > deaf + 5000) tries = 0;
    if (++tries > TRIES) return gone(why);
    deaf = at + Math.min(2000, 500 * 2 ** (tries >> 1));
    first = FIRST;
    repair = true;
    console.warn(`canvas configured again: ${why}`);
  };

  return {
    /** An error that nobody caught; true if it is about the canvas and taken care of here. */
    heard(message: string): boolean {
      const own = BROKEN.test(message);
      if (own) broken(message);
      return own;
    },
    resize(width: number, height: number): void {
      // Setting the same size would make new textures, too.
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      first = FIRST;
    },
    /** This frame's picture; null if the canvas has none. */
    view(): GPUTextureView | null {
      if (repair) {
        repair = false;
        // Another size for a moment: that makes new textures, where configuring alone may keep the old.
        const { width } = canvas;
        if (tries % 2 === 0) {
          canvas.width = width + 1;
          canvas.width = width;
        }
        configure();
      }
      const check = !checking && (first > 0 || ++frames % EVERY === 0);
      if (!check) {
        try {
          return context.getCurrentTexture().createView();
        } catch (error) {
          broken(String(error));
          return null;
        }
      }
      if (first > 0) first--;
      checking = true;
      device.pushErrorScope("validation");
      let made: GPUTextureView | null = null;
      try {
        made = context.getCurrentTexture().createView();
      } catch (error) {
        broken(String(error));
      }
      const done = (error: GPUError | null): void => {
        checking = false;
        if (error) broken(error.message);
      };
      device.popErrorScope().then(done, () => done(null));
      return made;
    },
  };
}
