# One image for the API, the worker, the migrations and the admin web app (the compose file picks the command).
FROM node:22-bookworm-slim
ENV CI=1 NEXT_TELEMETRY_DISABLED=1
# NestJS 12 ships as ES modules that the CommonJS build loads with require(), which needs Node 22.12 or newer. Fail the build
# (the running containers stay as they are) instead of starting an API that cannot load.
RUN node -e "const [major, minor] = process.versions.node.split('.').map(Number); if (major < 22 || (major === 22 && minor < 12)) { console.error('This image has Node ' + process.versions.node + '; NestJS 12 needs 22.12 or newer.'); process.exit(1); }"
RUN corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile --filter @timekeeper/api... --filter @timekeeper/web... \
 && pnpm --filter @timekeeper/domain build \
 && pnpm --filter @timekeeper/api build \
 && pnpm --filter @timekeeper/web build
ENV NODE_ENV=production
USER node
