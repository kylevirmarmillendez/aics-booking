FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV HTTPS_PORT=3443
ARG BACKEND_API_URL=http://app:8000
ENV BACKEND_API_URL=${BACKEND_API_URL}

RUN apk add --no-cache openssl \
  && mkdir -p /app/certs \
  && openssl req -x509 -newkey rsa:2048 -nodes -sha256 \
    -days 3650 \
    -subj "/CN=aics-booking" \
    -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
    -keyout /app/certs/localhost-key.pem \
    -out /app/certs/localhost.pem \
  && chown -R node:node /app/certs

COPY package*.json ./
RUN npm ci --include=dev
COPY --chown=node:node . .
RUN npm run build \
  && npm prune --omit=dev \
  && npm cache clean --force \
  && chown -R node:node .next

USER node
EXPOSE 3000 3443
CMD ["node", "server.mjs"]
