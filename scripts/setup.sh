#!/usr/bin/env bash
# Prepares a fresh machine or cloud session. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."
pnpm install --prefer-offline
rustup target add wasm32-unknown-unknown
# Slow to compile (minutes); `cargo test -p sim` works without it.
command -v cargo-nextest >/dev/null || cargo install --locked cargo-nextest@0.9.154
command -v cargo-deny >/dev/null || cargo install --locked cargo-deny@0.22.3
