import type { FromWorker, Port, ToWorker } from "./protocol";
import { makeWorld } from "./make";
import { serve } from "./serve";

serve(globalThis as unknown as Port<FromWorker, ToWorker>, makeWorld);
