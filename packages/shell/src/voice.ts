/**
 * Talking to each other in a private room, the browser's side of crates/server/src/voice.rs. One
 * connection carries the own microphone, another one everybody else: listening alone never opens the
 * microphone, which would make an iPhone play the game's sound as badly as a call.
 */
import type { Party } from "./party";

export type Mic = "off" | "asking" | "open" | "muted";

export interface Voice {
  readonly mic: Mic;
  /** What is wrong, "" for nothing. */
  readonly problem: string;
  /** Opens the microphone. Only in answer to a click: the browser asks the player. */
  talk(): void;
  mute(on: boolean): void;
  /** Lets go of the microphone. */
  off(): void;
  /** Whether this member is talking now, the player included. */
  speaking(place: number): boolean;
  /** Not to hear this member any more, only here. */
  silence(place: number, on: boolean): void;
  silenced(place: number): boolean;
  /** Called at each change, also of who is talking. Returns how to stop that. */
  onChange(listener: () => void): () => void;
}

const BEAT = 250;
const RETRY = 3000;
const TIMEOUT = 10_000;
/** Louder than a quiet room, of 1. */
const LOUD = 0.012;
/** Between two words somebody is still talking. */
const LINGER = 500;
/** Cloudflare forgets a microphone that sent nothing for 30 s, as on a phone that showed another app. */
const FORGOTTEN = 25_000;
const RTC: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }],
  bundlePolicy: "max-bundle",
};
/** "all": in newer browsers also what other pages and apps play. Older ones read it as true. */
const MICROPHONE = {
  audio: {
    echoCancellation: { ideal: "all" },
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: 1,
  },
} as unknown as MediaStreamConstraints;

interface Heard {
  number: number;
  receiver: RTCRtpReceiver;
  sound: HTMLAudioElement;
}

/** Resolves when `ok` says so, at one of these events; fails after a while. */
function until(pc: RTCPeerConnection, event: string, ok: () => boolean, ms: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const end = (settle: () => void): void => {
      clearTimeout(timer);
      pc.removeEventListener(event, look);
      settle();
    };
    const look = (): void => {
      if (ok()) end(resolve);
    };
    const timer = setTimeout(() => end(() => reject(new Error(event))), ms);
    pc.addEventListener(event, look);
    look();
  });
}

/** The description to send, with the addresses found within a second: usually all. */
async function described(pc: RTCPeerConnection): Promise<string> {
  await until(pc, "icegatheringstatechange", () => pc.iceGatheringState === "complete", 1000).catch(
    () => undefined,
  );
  return pc.localDescription!.sdp;
}

const connected = (pc: RTCPeerConnection): Promise<void> =>
  until(pc, "connectionstatechange", () => pc.connectionState === "connected", TIMEOUT);

async function level(from: RTCRtpReceiver | RTCRtpSender): Promise<{ loud: number; sent: number }> {
  let loud = 0;
  let sent = 0;
  for (const report of (await from.getStats()).values()) {
    if (report.type === "inbound-rtp" || report.type === "media-source")
      loud = Math.max(loud, report.audioLevel ?? 0);
    if (report.type === "outbound-rtp") sent = report.packetsSent ?? 0;
  }
  return { loud, sent };
}

