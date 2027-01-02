/** The hours: sun, moon, air and weather. */
import type { Engine } from "@vektor/engine";
import { ease } from "../core/chance";
import { yOf } from "../core/grid";
import type { World } from "../core/world";

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Light from nowhere at dusk and at night. */
const FAINT = 0.09;
export class Sky {
  /** Share of a day that the picture shows; the rules may run faster while one sleeps. */
  private shown = -1;
  private rain = 0;
  private dull = 0;
  /** 0..1 */
  storm = 0;
  private lightning = 0;
  private next = 6;
  constructor(
    private readonly engine: Engine,
    private readonly phone: boolean,
  ) {}
  /** `flash`: hears of lightning. */
  update(world: World, dt: number, below: boolean, inside: number, flash?: () => void): void {
    const { environment, lens } = this.engine;
    const p = world.part;
    const { weather } = world.tide;
    // The day's weather comes with the morning and goes with the night; a storm grows towards the evening.
    const grows = ease(0.02, 0.12, p) * (1 - ease(0.95, 1, p));
    const wet = weather === "rain" ? 0.55 : weather === "storm" ? ease(0.35, 0.66, p) : 0;
    const k = 1 - Math.exp(-dt * 0.5);
    this.rain += (wet * grows - this.rain) * k;
    this.dull += ((weather === "haze" ? 0.7 : weather === "clear" ? 0 : 1) * grows - this.dull) * k;
    this.storm = weather === "storm" ? this.rain : 0;
    const night = world.night;
    // Up at -0.03, down at 0.68. The moon takes over after it.
    const day = (p + (p > 0.985 ? -1 : 0) + 0.03) / 0.71;
    const isDay = day > 0 && day < 1;
    const step = Math.round(p * 1100) / 1100;
    const cold = 1 - 0.72 * this.dull;
    if (step !== this.shown || dt > 0.3) {
      this.shown = step;
      const t = isDay ? day : (p - 0.66) / 0.36;
      const a = Math.PI * t;
      const high = Math.sin(a) * (isDay ? 1.02 : 0.85);
      const flat = Math.cos(a);
      const l = Math.hypot(flat, Math.max(0.1, high), 0.42);
      environment.sun.direction = [flat / l, Math.max(0.1, high) / l, 0.42 / l];
    }
    const up = environment.sun.direction[1];
    if (isDay) {
      const warm = 1 - ease(0.08, 0.5, up);
      const strength = mix(0.3, 1, ease(0.1, 0.27, up)) * cold;
      environment.sun.color = [3.3 * strength, mix(2.95, 1.75, warm) * strength, mix(2.45, 0.8, warm) * strength]; // prettier-ignore
      environment.sky = 3.1;
      environment.night = ease(0.9, 1, day) * 0.4;
    } else {
      const strength = mix(0.4, 1, ease(0.1, 0.27, up)) * mix(1, 0.35, this.dull);
      environment.sun.color = [0.62 * strength, 0.86 * strength, 1.3 * strength];
      environment.sky = 1.05;
      environment.night = 1;
    }
    environment.lamps = night;
    environment.clouds = mix(0.3, 0.92, this.dull);
    environment.rain = below || inside > 0.6 ? 0 : this.rain;
    environment.wetness = this.rain * 0.9;
    const gust = mix(3.4, 9, this.storm);
    environment.wind = [gust * 0.8, gust * 0.6];
    if (this.storm > 0.5 && (this.next -= dt) < 0) {
      this.next = 5 + ((world.tick * 0.618) % 1) * 11;
      this.lightning = 1;
      flash?.();
    }
    this.lightning = Math.max(0, this.lightning - dt * 3);
    if (this.lightning > 0.1) {
      const s = this.lightning * (this.lightning > 0.6 || this.lightning < 0.4 ? 5 : 1);
      environment.sun.color = [s, s * 1.1, s * 1.35];
    }
    const lightness = isDay ? mix(0.12, 1, ease(0.1, 0.4, up)) : 0.05;
    if (below) {
      const deep = Math.min(1, Math.max(0, (yOf(0) + world.water.level * 0.5 - world.y) / 7));
      environment.fogDensity = 0.11 + 0.05 * deep;
      const f = lightness * (1 - 0.55 * deep) + 0.012;
      environment.fogColor = [0.03 * f, 0.34 * f, 0.4 * f];
      lens.shade = [-0.25, 0.02, 0.05];
      lens.lit = [-0.2, 0.03, 0.03];
      lens.saturation = 0.05;
    } else {
      environment.fogDensity = mix(this.phone ? 0.0065 : 0.0024, 0.013, this.dull * (weather === "haze" ? 1 : 0.55)); // prettier-ignore
      environment.fogColor = isDay
        ? [mix(0.62, 0.5, lightness) * lightness, 0.62 * lightness, mix(0.55, 0.8, lightness) * lightness] // prettier-ignore
        : [0.012, 0.022, 0.045];
      lens.shade = isDay ? [-0.015, 0, 0.025] : [-0.05, 0, 0.09];
      lens.lit = isDay ? [0.03, 0.01, -0.02] : [0, 0, 0];
      lens.saturation = isDay ? 0.15 : 0.04;
    }
    // Between sun and moon the sky alone lights the land: the eye opens for it.
    const gloom = 1 - ease(0.09, 0.3, up);
    lens.contrast = below || !isDay ? 0.02 : 0.1;
    // What the sky does not reach would be black, and one builds until the night and through it.
    const faint = below ? 0 : Math.max(gloom, isDay ? 0 : 0.8) * FAINT;
    environment.ambient[0] = 0.75 * faint;
    environment.ambient[1] = 0.9 * faint;
    environment.ambient[2] = 1.25 * faint;
    environment.exposure = below ? 0.95 : mix(1, 1.35, night) * (1 + 0.8 * gloom);
  }
}
