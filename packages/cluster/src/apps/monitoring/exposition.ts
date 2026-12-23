/** The text format of `/metrics`: written by the programs, read by Prometheus. */
import type { Reply } from "../../api";
import { page } from "../lib";
import type { Labels } from "./tsdb";

export interface Point {
  name: string;
  labels: Labels;
  value: number;
}

export const point = (name: string, value: number, labels: Labels = {}): Point => ({
  name,
  labels,
  value,
});

export function expose(points: readonly Point[]): Reply {
  const lines = points.map(({ name, labels, value }) => {
    const inner = Object.entries(labels)
      .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
      .join(",");
    return `${name}${inner ? `{${inner}}` : ""} ${value}\n`;
  });
  return page(lines.join(""), 200, "text/plain; version=0.0.4; charset=utf-8");
}

const LINE = /^([a-zA-Z_:][\w:]*)(?:\{(.*)\})?\s+(\S+)/;
const LABEL = /(\w+)="((?:\\.|[^"\\])*)"/g;

export function read(text: string): Point[] {
  const points: Point[] = [];
  for (const line of text.split("\n")) {
    const [, name, inner = "", value] = LINE.exec(line) ?? [];
    if (!name) continue;
    const labels: Labels = {};
    for (const [, key, raw] of inner.matchAll(LABEL))
      labels[key!] = raw!.replaceAll(/\\(.)/g, "$1");
    points.push(point(name, Number(value), labels));
  }
  return points;
}
