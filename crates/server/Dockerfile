# Portable OCI image for server: static musl binary on scratch, non-root, config from env only.
# Runs unchanged on Fly.io, AWS (ECS, App Runner), GCP (Cloud Run) and Kubernetes; nothing here is
# platform specific. Build from the repo root:
#   docker build -f crates/server/Dockerfile -t server .
# Commands: the image runs `/server` (serve). Run `/server migrate` as the pre-deploy
# job of your platform (docs/deploy.md).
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

FROM scratch
COPY --from=build /server /server
ENV PORT=8080
USER 65532:65532
EXPOSE 8080
# CMD, not ENTRYPOINT: a platform's command override (`/server migrate`) replaces it.
CMD ["/server"]
