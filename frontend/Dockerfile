FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Runs nginx as a non-root user on port 8080.
FROM nginxinc/nginx-unprivileged:1.31-alpine-slim AS runtime
LABEL org.opencontainers.image.title="quickforms-frontend" \
      org.opencontainers.image.description="QuickForms web UI and reverse proxy"
# Security patches published since the base image was built.
USER root
RUN apk upgrade --no-cache
USER 101
# Rendered into the configuration at start-up, so one image works everywhere.
ENV API_UPSTREAM=http://backend:5001
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
