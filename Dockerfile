# Bun runtime — same as local `bun run start`
FROM oven/bun:1

WORKDIR /app
ENV NODE_ENV=production

COPY package.json ./
RUN bun install --production

COPY tsconfig.json ./
COPY src ./src

# Fly.io sets PORT for [http_service]; index listens for health checks only.
CMD ["bun", "run", "start"]
