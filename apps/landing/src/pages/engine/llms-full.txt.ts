import type { APIRoute } from "astro";
import { docs } from "../../lib/docs";

export const GET: APIRoute = async () =>
  new Response((await docs()).map(({ body }) => body.trim()).join("\n\n---\n\n") + "\n", {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
