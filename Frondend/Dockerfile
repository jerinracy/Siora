# syntax=docker/dockerfile:1
# ---------------------------------------------------------------------------
# Siora storefront - React 19 + Vite production build served by nginx.
#
# Multi-stage: the Node toolchain and node_modules exist only in the builder;
# the runtime image ships just nginx and the compiled static assets.
# ---------------------------------------------------------------------------

# ---------- Stage 1: build the static bundle ----------
FROM node:22-alpine AS builder

ENV CI=true

WORKDIR /app

# Lockfile-driven install so the image is reproducible from package-lock.json.
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json vite.config.js tailwind.config.js postcss.config.js \
     eslint.config.js index.html .prettierrc ./
COPY public ./public
COPY src ./src

# Vite inlines import.meta.env at BUILD time, so this is baked into the
# JavaScript bundle. A relative "/api" keeps the bundle host-agnostic: the
# browser calls the same origin it loaded the page from and nginx proxies it
# to the API. That also removes CORS from the request path entirely.
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

# Compile-time type check + production bundle (package.json: tsc && vite build)
RUN npm run build

# ---------- Stage 2: nginx runtime ----------
FROM nginx:1.27-alpine AS runtime

RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/siora.conf
COPY --from=builder /app/dist /usr/share/nginx/html
RUN chmod -R a+rX /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1/healthz >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]