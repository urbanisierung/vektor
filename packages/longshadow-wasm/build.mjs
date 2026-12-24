import { readFileSync, writeFileSync } from "node:fs";
import { buildWasm } from "@vektor/shell/build-wasm";

buildWasm("longshadow");

// The names of the functions are a fifth of the module: only a profiler reads them.
const file = new URL("dist/sim.wasm", import.meta.url);
const bytes = readFileSync(file);
const module = new WebAssembly.Module(bytes);
const names = WebAssembly.Module.customSections(module, "name");
writeFileSync(file, names.length ? withoutCustomSections(bytes) : bytes);

/** A module is an 8 byte header and sections: an id, a LEB128 length, so many bytes. 0 is custom. */
function withoutCustomSections(wasm) {
  const kept = [wasm.subarray(0, 8)];
  for (let at = 8; at < wasm.length;) {
    let end = at + 1;
    let length = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = wasm[end++];
      length += (byte & 0x7f) * 2 ** shift;
      if (byte < 128) break;
    }
    end += length;
    if (wasm[at] !== 0) kept.push(wasm.subarray(at, end));
    at = end;
  }
  return Buffer.concat(kept);
}
