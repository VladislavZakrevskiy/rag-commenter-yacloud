# Многоэтапная сборка для оптимизации размера образа
FROM node:18-alpine AS builder

WORKDIR /app

# Копируем файлы зависимостей
COPY package*.json ./
COPY tsconfig*.json ./

# Устанавливаем зависимости
RUN npm ci --only=production && npm cache clean --force

# Копируем исходный код
COPY src/ ./src/

# Собираем приложение
RUN npm run build

# Продакшн образ
FROM node:18-alpine AS production

WORKDIR /app

# Создаем пользователя для безопасности
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001

# Копируем зависимости и собранное приложение
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./

# Создаем директории для данных
RUN mkdir -p /app/documents && \
    chown -R nestjs:nodejs /app

USER nestjs

EXPOSE 3000

# Проверка здоровья приложения
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD node dist/health-check.js || exit 1

CMD ["node", "dist/main"]
