import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { 
  ProcessedTelegramPost, 
  TelegramPostType, 
  PostAnalysisResult,
  PostProcessingConfig,
  TelegramMediaContent,
  ImageAnalysisRequest
} from '../../common/interfaces/telegram-bot.interface';

import { 
  ProcessableMessage,
  hasText,
  hasCaption,
  hasPhoto,
  hasVideo,
  hasAnimation,
  hasVideoNote
} from '../../common/interfaces/telegram-types.interface';

import { TelegramPostService } from '../document/telegram-post.service';
import { RagService } from '../rag/rag.service';
import { YandexVisionService } from '../yandex-gpt/yandex-vision.service';
import { ProcessTelegramPostDto, AnalyzePostDto } from '../../common/dto/telegram-bot.dto';

@Injectable()
export class TelegramPostProcessorService {
  private readonly logger = new Logger(TelegramPostProcessorService.name);
  
  private readonly config: PostProcessingConfig;

  constructor(
    private readonly configService: ConfigService,
    private readonly telegramPostService: TelegramPostService,
    private readonly ragService: RagService,
    private readonly yandexVisionService: YandexVisionService,
  ) {
    // Загружаем конфигурацию из переменных окружения
    this.config = {
      minTextLength: this.configService.get<number>('MIN_TEXT_LENGTH', 20),
      maxTextLength: this.configService.get<number>('MAX_TEXT_LENGTH', 4000),
      processForwarded: this.configService.get<boolean>('PROCESS_FORWARDED', false),
      monitoredChannels: this.configService.get<string>('MONITORED_CHANNELS', '').split(',').filter(Boolean),
      commentCooldown: this.configService.get<number>('COMMENT_COOLDOWN', 300), // 5 минут
      maxCommentsPerHour: this.configService.get<number>('MAX_COMMENTS_PER_HOUR', 10),
    };
  }