/** `socket`: the game's address, as for `party.address`. */
export function createVoice(party: Party, socket: string): Voice {
  let mic: Mic = "off";
  let problem = "";
  let code: string | null = null;
  let stream: MediaStream | undefined;
  let mouth: RTCPeerConnection | undefined;
  /** The microphone's connection stands, so the others may be told. */
  let ready = false;
  let ears: RTCPeerConnection | undefined;
  /** A request of each kind at a time. */
  let opening = false;
  let hearing = false;
  let speakAt = 0;
  let hearAt = 0;
  let sent = 0;
  let sentAt = 0;
  /** When the server first did not know of a microphone that is ready; 0: it does. */
  let missedAt = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  const heard = new Map<number, Heard>();
  /** Until when each place counts as talking. */
  const talking = new Map<number, number>();
  /** Places not to hear, by the voices' owner: a place taken by somebody else starts anew. */
  const quiet = new Map<number, string>();
  const listeners = new Set<() => void>();
  const changed = (): void => {
    for (const listener of listeners) listener();
  };

  /** Bodies are plain text, so the browser need not ask the server first. */
  const post = async (step: string, body = ""): Promise<string> => {
    const url = new URL(party.address(socket), location.href);
    url.protocol = url.protocol.replace("ws", "http");
    const [name, flag] = step.split("&");
    url.pathname += `/voice/${name}`;
    const signal = AbortSignal.timeout(2 * TIMEOUT);
    const query = flag ? `${url.href}&${flag}` : url.href;
    const response = await fetch(query, { method: "POST", body, signal });
    if (!response.ok) throw new Error(`voice: ${response.status}`);
    return response.text();
  };

  // Without a click on the page a browser may refuse to play: then with the next one.
  const unlock = (): void => {
    for (const { sound } of heard.values()) if (sound.paused) sound.play().catch(() => undefined);
  };
  const deafen = (): void => {
    ears?.close();
    ears = undefined;
    for (const { sound } of heard.values()) sound.srcObject = null;
    heard.clear();
  };
  const shut = (): void => {
    mouth?.close();
    mouth = undefined;
    ready = false;
    missedAt = 0;
  };
  const off = (): void => {
    shut();
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = undefined;
    mic = "off";
    if (party.state) party.mic(0);
    changed();
  };

  /** Connects the microphone. */
  const speak = async (): Promise<void> => {
    opening = true;
    speakAt = Date.now() + RETRY;
    shut();
    const pc = (mouth = new RTCPeerConnection(RTC));
    try {
      const [track] = stream!.getAudioTracks();
      pc.addTransceiver(track!, { direction: "sendonly" });
      await pc.setLocalDescription();
      const answer = await post("speak", await described(pc));
      if (mouth !== pc) return;
      await pc.setRemoteDescription({ type: "answer", sdp: answer });
      await connected(pc);
      if (mouth !== pc) return;
      ready = true;
      sent = 0;
      sentAt = Date.now();
      problem = "";
      party.mic(mic === "muted" ? 2 : 1);
    } catch {
      if (mouth !== pc) return;
      shut();
      problem = "Voice does not connect. Trying again.";
    } finally {
      opening = false;
      changed();
    }
  };

  /** Asks for the voices not heard yet. */
  const hear = async (): Promise<void> => {
    hearing = true;
    hearAt = Date.now() + RETRY;
    const first = !ears;
    const pc = (ears ??= new RTCPeerConnection(RTC));
    try {
      const news = JSON.parse(await post(first ? "hear&fresh" : "hear")) as {
        sdp?: string;
        tracks: { mid: string; voice: number }[];
      };
      if (ears !== pc) return;
      if (!news.sdp) {
        if (first) deafen();
        return;
      }
      await pc.setRemoteDescription({ type: "offer", sdp: news.sdp });
      for (const { mid, voice } of news.tracks) {
        const receiver = pc.getTransceivers().find((t) => t.mid === mid)?.receiver;
        if (!receiver) continue;
        const sound = new Audio();
        sound.srcObject = new MediaStream([receiver.track]);
        heard.set(voice, { number: voice, receiver, sound });
      }
      await pc.setLocalDescription();
      await post("answer", await described(pc));
      await connected(pc);
      hearAt = 0;
      unlock();
    } catch {
      if (ears === pc) deafen();
    } finally {
      hearing = false;
      changed();
    }
  };

  const listen = async (): Promise<void> => {
    const now = Date.now();
    const loud = (place: number, { loud: by }: { loud: number }): void => {
      if (by > LOUD) talking.set(place, now + LINGER);
    };
    const checks = (party.state?.members ?? []).map(async ({ place, voice }) => {
      const other = voice === undefined ? undefined : heard.get(voice);
      if (other && !other.sound.muted) loud(place, await level(other.receiver));
    });
    const sender = ready ? mouth?.getSenders()[0] : undefined;
    if (sender) {
      const own = await level(sender);
      if (mic === "open") loud(party.state?.you ?? -1, own);
      if (own.sent !== sent) {
        const lost = sent > 0 && now - sentAt > FORGOTTEN;
        [sent, sentAt] = [own.sent, now];
        if (lost && !opening) void speak();
      }
    }
    await Promise.all(checks);
  };
  const names = (): string => {
    const now = Date.now();
    return [...talking]
      .filter(([, end]) => end > now)
      .map(([place]) => place)
      .toSorted((a, b) => a - b)
      .join();
  };

  let shown = "";
  const beat = (): void => {
    const now = Date.now();
    const { state } = party;
    // The connection to the room is gone for now: the voices do not need it.
    if (!state?.voice) return;
    const others = state.members.filter((m) => m.voice && m.place !== state.you);
    for (const [number, { sound }] of heard) {
      const owner = others.find((m) => m.voice === number);
      if (owner) sound.muted = voice.silenced(owner.place);
      else {
        sound.srcObject = null;
        heard.delete(number);
      }
    }
    if (ears?.connectionState === "failed" && !hearing) deafen();
    if (!hearing && now >= hearAt && others.some((m) => !heard.has(m.voice!))) void hear();

    const own = state.members.find((m) => m.place === state.you);
    if (!stream) {
      // From before the page was loaded again.
      if (own?.voice) party.mic(0);
    } else if (!opening && now >= speakAt) {
      if (ready && !own?.voice) missedAt ||= now;
      else missedAt = 0;
      const lost = mouth?.connectionState === "failed" || (missedAt && now - missedAt > RETRY);
      if (!mouth || lost) void speak();
      // The packet that said so was lost.
      else if (ready && own?.mic !== (mic === "muted" ? 2 : 1)) party.mic(mic === "muted" ? 2 : 1);
    }
    void listen().then(
      () => {
        const talkers = names();
        if (talkers === shown) return;
        shown = talkers;
        changed();
      },
      () => undefined,
    );
  };

  const voice: Voice = {
    get mic() {
      return mic;
    },
    get problem() {
      return problem;
    },
    talk() {
      if (mic !== "off") return;
      mic = "asking";
      problem = "";
      changed();
      const asked = code;
      // Missing on a page without https.
      const devices = navigator.mediaDevices as MediaDevices | undefined;
      const answer = devices?.getUserMedia(MICROPHONE) ?? Promise.reject(new Error("no https"));
      answer.then(
        (got) => {
          if (mic !== "asking" || asked !== code) {
            for (const track of got.getTracks()) track.stop();
            return;
          }
          stream = got;
          mic = "open";
          got.getAudioTracks()[0]?.addEventListener("ended", () => {
            if (stream !== got) return;
            off();
            problem = "The microphone has stopped.";
            changed();
          });
          changed();
          void speak();
        },
        (error: Error) => {
          mic = "off";
          problem =
            error.name === "NotAllowedError"
              ? "The browser does not let this page use the microphone."
              : error.name === "NotFoundError"
                ? "No microphone found."
                : "The microphone does not open.";
          changed();
        },
      );
    },
    mute(on) {
      if (mic !== "open" && mic !== "muted") return;
      mic = on ? "muted" : "open";
      // It then sends silence, which keeps the connection alive.
      for (const track of stream!.getAudioTracks()) track.enabled = !on;
      if (ready) party.mic(on ? 2 : 1);
      changed();
    },
    off() {
      problem = "";
      off();
    },
    speaking: (place) => (talking.get(place) ?? 0) > Date.now(),
    silence(place, on) {
      const member = party.state?.members.find((m) => m.place === place);
      if (on && member) quiet.set(place, member.name);
      else quiet.delete(place);
      const sound = heard.get(member?.voice ?? 0)?.sound;
      if (sound) sound.muted = on;
      changed();
    },
    silenced(place) {
      const member = party.state?.members.find((m) => m.place === place);
      return member !== undefined && quiet.get(place) === member.name;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  party.onChange(() => {
    if (party.code !== code) {
      // Out of the room, or in another one.
      code = party.code;
      deafen();
      quiet.clear();
      talking.clear();
      problem = "";
      if (mic !== "off") off();
    }
    const wanted = code !== null && typeof RTCPeerConnection !== "undefined";
    if (wanted && !timer) {
      timer = setInterval(beat, BEAT);
      for (const type of ["pointerup", "keydown"]) addEventListener(type, unlock);
    } else if (!wanted && timer) {
      clearInterval(timer);
      timer = undefined;
      for (const type of ["pointerup", "keydown"]) removeEventListener(type, unlock);
    }
  });
  return voice;
}
