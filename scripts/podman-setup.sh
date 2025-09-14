#!/bin/bash

# Скрипт для настройки Podman окружения для RAG Commenter
# Использование: ./scripts/podman-setup.sh

set -e

echo "🚀 Настройка Podman окружения для RAG Commenter..."

# Проверка установки Podman
if ! command -v podman &> /dev/null; then
    echo "❌ Podman не установлен. Установите Podman:"
    echo "   macOS: brew install podman"
    echo "   Ubuntu: sudo apt-get install podman"
    echo "   Fedora: sudo dnf install podman"
    exit 1
fi

# Проверка установки podman-compose
if ! command -v podman-compose &> /dev/null; then
    echo "⚠️  podman-compose не найден. Устанавливаем..."
    pip3 install podman-compose
fi

# Создание Podman машины (только для macOS)
if [[ "$OSTYPE" == "darwin"* ]]; then
    echo "🍎 Настройка Podman машины для macOS..."

    # Проверяем, существует ли машина
    if ! podman machine list | grep -q "podman-machine-default.*Currently running"; then
        echo "📦 Создание и запуск Podman машины..."
        podman machine init --memory=4096 --cpus=2 --disk-size=20
        podman machine start
    else
        echo "✅ Podman машина уже запущена"
    fi
fi

# Создание необходимых директорий
echo "📁 Создание директорий..."
mkdir -p documents logs

# Проверка .env файла
if [ ! -f .env ]; then
    echo "⚠️  Файл .env не найден. Копируем из примера..."
    if [ -f .env.example ]; then
        cp .env.example .env
        echo "📝 Отредактируйте файл .env с вашими настройками"
    else
        echo "❌ Файл .env.example не найден!"
        exit 1
    fi
fi

# Создание Podman сети
echo "🌐 Создание Podman сети..."
podman network exists rag-network || podman network create rag-network

# Создание Podman томов
echo "💾 Создание Podman томов..."
podman volume exists postgres_data || podman volume create postgres_data
podman volume exists redis_data || podman volume create redis_data

echo "✅ Настройка Podman окружения завершена!"
echo ""
echo "🎯 Следующие шаги:"
echo "   1. Отредактируйте .env файл с вашими настройками"
echo "   2. Запустите: npm run podman:up"
echo "   3. Проверьте статус: npm run podman:ps"
echo ""
echo "📚 Полезные команды:"
echo "   npm run podman:up    - Запуск всех сервисов"
echo "   npm run podman:down  - Остановка всех сервисов"
echo "   npm run podman:logs  - Просмотр логов"
echo "   npm run podman:ps    - Статус контейнеров"
