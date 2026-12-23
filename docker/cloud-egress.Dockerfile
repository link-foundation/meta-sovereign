FROM node:26.15.0-alpine@sha256:df75aada7d777a1df91caffb68473c444bd6c9704280d878e6d66b4f638a58d3

RUN apk add --no-cache iptables
COPY docker/cloud-egress.sh /usr/local/bin/cloud-egress
ENTRYPOINT ["/bin/sh", "/usr/local/bin/cloud-egress"]
