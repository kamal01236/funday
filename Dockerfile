# For Fly.io (`make fly`). Rooms are saved on the volume mounted at /data.
FROM node:22-alpine
WORKDIR /app
COPY . .
ENV PORT=8080 HOST=0.0.0.0 DATA_DIR=/data TRUST_PROXY=1
# The machine has 256 MB (fly.toml [[vm]]). Cap the JavaScript heap well below that so Node collects garbage early instead of growing.
ENV NODE_OPTIONS=--max-old-space-size=160
EXPOSE 8080
CMD ["node", "server.js"]
