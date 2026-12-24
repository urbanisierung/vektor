import type { Targets } from "../api";

/**
 * For passes that test the depth and leave it as it is. Not `depthReadOnly`: Safari 26 may take that for an order to
 * clear (WebKit bug 315092).
 */
export const KEEP_DEPTH = { depthLoadOp: "load", depthStoreOp: "store" } as const;

/** For passes that also sample it, as `targets.sampledDepth`. */
export function testedDepth(targets: Targets): GPURenderPassDepthStencilAttachment {
  const view = targets.depth.createView();
  return targets.sampledDepth === targets.depth
    ? { view, depthReadOnly: true }
    : { view, ...KEEP_DEPTH };
}
