# syntax=docker/dockerfile:1

# ---- build: install every workspace dependency and compile both halves ----
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci
COPY tsconfig*.json ./
COPY server server
COPY web web
RUN npm run build

# ---- deps: runtime dependencies only ----
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --omit=dev --workspace=@open-kitchen/server --include-workspace-root \
    && npm cache clean --force

# ---- runtime ----
FROM node:22-bookworm-slim AS runtime
LABEL org.opencontainers.image.title="Open Kitchen" \
      org.opencontainers.image.description="Self-hosted recipe manager: write recipes, search by what is in your fridge, cook step by step." \
      org.opencontainers.image.source="https://github.com/jirkacepelka/openkitchen" \
      org.opencontainers.image.licenses="MIT"

ENV NODE_ENV=production \
    OK_PORT=8080 \
    OK_HOST=0.0.0.0 \
    OK_DATA_DIR=/data \
    OK_WEB_DIR=/app/web/dist

WORKDIR /app
COPY --from=deps  /app/node_modules ./node_modules
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/web/dist ./web/dist
COPY package.json ./
COPY server/package.json ./server/
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh && mkdir -p /data/media

VOLUME ["/data"]
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.OK_PORT||8080)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server/dist/index.js"]
