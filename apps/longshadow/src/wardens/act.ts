/** One warden brought to a moment, without the simulation: for the lab, pose sheets and tests. */
import { Foe, FOE_STRIDE, FoeAct } from "@vektor/longshadow-wasm";
import { type Plan, Puppet } from "./puppet";

export interface Moment {
  foe: number;
  extra?: number;
  act: number;
  /** Seconds. Before it the warden walks (or waits) for `lead` seconds. */
  since: number;
  lead?: number;
  /** Metres a second. */
  v?: number;
  x?: number;
  yaw?: number;
  alarm?: number;
  /** Where it strikes, from its feet, before it is turned. */
  aim?: readonly [number, number, number];
}
/** `each` sees every step of the way. */
export function bring(
  plan: Plan,
  m: Moment,
  index = 0,
  each?: (p: Puppet, f: Float32Array) => void,
): Puppet {
  const {
    foe,
    extra = 0,
    act,
    since,
    lead = 2,
    v = 0,
    x = 0,
    yaw = 0,
    alarm = 0,
    aim = [0, 0, -3],
  } = m;
  const f = new Float32Array(FOE_STRIDE);
  const puppet = new Puppet(index, () => 0);
  const step = 1 / 60;
  const frames = Math.round((lead + since) / step);
  const walks = act < FoeAct.stagger;
  for (let k = 0; k <= frames; k++) {
    const own = since - (frames - k) * step;
    const left = walks ? frames - k : Math.max(frames - Math.round(since / step) - k, 0);
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    f[Foe.kind] = foe;
    f[Foe.pos] = x + s * left * step * v;
    f[Foe.pos + 2] = c * left * step * v;
    f[Foe.yaw] = yaw;
    f[Foe.act] = own < 0 ? (v > 0 ? FoeAct.chase : FoeAct.rest) : act;
    f[Foe.since] = own < 0 ? k * step : own;
    f[Foe.health] = 1;
    f[Foe.alarm] = alarm;
    f[Foe.walked] = (frames - left) * step * v;
    f[Foe.extra] = extra;
    f[Foe.aim] = x + c * aim[0] + s * aim[2];
    f[Foe.aim + 1] = aim[1];
    f[Foe.aim + 2] = c * aim[2] - s * aim[0];
    if (k === 0) puppet.begin(plan, f, 0);
    puppet.update(f, 0, step);
    each?.(puppet, f);
  }
  return puppet;
}
