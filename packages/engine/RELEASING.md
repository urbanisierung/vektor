# Releasing the engine to npm

For the owner; not part of the package. Nothing is published until a human does step 2 or pushes a tag.

`"private": true` in `package.json` is the lock: npm refuses to publish while it is there.

## Once

1. Take out `"private": true`. In `apps/landing/src/lib/engine.ts` set `PUBLISHED`, so that the site no longer says that the package is not on npm;
   merge that when step 2 is done.
2. The first version goes by hand, because npm lets a workflow publish only a package that exists. In this folder, with the npm
   account that is to own it:

   ```bash
   npm login
   pnpm install && pnpm --filter vektor-engine try   # packs it and uses it in an empty project
   pnpm pack
   npm publish vektor-engine-0.1.0.tgz --access public
   ```

   Always publish the packed file: only pnpm puts the built files into `exports`.

3. Let the workflow publish from then on, without any token (needs two-factor login on the account):

   ```bash
   npm trust github vektor-engine --file release.yml --repo urbanisierung/vektor --env release --allow-publish
   ```

4. In the repository's settings an environment `release` that asks you for approval.

## Every version

1. Raise `version` in `package.json`. Before 1.0: 0.2.0 when the interface changes, 0.1.1 when not.
2. Merge it, with `engine-package` green.
3. Tag the merge: `git tag engine-v0.2.0 && git push origin engine-v0.2.0`. `release.yml` builds, tests and publishes. The tag's name comes from
   the folder, `packages/engine`; its version must be that of `package.json`. A version like `0.2.0-beta.1` goes to the tag `next`.

## Another name

`name` in `package.json`, `vektor-engine` in `README.md`, `AGENTS.md`, `docs/`, `scripts/try.mjs` and here, and
`PACKAGE` in `apps/landing/src/lib/engine.ts`, and
`workspace:vektor-engine@*` in the `package.json` of what uses it. Imports in the repository stay `@vektor/engine`.
