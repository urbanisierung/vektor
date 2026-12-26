import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import type { Party, PartyMember, PartyState } from "./party";
import { createVoice } from "./voice";

/** A connection that stands at once, with one track each way. */
class Connection extends EventTarget {
  static made: Connection[] = [];
  connectionState = "connected";
  iceGatheringState = "complete";
  localDescription = { sdp: "mine" };
  report = { type: "outbound-rtp", packetsSent: 1, audioLevel: 0 };
  sender = { getStats: async () => new Map([["a", this.report]]) };
  receiver = {
    track: {},
    getStats: async () => new Map([["a", { type: "inbound-rtp", audioLevel: 0.2 }]]),
  };
  setLocalDescription = async () => undefined;
  setRemoteDescription = vi.fn(async () => undefined);
  addTransceiver = vi.fn();
  close = vi.fn();
  constructor() {
    super();
    Connection.made.push(this);
  }
  getTransceivers = () => [{ mid: "0", receiver: this.receiver }];
  getSenders = () => [this.sender];
}

const track = { enabled: true, stop: vi.fn(), addEventListener: vi.fn() };
const getUserMedia = vi.fn();
let steps: string[];

beforeEach(() => {
  vi.useFakeTimers();
  Connection.made = [];
  steps = [];
  track.enabled = true;
  track.stop.mockClear();
  getUserMedia.mockReset();
  getUserMedia.mockResolvedValue({ getTracks: () => [track], getAudioTracks: () => [track] });
  vi.stubGlobal("RTCPeerConnection", Connection);
  vi.stubGlobal(
    "Audio",
    class {
      muted = false;
      paused = true;
      play = async () => void (this.paused = false);
    },
  );
  vi.stubGlobal("MediaStream", vi.fn());
  vi.stubGlobal("location", { href: "https://page.test/tag/play/" });
  vi.stubGlobal("addEventListener", vi.fn());
  vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.stubGlobal("fetch", async (url: string) => {
    steps.push(url.replace("https://game.test/ws/tag/voice/", ""));
    const tracks = [{ mid: "0", place: 1, voice: 7 }];
    return { ok: true, text: async () => JSON.stringify({ sdp: "theirs", tracks }) };
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup(other: Partial<PartyMember> = {}) {
  const listeners: (() => void)[] = [];
  const me: PartyMember = { place: 0, here: true, name: "Ada" };
  const party = {
    code: "ABC234" as string | null,
    state: {
      you: 0,
      voice: true,
      members: [me, { place: 1, here: true, name: "Grace", ...other }],
    } as unknown as PartyState | null,
    address: (socket: string) => `${socket}?room=ABC234&key=k`,
    onChange: (listener: () => void) => listeners.push(listener),
    // As the server does it.
    mic: vi.fn((value: number) => {
      if (value) Object.assign(me, { voice: 3, mic: value });
      else delete me.voice;
    }),
  };
  const voice = createVoice(party as unknown as Party, "wss://game.test/ws/tag");
  const change = () => {
    for (const listener of listeners) listener();
  };
  change();
  return { party, voice, change };
}
const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);

test("who only listens hears the others, and the microphone stays closed", async () => {
  const { voice } = setup({ voice: 7, mic: 1 });
  await later(1000);
  expect(steps).toEqual(["hear?room=ABC234&key=k&fresh", "answer?room=ABC234&key=k"]);
  expect(getUserMedia).not.toHaveBeenCalled();
  expect(voice.speaking(1)).toBe(true);
  expect(voice.mic).toBe("off");
  voice.silence(1, true);
  await later(2000);
  expect(voice.silenced(1)).toBe(true);
  expect(voice.speaking(1)).toBe(false);
});

test("talk, mute, and out of the room the microphone is let go", async () => {
  const { party, voice, change } = setup();
  voice.talk();
  expect(voice.mic).toBe("asking");
  await later(500);
  expect(voice.mic).toBe("open");
  expect(steps).toEqual(["speak?room=ABC234&key=k"]);
  expect(party.mic).toHaveBeenLastCalledWith(1);
  voice.mute(true);
  expect(track.enabled).toBe(false);
  expect(party.mic).toHaveBeenLastCalledWith(2);
  party.code = null;
  party.state = null;
  change();
  expect(track.stop).toHaveBeenCalled();
  expect(Connection.made[0]!.close).toHaveBeenCalled();
  expect(voice.mic).toBe("off");
});

test("a refusal is explained, and an answer that comes after leaving opens nothing", async () => {
  const { party, voice, change } = setup();
  getUserMedia.mockRejectedValueOnce(Object.assign(new Error("no"), { name: "NotAllowedError" }));
  voice.talk();
  await later(10);
  expect(voice.problem).toContain("does not let this page");
  voice.talk();
  party.code = null;
  change();
  await later(10);
  expect(track.stop).toHaveBeenCalled();
  expect(voice.mic).toBe("off");
});

test("a microphone that was silent too long, or that the server forgot, connects again", async () => {
  const { party, voice } = setup();
  voice.talk();
  await later(30_000);
  expect(steps).toHaveLength(1);
  // The phone showed another app; now packets flow again.
  Connection.made[0]!.report.packetsSent = 2;
  await later(1000);
  expect(steps).toHaveLength(2);
  // A server that started again takes no word about a microphone it does not know.
  party.mic.mockImplementation(() => undefined);
  delete party.state!.members[0]!.voice;
  await later(8000);
  expect(steps).toHaveLength(3);
});
