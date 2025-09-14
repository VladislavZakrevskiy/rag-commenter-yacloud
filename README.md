# RAG Commenter Bot

Telegram бот для автоматического анализа и комментирования постов в каналах с использованием RAG (Retrieval-Augmented Generation) и YandexGPT.

## Возможности

- 🤖 **Telegram бот** - автоматическое комментирование постов в каналах
- 📝 **3 типа постов** - обработка текста, текста+фото, текста+видео
- 🖼️ **Анализ изображений** - распознавание и описание фото через Yandex Vision
- 🔍 **Семантический поиск** - поиск релевантных постов по векторным представлениям
- 🤖 **Генерация комментариев** - создание осмысленных ответов с помощью YandexGPT Lite
- 💾 **Векторная база данных** - PostgreSQL с расширением pgvector для быстрого поиска
- ⏰ **Умные лимиты** - cooldown и ограничения на количество комментариев
- 📊 **Аналитика** - статистика работы бота и трендов
- 🐳 **Docker/Podman** - полная контейнеризация для легкого развертывания

## Архитектура

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│  Telegram Bot   │    │   RAG System     │    │   Yandex Cloud  │
│                 │    │                  │    │                 │
│  ┌─────────────┐│    │  ┌─────────────┐ │    │  ┌─────────────┐│
│  │ Text Posts  ││───▶│  │ Embedding   │ │───▶│  │ YandexGPT   ││
│  └─────────────┘│    │  │ Service     │ │    │  │ Lite        ││
│  ┌─────────────┐│    │  └─────────────┘ │    │  └─────────────┘│
│  │Text + Photo ││───▶│                  │    │                 │
│  └─────────────┘│    │  ┌─────────────┐ │    │  ┌─────────────┐│
│  ┌─────────────┐│    │  │ Vector      │ │    │  │ Vision API  ││
│  │Text + Video ││───▶│  │ Search      │ │    │  │ (Images)    ││
│  └─────────────┘│    │  └─────────────┘ │    │  └─────────────┘│
└─────────────────┘    │                  │    │                 │
                       │  ┌─────────────┐ │    │  ┌─────────────┐│
┌─────────────────┐    │  │ Comment     │ │    │  │ Embedding   ││
│   PostgreSQL    │◀───│  │ Generator   │ │    │  │ API         ││
│   + pgvector    │    │  └─────────────┘ │    │  └─────────────┘│
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## Технологический стек

- **Backend**: NestJS, TypeScript
- **Telegram Bot**: nestjs-telegraf, Telegraf
- **База данных**: PostgreSQL с pgvector
- **Кэширование**: Redis
- **AI/ML**: Yandex Foundation Models (YandexGPT Lite + Embedding API + Vision API)
- **Контейнеризация**: Docker/Podman
- **ORM**: TypeORM

## Быстрый старт

### 1. Клонирование и настройка

```bash
git clone <repository-url>
cd rag-commenter

# Копируем файл с переменными окружения
cp env.example .env
```

### 2. Настройка переменных окружения

Отредактируйте файл `.env`:

```bash
# Получите API ключ в Yandex Cloud Console
YANDEX_CLOUD_API_KEY=your_api_key_here
YANDEX_CLOUD_FOLDER_ID=your_folder_id_here

# Создайте бота через @BotFather в Telegram
TELEGRAM_BOT_TOKEN=your_bot_token_here

# Остальные настройки можно оставить по умолчанию для локальной разработки
```

### 2.1. Создание Telegram бота

