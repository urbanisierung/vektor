/** Work that a vehicle brings along: whoever sits in a taxi is hailed, whoever drives milk has doors to stop at. No telephone, no hurry. */
import { spec } from "./car";
import { bring, fetch, type Job, rounds, Run, spotless } from "./job";
import { HZ, type KindId, kindOf, type PaintId, paint } from "./tuning";
import type { World } from "./world";

/** What the docks ask for. The crane lifts it on board, papers are not mentioned. */
export const ORDERS: readonly { kind: KindId; paint: PaintId; pay: number }[] = [
  { kind: "bean", paint: "pink", pay: 60 },
  { kind: "scooter", paint: "white", pay: 60 },
  { kind: "van", paint: "orange", pay: 80 },
  { kind: "saloon", paint: "violet", pay: 80 },
  { kind: "taxi", paint: "black", pay: 90 },
  { kind: "ices", paint: "green", pay: 100 },
  { kind: "sports", paint: "blue", pay: 120 },
  { kind: "limousine", paint: "pink", pay: 140 },
  { kind: "bus", paint: "red", pay: 150 },
  { kind: "police", paint: "yellow", pay: 220 },
];
const RIDERS = [
  ["A lady with a cactus", "Mind the bumps. He pricks when he is startled."],
  ["A man with a wedding cake", "Three tiers. I should like to arrive with three."],
  ["A tuba player", "The tuba pays half, I take it?"],
  ["A retired captain", "Hard to starboard! No? As you please."],
  ["A poet", "Drive slowly. I am looking for a word."],
  ["A goalkeeper", "Go round the left of everything. Habit."],
  ["Two nuns and a parrot", "Do not listen to the parrot."],
  ["A chess champion", "I had expected you to take that corner."],
  ["A hatter", "Please don't brake. They are all wet."],
  ["A lady who is late", "I am never late. The others are early."],
] as const;
const [TAXI, FLOAT, ICES, BUS] = (["taxi", "float", "ices", "bus"] as const).map(kindOf);

export class Side {
  /** Fares in a row, without getting out. */
  row = 0;
  private rest = 90;
  private last = -1;

  private spots(w: World, near: number, far: number, x: number, z: number): string[] {
    const out: string[] = [];
    for (const p of w.city.places.values()) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (p.kind === "phone" || p.kind === "dock" || p.id === "tip" || p.cover || d < near || d > far || (p.x > 260 && !w.thumb)) continue; // prettier-ignore
      out.push(p.id);
    }
    return out;
  }
  /** What the vehicle that I sit in would have me do. */
  private offer(w: World): Job | null {
    const { me, chance } = w;
    const kind = me.car!.kind;
    const base = { giver: "bruno" as const, call: [], after: [], phone: "", side: true as const };
    if (kind === TAXI) {
      const from = this.spots(w, 40, 170, me.x, me.z);
      if (from.length === 0) return null;
      const at = chance.of(from);
      const p = w.city.place(at);
      const all = this.spots(w, 130, 330, p.x, p.z);
      if (all.length === 0) return null;
      const to = chance.of(all);
      const q = w.city.place(to);
      const far = Math.hypot(p.x - q.x, p.z - q.z);
      const [who, says] = chance.of(RIDERS);
      return {
        ...base,
        id: "fare",
        title: who,
        pay: Math.round(far * 0.11 + Math.min(30, this.row * 4)),
        set: (r) => {
          r.cars.set("cab", me.car!);
          r.person(w, "rider", who, chance.of(["red", "lilac", "mustard", "blue"]), at, 2, 2.4).mood = 4; // prettier-ignore
        },
        steps: [
          fetch("cab", "rider", `${who}, at: ${p.name}`),
          bring("cab", to, `To: ${q.name}`, {
            lines: [["someone", says]],
            on: (r) => {
              r.clock = Math.round(far / 6.5) + 22;
            },
          }),
        ],
        strokes: [{ text: "With time for a chat", test: (r) => r.clock > 12 }, spotless()],
      };
    }
    if (kind !== FLOAT && kind !== ICES && kind !== BUS) return null;
    const all = this.spots(w, 25, kind === FLOAT ? 160 : 230, me.x, me.z);
    if (all.length < 4) return null;
    const stops: string[] = [];
    let [x, z] = [me.x, me.z];
    while (stops.length < 4) {
      const left = all.filter((id) => !stops.includes(id));
      const far = (id: string): number => Math.hypot(w.city.place(id).x - x, w.city.place(id).z - z); // prettier-ignore
      left.sort((a, b) => far(a) - far(b));
      const id = left[chance.below(Math.min(3, left.length))]!;
      stops.push(id);
      ({ x, z } = w.city.place(id));
    }
    const [title, text] = kind === FLOAT ? ["Milk round", "Four doors want milk"] : kind === ICES ? ["Sundae driver", "Four queues want ices"] : ["Number nine", "Four stops, everybody in"]; // prettier-ignore
    return {
      ...base,
      id: kind === FLOAT ? "milkround" : kind === ICES ? "icesround" : "busround",
      title,
      pay: kind === FLOAT ? 45 : 55,
      set: (r) => void r.cars.set("cab", me.car!),
      steps: [rounds("cab", stops, text)],
      strokes: [spotless(), { text: "Before anybody complains", test: (r) => r.time < 120 * HZ }],
    };
  }
  step(w: World): void {
    const { me, run } = w;
    if (run?.job.side) {
      const cab = run.cars.get("cab")!;
      if (run.state === "on" && me.car !== cab && (cab.gone || me.car || Math.hypot(cab.x - me.x, cab.z - me.z) > 25)) run.fail(w, "You have left them the cab."); // prettier-ignore
      if (run.state === "on") return;
      this.row = run.state === "done" ? this.row + 1 : 0;
      this.rest = 4 * HZ;
      w.run = null;
      return;
    }
    if (run || !me.car || w.heat > 0 || w.ferry.t > 0) return;
    if (me.car.id !== this.last) {
      this.last = me.car.id;
      this.row = 0;
      this.rest = 90;
    }
    if (this.rest-- > 0) return;
    this.rest = 60;
    const job = this.offer(w);
    if (job) new Run(job, w).begin(w, true);
  }
}
/** The order that a car fills, -1 none. */
export function orderFor(w: World): number {
  const v = w.me.car;
  if (!v || v.kept) return -1;
  const c = v.over >= 0 ? v.over : v.base;
  return ORDERS.findIndex((o, i) => !w.shipped.has(i) && kindOf(o.kind) === v.kind && paint(o.paint) === c); // prettier-ignore
}
/** Under the crane on Long Quay. Paint that a shower takes off counts half. */
export function ship(w: World): boolean {
  const { me } = w;
  const v = me.car;
  const dock = w.city.place("dock");
  if (!v || Math.hypot(v.x - dock.roadX, v.z - dock.roadZ) > 13 || w.inContact(2)) return false;
  const i = orderFor(w);
  if (i < 0) return false;
  const wet = v.over >= 0;
  w.shipped.add(i);
  w.leave();
  me.last = null;
  v.gone = true;
  w.pay(Math.round(ORDERS[i]!.pay * (wet ? 0.5 : 1)));
  w.happen("wanted", v.x, v.z, i, `${ORDERS[i]!.paint} ${spec(v).says}${wet ? ", still wet: half price" : ""}`); // prettier-ignore
  return true;
}
