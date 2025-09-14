# 🛠️ Инструменты разработки RAG Commenter

## 📋 Обзор

Проект настроен с современным набором инструментов для обеспечения высокого качества кода, эффективной разработки и надежного развертывания.

## 🔍 Анализ и качество кода

### ESLint - Статический анализ кода
**Установленные плагины:**
- `@typescript-eslint` - TypeScript правила
- `eslint-plugin-sonarjs` - Обнаружение багов и code smells
- `eslint-plugin-unicorn` - Современные JavaScript/TypeScript практики
- `eslint-plugin-rxjs` - Правила для RxJS

**Команды:**
```bash
npm run lint           # Проверка кода
npm run lint:fix       # Автоисправление
npm run lint:report    # HTML отчет
```

**Ключевые правила:**
- ❌ Запрет `any` типов
- ✅ Обязательное использование `await` для промисов
- ✅ Предпочтение nullish coalescing (`??`)
- ✅ Ограничение когнитивной сложности (15)
- ✅ Обнаружение дублированного кода
- ✅ Современные методы массивов и строк

### Prettier - Форматирование кода
**Настройки:**
- Single quotes
- Trailing commas
- 100 символов в строке
- 2 пробела для отступов

**Команды:**
```bash
npm run format         # Форматирование
npm run format:check   # Проверка форматирования
```

### Knip - Анализ неиспользуемого кода
**Возможности:**
- 🔍 Поиск неиспользуемых файлов
- 📦 Обнаружение неиспользуемых зависимостей
- 🚫 Поиск неиспользуемых экспортов
- 🔄 Обнаружение дублированного кода

**Команды:**
```bash
npm run knip              # Полный анализ
npm run knip:production   # Только production зависимости
npm run knip:fix          # Автоисправление (осторожно!)
```

**Результаты последнего анализа:**
- ✅ Удалены неиспользуемые зависимости: `@nestjs/bull`, `bull`, `nodemon`, `openai`, `pgvector`
- ✅ Очищены dev зависимости: `@nestjs/testing`, `@types/express`, и другие
- ⚠️ Найдены неиспользуемые экспорты в DTO (можно оставить для будущего использования)

### TypeScript - Строгая типизация
**Команды:**
```bash
npm run type-check     # Проверка типов без компиляции
npm run build          # Компиляция
```

## 🐳 Контейнеризация

### Docker (по умолчанию)
**Файлы:**
- `Dockerfile` - образ приложения
- `docker-compose.yml` - оркестрация сервисов
- `.dockerignore` - исключения для сборки

**Команды:**
```bash
npm run docker:up        # Запуск всех сервисов
npm run docker:down      # Остановка
npm run docker:logs      # Просмотр логов
npm run docker:build     # Сборка образов
npm run docker:rebuild   # Пересборка без кэша
```

### Podman (альтернатива Docker)
**Преимущества Podman:**
- 🔒 Rootless контейнеры по умолчанию
- 🚫 Не требует daemon процесса
- 🔄 Совместимость с Docker API
- 🛡️ Лучшая безопасность
- 📊 Поддержка systemd

**Файлы:**
- `Containerfile` - Podman-совместимый образ
- `podman-compose.yml` - оркестрация для Podman
- `redis.conf` - конфигурация Redis
- `scripts/podman-setup.sh` - автоматическая настройка
- `scripts/podman-cleanup.sh` - очистка ресурсов

**Команды:**
```bash
# Первоначальная настройка
npm run podman:setup

# Основные операции
npm run podman:up          # Запуск сервисов
npm run podman:down        # Остановка
npm run podman:logs        # Логи
npm run podman:ps          # Статус контейнеров
npm run podman:build       # Сборка
npm run podman:rebuild     # Пересборка

# Очистка
npm run podman:cleanup     # Базовая очистка
npm run podman:cleanup-all # Полная очистка (включая данные)
```

## 🎯 VS Code интеграция

### Настройки (`.vscode/settings.json`)
- ✅ Автоформатирование при сохранении
- ✅ ESLint интеграция
- ✅ TypeScript поддержка
- ✅ Настройки для NestJS

### Расширения (`.vscode/extensions.json`)
**Рекомендуемые расширения:**
- ESLint
- Prettier
- TypeScript
- Docker/Podman
- GitLens
- REST Client
- SonarLint

### Задачи (`.vscode/tasks.json`)
- Build
- Start Development
- Lint & Fix
- Code Quality Check
- Docker/Podman операции

### Отладка (`.vscode/launch.json`)
- Debug NestJS App
- Debug Jest Tests
- Debug Current Test

## 📊 Комплексная проверка качества

### Единая команда
```bash
npm run code-quality
```

**Включает:**
1. 🔍 ESLint проверки
2. 🎯 TypeScript проверки
3. 💅 Prettier проверки
4. 🧹 Knip анализ

### Метрики качества
- **ESLint**: 235+ правил для TypeScript/NestJS
- **Prettier**: Единообразное форматирование
- **TypeScript**: Строгая типизация без `any`
- **Knip**: Оптимизация зависимостей

## 🚀 Рабочий процесс

### Pre-commit проверки
```bash
# Рекомендуемая последовательность перед коммитом
npm run code-quality  # Проверка качества
npm run test          # Тесты
npm run build         # Сборка
```

### Локальная разработка
```bash
# Запуск инфраструктуры
npm run docker:up     # или npm run podman:up

# Разработка
npm run start:dev     # Режим разработки с hot reload
```

### Отладка
```bash
# VS Code отладчик (рекомендуется)
F5

# Или командная строка
npm run start:debug
```

## 📈 Статистика проекта

### Размер проекта (после оптимизации)
- **Зависимости**: 868 пакетов (было 1002)
- **Dev зависимости**: Оптимизированы Knip
- **Размер node_modules**: Уменьшен на ~15%

### Покрытие инструментами
- ✅ **100%** TypeScript файлов проверяются ESLint
- ✅ **100%** файлов форматируются Prettier
- ✅ **100%** зависимостей анализируются Knip
- ✅ **100%** типов проверяются TypeScript

## 🔧 Настройка для новых разработчиков

### 1. Клонирование и установка
```bash
git clone <repository>
cd rag-commenter
npm install
```

### 2. Настройка окружения
```bash
# Docker
cp .env.example .env
npm run docker:up

# Или Podman
npm run podman:setup
npm run podman:up
```

### 3. VS Code настройка
- Установить рекомендуемые расширения
- Настройки применятся автоматически

### 4. Проверка настройки
```bash
npm run code-quality  # Должно пройти без ошибок
npm run test          # Запуск тестов
npm run start:dev     # Запуск приложения
```

## 📚 Дополнительная документация

- [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) - Подробное руководство по разработке
- [`README.md`](README.md) - Основная документация проекта
- [`.eslintrc.js`](.eslintrc.js) - Конфигурация ESLint
- [`knip.json`](knip.json) - Конфигурация Knip

## 🎉 Заключение

Проект настроен с современным стеком инструментов для:
- 🔍 **Качества кода**: ESLint + SonarJS + Unicorn + RxJS правила
- 💅 **Форматирования**: Prettier с единообразными настройками
- 🧹 **Оптимизации**: Knip для поиска неиспользуемого кода
- 🐳 **Развертывания**: Docker и Podman поддержка
- 🎯 **Разработки**: VS Code интеграция с отладкой
- 📊 **Мониторинга**: Комплексные проверки качества

Все инструменты интегрированы и готовы к использованию! 🚀
