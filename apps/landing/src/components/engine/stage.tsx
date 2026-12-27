import { Alert, Button, Slider, Spinner, useSignals, useSignalState } from "@cascivo/react";
import { useRef } from "react";
import { clock, lightAt } from "../../lib/engine";
import { type Blocker, findBlocker } from "../../lib/game";
import { goLive, type Live } from "./live";

const BLOCKED: Record<Exclude<Blocker, null>, string> = {
  browser: "This browser has no WebGPU. Try a current Chrome or Edge, or Safari 26 or later.",
  adapter:
    "Your browser offers no graphics card. Turn on hardware acceleration in its settings and reload the page.",
  insecure: "Browsers allow WebGPU only on https:// addresses.",
};

type State = "still" | "starting" | "live";

/** The clock under the picture. It moves the sun of the scene, and the page goes along. */
export function Stage({ hour: first }: { hour: number }) {
  useSignals();
  const [hour, setHour] = useSignalState(first);
  const [state, setState] = useSignalState<State>("still");
  const [trouble, setTrouble] = useSignalState("");
  const live = useRef<Live | null>(null);
  const wanted = useRef(first);

  const move = (to: number): void => {
    wanted.current = to;
    setHour(to);
    live.current?.setHour(to);
    const light = lightAt(to);
    Object.assign(document.documentElement.dataset, {
      light,
      theme: light === "noon" ? "light" : "dark",
    });
  };

  const fail = (text: string): void => {
    live.current = null;
    delete document.documentElement.dataset.live;
    setState("still");
    setTrouble(text);
  };

  const run = async (): Promise<void> => {
    setTrouble("");
    setState("starting");
    const blocker = await findBlocker(navigator.gpu, isSecureContext);
    if (blocker) return fail(BLOCKED[blocker]);
    // A canvas keeps its device, so each start gets a new one.
    const old = document.querySelector<HTMLCanvasElement>("#scene")!;
    const canvas = old.cloneNode() as HTMLCanvasElement;
    old.replaceWith(canvas);
    try {
      live.current = await goLive(canvas, wanted.current, () =>
        fail("The browser took the graphics card away. Start the scene again."),
      );
      live.current.setHour(wanted.current);
      document.documentElement.dataset.live = "";
      setState("live");
    } catch (e) {
      console.error(e);
      fail("The scene did not start. The browser's console says why.");
    }
  };

  return (
    <div className="stage-controls">
      <div className="hour">
        <Slider
          ariaLabel="Hour of the day"
          aria-valuetext={clock(hour.value)}
          min={7}
          max={22}
          step={0.1}
          value={hour.value}
          onChange={(e) => move(Number(e.currentTarget.value))}
        />
        <output>{clock(hour.value)}</output>
      </div>
      {state.value === "live" ? (
        <p className="stage-note">
          Running on your graphics card. Drag the picture to look around.
        </p>
      ) : (
        <Button size="lg" disabled={state.value === "starting"} onClick={() => void run()}>
          {state.value === "starting" ? (
            <>
              <Spinner size="sm" /> Starting
            </>
          ) : (
            "Run it live"
          )}
        </Button>
      )}
      {trouble.value && <Alert variant="warning">{trouble.value}</Alert>}
    </div>
  );
}
