FROM nginx:stable-alpine
COPY dist/ /usr/share/nginx/html/
EXPOSE 8080 8443
ENTRYPOINT ["nginx", "-g", "daemon off;"]
