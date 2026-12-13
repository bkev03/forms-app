# One image for the API, the worker and the seed scripts; the command differs.
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-alpine AS runtime
LABEL org.opencontainers.image.title="quickforms-backend" \
      org.opencontainers.image.description="QuickForms API and background worker"
# Security patches published since the base image was built. The package
# managers are not needed at run time and only widen the attack surface.
RUN apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-*
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src

ARG APP_VERSION=dev
ARG GIT_SHA=unknown
ENV NODE_ENV=production \
    PORT=5001 \
    APP_VERSION=$APP_VERSION \
    GIT_SHA=$GIT_SHA

USER node
EXPOSE 5001
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
    CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/healthz`).then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# Exec form, so SIGTERM reaches Node and the graceful shutdown runs.
CMD ["node", "src/server.js"]
