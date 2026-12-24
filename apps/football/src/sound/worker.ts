/** Makes the bank beside the game, so that no frame waits for it. */
import { bank } from "./bank";

for (const made of bank()) {
  // A worker's `postMessage` has no origin to name.
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  self.postMessage(made, { transfer: made.stems.map((s) => s.buffer) });
}
