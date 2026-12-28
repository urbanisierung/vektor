/**
 * CPU side of a transforms buffer (0) and its previous-frame twin (1). Uploading once per frame keeps
 * "previous" equal to what was last drawn, however often write() is called.
 */
export function createHistory(floats: number) {
  const current = new Float32Array(floats);
  const previous = new Float32Array(floats); // between flushes: what was last drawn
  let written = false;
  let writes = 0;
  let drawn = false;
  let behind = false; // the GPU's previous still differs from current
  return {
    current: current as Readonly<Float32Array>,
    write(matrices: Float32Array): void {
      current.set(matrices);
      written = true;
      writes++;
    },
    /** Written at most once: textures and puddles may be anchored to where it stands. */
    isStatic: (): boolean => writes <= 1,
    writes: (): number => writes,
    flush(upload: (which: 0 | 1, data: Float32Array<ArrayBuffer>) => void): void {
      if (written) {
        if (!drawn) previous.set(current);
        upload(0, current);
        upload(1, previous);
        previous.set(current);
        behind = drawn;
        drawn = true;
        written = false;
      } else if (behind) {
        upload(1, previous);
        behind = false;
      }
    },
  };
}
