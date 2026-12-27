# Multi-stage build: SolidJS frontend -> Rust axum binary -> slim runtime
FROM node:20-alpine AS frontend-build
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# Copy snapshots needed by frontend build context if built outside root
RUN npm run build

FROM rust:1.95-bookworm AS rust-build
WORKDIR /build
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release --locked

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 appuser
WORKDIR /app
COPY --from=rust-build /build/target/release/stack-site /app/stack-site
COPY --from=frontend-build /build/frontend/dist /app/frontend/dist
COPY config /app/config
COPY src/roadmap_snapshot.json /app/src/roadmap_snapshot.json

ENV STACK_SITE_ADDR=0.0.0.0:8787 \
    STACK_SITE_DIST=/app/frontend/dist \
    DONATIONS_CONFIG=/app/config/donations.json \
    STACK_SITE_NOTIFY_STORE=/app/data/notifications.jsonl

EXPOSE 8787
USER appuser
CMD ["/app/stack-site"]
