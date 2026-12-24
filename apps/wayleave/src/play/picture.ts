/**
 * Pictures of the canvas. A WebGPU canvas holds its picture only until the task ends, so `afterRender`, called from a
 * frame's `update`, runs right after that frame's render.
 */
export const afterRender = (act: () => void): void => queueMicrotask(act);

const [WIDE, HIGH] = [240, 135];

/** A small JPEG of the middle of the canvas, or undefined where none can be had. */
export function thumbnail(source: HTMLCanvasElement): string | undefined {
  try {
    const out = document.createElement("canvas");
    out.width = WIDE;
    out.height = HIGH;
    const k = Math.max(WIDE / source.width, HIGH / source.height);
    const [w, h] = [source.width * k, source.height * k];
    out.getContext("2d")!.drawImage(source, (WIDE - w) / 2, (HIGH - h) / 2, w, h);
    return out.toDataURL("image/jpeg", 0.7);
  } catch {
    return undefined;
  }
}
