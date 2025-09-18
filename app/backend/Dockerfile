FROM node:20-alpine AS deps
WORKDIR /usr/src/app
COPY package.json ./
RUN corepack enable && corepack prepare pnpm@latest --activate && pnpm install

FROM node:20-alpine AS build
WORKDIR /usr/src/app
COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY . .
RUN corepack enable && pnpm build

FROM node:20-alpine
WORKDIR /usr/src/app
ENV NODE_ENV=production
COPY --from=build /usr/src/app/build ./build
COPY package.json ./
COPY --from=deps /usr/src/app/node_modules ./node_modules
EXPOSE 4000
CMD ["node", "build/index.js"]
