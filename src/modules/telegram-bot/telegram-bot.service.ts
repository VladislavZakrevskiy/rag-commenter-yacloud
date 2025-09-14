import { Injectable, Logger } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf, Context } from 'telegraf';
import { ConfigService } from '@nestjs/config';

import { 
  ProcessedTelegramPost, 
  PostAnalysisResult,
  BotStatistics 
} from '../../common/interfaces/telegram-bot.interface';

import { TelegramPostProcessorService } from './telegram-post-processor.service';

@Injectable()
export class TelegramBotService {
  private readonly logger = new Logger(TelegramBotService.name);
  
  // Статистика работы бота
  private stats: BotStatistics = {
    totalProcessedPosts: 0,
    totalComments: 0,
    textOnlyPosts: 0,
    textWithPhotoPosts: 0,
    textWithVideoPosts: 0,
    successfulComments: 0,
    skippedPosts: 0,
    errorCount: 0,
    averageProcessingTime: 0,
    averageConfidence: 0,
    postsToday: 0,
    commentsToday: 0,
  };

  // Кэш для отслеживания cooldown комментариев
  private commentCooldowns = new Map<string, number>();
  private hourlyCommentCounts = new Map<string, number[]>();

  constructor(
    @InjectBot() private readonly bot: Telegraf<Context>,
    private readonly configService: ConfigService,
    private readonly postProcessor: TelegramPostProcessorService,
  ) {
    this.setupBot();
  }

  /**
   * Настраивает обработчики бота
   */
  private setupBot(): void {
    this.logger.log('Настройка Telegram бота...');

    // Обработчик ошибок
    this.bot.catch((err: Error, ctx) => {
      this.logger.error(`Ошибка в боте: ${err.message}`, err.stack);
      this.stats.errorCount++;
    });

    this.logger.log('Telegram бот настроен успешно');
  }

  /**
   * Обрабатывает новое сообщение из канала
   */
  async handleChannelPost(ctx: Context): Promise<void> {
    try {
      const message = ctx.message || ctx.channelPost;
      if (!message) {
        return;
      }

      this.logger.debug(`Получено сообщение ${message.message_id} из чата ${message.chat.id}`);

      // 1. Обрабатываем пост
      const processedPost = await this.postProcessor.processPost(message);
      
      // Обновляем статистику
      this.updatePostTypeStats(processedPost);

      if (!processedPost.shouldProcess) {
        this.logger.debug(`Пост пропущен: ${processedPost.processingReason}`);
        this.stats.skippedPosts++;
        return;
      }

      // 2. Анализируем пост и генерируем комментарий
      const analysisResult = await this.postProcessor.analyzePost(processedPost);
      
      // Обновляем статистику
      this.updateAnalysisStats(analysisResult);

      if (!analysisResult.shouldComment) {
        this.logger.debug(`Комментарий пропущен: ${analysisResult.skipReason}`);
        return;
      }

      // 3. Проверяем лимиты и cooldown
      if (!this.canComment(processedPost.chatId)) {
        this.logger.debug('Комментарий пропущен из-за лимитов или cooldown');
        return;
      }

      // 4. Отправляем комментарий
      await this.sendComment(ctx, analysisResult);

      this.logger.log(`Комментарий отправлен для поста ${processedPost.messageId}`);

    } catch (error) {
      this.logger.error(`Ошибка при обработке сообщения: ${error.message}`, error.stack);
      this.stats.errorCount++;
    }
  }

