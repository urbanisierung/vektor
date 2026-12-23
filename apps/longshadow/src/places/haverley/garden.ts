/** What grows by the cottages: twenty-three years of the same afternoon, and somebody still weeds. */
import { add, unit, type V3 } from "@vektor/shell";
import { blob, flake, TAU, tube } from "../corrie/shapes";
import type { Piece, Site } from "../kit";
import { type Job, jobFor, pole } from "../kit/props-wood";

const UP: V3 = [0, 1, 0];

/** `heightAt`: of the ground, at a point local to the piece. */
type Ground = (x: number, z: number) => number;

/** A ridge of dug earth from x0 to x1. */
function ridge(site: Site, piece: Piece, at: Ground, x0: number, x1: number, z: number, r: number) {
  const n = Math.max(3, Math.round((x1 - x0) / 0.7));
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / n;
    return [-1, -0.5, 0, 0.5, 1].map((t): V3 => [
      x,
      at(x, z + t * r) - 0.05 + (i % n ? 0.19 * (1 - t * t) * (0.85 + 0.3 * Math.sin(x * 9)) : 0),
      z + t * r,
    ]);
  });
  const stock = site.stock("earth").stand(piece.at, piece.yaw);
  stock.grid(rows, (i, t) => [i * 0.6, t * 0.3]);
}

/** A head of cabbage: a pale heart, and leaves that open round it. */
function cabbage(site: Site, piece: Piece, p: V3, size: number, { luck }: Job): void {
  const leaf = site.stock("kale").stand(piece.at, piece.yaw);
  blob(leaf, add(p, [0, size * 0.5, 0]), [size * 0.5, size * 0.45, size * 0.5], luck, 6, 4);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + luck();
    const out: V3 = [Math.sin(a), 0, Math.cos(a)];
    const wide: V3 = [out[2] * size * 0.55, 0, -out[0] * size * 0.55];
    const tip = (t: number, y: number): V3 =>
      add(p, [out[0] * t * size, y * size, out[2] * t * size]);
    const n = unit(add(UP, [out[0] * 0.5, 0, out[2] * 0.5]));
    const [low, mid] = [tip(0.25, 0.1), tip(0.95, 0.45 + 0.3 * luck())];
    flake(leaf, low, add(mid, wide), add(mid, [-wide[0], 0, -wide[2]]), n, UP);
    flake(leaf, add(mid, wide), tip(1.35, 0.3), add(mid, [-wide[0], 0, -wide[2]]), n, UP);
  }
}

/** A stalk with leaves and, further up, flowers or beans in `bloom`. */
function stalk(site: Site, piece: Piece, p: V3, high: number, bloom: string, { luck }: Job): void {
  const at = (name: string) => site.stock(name).stand(piece.at, piece.yaw);
  const top = add(p, [0.12 * (luck() - 0.5), high, 0.12 * (luck() - 0.5)]);
  tube(at("kale"), [p, top], (t) => 0.014 - 0.009 * t, 3);
  const many = Math.round(high * 24);
  for (let i = 0; i < many; i++) {
    const t = (i + luck()) / many;
    const a = i * 2.4;
    const flower = t > 0.45 && i % 2 === 0;
    const reach = flower ? 0.038 : 0.11 * (1.1 - t);
    const c: V3 = [
      p[0] + (top[0] - p[0]) * t + Math.sin(a) * reach * 0.6,
      p[1] + high * t,
      p[2] + (top[2] - p[2]) * t + Math.cos(a) * reach * 0.6,
    ];
    const out: V3 = [Math.sin(a) * reach, flower ? 0.02 : -0.03, Math.cos(a) * reach];
    const wide: V3 = [out[2] * 0.7, 0.05 * luck(), -out[0] * 0.7];
    const n = unit(add(UP, out));
    const stock = at(flower ? bloom : "kale");
    const [q, r, s] = [add(c, wide), add(c, [-wide[0], -wide[1], -wide[2]]), add(c, out)];
    flake(stock, q, r, s, n, UP);
    flake(stock, q, r, add(c, [out[0], 0.1, out[2]]), n, out);
  }
}

/** Hollyhocks and low green under the windows. */
export function flowers(site: Site, piece: Piece, at: Ground): void {
  const job = jobFor(site, piece);
  const [w, , d] = piece.size;
  ridge(site, piece, at, -w / 2, w / 2, 0, d / 2);
  for (let x = -w / 2 + 0.2; x < w / 2; x += 0.16 + 0.2 * job.luck()) {
    const z = (job.luck() - 0.4) * d * 0.7;
    const high = z > 0 ? 0.9 + 0.8 * job.luck() : 0.25 + 0.35 * job.luck();
    const bloom = ["cloth", "linen", "curtain"][Math.floor(job.luck() * 3)]!;
    stalk(site, piece, [x, at(x, z), z], high, bloom, job);
  }
}

/** Rows of cabbages, beans on poles, and one row that waits. */
export function garden(site: Site, piece: Piece, at: Ground): void {
  const job = jobFor(site, piece);
  const { luck } = job;
  const [w, , d] = piece.size;
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const z = -d / 2 + ((r + 0.5) * d) / rows;
    ridge(site, piece, at, -w / 2, w / 2, z, 0.34);
    const what = (r + piece.style) % rows;
    if (what === 4) continue;
    for (let x = -w / 2 + 0.35; x < w / 2 - 0.2; x += what === 1 ? 0.6 : 0.52) {
      const p: V3 = [x + 0.1 * (luck() - 0.5), at(x, z) + 0.1, z + 0.08 * (luck() - 0.5)];
      if (what !== 1) {
        if (luck() < 0.88) cabbage(site, piece, p, 0.17 + 0.09 * luck(), job);
        continue;
      }
      const top = add(p, [0.14 * (luck() - 0.5), 2 + 0.2 * luck(), 0.1 * (luck() - 0.5)]);
      pole(job.of("timber"), add(p, [0, -0.2, 0]), top, 0.018, 0.013, 5, luck);
      stalk(site, piece, add(p, [0.03, 0, 0]), 1.5 + 0.4 * luck(), "cloth", job);
    }
  }
}
