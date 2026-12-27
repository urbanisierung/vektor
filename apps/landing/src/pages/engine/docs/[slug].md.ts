import type { APIRoute } from "astro";
import { type DocPage, docs } from "../../../lib/docs";

export const getStaticPaths = async () =>
  (await docs()).map((page) => ({ params: { slug: page.slug }, props: { page } }));

export const GET: APIRoute = ({ props }) =>
  new Response((props as { page: DocPage }).page.body, {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
