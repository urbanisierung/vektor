import type { APIRoute } from "astro";
import { source } from "../../lib/scene-source";

export const GET: APIRoute = () =>
  new Response(source, { headers: { "content-type": "text/plain; charset=utf-8" } });
