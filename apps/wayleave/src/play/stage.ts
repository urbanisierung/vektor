/**
 * For stills: a tool in the hand. `?shot=town&hold=zone:1&at0=-1300,-170;-1200,-170` presses at the first place and moves on.
 * `hold=` is a tool: road:kind, zone:zone, place:item, shape:how, upgrade:kind, circle, remove or look; `way=` how it draws; `view=` a data view;
 * `ask` chooses the house at the last place.
 */
import type { Point } from "@vektor/wayleave-wasm";
import type { Hands, RoadWay, Tool, ZoneWay } from "./hands";
import type { Palette } from "./views";

export function stage(hands: Hands, params: URLSearchParams): void {
  const [what, which] = params.get("hold")!.split(":");
  const n = Number(which);
  const tools: Record<string, Tool> = {
    road: { do: "road", kind: n },
    zone: { do: "zone", zone: n },
    place: { do: "place", item: n },
    shape: { do: "shape", how: n },
    upgrade: { do: "upgrade", kind: n },
    circle: { do: "circle" },
    remove: { do: "remove" },
  };
  hands.tool = tools[what!] ?? { do: "look" };
  const way = params.get("way");
  if (way) {
    if (what === "zone") hands.zoneWay = way as ZoneWay;
    else hands.roadWay = way as RoadWay;
  }
  if (params.has("palette")) hands.palette = params.get("palette") as Palette;
  if (params.has("view")) hands.view = Number(params.get("view"));
  const places = (params.get("at0") ?? "")
    .split(";")
    .filter(Boolean)
    .map((p) => p.split(",").map(Number) as unknown as Point);
  if (places.length > 0) hands.pose(places, params.has("ask"));
}
