FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY dist/index.html dist/style.css dist/app.js dist/model.mjs /usr/share/nginx/html/
COPY dist/assets/ /usr/share/nginx/html/assets/
