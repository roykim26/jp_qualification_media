FROM node:24-slim AS build
WORKDIR /app
# T04: the commit being built. CI/compose inject it so a running container can
# answer "which Git SHA is this?" through /version. Defaults to "unknown" for
# local builds that do not care.
ARG BUILD_SHA=unknown
RUN npm install -g pnpm@11.16.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY apps ./apps
COPY services ./services
COPY packages ./packages
RUN pnpm install --frozen-lockfile && pnpm run build
# tsc emits JS only, so the SQL migrations must be copied into dist explicitly.
RUN cp -r apps/web/public dist/apps/web/public \
 && cp -r packages/db/migrations dist/packages/db/migrations

FROM node:24-slim
WORKDIR /app
ARG BUILD_SHA=unknown
ENV NODE_ENV=production
# Runtime-visible build identity; read by apps/web/src/server.ts /version.
ENV BUILD_SHA=${BUILD_SHA}
RUN npm install -g pnpm@11.16.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod
COPY --from=build /app/dist ./dist
COPY config ./config
# Operator commands (read-only role provisioning and verification) run inside
# the deployed api container, so the scripts must ship with the image.
COPY scripts ./scripts
EXPOSE 3000 4100
CMD ["node", "dist/apps/web/src/server.js"]
