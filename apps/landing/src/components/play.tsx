import {
  Alert,
  Button,
  Spinner,
  Status,
  useSignalEffect,
  useSignals,
  useSignalState,
} from "@cascivo/react";
import { useRef } from "react";
import {
  type Blocker,
  findBlocker,
  type Game,
  GAMES,
  gameUrl,
  type Mode,
  serverAnswers,
  soloOnly,
} from "../lib/game";
import { homeHint, isHandheld } from "../lib/phone";

/** After this long without a menu, say so instead of only turning the spinner. */
const SLOW = 30_000;

const BLOCKED: Record<Exclude<Blocker, null>, { title: string; text: string }> = {
  browser: {
    title: "This browser can't run",
    text: "The game needs WebGPU. Open this page in a current Chrome or Edge, or in Safari 26 or later.",
  },
  adapter: {
    title: "No graphics card available",
    text: "Your browser has WebGPU but offers no graphics card for it. Turn on hardware acceleration in the browser settings, update your graphics driver, or try another browser.",
  },
  insecure: {
    title: "This page needs HTTPS",
    text: "Browsers only allow WebGPU on secure addresses. Open the https:// version of this page.",
  },
};

/** A game that says for itself how far it is, or what is wrong. */
const OWN_WORDS = "#start:not([hidden]), .ask-player, #lost, #fatal:not([hidden])";

/** What differs between the games while one is starting. */
const TEXT: Record<Game, { loading: string; online?: string }> = {
  deck9: {
    loading: "Switching on the lights",
    online: "An online match starts with two drivers.",
  },
  tag: {
    loading: "Pouring the concrete",
    online: "Computer runners fill the room up to four. Pick Online in the game menu.",
  },
  heist: {
    loading: "Opening the museum",
    online: "Computer players fill the room up to five. Press Play online in the game menu.",
  },
  longshadow: { loading: "Raising the valley" },
  crashloop: {
    loading: "Pulling image",
    online: "",
  },
  formula: { loading: "Warming the tyres" },
  hudson: { loading: "Over the harbour" },
  football: { loading: "Switching on the floodlights" },
  wayleave: { loading: "Surveying the land" },
  greenwave: { loading: "Waiting for green" },
  rugrailway: { loading: "Emptying the toy box" },
  happypath: { loading: "Raising the islands" },
  keeplight: { loading: "Winding the lamp" },
  kettlerun: { loading: "Filling the kettle" },
  plumb: { loading: "Hanging up the islands" },
  secondhand: { loading: "Winding the clock" },
  tidewright: { loading: "Raising the islands" },
  knell: { loading: "Heating the bronze" },
  fairshare: { loading: "Opening the counters" },
  tubthumpers: { loading: "Running the bath" },
  slowacre: { loading: "Waking the tortoise" },
  hueandcry: { loading: "Mixing the colours" },
  thaw: { loading: "The palace is still frozen" },
  nightcap: { loading: "Warming the beds" },
  lostproperty: { loading: "Sorting the shelves" },
  shortcut: { loading: "Starting the mower" },
  gallery: { loading: "Unlocking the doors" },
};

interface Props {
  base: string;
  /** WebSocket address of a game server on another host, or "". */
  server: string;
  game?: Game;
  /** For a page with links to several games: no buttons of its own, only what they need. */
  hub?: boolean;
}

