# ═════════════════════════════════════════════════════════════
# WebGuard AI — Frontend Dockerfile
# Multi-stage: deps → development → build → production (Nginx)
# ═════════════════════════════════════════════════════════════

# ─────────────────────────────────────────────
# Stage 1: Dependencies
# ─────────────────────────────────────────────
FROM node:20-alpine AS deps

WORKDIR /app

RUN apk add --no-cache libc6-compat

COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund


# ─────────────────────────────────────────────
# Stage 2: Development (used by docker-compose with hot reload)
# ─────────────────────────────────────────────
FROM node:20-alpine AS development

WORKDIR /app

RUN apk add --no-cache libc6-compat

COPY --from=deps /app/node_modules ./node_modules
COPY . .

EXPOSE 5173

ENV HOST=0.0.0.0
ENV PORT=5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]


# ─────────────────────────────────────────────
# Stage 3: Builder
# ─────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache libc6-compat

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build-time env vars — pass with --build-arg
ARG VITE_API_URL=http://localhost:8000
ARG VITE_WS_URL=ws://localhost:8000
ARG VITE_APP_NAME="WebGuard AI"
ARG VITE_ENV=production
ARG VITE_ENABLE_MOCK_API=false
ARG VITE_SENTRY_DSN=""
ARG VITE_FEATURE_PDF_EXPORT=true
ARG VITE_FEATURE_API_KEYS=true
ARG VITE_FEATURE_REGISTRATION=true

ENV VITE_API_URL=$VITE_API_URL \
    VITE_WS_URL=$VITE_WS_URL \
    VITE_APP_NAME=$VITE_APP_NAME \
    VITE_ENV=$VITE_ENV \
    VITE_ENABLE_MOCK_API=$VITE_ENABLE_MOCK_API \
    VITE_SENTRY_DSN=$VITE_SENTRY_DSN \
    VITE_FEATURE_PDF_EXPORT=$VITE_FEATURE_PDF_EXPORT \
    VITE_FEATURE_API_KEYS=$VITE_FEATURE_API_KEYS \
    VITE_FEATURE_REGISTRATION=$VITE_FEATURE_REGISTRATION

RUN npm run build


# ─────────────────────────────────────────────
# Stage 4: Production (Nginx)
# ─────────────────────────────────────────────
FROM nginx:1.27-alpine AS production

# Remove default Nginx config
RUN rm -rf /etc/nginx/conf.d/default.conf

# Copy custom Nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy built assets
COPY --from=builder /app/dist /usr/share/nginx/html

# Non-root user
RUN addgroup -g 1001 -S webguard && \
    adduser -S webguard -u 1001 -G webguard && \
    chown -R webguard:webguard /usr/share/nginx/html /var/cache/nginx /var/log/nginx && \
    touch /var/run/nginx.pid && \
    chown -R webguard:webguard /var/run/nginx.pid

USER webguard

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
