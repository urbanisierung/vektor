import type { APIRoute } from "astro";
import types from "../../../../../packages/engine/src/api.ts?raw";

/** The interface as it stands in the package, for who has not installed it. */
export const GET: APIRoute = () =>
  new Response(types, { headers: { "content-type": "text/plain; charset=utf-8" } });
