import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as crypto from 'crypto-js';

import { 
  YandexEmbeddingRequest, 
  YandexEmbeddingResponse, 
  YandexEmbeddingConfig 
} from '../../common/interfaces/yandex-embedding.interface';

@Injectable()
export class YandexEmbeddingService {
  private readonly logger = new Logger(YandexEmbeddingService.name);
  private readonly config: YandexEmbeddingConfig;
  private readonly apiUrl = 'https://llm.api.cloud.yandex.net/foundationModels/v1/textEmbedding';
  
  // Кэш для эмбеддингов в памяти (для часто используемых текстов)
  private readonly embeddingCache = new Map<string, number[]>();
  private readonly maxCacheSize = 1000;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.config = {
      apiKey: this.configService.get<string>('YANDEX_CLOUD_API_KEY'),
      folderId: this.configService.get<string>('YANDEX_CLOUD_FOLDER_ID'),
      modelUri: this.configService.get<string>('YANDEX_EMBEDDING_MODEL_URI') || 
                `doc://${this.configService.get<string>('YANDEX_CLOUD_FOLDER_ID')}/text-search-doc/latest`,
      defaultDimension: this.configService.get<string>('YANDEX_EMBEDDING_DIMENSION') || '256',
    };

    if (!this.config.apiKey || !this.config.folderId) {
      throw new Error('Yandex Cloud configuration is missing for embeddings. Check your environment variables.');
    }
  }

  /**
   * Создает хэш для текста для кэширования
   */
  private createTextHash(text: string): string {
    return crypto.SHA256(text.trim().toLowerCase()).toString();
  }

  /**
   * Получает эмбеддинг для текста
   */
  async getEmbedding(
    text: string,
    options: {
      dimension?: string;
      useCache?: boolean;
    } = {}
  ): Promise<number[]> {
    const { dimension = this.config.defaultDimension, useCache = true } = options;
    
    // Проверяем кэш
    if (useCache) {
      const textHash = this.createTextHash(text);
      const cached = this.embeddingCache.get(textHash);
      if (cached) {
        this.logger.debug(`Найден кэшированный эмбеддинг для текста длиной ${text.length} символов`);
        return cached;
      }
    }

    try {
      const request: YandexEmbeddingRequest = {
        modelUri: this.config.modelUri,
        text: text.trim(),
        dim: dimension,
      };

      this.logger.debug(`Запрос эмбеддинга для текста длиной ${text.length} символов`);

      const response = await firstValueFrom(
        this.httpService.post<YandexEmbeddingResponse>(this.apiUrl, request, {
          headers: {
            'Authorization': `Api-Key ${this.config.apiKey}`,
            'Content-Type': 'application/json',
          },
        })
      );

      const result = response.data;
      
      // Конвертируем строковые значения в числа
      const embedding = result.embedding.map(val => parseFloat(val));
      
      this.logger.debug(
        `Получен эмбеддинг размерности ${embedding.length}, токенов: ${result.numTokens}`
      );

      // Сохраняем в кэш
      if (useCache) {
        const textHash = this.createTextHash(text);
        
        // Ограничиваем размер кэша
        if (this.embeddingCache.size >= this.maxCacheSize) {
          const firstKey = this.embeddingCache.keys().next().value;
          this.embeddingCache.delete(firstKey);
        }
        
        this.embeddingCache.set(textHash, embedding);
      }

      return embedding;

    } catch (error) {
      this.logger.error(`Ошибка при получении эмбеддинга: ${error.message}`, error.stack);
      
      if (error.response?.status === 401) {
        throw new HttpException('Неверный API ключ Yandex Cloud', HttpStatus.UNAUTHORIZED);
      }
      
      if (error.response?.status === 429) {
        throw new HttpException('Превышен лимит запросов к Yandex Embedding API', HttpStatus.TOO_MANY_REQUESTS);
      }
      
      throw new HttpException(
        `Ошибка Yandex Embedding API: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  /**
   * Получает эмбеддинги для массива текстов
   */
  async getEmbeddings(
    texts: string[],
    options: {
      dimension?: string;
      useCache?: boolean;
      batchSize?: number;
    } = {}
  ): Promise<number[][]> {
    const { batchSize = 10 } = options;
    const results: number[][] = [];

    // Обрабатываем тексты батчами для избежания перегрузки API
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      
      const batchPromises = batch.map(text => this.getEmbedding(text, options));
      const batchResults = await Promise.all(batchPromises);
      
      results.push(...batchResults);
      
      // Небольшая задержка между батчами
      if (i + batchSize < texts.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    return results;
  }

  /**
   * Вычисляет косинусное сходство между двумя векторами
   */
  calculateCosineSimilarity(vectorA: number[], vectorB: number[]): number {
    if (vectorA.length !== vectorB.length) {
      throw new Error('Векторы должны иметь одинаковую размерность');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vectorA.length; i++) {
      dotProduct += vectorA[i] * vectorB[i];
      normA += vectorA[i] * vectorA[i];
      normB += vectorB[i] * vectorB[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (normA * normB);
  }

  /**
   * Находит наиболее похожие тексты по эмбеддингам
   */
  findMostSimilar(
    queryEmbedding: number[],
    candidateEmbeddings: { embedding: number[]; metadata: any }[],
    topK: number = 5,
    threshold: number = 0.7
  ): Array<{ similarity: number; metadata: any }> {
    const similarities = candidateEmbeddings.map(candidate => ({
      similarity: this.calculateCosineSimilarity(queryEmbedding, candidate.embedding),
      metadata: candidate.metadata,
    }));

    return similarities
      .filter(item => item.similarity >= threshold)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK);
  }

  /**
   * Очищает кэш эмбеддингов
   */
  clearCache(): void {
    this.embeddingCache.clear();
    this.logger.debug('Кэш эмбеддингов очищен');
  }

  /**
   * Получает статистику кэша
   */
  getCacheStats(): { size: number; maxSize: number } {
    return {
      size: this.embeddingCache.size,
      maxSize: this.maxCacheSize,
    };
  }
}
