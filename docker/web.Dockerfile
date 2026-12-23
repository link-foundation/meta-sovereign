# Web/API microservice (R-F7).
# Runs `meta-sovereign serve` against a mounted data volume.
FROM node:26.15.0-alpine@sha256:df75aada7d777a1df91caffb68473c444bd6c9704280d878e6d66b4f638a58d3 AS web

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm install --global npm@12.2.3 && npm ci --omit=dev
COPY js/src ./js/src
COPY js/bin ./js/bin
RUN install -d -o node -g node -m 0700 /data

ENV STORE_DIR=/data
VOLUME ["/data"]
EXPOSE 8787
CMD ["node", "js/bin/meta-sovereign.js", "serve", "--port=8787", "--store=/data"]
