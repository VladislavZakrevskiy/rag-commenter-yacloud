import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Not, IsNull } from 'typeorm';

import { TelegramPost } from '../../common/entities/telegram-post.entity';
import { EmbeddingCache } from '../../common/entities/embedding-cache.entity';
import { YandexEmbeddingService } from '../yandex-gpt/yandex-embedding.service';
import { CreateTelegramPostDto, SearchTelegramPostsDto } from '../../common/dto/telegram-post.dto';

@Injectable()
export class TelegramPostService {
  private readonly logger = new Logger(TelegramPostService.name);

  constructor(
    @InjectRepository(TelegramPost)
    private readonly telegramPostRepository: Repository<TelegramPost>,
    
    @InjectRepository(EmbeddingCache)
    private readonly embeddingCacheRepository: Repository<EmbeddingCache>,
    
    private readonly yandexEmbeddingService: YandexEmbeddingService,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Создает новый пост из Telegram канала
   */
  async createPost(createPostDto: CreateTelegramPostDto): Promise<TelegramPost> {
    try {
      // Проверяем, существует ли уже такой пост
      const existingPost = await this.telegramPostRepository.findOne({
        where: {
          channelId: createPostDto.channelId,
          messageId: createPostDto.postId,
        },
      });

      if (existingPost) {
        throw new ConflictException(
          `Пост ${createPostDto.postId} из канала ${createPostDto.channelId} уже существует`
        );
      }

      // Создаем эмбеддинг для текста поста
      const embedding = await this.getOrCreateEmbedding(createPostDto.messageText);

      // Создаем новый пост
      const post = this.telegramPostRepository.create({
        channelId: createPostDto.channelId,
        channelName: createPostDto.channelName,
        messageId: createPostDto.postId,
        messageText: createPostDto.messageText,
        messageDate: new Date(createPostDto.messageDate),
        author: createPostDto.author,
        viewsCount: createPostDto.viewsCount || 0,
        forwardsCount: createPostDto.forwardsCount || 0,
        repliesCount: createPostDto.repliesCount || 0,
        embedding,
      });

      const savedPost = await this.telegramPostRepository.save(post);
      
      this.logger.log(`Создан новый пост ID: ${savedPost.id} из канала ${createPostDto.channelId}`);
      
      return savedPost;

    } catch (error) {
      this.logger.error(`Ошибка при создании поста: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Создает множество постов за одну операцию
   */
  async createPosts(posts: CreateTelegramPostDto[]): Promise<TelegramPost[]> {
    const results: TelegramPost[] = [];
    const batchSize = 10;

    this.logger.log(`Начинаем обработку ${posts.length} постов батчами по ${batchSize}`);

    for (let i = 0; i < posts.length; i += batchSize) {
      const batch = posts.slice(i, i + batchSize);
      
      try {
        // Создаем эмбеддинги для батча
        const texts = batch.map(post => post.messageText);
        const embeddings = await this.yandexEmbeddingService.getEmbeddings(texts);

        // Создаем посты с эмбеддингами
        const postsToSave = batch.map((postDto, index) => {
          return this.telegramPostRepository.create({
            channelId: postDto.channelId,
            channelName: postDto.channelName,
            messageId: postDto.postId,
            messageText: postDto.messageText,
            messageDate: new Date(postDto.messageDate),
            author: postDto.author,
            viewsCount: postDto.viewsCount || 0,
            forwardsCount: postDto.forwardsCount || 0,
            repliesCount: postDto.repliesCount || 0,
            embedding: embeddings[index],
          });
        });

        // Сохраняем батч (с обработкой дубликатов)
        const savedPosts = await this.saveBatchWithConflictHandling(postsToSave);
        results.push(...savedPosts);

        this.logger.debug(`Обработан батч ${i / batchSize + 1}, сохранено ${savedPosts.length} постов`);

      } catch (error) {
        this.logger.error(`Ошибка при обработке батча ${i / batchSize + 1}: ${error.message}`);
        // Продолжаем обработку следующих батчей
      }
    }

    this.logger.log(`Завершена обработка постов. Всего сохранено: ${results.length}`);
    return results;
  }

  /**
   * Сохраняет батч постов с обработкой конфликтов
   */
  private async saveBatchWithConflictHandling(posts: TelegramPost[]): Promise<TelegramPost[]> {
    const savedPosts: TelegramPost[] = [];

    for (const post of posts) {
      try {
        const savedPost = await this.telegramPostRepository.save(post);
        savedPosts.push(savedPost);
      } catch (error) {
        if (error.code === '23505') { // Unique constraint violation
          this.logger.debug(`Пост ${post.messageId} из канала ${post.channelId} уже существует, пропускаем`);
        } else {
          this.logger.error(`Ошибка при сохранении поста: ${error.message}`);
        }
      }
    }

    return savedPosts;
  }

  /**
   * Ищет посты по семантическому сходству
   */
  async searchSimilarPosts(searchDto: SearchTelegramPostsDto): Promise<Array<{
    post: TelegramPost;
    similarity: number;
  }>> {
    try {
      // Создаем эмбеддинг для поискового запроса
      const queryEmbedding = await this.getOrCreateEmbedding(searchDto.query);

      // Выполняем векторный поиск через SQL функцию
      const query = `
        SELECT 
          tp.*,
          1 - (tp.embedding <=> $1::vector) as similarity
        FROM telegram_posts tp
        WHERE tp.embedding IS NOT NULL
          ${searchDto.channelId ? 'AND tp.channel_id = $2' : ''}
          AND 1 - (tp.embedding <=> $1::vector) > $${searchDto.channelId ? '3' : '2'}
        ORDER BY tp.embedding <=> $1::vector
        LIMIT $${searchDto.channelId ? '4' : '3'}
      `;

      const parameters = [
        `[${queryEmbedding.join(',')}]`,
        ...(searchDto.channelId ? [searchDto.channelId] : []),
        searchDto.similarityThreshold || 0.7,
        searchDto.limit || 10,
      ];

      const rawResults = await this.dataSource.query(query, parameters);

      // Преобразуем результаты
      const results = rawResults.map(row => {
        const post = new TelegramPost();
        post.id = row.id;
        post.channelId = row.channel_id;
        post.channelName = row.channel_name;
        post.messageId = row.message_id;
        post.messageText = row.message_text;
        post.messageDate = row.message_date;
        post.author = row.author;
        post.viewsCount = row.views_count;
        post.forwardsCount = row.forwards_count;
        post.repliesCount = row.replies_count;
        post.createdAt = row.created_at;
        post.updatedAt = row.updated_at;
        
        return {
          post,
          similarity: parseFloat(row.similarity),
        };
      });

      this.logger.debug(`Найдено ${results.length} похожих постов для запроса: "${searchDto.query}"`);

      return results;

    } catch (error) {
      this.logger.error(`Ошибка при поиске похожих постов: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Получает пост по ID
   */
  async getPostById(id: number): Promise<TelegramPost> {
    const post = await this.telegramPostRepository.findOne({ where: { id } });
    
    if (!post) {
      throw new NotFoundException(`Пост с ID ${id} не найден`);
    }

    return post;
  }

  /**
   * Получает посты из определенного канала
   */
  async getPostsByChannel(
    channelId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<TelegramPost[]> {
    return this.telegramPostRepository.find({
      where: { channelId },
      order: { messageDate: 'DESC' },
      take: limit,
      skip: offset,
    });
  }

  /**
   * Получает или создает эмбеддинг для текста с кэшированием
   */
  private async getOrCreateEmbedding(text: string): Promise<number[]> {
    // Создаем хэш текста для поиска в кэше
    const textHash = this.yandexEmbeddingService['createTextHash'](text);

    // Ищем в кэше базы данных
    const cached = await this.embeddingCacheRepository.findOne({
      where: { textHash },
    });

    if (cached) {
      this.logger.debug(`Найден кэшированный эмбеддинг для текста длиной ${text.length} символов`);
      return cached.embedding;
    }

    // Создаем новый эмбеддинг
    const embedding = await this.yandexEmbeddingService.getEmbedding(text, { useCache: false });

    // Сохраняем в кэш базы данных
    try {
      const cacheEntry = this.embeddingCacheRepository.create({
        textHash,
        textContent: text.substring(0, 1000), // Ограничиваем длину для экономии места
        embedding,
        modelUsed: 'yandex-text-search-doc',
        embeddingDimension: embedding.length,
      });

      await this.embeddingCacheRepository.save(cacheEntry);
    } catch (error) {
      // Игнорируем ошибки кэширования
      this.logger.warn(`Не удалось сохранить эмбеддинг в кэш: ${error.message}`);
    }

    return embedding;
  }

  /**
   * Получает статистику по постам
   */
  async getStats(): Promise<{
    totalPosts: number;
    postsWithEmbeddings: number;
    uniqueChannels: number;
    cacheSize: number;
  }> {
    const [totalPosts, postsWithEmbeddings, uniqueChannelsResult, cacheSize] = await Promise.all([
      this.telegramPostRepository.count(),
      this.telegramPostRepository.count({ 
        where: { 
          embedding: Not(IsNull())
        } 
      }),
      this.telegramPostRepository
        .createQueryBuilder('post')
        .select('COUNT(DISTINCT post.channelId)', 'count')
        .getRawOne(),
      this.embeddingCacheRepository.count(),
    ]);

    return {
      totalPosts,
      postsWithEmbeddings,
      uniqueChannels: parseInt(uniqueChannelsResult.count),
      cacheSize,
    };
  }
}
