#!/usr/bin/env bash
# Repo-specific CI prelude. CI runs this early, as `bash scripts/ci-pre.sh`, right after the
# affected check and before install/build, only when the change is not docs-only or unaffected.
# Use it for disk cleanup. A non-zero exit fails CI. Delete the file to opt out.
set -euo pipefail

# The Wasm target now, before Turbo runs packages side by side: `rustup target add` in one package's build rewrites the
# toolchain's manifest while another one's cargo reads it ("could not parse manifest file"). Once it is there, it writes nothing.
if command -v rustup >/dev/null; then
  rustup toolchain install
  rustup target add wasm32-unknown-unknown
fi
