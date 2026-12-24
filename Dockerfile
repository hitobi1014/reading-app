# API 서버(apps/api) 이미지. Cloud Run은 Dockerfile이 있는 폴더를 기준으로 빌드하므로 저장소 맨 위에 둔다
FROM node:24-slim AS build
WORKDIR /repo
RUN npm install -g pnpm@10.28.0
COPY . .
RUN pnpm install --frozen-lockfile --filter api
RUN pnpm --filter api build
RUN pnpm --filter api deploy --prod --legacy --ignore-scripts /out

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/api/dist ./dist
USER node
CMD ["node", "dist/main.js"]
