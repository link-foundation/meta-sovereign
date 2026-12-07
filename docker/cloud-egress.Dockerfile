FROM node:26.14.0-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb

RUN apk add --no-cache iptables
COPY docker/cloud-egress.sh /usr/local/bin/cloud-egress
ENTRYPOINT ["/bin/sh", "/usr/local/bin/cloud-egress"]
