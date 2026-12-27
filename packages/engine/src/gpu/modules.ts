/**
 * WebKit keeps about a megabyte for a shader module as long as the page can reach it, although nobody needs one once
 * its pipelines are made. An iPhone ends a page's graphics at about 300 MB, so there a module lives for one task
 * only: what the engine keeps is a note of its code, and a pipeline made later translates it again.
 */
type Program = { module: GPUShaderModule };

export function forgetModules(device: GPUDevice): void {
  const create = device.createShaderModule.bind(device);
  const notes = new WeakMap<object, GPUShaderModuleDescriptor>();
  let fresh: Map<object, GPUShaderModule> | undefined;
  const real = (note: GPUShaderModule): GPUShaderModule => {
    const desc = notes.get(note);
    if (!desc) return note;
    if (!fresh) {
      fresh = new Map();
      setTimeout(() => (fresh = undefined));
    }
    let made = fresh.get(note);
    if (!made) fresh.set(note, (made = create(desc)));
    return made;
  };
  const withModule = <T extends Program>(program: T): T => ({
    ...program,
    module: real(program.module),
  });
  device.createShaderModule = (desc) => {
    const note = {
      label: desc.label ?? "",
      getCompilationInfo: () => real(note).getCompilationInfo(),
    } as GPUShaderModule;
    notes.set(note, desc);
    return note;
  };
  const drawn = (desc: GPURenderPipelineDescriptor): GPURenderPipelineDescriptor => ({
    ...desc,
    vertex: withModule(desc.vertex),
    ...(desc.fragment && { fragment: withModule(desc.fragment) }),
  });
  const computed = (desc: GPUComputePipelineDescriptor): GPUComputePipelineDescriptor => ({
    ...desc,
    compute: withModule(desc.compute),
  });
  const render = device.createRenderPipeline.bind(device);
  const renderLater = device.createRenderPipelineAsync.bind(device);
  const compute = device.createComputePipeline.bind(device);
  const computeLater = device.createComputePipelineAsync.bind(device);
  device.createRenderPipeline = (desc) => render(drawn(desc));
  device.createRenderPipelineAsync = (desc) => renderLater(drawn(desc));
  device.createComputePipeline = (desc) => compute(computed(desc));
  device.createComputePipelineAsync = (desc) => computeLater(computed(desc));
}
