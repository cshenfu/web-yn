# 构建阶段：Node 打包前端静态资源
FROM docker.wh-ge.com/node:20-alpine AS builder
WORKDIR /build
ARG NPM_SCRIPT=build
COPY package.json package-lock.json ./
RUN npm config set registry https://nexus.wh-ge.com/repository/npm-group \
    && npm ci --legacy-peer-deps
COPY . .
RUN npm run ${NPM_SCRIPT}

# 运行阶段：nginx 托管 dist
FROM docker.wh-ge.com/nginx:1.25-alpine
LABEL app="yunnan-web"
ENV TZ=Asia/Shanghai
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /build/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
