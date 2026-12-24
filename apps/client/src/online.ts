/** Online play: moves packets between the sim and the server, as in docs/plan/net.md. */
import { connect } from "@vektor/engine";
import { Match, Rejected, type Sim } from "@vektor/sim-wasm";
import { MODES } from "./game/modes";
import { ui } from "./game/ui";

const OUTDATED = "New version available. Reload the page.";
const FULL = "Server full. Driving offline until a place is free.";
const NO_PLACE = "No place is free. Trying again.";
const LOST = "Connection lost. Reconnecting.";

export function createOnline(sim: Sim, url: string, open: typeof connect = connect) {
  let net: ReturnType<typeof connect> | undefined;
  /** What the sim was last told. */
  let name: string | undefined;
  /** Where `net` leads: the game's rooms of one mode, or a private one. */
  let where = "";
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
      if (net?.state !== "open" || sim.match[Match.online]) return false;
      // The places of a private room are given to people who may still go, so keep asking.
      return ui.party?.code ? sim.rejected !== Rejected.version : !sim.rejected;
    },
    /** Call once per frame, after its ticks. */
    pump(): void {
      if (outdated) return;
      if (!ui.playing && !ui.inRoom) {
        net?.close();
        net = undefined;
        wasOnline = false;
        notice = "";
        return;
      }
      const { party } = ui;
      // In a private room the host chooses the mode; ours is only what the first one starts with.
      const to = party?.code
        ? party.address(url)
        : `${url}${url.includes("?") ? "&" : "?"}mode=${MODES[ui.mode]!.key}`;
      if (net && to !== where) {
        net.close();
        net = undefined;
        wasOnline = false;
        notice = "";
        // The sim still shows the old match until its next view.
        return;
      }
      if (!net) {
        where = to;
        const made = open(to, (p) => (party ?? sim).receive(p), {
          onOpen: () => party?.opened(made),
          onClose() {
            sim.disconnect();
            party?.closed();
          },
        });
        net = made;
      }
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
      notice =
        rejected === Rejected.full
          ? party?.code
            ? NO_PLACE
            : FULL
          : wasOnline && !online
            ? LOST
            : "";
    },
  };
}
