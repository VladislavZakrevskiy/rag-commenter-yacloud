#!/bin/bash

# Скрипт для очистки Podman ресурсов RAG Commenter
# Использование: ./scripts/podman-cleanup.sh [--all]

set -e

echo "🧹 Очистка Podman ресурсов RAG Commenter..."

# Остановка и удаление контейнеров
echo "🛑 Остановка контейнеров..."
podman-compose -f podman-compose.yml down --remove-orphans || true

# Удаление контейнеров по именам
echo "🗑️  Удаление контейнеров..."
podman rm -f rag-commenter-app rag-postgres rag-redis 2>/dev/null || true

# Удаление образов приложения
echo "🖼️  Удаление образов приложения..."
podman rmi rag-commenter_rag-app 2>/dev/null || true
podman rmi rag-commenter-rag-app 2>/dev/null || true

if [ "$1" == "--all" ]; then
    echo "💥 Полная очистка (включая данные)..."

    # Удаление томов
    echo "💾 Удаление томов..."
    podman volume rm postgres_data redis_data 2>/dev/null || true

    # Удаление сети
    echo "🌐 Удаление сети..."
    podman network rm rag-network 2>/dev/null || true

    # Удаление неиспользуемых образов
    echo "🖼️  Удаление неиспользуемых образов..."
    podman image prune -f

    # Удаление неиспользуемых томов
    echo "💾 Удаление неиспользуемых томов..."
    podman volume prune -f

    # Удаление неиспользуемых сетей
    echo "🌐 Удаление неиспользуемых сетей..."
    podman network prune -f

    echo "✅ Полная очистка завершена!"
else
    echo "✅ Базовая очистка завершена!"
    echo ""
    echo "💡 Для полной очистки (включая данные) используйте:"
    echo "   ./scripts/podman-cleanup.sh --all"
fi

echo ""
echo "📊 Текущее состояние Podman:"
echo "Контейнеры:"
podman ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
echo ""
echo "Образы:"
podman images --format "table {{.Repository}}\t{{.Tag}}\t{{.Size}}"
echo ""
echo "Тома:"
podman volume ls
