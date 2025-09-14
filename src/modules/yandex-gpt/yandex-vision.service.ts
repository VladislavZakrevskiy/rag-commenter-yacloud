import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

import { ImageAnalysisRequest, ImageAnalysisResult } from '../../common/interfaces/telegram-bot.interface';

/**
 * Интерфейс для запроса к Yandex Vision API
 */
interface YandexVisionRequest {
  folderId: string;
  analyze_specs: Array<{
    content: string; // base64 изображения
    features: Array<{
      type: string;
    }>;
  }>;
}

/**
 * Интерфейс для ответа от Yandex Vision API
 */
interface YandexVisionResponse {
  results: Array<{
    results: Array<{
      textDetection?: {
        pages: Array<{
          blocks: Array<{
            lines: Array<{
              words: Array<{
                text: string;
              }>;
            }>;
          }>;
        }>;
      };
      classification?: {
        properties: Array<{
          name: string;
          probability: number;
        }>;
      };
    }>;
  }>;
}

@Injectable()
export class YandexVisionService {
  private readonly logger = new Logger(YandexVisionService.name);
  private readonly apiUrl = 'https://vision.api.cloud.yandex.net/vision/v1/batchAnalyze';
  private readonly telegramApiUrl = 'https://api.telegram.org';

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {}

  /**
   * Анализирует изображение из Telegram
   */
  async analyzeImage(request: ImageAnalysisRequest): Promise<ImageAnalysisResult> {
    const startTime = Date.now();

    try {
      this.logger.debug(`Начинаем анализ изображения: ${request.fileId}`);

      // 1. Получаем изображение из Telegram
      const imageBase64 = await this.getImageFromTelegram(request.fileId);

      // 2. Анализируем изображение
      const analysisResult = await this.performVisionAnalysis(imageBase64, request.analysisType);

      // 3. Генерируем описание с помощью YandexGPT (если нужно)
      let description = '';
      if (request.analysisType === 'description' || request.analysisType === 'combined') {
        description = await this.generateImageDescription(imageBase64, request.text);
      }

      const result: ImageAnalysisResult = {
        description: description || analysisResult.description || '',
        extractedText: analysisResult.extractedText,
        confidence: analysisResult.confidence,
        processingTimeMs: Date.now() - startTime,
      };

      this.logger.debug(`Анализ изображения завершен за ${result.processingTimeMs}мс`);
      return result;

    } catch (error) {
      this.logger.error(`Ошибка при анализе изображения: ${error.message}`, error.stack);
      throw new HttpException(
        `Ошибка анализа изображения: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  /**
   * Получает изображение из Telegram по file_id
   */
  private async getImageFromTelegram(fileId: string): Promise<string> {
    try {
      const botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
      if (!botToken) {
        throw new Error('TELEGRAM_BOT_TOKEN не настроен');
      }

      // Получаем информацию о файле
      const fileInfoResponse = await firstValueFrom(
        this.httpService.get(`${this.telegramApiUrl}/bot${botToken}/getFile?file_id=${fileId}`)
      );

      const filePath = fileInfoResponse.data.result.file_path;
      
      // Скачиваем файл
      const fileResponse = await firstValueFrom(
        this.httpService.get(`${this.telegramApiUrl}/file/bot${botToken}/${filePath}`, {
          responseType: 'arraybuffer',
        })
      );

      // Конвертируем в base64
      const base64 = Buffer.from(fileResponse.data).toString('base64');
      
      this.logger.debug(`Изображение получено из Telegram, размер: ${base64.length} символов`);
      return base64;

    } catch (error) {
      this.logger.error(`Ошибка при получении изображения из Telegram: ${error.message}`);
      throw error;
    }
  }

  /**
   * Выполняет анализ изображения через Yandex Vision API
   */
  private async performVisionAnalysis(
    imageBase64: string, 
    analysisType: 'description' | 'ocr' | 'combined'
  ): Promise<{ description?: string; extractedText?: string; confidence: number }> {
    try {
      const apiKey = this.configService.get<string>('YANDEX_CLOUD_API_KEY');
      const folderId = this.configService.get<string>('YANDEX_CLOUD_FOLDER_ID');

      if (!apiKey || !folderId) {
        throw new Error('Yandex Cloud credentials не настроены');
      }

      const features = [];
      
      // Добавляем нужные типы анализа
      if (analysisType === 'ocr' || analysisType === 'combined') {
        features.push({ type: 'TEXT_DETECTION' });
      }
      
      if (analysisType === 'description' || analysisType === 'combined') {
        features.push({ type: 'CLASSIFICATION' });
      }

      const request: YandexVisionRequest = {
        folderId,
        analyze_specs: [{
          content: imageBase64,
          features,
        }],
      };

      const response = await firstValueFrom(
        this.httpService.post<YandexVisionResponse>(this.apiUrl, request, {
          headers: {
            'Authorization': `Api-Key ${apiKey}`,
            'Content-Type': 'application/json',
          },
        })
      );

      // Обрабатываем результат
      const result = response.data.results[0]?.results[0];
      let extractedText = '';
      let confidence = 0.5;

      // Извлекаем текст
      if (result?.textDetection) {
        const words = [];
        for (const page of result.textDetection.pages) {
          for (const block of page.blocks) {
            for (const line of block.lines) {
              for (const word of line.words) {
                words.push(word.text);
              }
            }
          }
        }
        extractedText = words.join(' ');
        confidence = extractedText.length > 0 ? 0.8 : 0.3;
      }

      // Получаем классификацию (базовое описание)
      let description = '';
      if (result?.classification) {
        const topProperty = result.classification.properties
          .sort((a, b) => b.probability - a.probability)[0];
        if (topProperty) {
          description = `Изображение содержит: ${topProperty.name}`;
          confidence = Math.max(confidence, topProperty.probability);
        }
      }

      return {
        description,
        extractedText: extractedText || undefined,
        confidence,
      };

    } catch (error) {
      this.logger.error(`Ошибка Yandex Vision API: ${error.message}`);
      throw error;
    }
  }

  /**
   * Генерирует описание изображения с помощью YandexGPT
   */
  private async generateImageDescription(imageBase64: string, contextText: string): Promise<string> {
    try {
      // Здесь можно использовать YandexGPT с vision capabilities
      // Пока возвращаем базовое описание
      return `Изображение в контексте поста: "${contextText.substring(0, 100)}..."`;
      
    } catch (error) {
      this.logger.error(`Ошибка при генерации описания изображения: ${error.message}`);
      return 'Не удалось проанализировать изображение';
    }
  }

  /**
   * Проверяет, поддерживается ли анализ изображений
   */
  isVisionEnabled(): boolean {
    const apiKey = this.configService.get<string>('YANDEX_CLOUD_API_KEY');
    const botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
    return !!(apiKey && botToken);
  }

  /**
   * Получает статистику использования Vision API
   */
  async getVisionStats(): Promise<{
    isEnabled: boolean;
    totalAnalyzed: number;
    successRate: number;
  }> {
    // Здесь можно добавить счетчики из базы данных или кэша
    return {
      isEnabled: this.isVisionEnabled(),
      totalAnalyzed: 0, // TODO: получить из статистики
      successRate: 0.95, // TODO: вычислить реальный процент
    };
  }
}
