# Cloudflare hosting

`README.md`: deploy, cost, limits. Nothing here runs in CI; a person deploys.

- Here and not in `apps/`, because the preview workflow deploys every `apps/*/wrangler.jsonc`, and its
  previews cannot carry a container.
- `src/index.ts` answers `/ws/info` and `/healthz` itself and refuses a plain `GET /ws`: a visitor of the
  page must not start the container, which costs money while it runs. `src/server.ts` starts it.
- If the server ever offers more than `{"webTransport":null}` in `/ws/info`, change it here too.
- `scripts/site.mjs` takes `dist/web` out of the image. `_headers` and `.assetsignore` are added there.
- Cloud session: build through the proxy with a wrapper around `docker`, named in `WRANGLER_DOCKER_BIN`.
