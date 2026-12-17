FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
RUN npm ci --no-audit --no-fund
COPY . .
# O servico grava sessao e configuracao na pasta atual: ela e o volume.
WORKDIR /app/sessoes
EXPOSE 4320
CMD ["/app/node_modules/.bin/tsx", "/app/src/index.ts"]
