# Web/API microservice (R-F7).
# Runs `meta-sovereign serve` against a mounted data volume.
FROM node:26.14.0-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb AS web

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
