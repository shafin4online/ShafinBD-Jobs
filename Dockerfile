FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
COPY vendor ./vendor
RUN npm install

COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
COPY vendor ./vendor
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/build ./build
COPY --from=builder /app/db ./db

EXPOSE 3000
CMD ["node", "build/server.cjs"]
