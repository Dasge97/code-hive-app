FROM node:22-bookworm-slim AS client-build
WORKDIR /app/client
COPY client/package.json client/package-lock.json* ./
RUN npm install
COPY client ./
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=3200
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends docker.io docker-compose \
  && rm -rf /var/lib/apt/lists/*
COPY server/package.json server/package-lock.json* ./server/
RUN npm --prefix server install --omit=dev
COPY server ./server
COPY --from=client-build /app/client/dist ./client/dist
EXPOSE 3200
CMD ["node", "server/src/index.js"]
