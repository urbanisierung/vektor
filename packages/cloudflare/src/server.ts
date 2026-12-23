/** The part of `ctx.container` that is used here. */
export type GameContainer = Pick<
  Container,
  "running" | "images" | "start" | "inspect" | "destroy" | "getTcpPort" | "setInactivityTimeout"
>;

export const PORT = 8080;
/** How long the server stays up after the last player left. */
export const IDLE_MS = 2 * 60_000;
const POLL_MS = 100;
const START_MS = 30_000;

/** The server refuses more than 8 sessions of one address, and here every session comes from us. */
const ENV = { CLIENT_IP_HEADER: "cf-connecting-ip" };

/** Starts the server if it sleeps or is older than the page, and waits until it answers. */
export async function wake(
  container: GameContainer,
  sleep: (ms: number) => Promise<unknown> = (ms) => scheduler.wait(ms),
): Promise<void> {
  const image = container.images.server;
  if (!image) throw new Error("no image named server in wrangler.jsonc");
  // A deploy replaces the page and this code, but leaves a running container alone.
  if (container.running && (await container.inspect())?.image !== image) await container.destroy();
  // basic: 1/4 vCPU, 1 GiB. Prices: README.md.
  if (!container.running)
    container.start({ image, instance: "basic", env: ENV, enableInternet: false });
  await container.setInactivityTimeout(IDLE_MS);
  for (let waited = 0; waited < START_MS; waited += POLL_MS) {
    try {
      const response = await container.getTcpPort(PORT).fetch("http://server/healthz");
      await response.body?.cancel();
      if (response.ok) return;
    } catch {
      // Not listening yet.
    }
    await sleep(POLL_MS);
  }
  throw new Error("the game server did not start");
}

/** The request as the container's plain HTTP port takes it. The host stays: the server compares it with `Origin`. */
export function inward(request: Request): Request {
  const url = new URL(request.url);
  url.protocol = "http:";
  return new Request(url, request);
}
