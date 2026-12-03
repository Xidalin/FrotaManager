# syntax=docker/dockerfile:1

# Etapa 1: instala dependências, gera Prisma Client e compila o TypeScript
FROM node:22-bookworm-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma.config.ts tsconfig.json tsconfig.build.json ./
COPY prisma ./prisma

RUN npm ci

COPY src ./src
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm run build

# Etapa 2: imagem final enxuta apenas com runtime e código compilado
FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

COPY --from=builder --chown=node:node /app/dist ./dist

USER node
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "const p=process.env.PORT||3001;fetch('http://127.0.0.1:'+p+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/server.js"]
