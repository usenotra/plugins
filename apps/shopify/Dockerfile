# Build from the workspace root with docker build -f apps/shopify/Dockerfile .
FROM oven/bun:1.5.0-slim AS bun
FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json bun.lock ./
COPY apps/shopify/package.json apps/shopify/
COPY apps/woocommerce/package.json apps/woocommerce/
COPY apps/framer/package.json apps/framer/
COPY packages/core/package.json packages/core/
RUN bun install --frozen-lockfile --filter '@notra-plugins/shopify...'

COPY packages/core packages/core
COPY apps/shopify apps/shopify
WORKDIR /app/apps/shopify
RUN bun run prisma generate && bun run build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["bun", "run", "docker-start"]
