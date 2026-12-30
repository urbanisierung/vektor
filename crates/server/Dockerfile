# Portable OCI image for server and the landing page with the game that it serves: static musl binary on scratch, non-root, config from env only.
# Runs unchanged on Fly.io, AWS (ECS, App Runner), GCP (Cloud Run) and Kubernetes; nothing here is
# platform specific. Build from the repo root:
#   docker build -f crates/server/Dockerfile -t server .
# Commands: the image runs `/server` (serve). Run `/server migrate` as the pre-deploy
# job of your platform.
# MAX_BYTES: the build fails when the binary is not fully static or larger than this.

FROM rust:1.100.1-alpine AS build
# The image's own toolchain, not the one rust-toolchain.toml names (it would download another).
ENV RUSTUP_TOOLCHAIN=1.100.1
ARG MAX_BYTES=25000000
RUN apk add --no-cache musl-dev binutils
# crt-static for the target only: an explicit --target keeps RUSTFLAGS off host proc-macros.
ENV RUSTFLAGS="-C target-feature=+crt-static"
WORKDIR /src
COPY . .
RUN t="$(rustc -vV | sed -n 's/^host: //p')" \
 && cargo build --release --locked --target "$t" -p server \
 && cp "target/$t/release/server" /server \
 && strip /server \
 && if readelf -l /server | grep -q INTERP; then echo "gate: server has an INTERP header (not static)" >&2; exit 1; fi \
 && if readelf -d /server 2>/dev/null | grep -q NEEDED; then echo "gate: server has NEEDED libraries (not static)" >&2; exit 1; fi \
 && size="$(stat -c %s /server)" \
 && if [ "$size" -gt "$MAX_BYTES" ]; then echo "gate: server is $size bytes, over MAX_BYTES=$MAX_BYTES" >&2; exit 1; fi

FROM rust:1.100.1-alpine AS wasm
ENV RUSTUP_TOOLCHAIN=1.100.1
RUN apk add --no-cache musl-dev && rustup target add wasm32-unknown-unknown
WORKDIR /src
COPY . .
# As packages/shell/build-wasm.mjs.
ENV RUSTFLAGS="-Ctarget-feature=+simd128" CARGO_PROFILE_RELEASE_LTO=fat CARGO_PROFILE_RELEASE_CODEGEN_UNITS=1 CARGO_PROFILE_RELEASE_STRIP=true
RUN cargo build --release --locked --target wasm32-unknown-unknown -p sim-wasm -p tag-wasm -p heist-wasm

# The original kubectl for CrashLoopBackOff.
FROM node:24-alpine AS kubectl
COPY --from=golang:1.27.5-alpine /usr/local/go /usr/local/go
ENV PATH=/usr/local/go/bin:$PATH
WORKDIR /src
COPY packages/kubectl .
RUN node build.mjs

FROM node:24-alpine AS web
WORKDIR /src
COPY . .
# The version that package.json names.
RUN npm install --global "$(node -p 'require("./package.json").packageManager.split("+")[0]')" \
 && pnpm install --frozen-lockfile --filter "@vektor/landing..."
COPY --from=wasm /src/target/wasm32-unknown-unknown/release/sim_wasm.wasm packages/sim-wasm/dist/sim.wasm
COPY --from=wasm /src/target/wasm32-unknown-unknown/release/tag_wasm.wasm packages/tag-wasm/dist/sim.wasm
COPY --from=wasm /src/target/wasm32-unknown-unknown/release/heist_wasm.wasm packages/heist-wasm/dist/sim.wasm
COPY --from=kubectl /src/dist packages/kubectl/dist
RUN pnpm --filter @vektor/client --filter @vektor/tag --filter @vektor/heist --filter @vektor/crashloop build \
 && pnpm --filter @vektor/landing build
# The server sends `<file>.gz` to clients that take gzip.
RUN find apps/landing/dist -type f \( -name '*.html' -o -name '*.js' -o -name '*.css' -o -name '*.svg' -o -name '*.wasm' \) \
  -exec gzip -9 -k {} +

FROM scratch
COPY --from=build /server /server
COPY --from=web /src/apps/landing/dist /web
ENV PORT=8080 STATIC_DIR=/web
USER 65532:65532
EXPOSE 8080
# WebTransport is off until WT_PORT is set; then publish that port as UDP as well.
# CMD, not ENTRYPOINT: a platform's command override (`/server migrate`) replaces it.
CMD ["/server"]
