import { checkAbility } from "../../../packages/shell/src/ability";
const long: number[] = [];
let last = performance.now();
const beat = (now: number) => { long.push(now - last); last = now; requestAnimationFrame(beat); };
requestAnimationFrame(beat);
const start = performance.now();
const steps: number[] = [];
checkAbility((_, part) => steps.push(part), new AbortController().signal, { pixels: 1920 * 1080 }).then(
  (a) => { (globalThis as any).result = { ...a, ms: performance.now() - start, steps: steps.length, worstFrame: Math.max(...long.slice(2)), kept: localStorage.getItem("vektor.ability.1") }; },
  (e) => { (globalThis as any).result = { error: String(e) }; },
);
// second round
