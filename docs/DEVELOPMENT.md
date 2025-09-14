# Руководство по разработке RAG Commenter

## 🛠️ Инструменты разработки

### ESLint + Prettier
Проект настроен с крутым набором правил для обеспечения высокого качества кода:

```bash
# Проверка кода
npm run lint

# Автоисправление
npm run lint:fix

# Генерация HTML отчета
npm run lint:report

# Форматирование кода
npm run format

# Проверка форматирования
npm run format:check
```

### Knip - Анализ неиспользуемого кода

Knip помогает найти:
- Неиспользуемые файлы
- Неиспользуемые зависимости
- Неиспользуемые экспорты
- Дублированный код

```bash
# Полный анализ
npm run knip

# Анализ только production зависимостей
npm run knip:production

# Автоисправление (осторожно!)
npm run knip:fix
```

**Конфигурация Knip:**
- Файл: `knip.json`
- Настроен для NestJS проектов
- Игнорирует тестовые файлы и конфигурации
- Проверяет TypeScript, Jest, ESLint, Prettier

### Комплексная проверка качества

```bash
# Запуск всех проверок
npm run code-quality
```

Включает:
1. ESLint проверки
2. TypeScript проверки
3. Prettier проверки
4. Knip анализ

## 🐳 Контейнеризация

### Docker (по умолчанию)

```bash
# Запуск всех сервисов
npm run docker:up

# Остановка
npm run docker:down

# Просмотр логов
npm run docker:logs

# Пересборка
npm run docker:rebuild
```

### Podman (альтернатива Docker)

Podman - это daemonless контейнерная платформа, более безопасная альтернатива Docker.

#### Первоначальная настройка

```bash
# Автоматическая настройка окружения
npm run podman:setup
```

Скрипт выполнит:
- Проверку установки Podman
- Установку podman-compose (если нужно)
- Создание Podman машины (macOS)
- Создание необходимых сетей и томов
- Копирование .env файла

#### Основные команды

```bash
# Запуск всех сервисов
npm run podman:up

# Остановка
npm run podman:down

# Просмотр логов
npm run podman:logs

# Статус контейнеров
npm run podman:ps

# Пересборка
npm run podman:rebuild

# Очистка ресурсов
npm run podman:cleanup

# Полная очистка (включая данные)
npm run podman:cleanup-all
```

#### Особенности Podman

**Преимущества:**
- Не требует daemon процесса
- Rootless контейнеры по умолчанию
- Совместимость с Docker API
- Лучшая безопасность
- Поддержка systemd

**Файлы конфигурации:**
- `podman-compose.yml` - аналог docker-compose.yml
- `Containerfile` - аналог Dockerfile
- `redis.conf` - конфигурация Redis

## 🔧 VS Code интеграция

### Рекомендуемые расширения
Файл `.vscode/extensions.json` содержит список рекомендуемых расширений.

### Настройки
- Автоформатирование при сохранении
- ESLint интеграция
- TypeScript поддержка
- Отладка NestJS приложений

### Задачи (Tasks)
- `Ctrl+Shift+P` → "Tasks: Run Task"
- Доступные задачи: Build, Lint, Format, Test, Docker/Podman команды

### Отладка
- `F5` - запуск отладки NestJS приложения
- Настроены breakpoints для TypeScript
- Отладка Jest тестов

## 📊 Мониторинг качества кода

### Правила ESLint

**TypeScript правила:**
- Запрет `any` типов
- Обязательное использование `await` для промисов
- Предпочтение nullish coalescing (`??`)
- Строгая типизация

**SonarJS правила:**
- Ограничение когнитивной сложности (15)
- Обнаружение дублированного кода
- Предотвращение идентичных функций

**Unicorn правила:**
- Современные JavaScript/TypeScript практики
- Предотвращение сокращений в именах
- Использование современных методов массивов

**RxJS правила:**
- Правильное использование Observable
- Предотвращение утечек памяти
- Лучшие практики для асинхронного кода

### Метрики качества

```bash
# Генерация отчета ESLint
npm run lint:report
# Результат: eslint-report.html

# Анализ неиспользуемого кода
npm run knip
# Показывает статистику по файлам, зависимостям, экспортам

# Покрытие тестами
npm run test:cov
# Результат: coverage/lcov-report/index.html
```

## 🚀 Рабочий процесс разработки

### 1. Перед коммитом
```bash
# Проверка качества кода
npm run code-quality

# Запуск тестов
npm run test

# Проверка сборки
npm run build
```

### 2. Локальная разработка
```bash
# Запуск базы данных
npm run docker:up  # или npm run podman:up

# Запуск приложения в режиме разработки
npm run start:dev
```

### 3. Отладка
- Используйте VS Code отладчик (F5)
- Или запустите: `npm run start:debug`
- Подключитесь к порту 9229

### 4. Тестирование
```bash
# Все тесты
npm run test

# Тесты в watch режиме
npm run test:watch

# E2E тесты
npm run test:e2e

# Покрытие
npm run test:cov
```

## 📝 Соглашения по коду

### Именование файлов
- `kebab-case` для файлов
- `.service.ts`, `.controller.ts`, `.module.ts` суффиксы
- `.spec.ts` для тестов

### Структура проекта
```
src/
├── common/           # Общие компоненты
│   ├── dto/         # Data Transfer Objects
│   ├── entities/    # TypeORM сущности
│   └── interfaces/  # TypeScript интерфейсы
├── modules/         # Модули приложения
│   ├── document/    # Управление документами
│   ├── rag/         # RAG логика
│   ├── telegram-bot/ # Telegram бот
│   └── yandex-gpt/  # Yandex API
└── main.ts          # Точка входа
```

### TypeScript
- Строгая типизация (no `any`)
- Использование интерфейсов для объектов
- Nullable типы вместо `undefined`
- Предпочтение `const` assertions

### Комментарии
- JSDoc для публичных методов
- Inline комментарии для сложной логики
- TODO комментарии с указанием автора

## 🔍 Устранение неполадок

### Проблемы с Podman на macOS
```bash
# Перезапуск Podman машины
podman machine stop
podman machine start

# Проверка статуса
podman machine list
```

### Проблемы с базой данных
```bash
# Пересоздание базы данных
npm run docker:down
docker volume rm rag-commenter_postgres_data
npm run docker:up
```

### Проблемы с ESLint
```bash
# Очистка кэша ESLint
rm .eslintcache
npm run lint:fix
```

### Проблемы с TypeScript
```bash
# Очистка TypeScript кэша
rm -rf dist/
rm *.tsbuildinfo
npm run build
```
