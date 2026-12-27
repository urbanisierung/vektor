// Lets the first frames go to the GPU part by part. For the test only.
import { readFileSync, writeFileSync } from "node:fs";
const file = "packages/engine/src/renderer/engine.ts";
let text = readFileSync(file, "utf8");
const swap = (from, to) => {
  if (!text.includes(from)) throw new Error(from);
  text = text.replace(from, to);
};
swap(
  "const encoder = device.createCommandEncoder();\n      frame",
  "let encoder = device.createCommandEncoder();\n      frame",
);
swap(
  "for (const f of features) f.passes[slot]?.(frame);",
  `for (const f of features) {
          const pass = f.passes[slot];
          if (!pass) continue;
          pass(frame);
          if (index > 5) continue;
          device.queue.submit([encoder.finish()]);
          frame.encoder = encoder = device.createCommandEncoder();
        }`,
);
writeFileSync(file, text);
