import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThanOrEqual } from 'typeorm';

import { GeneratedComment } from '../../common/entities/generated-comment.entity';
import { TelegramPostService } from '../document/telegram-post.service';
import { YandexGptService } from '../yandex-gpt/yandex-gpt.service';
import { GenerateCommentDto } from '../../common/dto/telegram-post.dto';

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);

  constructor(
    @InjectRepository(GeneratedComment)
    private readonly generatedCommentRepository: Repository<GeneratedComment>,
    
    private readonly telegramPostService: TelegramPostService,
    private readonly yandexGptService: YandexGptService,
  ) {}

  /**
   * Генерирует комментарий на основе запроса пользователя и контекста из постов
   */
  async generateComment(generateDto: GenerateCommentDto): Promise<{
    comment: string;
    contextPosts: Array<{ id: number; text: string; similarity: number }>;
    metadata: {
      tokensUsed?: number;
      generationTimeMs: number;
      confidenceScore: number;
    };
  }> {
    const startTime = Date.now();

    try {
      this.logger.log(`Генерация комментария для запроса: "${generateDto.query}"`);

      // 1. Поиск релевантных постов
      const similarPosts = await this.telegramPostService.searchSimilarPosts({
        query: generateDto.query,
        channelId: generateDto.channelId,
        limit: generateDto.contextLimit || 5,
        similarityThreshold: generateDto.similarityThreshold || 0.7,
      });

      if (similarPosts.length === 0) {
        this.logger.warn(`Не найдено релевантных постов для запроса: "${generateDto.query}"`);
        
        // Генерируем ответ без контекста
        const comment = await this.yandexGptService.generateCompletion([
          this.yandexGptService.createSystemMessage('Ты помощник для анализа постов из Telegram каналов. У тебя нет контекста для данного запроса.'),
          this.yandexGptService.createUserMessage(`Пользователь спрашивает: "${generateDto.query}". Объясни, что у тебя нет релевантной информации по этому вопросу.`)
        ]);

        return {
          comment,
          contextPosts: [],
          metadata: {
            generationTimeMs: Date.now() - startTime,
            confidenceScore: 0.1,
          },
        };
      }

      // 2. Формируем контекст из найденных постов
      const contextText = this.buildContextFromPosts(similarPosts);
      
      // 3. Генерируем комментарий с помощью YandexGPT
      const comment = await this.yandexGptService.generateCodeComment(
        generateDto.query,
        contextText,
        'Проанализируй информацию из постов и дай развернутый ответ на вопрос пользователя.'
      );

      // 4. Вычисляем оценку уверенности на основе сходства постов
      const confidenceScore = this.calculateConfidenceScore(similarPosts);

      // 5. Сохраняем результат в базу данных
      const savedComment = await this.saveGeneratedComment({
        postId: generateDto.postId,
        userQuery: generateDto.query,
        contextPostsIds: similarPosts.map(p => p.post.id),
        generatedComment: comment,
        confidenceScore,
        generationTimeMs: Date.now() - startTime,
      });

      this.logger.log(`Комментарий сгенерирован успешно. ID: ${savedComment.id}`);

      return {
        comment,
        contextPosts: similarPosts.map(p => ({
          id: p.post.id,
          text: p.post.messageText.substring(0, 200) + (p.post.messageText.length > 200 ? '...' : ''),
          similarity: p.similarity,
        })),
        metadata: {
          generationTimeMs: Date.now() - startTime,
          confidenceScore,
        },
      };

    } catch (error) {
      this.logger.error(`Ошибка при генерации комментария: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Формирует контекст из найденных постов
   */
  private buildContextFromPosts(similarPosts: Array<{ post: any; similarity: number }>): string {
    const contextParts = similarPosts.map((item, index) => {
      const post = item.post;
      const similarity = (item.similarity * 100).toFixed(1);
      
      return `
=== Пост ${index + 1} (сходство: ${similarity}%) ===
Канал: ${post.channelName || post.channelId}
Дата: ${post.messageDate.toLocaleDateString('ru-RU')}
Автор: ${post.author || 'Неизвестен'}
Просмотры: ${post.viewsCount || 0}

Текст поста:
${post.messageText}
`;
    });

    return `
Найдено ${similarPosts.length} релевантных постов из Telegram каналов:

${contextParts.join('\n')}

Используй эту информацию для ответа на вопрос пользователя. Ссылайся на конкретные посты, если это уместно.
`;
  }

  /**
   * Вычисляет оценку уверенности на основе сходства найденных постов
   */
  private calculateConfidenceScore(similarPosts: Array<{ similarity: number }>): number {
    if (similarPosts.length === 0) return 0;

    // Средневзвешенная оценка с учетом количества постов и их сходства
    const avgSimilarity = similarPosts.reduce((sum, p) => sum + p.similarity, 0) / similarPosts.length;
    const countFactor = Math.min(similarPosts.length / 5, 1); // Максимум при 5+ постах
    
    return Math.min(avgSimilarity * countFactor, 1);
  }

  /**
   * Сохраняет сгенерированный комментарий в базу данных
   */
  private async saveGeneratedComment(data: {
    postId?: number;
    userQuery: string;
    contextPostsIds: number[];
    generatedComment: string;
    confidenceScore: number;
    generationTimeMs: number;
  }): Promise<GeneratedComment> {
    const comment = this.generatedCommentRepository.create({
      postId: data.postId,
      userQuery: data.userQuery,
      contextPostsIds: data.contextPostsIds,
      generatedComment: data.generatedComment,
      confidenceScore: data.confidenceScore,
      generationTimeMs: data.generationTimeMs,
      modelUsed: 'yandexgpt-lite',
    });

    return this.generatedCommentRepository.save(comment);
  }

  /**
   * Получает историю сгенерированных комментариев
   */
  async getCommentHistory(
    limit: number = 20,
    offset: number = 0
  ): Promise<GeneratedComment[]> {
    return this.generatedCommentRepository.find({
      relations: ['post'],
      order: { createdAt: 'DESC' },
      take: limit,
      skip: offset,
    });
  }

  /**
   * Получает комментарии для конкретного поста
   */
  async getCommentsForPost(postId: number): Promise<GeneratedComment[]> {
    return this.generatedCommentRepository.find({
      where: { postId },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Анализирует тренды в запросах пользователей
   */
  async analyzeQueryTrends(days: number = 7): Promise<Array<{
    query: string;
    count: number;
    avgConfidence: number;
  }>> {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const result = await this.generatedCommentRepository
      .createQueryBuilder('comment')
      .select('comment.userQuery', 'query')
      .addSelect('COUNT(*)', 'count')
      .addSelect('AVG(comment.confidenceScore)', 'avgConfidence')
      .where('comment.createdAt >= :since', { since })
      .groupBy('comment.userQuery')
      .orderBy('count', 'DESC')
      .limit(10)
      .getRawMany();

    return result.map(row => ({
      query: row.query,
      count: parseInt(row.count),
      avgConfidence: parseFloat(row.avgConfidence),
    }));
  }

  /**
   * Получает статистику по работе RAG системы
   */
  async getStats(): Promise<{
    totalComments: number;
    avgConfidenceScore: number;
    avgGenerationTime: number;
    commentsToday: number;
  }> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalComments, avgStats, commentsToday] = await Promise.all([
      this.generatedCommentRepository.count(),
      this.generatedCommentRepository
        .createQueryBuilder('comment')
        .select('AVG(comment.confidenceScore)', 'avgConfidence')
        .addSelect('AVG(comment.generationTimeMs)', 'avgTime')
        .getRawOne(),
      this.generatedCommentRepository.count({
        where: { createdAt: MoreThanOrEqual(today) },
      }),
    ]);

    return {
      totalComments,
      avgConfidenceScore: parseFloat(avgStats.avgConfidence) || 0,
      avgGenerationTime: parseFloat(avgStats.avgTime) || 0,
      commentsToday,
    };
  }
}
