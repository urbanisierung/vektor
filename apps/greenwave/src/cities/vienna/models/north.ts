import type { Model } from "@vektor/hudson/landmarks/model";
import { boerse } from "./boerse";
import { burgtheater } from "./burgtheater";
import { parliament } from "./parliament";
import { rathaus } from "./rathaus";
import { stephansdom } from "./stephansdom";
import { university } from "./university";
import { votivkirche } from "./votivkirche";

export const NORTH: readonly Model[] = [
  parliament,
  rathaus,
  burgtheater,
  university,
  votivkirche,
  stephansdom,
  boerse,
];
