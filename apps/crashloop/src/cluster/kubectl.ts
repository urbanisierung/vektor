/** The real kubectl, loaded in the background. A command given before it is there waits for it. */
import { createKubectl, type Kubectl, unpack } from "@vektor/kubectl";

/** Size of the module unpacked, in sizes of the packed one. Only for the progress. */
const RATIO = 6.4;

export type Progress = (loaded: number, total: number) => void;

/** Loads at the first command or `warm`. After a failure the next command tries again. */
export function lazily(load: () => Promise<Kubectl>): Kubectl & { warm(): void } {
  let loading: Promise<Kubectl> | undefined;
  const get = (): Promise<Kubectl> =>
    (loading ??= load().catch((error: unknown) => {
      loading = undefined;
      throw error;
    }));
  return {
    // Whoever types a command is told, too.
    warm: () => void get().catch((error: unknown) => console.warn("kubectl did not load:", error)),
    async run(args, run) {
      const { signal } = run;
      const aborted = new Promise<null>((done) => {
        if (signal?.aborted) done(null);
        signal?.addEventListener("abort", () => done(null), { once: true });
      });
      const kubectl = await Promise.race([get(), aborted]);
      return kubectl ? kubectl.run(args, run) : 130;
    },
  };
}

/** Bytes to expect from the body. Behind a server that says "content-encoding" they come unpacked. */
function sizeOf({ headers }: Response): number {
  const packed = Number(headers.get("content-length") ?? 0);
  return headers.has("content-encoding") ? packed * RATIO : packed;
}

/**
 * A server may send a .gz file as it is, or as "content-encoding: gzip", which the browser has undone
 * before anybody sees the body (Vite does this). So look at the first bytes.
 */
export async function unpacked(response: Response): Promise<Response> {
  if (!response.ok || !response.body) throw new Error(`kubectl: ${response.status}`);
  const [peek, body] = response.body.tee();
  const reader = peek.getReader();
  const { value } = await reader.read();
  void reader.cancel();
  const packed = value?.[0] === 0x1f && value[1] === 0x8b;
  const whole = new Response(body, { headers: { "content-type": "application/wasm" } });
  return packed ? unpack(whole) : whole;
}

/** Reports what has arrived of `response`, at most a hundred times. */
export function counted(response: Response, progress: Progress): Response {
  const total = sizeOf(response);
  let loaded = 0;
  let told = 0;
  const count = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, out) {
      loaded += chunk.length;
      // Not the last step: unpacked and compiled comes after it.
      if (loaded - told >= total / 100 && loaded < total) progress((told = loaded), total);
      out.enqueue(chunk);
    },
  });
  return new Response(response.body?.pipeThrough(count), {
    status: response.status,
    headers: response.headers,
  });
}

export async function loadKubectl(url: string, progress: Progress): Promise<Kubectl> {
  const response = await fetch(url);
  const kubectl = await createKubectl(await unpacked(counted(response, progress)));
  progress(1, 1);
  return kubectl;
}
