FROM node:24-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY apps/api/prisma apps/api/prisma

RUN npm install --ignore-scripts

COPY . .

RUN npm --workspace @platform/api run prisma:generate && npm run build:shared && npm --workspace @platform/api run build

FROM node:24-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app ./

EXPOSE 4000
CMD ["npm", "--workspace", "@platform/api", "run", "start"]