  /**
   * Отправляет комментарий к посту
   */
  private async sendComment(ctx: Context, analysisResult: PostAnalysisResult): Promise<void> {
    try {
      const message = ctx.message || ctx.channelPost;
      if (!message) {
        return;
      }

      // Формируем текст комментария
      const commentText = this.formatComment(analysisResult);

      // Отправляем комментарий как ответ на пост
      await ctx.reply(commentText, {
        reply_parameters: {
          message_id: message.message_id,
        },
        parse_mode: 'Markdown',
      });

      // Обновляем статистику и cooldown
      this.stats.successfulComments++;
      this.stats.totalComments++;
      this.stats.commentsToday++;
      
      this.updateCommentCooldown(message.chat.id.toString());

      this.logger.log(`Комментарий успешно отправлен`);

    } catch (error) {
      this.logger.error(`Ошибка при отправке комментария: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Форматирует комментарий для отправки
   */
  private formatComment(analysisResult: PostAnalysisResult): string {
    let comment = analysisResult.generatedComment;

    // Добавляем информацию об источниках (если уверенность высокая)
    if (analysisResult.confidence > 0.8 && analysisResult.relevantPosts.length > 0) {
      comment += `\n\n_Основано на анализе ${analysisResult.relevantPosts.length} похожих постов_`;
    }

    // Добавляем информацию об анализе изображения
    if (analysisResult.usedPhotoAnalysis) {
      comment += `\n\n_Включен анализ изображения_`;
    }

    return comment;
  }

  /**
   * Проверяет, можно ли отправить комментарий (лимиты и cooldown)
   */
  private canComment(chatId: string): boolean {
    const now = Date.now();
    const config = this.postProcessor.getConfig();

    // Проверяем cooldown
    const lastComment = this.commentCooldowns.get(chatId);
    if (lastComment && (now - lastComment) < config.commentCooldown * 1000) {
      return false;
    }

    // Проверяем часовой лимит
    const hourlyComments = this.hourlyCommentCounts.get(chatId) || [];
    const oneHourAgo = now - 60 * 60 * 1000;
    
    // Очищаем старые записи
    const recentComments = hourlyComments.filter(time => time > oneHourAgo);
    this.hourlyCommentCounts.set(chatId, recentComments);

    if (recentComments.length >= config.maxCommentsPerHour) {
      return false;
    }

    return true;
  }

  /**
   * Обновляет cooldown для комментариев
   */
  private updateCommentCooldown(chatId: string): void {
    const now = Date.now();
    
    // Обновляем время последнего комментария
    this.commentCooldowns.set(chatId, now);
    
    // Добавляем в часовой счетчик
    const hourlyComments = this.hourlyCommentCounts.get(chatId) || [];
    hourlyComments.push(now);
    this.hourlyCommentCounts.set(chatId, hourlyComments);
  }

  /**
   * Обновляет статистику по типам постов
   */
  private updatePostTypeStats(processedPost: ProcessedTelegramPost): void {
    this.stats.totalProcessedPosts++;
    this.stats.postsToday++;

    switch (processedPost.postType) {
      case 'text_only':
        this.stats.textOnlyPosts++;
        break;
      case 'text_with_photo':
        this.stats.textWithPhotoPosts++;
        break;
      case 'text_with_video':
        this.stats.textWithVideoPosts++;
        break;
    }
  }

  /**
   * Обновляет статистику анализа
   */
  private updateAnalysisStats(analysisResult: PostAnalysisResult): void {
    // Обновляем среднее время обработки
    const totalTime = this.stats.averageProcessingTime * (this.stats.totalProcessedPosts - 1) + analysisResult.processingTimeMs;
    this.stats.averageProcessingTime = totalTime / this.stats.totalProcessedPosts;

    // Обновляем среднюю уверенность
    const totalConfidence = this.stats.averageConfidence * (this.stats.totalProcessedPosts - 1) + analysisResult.confidence;
    this.stats.averageConfidence = totalConfidence / this.stats.totalProcessedPosts;
  }

  /**
   * Отправляет статистику работы бота
   */
  async sendStats(ctx: Context): Promise<void> {
    try {
      const statsText = this.formatStats();
      await ctx.reply(statsText, { parse_mode: 'Markdown' });
    } catch (error) {
      this.logger.error(`Ошибка при отправке статистики: ${error.message}`);
      await ctx.reply('Ошибка при получении статистики');
    }
  }

  /**
   * Форматирует статистику для отправки
   */
  private formatStats(): string {
    const stats = this.stats;
    
    return `📊 *Статистика бота*

📝 *Обработано постов:* ${stats.totalProcessedPosts}
💬 *Отправлено комментариев:* ${stats.totalComments}
✅ *Успешных комментариев:* ${stats.successfulComments}
⏭️ *Пропущено постов:* ${stats.skippedPosts}
❌ *Ошибок:* ${stats.errorCount}

📊 *По типам постов:*
• Только текст: ${stats.textOnlyPosts}
• Текст + фото: ${stats.textWithPhotoPosts}
• Текст + видео: ${stats.textWithVideoPosts}

⏱️ *Производительность:*
• Среднее время обработки: ${stats.averageProcessingTime.toFixed(0)}мс
• Средняя уверенность: ${(stats.averageConfidence * 100).toFixed(1)}%

📅 *Сегодня:*
• Постов: ${stats.postsToday}
• Комментариев: ${stats.commentsToday}

_Последнее обновление: ${new Date().toLocaleString('ru-RU')}_`;
  }

  /**
   * Получает статистику работы бота
   */
  getStats(): BotStatistics {
    return { 
      ...this.stats,
      lastProcessedAt: new Date(),
    };
  }

  /**
   * Сбрасывает дневную статистику (вызывается по расписанию)
   */
  resetDailyStats(): void {
    this.stats.postsToday = 0;
    this.stats.commentsToday = 0;
    this.logger.log('Дневная статистика сброшена');
  }

  /**
   * Очищает старые записи cooldown
   */
  cleanupCooldowns(): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 часа

    // Очищаем cooldown комментариев
    for (const [chatId, timestamp] of this.commentCooldowns.entries()) {
      if (now - timestamp > maxAge) {
        this.commentCooldowns.delete(chatId);
      }
    }

    // Очищаем часовые счетчики
    for (const [chatId, timestamps] of this.hourlyCommentCounts.entries()) {
      const recent = timestamps.filter(time => now - time < 60 * 60 * 1000);
      if (recent.length === 0) {
        this.hourlyCommentCounts.delete(chatId);
      } else {
        this.hourlyCommentCounts.set(chatId, recent);
      }
    }

    this.logger.debug('Очистка cooldown записей завершена');
  }
}