/** The play buttons, what they depend on, and the game itself in a full-window dialog. */
export function Play({ base, server, game = "deck9", hub = false }: Props) {
  useSignals();
  const [active, setActive] = useSignalState<Game>(game);
  const { name } = GAMES[active.value];
  const [blocker, setBlocker] = useSignalState<Blocker>(null);
  const [online, setOnline] = useSignalState<boolean | null>(null);
  const [url, setUrl] = useSignalState("");
  const [ready, setReady] = useSignalState(false);
  /** The game shows its own progress and its own stop. */
  const [seen, setSeen] = useSignalState(false);
  const [stuck, setStuck] = useSignalState(false);
  const [handheld, setHandheld] = useSignalState(false);
  const [hint, setHint] = useSignalState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  const start = (mode: Mode, wanted: Game): void => {
    setActive(wanted);
    setReady(false);
    setSeen(false);
    setStuck(false);
    setUrl(gameUrl(base, mode, location.search, server, wanted));
    dialog.current?.showModal();
  };

  // Runs once: it reads no signal.
  useSignalEffect(() => {
    void findBlocker(navigator.gpu, isSecureContext).then(setBlocker);
    setHandheld(isHandheld(matchMedia));
    setHint(homeHint(navigator, matchMedia));
    if (soloOnly(game)) return;
    const asked = new URLSearchParams(location.search).get("server") ?? server;
    void serverAnswers(asked).then(setOnline);
  });

  // Links marked data-play anywhere on the page open the game (here, except on phones), the one named by data-game or
  // else this page's. Without script they still work.
  useSignalEffect(() => {
    const blocked = blocker.value !== null;
    const onClick = (event: MouseEvent): void => {
      const link = (event.target as Element).closest<HTMLElement>("a[data-play]");
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const mode = link.dataset["play"] as Mode;
      const wanted = (link.dataset["game"] as Game | undefined) ?? game;
      if (blocked) {
        document.getElementById("play")?.focus();
        return;
      }
      // A phone gets the game's own page: an iframe has no full screen on iPhone, and two pages
      // need too much memory.
      if (isHandheld(matchMedia))
        location.assign(gameUrl(base, mode, location.search, server, wanted));
      else start(mode, wanted);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  });

  // The game is up once its menu or its own error message is on screen.
  useSignalEffect(() => {
    if (!url.value || ready.value) return;
    const timer = setInterval(() => {
      const doc = frame.current?.contentDocument;
      if (!seen.value && doc?.querySelector(OWN_WORDS)) setSeen(true);
      // Hudson has no menu at the start: one is in the air once its loading picture has gone.
      const up =
        ".menu .play, .menu .enter:enabled, .ls-menu button, #menu[data-screen] button, #hud .sheet button, body:not(:has(#loading)) .hd-credit, .coach";
      if (!doc?.querySelector(`${up}, #fatal:not([hidden])`)) return;
      setReady(true);
      frame.current?.contentWindow?.focus();
      doc
        .querySelector<HTMLElement>(
          ".menu .play, .menu .enter, .ls-menu button, #menu[data-screen] .hero, #hud .sheet button:enabled",
        )
        ?.focus();
    }, 100);
    const slow = setTimeout(() => setStuck(true), SLOW);
    return () => {
      clearInterval(timer);
      clearTimeout(slow);
    };
  });

  const problem = blocker.value && BLOCKED[blocker.value];
  return (
    <div className="play" id="play" tabIndex={-1}>
      {problem ? (
        <Alert
          variant="warning"
          title={
            blocker.value === "browser"
              ? `${problem.title} ${hub ? "most of these games" : GAMES[game].name}`
              : problem.title
          }
        >
          {problem.text}
        </Alert>
      ) : hub ? null : (
        <>
          <div className="play-actions">
            <Button asChild size="lg">
              <a href={gameUrl(base, "solo", "", "", game)} data-play="solo">
                Play solo
              </a>
            </Button>
            {soloOnly(game) ? null : online.value ? (
              <Button asChild size="lg" variant="secondary">
                <a href={gameUrl(base, "online", "", server, game)} data-play="online">
                  Play online
                </a>
              </Button>
            ) : (
              <Button size="lg" variant="secondary" disabled>
                Play online
              </Button>
            )}
            <Button asChild size="lg" variant="ghost">
              <a href={gameUrl(base, "learn", "", "", game)} data-play="learn">
                Learn to play
              </a>
            </Button>
          </div>
          {soloOnly(game) ? (
            <div className="play-status">
              <Status status="neutral">
                Single player.
                {handheld.value ? "" : " Bring a keyboard."}
              </Status>
            </div>
          ) : (
            <div className="play-status" aria-live="polite">
              {online.value === null ? (
                <Status status="neutral">Looking for a game server</Status>
              ) : online.value ? (
                <Status status="success">Online play is open. {TEXT[game].online}</Status>
              ) : (
                <Status status="neutral">
                  No game server here right now. Solo play works without one.
                </Status>
              )}
            </div>
          )}
          {hint.value && (
            <p className="play-hint">
              For full screen: Share, then Add to Home Screen, in the game.
            </p>
          )}
        </>
      )}
      <dialog
        ref={dialog}
        data-theme="dark"
        className="stage"
        aria-label={`${name}, the game`}
        onCancel={(event) => {
          // Escape pauses the game. It must not end it when the focus happens to be on the bar.
          if (!ready.value) return;
          event.preventDefault();
          frame.current?.contentWindow?.focus();
        }}
        onClose={() => setUrl("")}
      >
        <div className="stage-bar">
          <span className="stage-name">{name}</span>
          <Button
            size="sm"
            variant="ghost"
            className="stage-full"
            onClick={() => {
              void frame.current?.requestFullscreen?.().catch(() => {});
              frame.current?.contentWindow?.focus();
            }}
          >
            Full screen
          </Button>
          <Button size="sm" variant="secondary" onClick={() => dialog.current?.close()}>
            Leave game
          </Button>
        </div>
        <div className="stage-view">
          {/* Removing the frame is what frees the graphics memory. */}
          {url.value && (
            <iframe
              ref={frame}
              src={url.value}
              title={name}
              allow="fullscreen; autoplay; gamepad"
              data-ready={ready.value || seen.value}
              onLoad={() => {
                if (!frame.current?.contentDocument?.getElementById("hud")) setStuck(true);
              }}
            />
          )}
          {url.value && !ready.value && !seen.value && (
            <p className="stage-loading" role="status">
              {stuck.value ? (
                "The game is not loading. Leave it and try again, or reload the page."
              ) : (
                <>
                  <Spinner /> {TEXT[active.value].loading}
                </>
              )}
            </p>
          )}
        </div>
      </dialog>
    </div>
  );
}
