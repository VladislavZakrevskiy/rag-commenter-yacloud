# Podman-совместимый Containerfile (аналог Dockerfile)
# Используем официальный Node.js образ
FROM node:20-alpine AS base

# Установка системных зависимостей
RUN apk add --no-cache \
    curl \
    git \
    python3 \
    make \
    g++ \
    && rm -rf /var/cache/apk/*

# Создание пользователя приложения для безопасности
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001

# Установка рабочей директории
WORKDIR /app

# Копирование файлов зависимостей
COPY package*.json ./
COPY tsconfig*.json ./
COPY nest-cli.json ./

# Установка зависимостей
RUN npm ci --only=production && npm cache clean --force

# Стадия разработки
FROM base AS development
RUN npm ci
COPY . .
EXPOSE 3000
USER nestjs
CMD ["npm", "run", "start:dev"]

# Стадия сборки
FROM base AS build
RUN npm ci
COPY . .
RUN npm run build && \
    npm prune --production

# Продакшн стадия
FROM node:20-alpine AS production

# Установка только необходимых системных зависимостей
RUN apk add --no-cache curl && \
    rm -rf /var/cache/apk/*

# Создание пользователя
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001

WORKDIR /app

# Копирование собранного приложения
COPY --from=build --chown=nestjs:nodejs /app/dist ./dist
COPY --from=build --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=nestjs:nodejs /app/package*.json ./

# Создание необходимых директорий
RUN mkdir -p documents logs && \
    chown -R nestjs:nodejs documents logs

# Переключение на пользователя приложения
USER nestjs

# Настройка переменных окружения
ENV NODE_ENV=production
ENV PORT=3000

# Открытие порта
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/health || exit 1

# Запуск приложения
CMD ["node", "dist/main.js"]
