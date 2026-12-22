/** Online play: moves packets between the sim and the server, as in docs/plan/net.md. */
import { connect } from "@vektor/engine";
import { Match, Rejected, type Sim } from "@vektor/sim-wasm";
import { ui } from "./game/ui";

const OUTDATED = "New version available. Reload the page.";
const FULL = "Server full. Driving offline until a place is free.";
const LOST = "Connection lost. Reconnecting.";

export function createOnline(sim: Sim, url: string, open: typeof connect = connect) {
  let net: ReturnType<typeof connect> | undefined;
  /** What the sim was last told. */
  let name: string | undefined;
  let wasOnline = false;
  let outdated = false;
  let notice = "";
  return {
    /** For the HUD; "" for none. */
    get notice(): string {
      return notice;
    },
    /**
     * A server is waiting for us. The sim must tick, even behind a menu: its ticks time the retries
     * of a lost Hello or Ping.
     */
    get joining(): boolean {
      return net?.state === "open" && !sim.match[Match.online] && !sim.rejected;
    },
    /** Call once per frame, after its ticks. */
    pump(): void {
      if (outdated) return;
      if (!ui.playing) {
        net?.close();
        net = undefined;
        wasOnline = false;
        notice = "";
        return;
      }
      net ??= open(url, (p) => sim.receive(p), { onClose: () => sim.disconnect() });
      const { rejected } = sim;
      if (rejected === Rejected.version) {
        outdated = true;
        notice = OUTDATED;
        net.close();
        return;
      }
      if (ui.name !== name) sim.setName((name = ui.name));
      if (net.state === "open") for (let p; (p = sim.transmit());) net.send(p);
      const online = sim.match[Match.online] !== 0;
      wasOnline ||= online;
      notice = rejected === Rejected.full ? FULL : wasOnline && !online ? LOST : "";
    },
  };
}
