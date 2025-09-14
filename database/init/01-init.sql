-- Включаем расширение pgvector для работы с векторами
CREATE EXTENSION IF NOT EXISTS vector;

-- Создаем ENUM для типов постов
CREATE TYPE post_type_enum AS ENUM ('text_only', 'text_with_photo', 'text_with_video');

-- Создаем таблицу для хранения постов из Telegram каналов
CREATE TABLE IF NOT EXISTS telegram_posts (
    id SERIAL PRIMARY KEY,
    channel_id VARCHAR(255) NOT NULL,
    channel_name VARCHAR(255),
    message_id BIGINT NOT NULL,
    message_text TEXT NOT NULL,
    message_date TIMESTAMP WITH TIME ZONE NOT NULL,
    
    -- Тип поста для обработки
    post_type post_type_enum DEFAULT 'text_only',
    
    -- Медиа информация (JSON)
    media_info JSONB,
    
    -- Результат анализа изображения (JSON)
    image_analysis JSONB,
    
    -- Информация об авторе
    author VARCHAR(255),
    author_signature VARCHAR(255),
    forward_from VARCHAR(255),
    
    -- Статистика поста
    views_count INTEGER DEFAULT 0,
    forwards_count INTEGER DEFAULT 0,
    replies_count INTEGER DEFAULT 0,
    
    -- Флаги обработки
    is_processed BOOLEAN DEFAULT FALSE,
    should_comment BOOLEAN DEFAULT TRUE,
    comment_posted BOOLEAN DEFAULT FALSE,
    processing_error TEXT,
    
    -- Векторное представление текста (256 измерений по умолчанию для Yandex embeddings)
    -- Размерность может быть 256, 512 или 1024 в зависимости от модели
    embedding vector(256),
    
    -- Метаданные
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Уникальный индекс для предотвращения дублирования постов
    UNIQUE(channel_id, message_id)
);

-- Создаем индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_telegram_posts_channel_id ON telegram_posts(channel_id);
CREATE INDEX IF NOT EXISTS idx_telegram_posts_message_date ON telegram_posts(message_date DESC);
CREATE INDEX IF NOT EXISTS idx_telegram_posts_post_type ON telegram_posts(post_type);
CREATE INDEX IF NOT EXISTS idx_telegram_posts_is_processed ON telegram_posts(is_processed);
CREATE INDEX IF NOT EXISTS idx_telegram_posts_should_comment ON telegram_posts(should_comment);
CREATE INDEX IF NOT EXISTS idx_telegram_posts_comment_posted ON telegram_posts(comment_posted);
CREATE INDEX IF NOT EXISTS idx_telegram_posts_created_at ON telegram_posts(created_at DESC);

-- Индексы для JSONB полей
CREATE INDEX IF NOT EXISTS idx_telegram_posts_media_info ON telegram_posts USING GIN (media_info);
CREATE INDEX IF NOT EXISTS idx_telegram_posts_image_analysis ON telegram_posts USING GIN (image_analysis);

-- Создаем индекс для векторного поиска (HNSW для быстрого приближенного поиска)
CREATE INDEX IF NOT EXISTS idx_telegram_posts_embedding ON telegram_posts 
USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- Создаем таблицу для хранения сгенерированных комментариев
CREATE TABLE IF NOT EXISTS generated_comments (
    id SERIAL PRIMARY KEY,
    post_id INTEGER REFERENCES telegram_posts(id) ON DELETE CASCADE,
    user_query TEXT NOT NULL,
    context_posts_ids INTEGER[] NOT NULL, -- ID постов, использованных как контекст
    generated_comment TEXT NOT NULL,
    confidence_score FLOAT,
    
    -- Метаданные генерации
    model_used VARCHAR(100) DEFAULT 'yandexgpt-lite',
    tokens_used INTEGER,
    generation_time_ms INTEGER,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Индексы для таблицы комментариев
CREATE INDEX IF NOT EXISTS idx_generated_comments_post_id ON generated_comments(post_id);
CREATE INDEX IF NOT EXISTS idx_generated_comments_created_at ON generated_comments(created_at DESC);

-- Создаем таблицу для кэширования эмбеддингов
CREATE TABLE IF NOT EXISTS embedding_cache (
    id SERIAL PRIMARY KEY,
    text_hash VARCHAR(64) UNIQUE NOT NULL, -- SHA-256 хэш текста
    text_content TEXT NOT NULL,
    embedding vector(256) NOT NULL, -- Yandex embeddings по умолчанию 256 измерений
    model_used VARCHAR(100) DEFAULT 'yandex-text-search-doc',
    embedding_dimension INTEGER DEFAULT 256,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Индекс для кэша эмбеддингов
CREATE INDEX IF NOT EXISTS idx_embedding_cache_text_hash ON embedding_cache(text_hash);
CREATE INDEX IF NOT EXISTS idx_embedding_cache_created_at ON embedding_cache(created_at DESC);

-- Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Триггер для автоматического обновления updated_at в telegram_posts
CREATE TRIGGER update_telegram_posts_updated_at 
    BEFORE UPDATE ON telegram_posts 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Создаем функцию для поиска похожих постов
CREATE OR REPLACE FUNCTION find_similar_posts(
    query_embedding vector(256),
    similarity_threshold float DEFAULT 0.7,
    max_results integer DEFAULT 10
)
RETURNS TABLE (
    id integer,
    channel_name varchar,
    message_text text,
    message_date timestamp with time zone,
    similarity float
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        tp.id,
        tp.channel_name,
        tp.message_text,
        tp.message_date,
        1 - (tp.embedding <=> query_embedding) as similarity
    FROM telegram_posts tp
    WHERE tp.embedding IS NOT NULL
        AND 1 - (tp.embedding <=> query_embedding) > similarity_threshold
    ORDER BY tp.embedding <=> query_embedding
    LIMIT max_results;
END;
$$ LANGUAGE plpgsql;
