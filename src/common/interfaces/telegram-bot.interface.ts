/**
 * Типы постов в Telegram для обработки
 */
export enum TelegramPostType {
  TEXT_ONLY = 'text_only',           // Только текст
  TEXT_WITH_PHOTO = 'text_with_photo', // Текст + фото/несколько фото
  TEXT_WITH_VIDEO = 'text_with_video', // Текст + видео (или смешанные медиа)
}

/**
 * Информация о фото в Telegram
 */
export interface TelegramPhoto {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  file_size?: number;
}

/**
 * Информация о видео в Telegram
 */
export interface TelegramVideo {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  duration: number;
  thumb?: TelegramPhoto;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

/**
 * Медиа контент в посте
 */
export interface TelegramMediaContent {
  photos: TelegramPhoto[];
  videos: TelegramVideo[];
  hasPhoto: boolean;
  hasVideo: boolean;
  primaryPhoto?: TelegramPhoto; // Первое фото для анализа
}

/**
 * Обработанный пост из Telegram
 */
export interface ProcessedTelegramPost {
  // Основная информация
  messageId: number;
  chatId: string;
  chatTitle?: string;
  text: string;
  date: Date;
  
  // Тип поста для обработки
  postType: TelegramPostType;
  
  // Медиа контент
  mediaContent: TelegramMediaContent;
  
  // Метаданные
  authorSignature?: string;
  forwardFrom?: string;
  views?: number;
  
  // Для RAG обработки
  shouldProcess: boolean; // Нужно ли обрабатывать этот пост
  processingReason?: string; // Причина обработки или пропуска
}

/**
 * Конфигурация для обработки постов
 */
export interface PostProcessingConfig {
  // Минимальная длина текста для обработки
  minTextLength: number;
  
  // Максимальная длина текста для обработки
  maxTextLength: number;
  
  // Обрабатывать ли forwarded посты
  processForwarded: boolean;
  
  // Список каналов для мониторинга
  monitoredChannels: string[];
  
  // Интервал между комментариями (в секундах)
  commentCooldown: number;
  
  // Максимальное количество комментариев в час
  maxCommentsPerHour: number;
}

/**
 * Результат анализа поста для комментирования
 */
export interface PostAnalysisResult {
  // Основная информация
  postId: number;
  postType: TelegramPostType;
  
  // Найденные релевантные посты
  relevantPosts: Array<{
    id: number;
    text: string;
    similarity: number;
    channelName?: string;
  }>;
  
  // Сгенерированный комментарий
  generatedComment: string;
  
  // Метаданные анализа
  confidence: number;
  processingTimeMs: number;
  usedPhotoAnalysis: boolean;
  
  // Решение о комментировании
  shouldComment: boolean;
  skipReason?: string;
}

/**
 * Запрос на анализ изображения
 */
export interface ImageAnalysisRequest {
  fileId: string;
  text: string; // Текст поста для контекста
  analysisType: 'description' | 'ocr' | 'combined';
}

/**
 * Результат анализа изображения
 */
export interface ImageAnalysisResult {
  description: string;
  extractedText?: string;
  confidence: number;
  processingTimeMs: number;
}

/**
 * Статистика работы бота
 */
export interface BotStatistics {
  // Общая статистика
  totalProcessedPosts: number;
  totalComments: number;
  
  // По типам постов
  textOnlyPosts: number;
  textWithPhotoPosts: number;
  textWithVideoPosts: number;
  
  // Статистика комментирования
  successfulComments: number;
  skippedPosts: number;
  errorCount: number;
  
  // Производительность
  averageProcessingTime: number;
  averageConfidence: number;
  
  // Временные метрики
  postsToday: number;
  commentsToday: number;
  lastProcessedAt?: Date;
}
