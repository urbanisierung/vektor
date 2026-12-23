import recorded from "@vektor/incidents/recorded.json";
import type { Recorded } from "@vektor/incidents";
import type { FromWorker, Port, ToWorker } from "./protocol";
import { makeWorld } from "./make";
import { serve } from "./serve";

serve(
  globalThis as unknown as Port<FromWorker, ToWorker>,
  makeWorld,
  undefined,
  recorded as unknown as Recorded,
);