  /**
   * Обрабатывает пост из Telegram и определяет его тип
   */
  async processPost(message: ProcessableMessage): Promise<ProcessedTelegramPost> {
    try {
      this.logger.debug(`Обработка сообщения ${message.message_id} из чата ${message.chat.id}`);

      // Извлекаем текст сообщения
      const text = this.extractMessageText(message);
      
      // Анализируем медиа контент
      const mediaContent = this.analyzeMediaContent(message);
      
      // Определяем тип поста
      const postType = this.determinePostType(text, mediaContent);

      // Проверяем, нужно ли обрабатывать этот пост
      const shouldProcess = this.shouldProcessPost(message, text, postType);

      const processedPost: ProcessedTelegramPost = {
        messageId: message.message_id,
        chatId: message.chat.id.toString(),
        chatTitle: message.chat.title || message.chat.username,
        text,
        date: new Date(message.date * 1000),
        postType,
        mediaContent,
        authorSignature: message.author_signature,
        forwardFrom: message.forward_from?.username || message.forward_from_chat?.username,
        views: message.views,
        shouldProcess,
        processingReason: shouldProcess ? 'Пост соответствует критериям обработки' : this.getSkipReason(message, text, postType),
      };

      this.logger.debug(`Пост обработан: тип=${postType}, обрабатывать=${shouldProcess}`);
      return processedPost;

    } catch (error) {
      this.logger.error(`Ошибка при обработке поста: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Анализирует пост и генерирует комментарий
   */
  async analyzePost(processedPost: ProcessedTelegramPost): Promise<PostAnalysisResult> {
    const startTime = Date.now();

    try {
      this.logger.log(`Анализ поста ${processedPost.messageId} типа ${processedPost.postType}`);

      // 1. Сохраняем пост в базу данных
      const savedPost = await this.savePostToDatabase(processedPost);

      // 2. Анализируем изображение (если есть)
      let usedPhotoAnalysis = false;
      let imageContext = '';

      if (processedPost.postType !== TelegramPostType.TEXT_ONLY && processedPost.mediaContent.primaryPhoto) {
        try {
          const imageAnalysis = await this.analyzePostImage(processedPost);
          if (imageAnalysis) {
            imageContext = this.buildImageContext(imageAnalysis);
            usedPhotoAnalysis = true;
            
            // Сохраняем результат анализа изображения
            await this.saveImageAnalysis(savedPost.id, imageAnalysis);
          }
        } catch (error) {
          this.logger.warn(`Не удалось проанализировать изображение: ${error.message}`);
        }
      }

      // 3. Формируем запрос для RAG
      const enhancedText = this.buildEnhancedText(processedPost.text, imageContext);
      
      // 4. Генерируем комментарий с помощью RAG
      const ragResult = await this.ragService.generateComment({
        query: enhancedText,
        channelId: processedPost.chatId,
        contextLimit: 10,
        similarityThreshold: 0.7,
      });

      // 5. Определяем, стоит ли комментировать
      const shouldComment = this.shouldComment(ragResult.metadata.confidenceScore, processedPost);

      const result: PostAnalysisResult = {
        postId: savedPost.id,
        postType: processedPost.postType,
        relevantPosts: ragResult.contextPosts,
        generatedComment: ragResult.comment,
        confidence: ragResult.metadata.confidenceScore,
        processingTimeMs: Date.now() - startTime,
        usedPhotoAnalysis,
        shouldComment,
        skipReason: shouldComment ? undefined : this.getCommentSkipReason(ragResult.metadata.confidenceScore),
      };

      this.logger.log(`Анализ завершен за ${result.processingTimeMs}мс, уверенность: ${result.confidence.toFixed(2)}`);
      return result;

    } catch (error) {
      this.logger.error(`Ошибка при анализе поста: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Извлекает текст из сообщения
   */
  private extractMessageText(message: ProcessableMessage): string {
    if (hasText(message)) {
      return message.text;
    }
    if (hasCaption(message)) {
      return message.caption;
    }
    return '';
  }

  /**
   * Анализирует медиа контент в сообщении
   */
  private analyzeMediaContent(message: ProcessableMessage): TelegramMediaContent {
    const photos = hasPhoto(message) ? message.photo : [];
    const videos = [];
    
    // Добавляем видео
    if (hasVideo(message)) {
      videos.push(message.video);
    }
    
    // Добавляем видео из группы медиа
    if (hasVideoNote(message)) {
      videos.push(message.video_note);
    }

    // Добавляем анимации как видео
    if (hasAnimation(message)) {
      videos.push(message.animation);
    }

    const hasPhotoContent = photos.length > 0;
    const hasVideoContent = videos.length > 0;

    // Выбираем лучшее качество фото (последнее в массиве)
    const primaryPhoto = hasPhotoContent ? photos[photos.length - 1] : undefined;

    return {
      photos,
      videos,
      hasPhoto: hasPhotoContent,
      hasVideo: hasVideoContent,
      primaryPhoto,
    };
  }

  /**
   * Определяет тип поста на основе контента
   */
  private determinePostType(text: string, mediaContent: TelegramMediaContent): TelegramPostType {
    if (mediaContent.hasVideo) {
      // Если есть видео, но также есть фото - берем фото (по логике из ТЗ)
      return mediaContent.hasPhoto ? TelegramPostType.TEXT_WITH_PHOTO : TelegramPostType.TEXT_WITH_VIDEO;
    }
    
    if (mediaContent.hasPhoto) {
      return TelegramPostType.TEXT_WITH_PHOTO;
    }
    
    return TelegramPostType.TEXT_ONLY;
  }

  /**
   * Проверяет, нужно ли обрабатывать пост
   */
  private shouldProcessPost(message: ProcessableMessage, text: string, postType: TelegramPostType): boolean {
    // Проверяем длину текста
    if (text.length < this.config.minTextLength || text.length > this.config.maxTextLength) {
      return false;
    }

    // Проверяем forwarded посты
    if (!this.config.processForwarded && (message.forward_from || message.forward_from_chat)) {
      return false;
    }

    // Проверяем список мониторимых каналов
    if (this.config.monitoredChannels.length > 0) {
      const chatId = message.chat.id.toString();
      const chatUsername = message.chat.username;
      
      const isMonitored = this.config.monitoredChannels.some(channel => 
        channel === chatId || channel === `@${chatUsername}` || channel === chatUsername
      );
      
      if (!isMonitored) {
        return false;
      }
    }

    return true;
  }

  /**
   * Анализирует изображение в посте
   */
  private async analyzePostImage(processedPost: ProcessedTelegramPost): Promise<any | null> {
    if (!processedPost.mediaContent.primaryPhoto) {
      return null;
    }

    const request: ImageAnalysisRequest = {
      fileId: processedPost.mediaContent.primaryPhoto.file_id,
      text: processedPost.text,
      analysisType: 'combined',
    };

    return this.yandexVisionService.analyzeImage(request);
  }

  /**
   * Строит контекст из анализа изображения
   */
  private buildImageContext(imageAnalysis: { description?: string; extractedText?: string }): string {
    let context = '';
    
    if (imageAnalysis.description) {
      context += `Описание изображения: ${imageAnalysis.description}\n`;
    }
    
    if (imageAnalysis.extractedText) {
      context += `Текст на изображении: ${imageAnalysis.extractedText}\n`;
    }
    
    return context;
  }

  /**
   * Строит расширенный текст для анализа
   */
  private buildEnhancedText(originalText: string, imageContext: string): string {
    let enhancedText = originalText;
    
    if (imageContext) {
      enhancedText += `\n\n${imageContext}`;
    }
    
    return enhancedText;
  }

  /**
   * Сохраняет пост в базу данных
   */
  private async savePostToDatabase(processedPost: ProcessedTelegramPost) {
    const createDto: ProcessTelegramPostDto = {
      messageId: processedPost.messageId,
      chatId: processedPost.chatId,
      chatTitle: processedPost.chatTitle,
      text: processedPost.text,
      date: processedPost.date,
      postType: processedPost.postType,
      photos: processedPost.mediaContent.photos,
      videos: processedPost.mediaContent.videos,
      authorSignature: processedPost.authorSignature,
      forwardFrom: processedPost.forwardFrom,
      views: processedPost.views,
    };

    // Используем существующий метод, но адаптируем DTO
    const adaptedDto = {
      channelId: createDto.chatId,
      channelName: createDto.chatTitle,
      postId: createDto.messageId.toString(),
      messageText: createDto.text,
      messageDate: createDto.date.toISOString(),
      author: createDto.authorSignature,
      viewsCount: createDto.views || 0,
    };

    return this.telegramPostService.createPost(adaptedDto);
  }

  /**
   * Сохраняет результат анализа изображения
   */
  private async saveImageAnalysis(postId: number, imageAnalysis: { description?: string; extractedText?: string; confidence?: number }): Promise<void> {
    // TODO: Обновить пост с результатами анализа изображения
    this.logger.debug(`Сохранение анализа изображения для поста ${postId}`);
  }

  /**
   * Определяет, стоит ли комментировать пост
   */
  private shouldComment(confidence: number, processedPost: ProcessedTelegramPost): boolean {
    // Минимальный порог уверенности
    if (confidence < 0.6) {
      return false;
    }

    // TODO: Проверить cooldown и лимиты комментариев
    
    return true;
  }

  /**
   * Возвращает причину пропуска поста
   */
  private getSkipReason(message: ProcessableMessage, text: string, postType: TelegramPostType): string {
    if (text.length < this.config.minTextLength) {
      return `Текст слишком короткий (${text.length} < ${this.config.minTextLength})`;
    }
    
    if (text.length > this.config.maxTextLength) {
      return `Текст слишком длинный (${text.length} > ${this.config.maxTextLength})`;
    }
    
    if (!this.config.processForwarded && (message.forward_from || message.forward_from_chat)) {
      return 'Forwarded пост (обработка отключена)';
    }
    
    return 'Канал не в списке мониторинга';
  }

  /**
   * Возвращает причину пропуска комментария
   */
  private getCommentSkipReason(confidence: number): string {
    if (confidence < 0.6) {
      return `Низкая уверенность (${confidence.toFixed(2)} < 0.6)`;
    }
    
    return 'Превышен лимит комментариев';
  }

  /**
   * Получает конфигурацию обработки
   */
  getConfig(): PostProcessingConfig {
    return { ...this.config };
  }

  /**
   * Обновляет конфигурацию обработки
   */
  updateConfig(newConfig: Partial<PostProcessingConfig>): void {
    Object.assign(this.config, newConfig);
    this.logger.log('Конфигурация обработки обновлена');
  }
}
