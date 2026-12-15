# For Fly.io (`make fly`). Rooms are saved on the volume mounted at /data.
FROM node:22-alpine
WORKDIR /app
COPY . .
ENV PORT=8080 HOST=0.0.0.0 DATA_DIR=/data TRUST_PROXY=1
EXPOSE 8080
CMD ["node", "server.js"]
