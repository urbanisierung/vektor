/** Cameras for stills: `shot=at:1200` is what a driver sees 1200 m into the course; `at:1200:3:-20:8` from 3 m up, looking 20 degrees to the left, 8 m to the right of the line. */
import type { Pose } from "@vektor/shell";
import { placeAt } from "./course/course";
import { NEW_YORK } from "./course/new-york";

export function viewsAlong(params: URLSearchParams): Record<string, Pose> {
  const views: Record<string, Pose> = {};
  for (const name of params.get("shot")?.split(",") ?? []) {
    const [kind, ...numbers] = name.split("@")[0]!.split(":");
    if (kind !== "at") continue;
    const [s = 0, up = 1.6, turn = 0, right = 0] = numbers.map(Number);
    const [x, y, z, way] = placeAt(NEW_YORK, s, [0, 0, 0, 0]);
    const look = way - (turn * Math.PI) / 180;
    const eye = [x - Math.cos(way) * right, y + up, z + Math.sin(way) * right] as const;
    views[name.split("@")[0]!] = {
      eye,
      at: [eye[0] + Math.sin(look) * 30, eye[1], eye[2] + Math.cos(look) * 30],
    };
  }
  return views;
}
