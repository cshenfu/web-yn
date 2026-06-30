FROM nginx:alpine
# 删除nginx默认静态页面
RUN rm -rf /usr/share/nginx/html/*
# 本地打包dist复制到容器网页目录
COPY dist /usr/share/nginx/html
# 覆盖自定义55000端口nginx配置
COPY nginx.conf /etc/nginx/conf.d/default.conf
# 声明容器内部使用55000端口
EXPOSE 55000
# 前台运行nginx防止容器退出
CMD ["nginx", "-g", "daemon off;"]