1. Найдите [@BotFather](https://t.me/botfather) в Telegram
2. Отправьте команду `/newbot`
3. Следуйте инструкциям для создания бота
4. Скопируйте полученный токен в переменную `TELEGRAM_BOT_TOKEN`
5. Настройте права бота:
   ```
   /setprivacy - Disable (чтобы бот видел все сообщения)
   /setjoingroups - Enable (чтобы бот мог быть добавлен в группы)
   /setcommands - Установите список команд
   ```

### 2.2. Команды бота для BotFather

```
start - Запуск бота и приветствие
help - Справка по командам
stats - Статистика работы бота
config - Текущая конфигурация
status - Статус работы бота
analyze - Принудительный анализ поста (ответ на сообщение)
```

### 3. Запуск с Docker/Podman

```bash
# Запуск всех сервисов
npm run docker:up

# Просмотр логов
npm run docker:logs

# Остановка
npm run docker:down
```

### 4. Локальная разработка

```bash
# Установка зависимостей
npm install

# Запуск только базы данных
docker-compose up postgres redis -d

# Запуск в режиме разработки
npm run start:dev
```

## API Endpoints

### Управление постами

```http
# Создание поста
POST /posts
Content-Type: application/json

{
  "channelId": "@example_channel",
  "channelName": "Example Channel",
  "postId": "123",
  "messageText": "Текст поста из Telegram",
  "messageDate": "2024-01-01T12:00:00Z",
  "author": "Автор",
  "viewsCount": 1000
}

# Массовая загрузка постов
POST /posts/bulk
Content-Type: application/json

{
  "posts": [...]
}

# Поиск похожих постов
POST /posts/search
Content-Type: application/json

{
  "query": "Поисковый запрос",
  "limit": 10,
  "similarityThreshold": 0.7
}

# Получение постов канала
GET /posts/channel/@example_channel?limit=50&offset=0

# Статистика
GET /posts/stats/overview
```

### RAG система

```http
# Генерация комментария
POST /rag/generate-comment
Content-Type: application/json

{
  "query": "Что думают пользователи о новой функции?",
  "channelId": "@example_channel",
  "contextLimit": 5,
  "similarityThreshold": 0.7
}

# История комментариев
GET /rag/comments/history?limit=20&offset=0

# Комментарии к посту
GET /rag/comments/post/123

# Аналитика запросов
GET /rag/analytics/query-trends?days=7

# Статистика RAG
GET /rag/stats
```

## Как работает бот

### Типы постов и их обработка

#### 1️⃣ Только текст
```
Пост: "Новая версия React 19 включает множество улучшений производительности..."

Обработка:
1. Создание эмбеддинга текста
2. Поиск 10 релевантных постов в базе
3. Генерация комментария на основе найденного контекста
4. Отправка комментария к посту
```

#### 2️⃣ Текст + фото
```
Пост: "Посмотрите на новый дизайн интерфейса!" + [изображение UI]

Обработка:
1. Анализ изображения через Yandex Vision API
2. Извлечение описания и текста с изображения
3. Объединение текста поста + анализа изображения
4. Поиск релевантных постов по расширенному контексту
5. Генерация комментария с учетом визуального контента
```

#### 3️⃣ Текст + видео (или смешанные медиа)
```
Пост: "Демонстрация новой функции" + [видео + фото]

Обработка:
- Если есть фото: анализируется первое фото (как в случае 2)
- Если только видео: обрабатывается только текст (как в случае 1)
```

### Использование бота

#### Добавление в канал
1. Добавьте бота в канал как администратора
2. Дайте права на чтение и отправку сообщений
3. Бот автоматически начнет анализировать новые посты

#### Команды бота
```bash
/start - Приветствие и информация о боте
/help - Подробная справка по всем функциям
/stats - Статистика работы (посты, комментарии, производительность)
/config - Текущие настройки обработки
/status - Статус работы и uptime
/analyze - Принудительный анализ (ответить на пост)
```

#### Пример взаимодействия
```
👤 Пользователь публикует пост:
"Что думаете о новых возможностях ИИ в разработке?"

🤖 Бот анализирует:
- Находит 8 релевантных постов об ИИ в разработке
- Генерирует комментарий на основе найденного контекста
- Проверяет лимиты (cooldown 5 минут, не более 10 комментариев в час)

💬 Бот отвечает:
"Интересная тема! Судя по обсуждениям в канале, ИИ действительно 
меняет подходы к разработке. Особенно заметны улучшения в 
автодополнении кода и автоматизации тестирования. 

Основано на анализе 8 похожих постов"
```

## API для управления ботом

### Статистика бота
```bash
GET /telegram-bot/stats
# Возвращает полную статистику работы

GET /telegram-bot/health
# Проверка здоровья бота
```

### Конфигурация
```bash
GET /telegram-bot/config
# Текущие настройки обработки

PUT /telegram-bot/config
{
  "minTextLength": 30,
  "maxTextLength": 3000,
  "commentCooldown": 600,
  "maxCommentsPerHour": 5
}
# Обновление настроек
```

### Управление
```bash
POST /telegram-bot/reset-daily-stats
# Сброс дневной статистики

POST /telegram-bot/cleanup-cooldowns
# Очистка старых записей cooldown
```

## Примеры использования REST API

### 1. Загрузка постов из Telegram

```typescript
const posts = [
  {
    messageId: 1001,
    chatId: "@tech_news",
    chatTitle: "Tech News",
    text: "Новая версия React 19 включает множество улучшений...",
    date: "2024-01-15T10:30:00Z",
    postType: "text_only",
    views: 5420
  }
];

const response = await fetch('/posts/bulk', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ posts })
});
```

### 2. Генерация комментария

```typescript
const response = await fetch('/rag/generate-comment', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    query: "Какие основные преимущества React 19?",
    channelId: "@tech_news",
    contextLimit: 5
  })
});

const result = await response.json();
console.log(result.comment); // Сгенерированный комментарий
console.log(result.contextPosts); // Использованные для контекста посты
```

### 3. Поиск релевантных постов

```typescript
const response = await fetch('/posts/search', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    query: "искусственный интеллект машинное обучение",
    limit: 10,
    similarityThreshold: 0.8
  })
});

const similarPosts = await response.json();
```

## Конфигурация Yandex Cloud

### 1. Создание сервисного аккаунта

```bash
# Создание сервисного аккаунта
yc iam service-account create --name rag-commenter

# Назначение роли
yc resource-manager folder add-access-binding <folder-id> \
  --role ai.languageModels.user \
  --subject serviceAccount:<service-account-id>

# Создание API ключа
yc iam api-key create --service-account-name rag-commenter
```

### 2. Настройка моделей

- **YandexGPT Lite**: `gpt://<folder-id>/yandexgpt-lite/latest`
- **Text Embedding**: `doc://<folder-id>/text-search-doc/latest`

## Мониторинг и отладка

### Логи приложения

```bash
# Просмотр логов всех сервисов
docker-compose logs -f

# Логи конкретного сервиса
docker-compose logs -f app
docker-compose logs -f postgres
```

### Подключение к базе данных

```bash
# Подключение к PostgreSQL
docker-compose exec postgres psql -U rag_user -d rag_commenter

# Проверка расширения pgvector
SELECT * FROM pg_extension WHERE extname = 'vector';

# Просмотр таблиц
\dt
```

### Статистика системы

```bash
# Статистика постов
curl http://localhost:3000/posts/stats/overview

# Статистика RAG
curl http://localhost:3000/rag/stats

# Тренды запросов
curl http://localhost:3000/rag/analytics/query-trends?days=7
```

## Разработка

### Структура проекта

```
src/
├── common/
│   ├── dto/              # Data Transfer Objects
│   ├── entities/         # TypeORM сущности
│   └── interfaces/       # TypeScript интерфейсы
├── modules/
│   ├── yandex-gpt/      # Интеграция с Yandex Cloud
│   ├── document/        # Управление постами
│   └── rag/             # RAG система
├── app.module.ts        # Главный модуль
└── main.ts             # Точка входа
```

### Добавление новых функций

1. Создайте новый модуль в `src/modules/`
2. Добавьте необходимые сущности в `src/common/entities/`
3. Создайте DTO в `src/common/dto/`
4. Зарегистрируйте модуль в `app.module.ts`

### Тестирование

```bash
# Запуск тестов
npm run test

# Тесты с покрытием
npm run test:cov

# E2E тесты
npm run test:e2e
```

## Производственное развертывание

### 1. Подготовка

```bash
# Сборка продакшн образа
docker build -t rag-commenter:latest .

# Или с помощью docker-compose
docker-compose -f docker-compose.prod.yml build
```

### 2. Переменные окружения для продакшена

```bash
NODE_ENV=production
DATABASE_URL=postgresql://user:password@db-host:5432/rag_commenter
YANDEX_CLOUD_API_KEY=your_production_api_key
```

### 3. Мониторинг

- Настройте логирование в внешнюю систему (ELK, Grafana)
- Добавьте health checks для контейнеров
- Настройте алерты на ошибки API

## Лицензия

MIT License

## Поддержка

Если у вас есть вопросы или предложения, создайте issue в репозитории проекта.
