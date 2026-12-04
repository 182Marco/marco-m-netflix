# Frontend image: build the Vue app, serve the static files with nginx.
# VUE_APP_* values are read at BUILD time (they end up in the JavaScript bundle).
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VUE_APP_CHAT_API_URL
ARG VUE_APP_TMDB_API_KEY
ARG VUE_APP_TMDB_BASE_URL
RUN npm run build

FROM nginx:1.31-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
