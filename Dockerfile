FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json index.html *.config.ts ./
COPY src/ ./src/
COPY server/ ./server/
COPY shared/ ./shared/
COPY tests/ ./tests/
RUN npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    SESAME_DB=/app/data/programs.sqlite
WORKDIR /app

# Use the host's Avahi resolver for changing LAN .local addresses.
# No daemon, multicast networking, or extra privileges run in this container.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libnss-mdns \
    && sed -i 's/^hosts:.*/hosts: files mdns4_minimal [NOTFOUND=return] dns/' /etc/nsswitch.conf \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && install -d -o node -g node /app/data
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/shared ./shared
COPY tsconfig.json ./

USER node
EXPOSE 3000
CMD ["node", "--import", "tsx", "server/index.ts"]
