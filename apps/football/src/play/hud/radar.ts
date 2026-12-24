/** The pitch from above, small: 22 dots and the ball. */
import {
  About,
  Flag,
  Match,
  Now,
  PLAYER_FLOATS,
  PLAYER_WORDS,
  PLAYERS,
} from "@vektor/football-wasm";
import type { Seen } from "../../part";

const [W, H, PAD] = [210, 136, 6];
const sx = (x: number): number => PAD + ((x + 52.5) / 105) * (W - 2 * PAD);
const sz = (z: number): number => PAD + ((z + 34) / 68) * (H - 2 * PAD);

export function createRadar(canvas: HTMLCanvasElement, colours: readonly [string, string]) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  return (seen: Seen, shapes: boolean): void => {
    const { floats, words } = seen;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "#f4f1e855";
    ctx.lineWidth = 2;
    ctx.strokeRect(PAD, PAD, W - 2 * PAD, H - 2 * PAD);
    ctx.beginPath();
    ctx.moveTo(W / 2, PAD);
    ctx.lineTo(W / 2, H - PAD);
    ctx.stroke();
    ctx.strokeStyle = "#07100c";
    for (let i = 0; i < PLAYERS; i++) {
      if (words[Now.players + i * PLAYER_WORDS + About.flags]! & Flag.gone) continue;
      const at = Match.players + i * PLAYER_FLOATS;
      const x = sx(floats[at]!);
      const y = sz(floats[at + 2]!);
      const team = i < 11 ? 0 : 1;
      ctx.fillStyle = shapes ? (team ? "#ff9d2e" : "#4aa8ff") : colours[team];
      ctx.beginPath();
      if (shapes && team) {
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 6, y + 5);
        ctx.lineTo(x - 6, y + 5);
        ctx.closePath();
      } else ctx.arc(x, y, 4.5, 0, 2 * Math.PI);
      // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- a canvas, not an array
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#ffd35c";
    ctx.beginPath();
    ctx.arc(sx(floats[Match.pos]!), sz(floats[Match.pos + 2]!), 3.5, 0, 2 * Math.PI);
    ctx.fill();
  };
}
