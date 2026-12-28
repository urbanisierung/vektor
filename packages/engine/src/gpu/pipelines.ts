/**
 * Chrome compiles what `createRenderPipeline` asks for one after the other, and everything drawn waits for it: half a
 * minute for the first visit of a large game. The asynchronous calls compile side by side. So every pipeline is asked
 * for that way, and what the caller gets is a stand-in that passes exchange for the pipeline when they draw.
 */
type Pipeline = GPURenderPipeline | GPUComputePipeline;
type Passes = Pick<GPUCommandEncoder, "beginRenderPass" | "beginComputePass">;

/** Returns what waits until all pipelines asked for are ready. One that is used before is compiled on the spot. */
export function compileAside(device: GPUDevice): () => Promise<void> {
  const ready = new WeakMap<object, Pipeline>();
  const waiting = new Map<object, { job: Promise<void>; make: () => Pipeline }>();

  const aside =
    <D extends GPURenderPipelineDescriptor | GPUComputePipelineDescriptor, P extends Pipeline>(
      now: (desc: D) => P,
      later: (desc: D) => Promise<P>,
    ) =>
    (desc: D): P => {
      // The caller wants to ask it for its layout.
      if (desc.layout === "auto") return now(desc);
      const standIn = { label: desc.label ?? "" } as P;
      const arrived = (pipeline?: P): void => {
        if (!waiting.delete(standIn)) return;
        // A refused one again: that way the device reports it like any other error.
        ready.set(standIn, pipeline ?? now(desc));
      };
      const job = later(desc).then(arrived, () => arrived());
      waiting.set(standIn, { job, make: () => now(desc) });
      return standIn;
    };
  device.createRenderPipeline = aside(
    device.createRenderPipeline.bind(device),
    device.createRenderPipelineAsync.bind(device),
  );
  device.createComputePipeline = aside(
    device.createComputePipeline.bind(device),
    device.createComputePipelineAsync.bind(device),
  );

  const real = <P extends Pipeline>(pipeline: P): P => {
    const early = waiting.get(pipeline);
    if (early) {
      waiting.delete(pipeline);
      ready.set(pipeline, early.make());
    }
    return (ready.get(pipeline) as P | undefined) ?? pipeline;
  };

  // Encoders get another prototype instead of methods of their own: that makes nothing per frame.
  const kinds = new Map<object, object>();
  const as = <T extends object>(made: T, change: (native: T) => Partial<T>): T => {
    const native = Object.getPrototypeOf(made) as T;
    let kind = kinds.get(native);
    if (!kind) kinds.set(native, (kind = Object.assign(Object.create(native), change(native))));
    return Object.setPrototypeOf(made, kind!) as T;
  };
  const drawing = <T extends { setPipeline(pipeline: never): undefined }>(pass: T): T =>
    as(
      pass,
      (native) =>
        ({
          setPipeline(this: T, pipeline: Pipeline): undefined {
            native.setPipeline.call(this, real(pipeline) as never);
          },
        }) as unknown as Partial<T>,
    );
  const passes = (native: Passes): Passes => ({
    beginRenderPass(this: GPUCommandEncoder, desc) {
      return drawing(native.beginRenderPass.call(this, desc));
    },
    beginComputePass(this: GPUCommandEncoder, desc) {
      return drawing(native.beginComputePass.call(this, desc));
    },
  });
  const encoder = device.createCommandEncoder.bind(device);
  device.createCommandEncoder = (desc) => as(encoder(desc), passes);
  const bundle = device.createRenderBundleEncoder.bind(device);
  device.createRenderBundleEncoder = (desc) => drawing(bundle(desc));

  const lost = device.lost.then(() => true);
  return async () => {
    while (waiting.size > 0) {
      const all = Promise.all(Array.from(waiting.values(), ({ job }) => job)).then(() => false);
      if (await Promise.race([lost, all])) return;
    }
  };
}
