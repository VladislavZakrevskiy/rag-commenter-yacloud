import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

import { 
  YandexGptRequest, 
  YandexGptResponse, 
  YandexGptMessage,
  YandexGptConfig 
} from '../../common/interfaces/yandex-gpt.interface';

@Injectable()
export class YandexGptService {
  private readonly logger = new Logger(YandexGptService.name);
  private readonly config: YandexGptConfig;
  private readonly apiUrl = 'https://llm.api.cloud.yandex.net/foundationModels/v1/completion';

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.config = {
      apiKey: this.configService.get<string>('YANDEX_CLOUD_API_KEY'),
      folderId: this.configService.get<string>('YANDEX_CLOUD_FOLDER_ID'),
      modelUri: this.configService.get<string>('YANDEX_GPT_MODEL_URI'),
    };

    if (!this.config.apiKey || !this.config.folderId || !this.config.modelUri) {
      throw new Error('Yandex Cloud configuration is missing. Check your environment variables.');
    }
  }

  /**
   * Генерирует ответ с помощью YandexGPT
   */
  async generateCompletion(
    messages: YandexGptMessage[],
    options: {
      temperature?: number;
      maxTokens?: number;
      stream?: boolean;
    } = {}
  ): Promise<string> {
    try {
      const request: YandexGptRequest = {
        modelUri: this.config.modelUri,
        completionOptions: {
          stream: options.stream ?? false,
          temperature: options.temperature ?? 0.7,
          maxTokens: options.maxTokens ?? 2000,
        },
        messages,
      };

      this.logger.debug(`Отправка запроса к YandexGPT: ${JSON.stringify(request, null, 2)}`);

      const response = await firstValueFrom(
        this.httpService.post<YandexGptResponse>(this.apiUrl, request, {
          headers: {
            'Authorization': `Api-Key ${this.config.apiKey}`,
            'Content-Type': 'application/json',
          },
        })
      );

      const result = response.data.result;
      
      if (!result.alternatives || result.alternatives.length === 0) {
        throw new Error('No alternatives returned from YandexGPT');
      }

      const generatedText = result.alternatives[0].message.text;
      
      this.logger.debug(`Получен ответ от YandexGPT. Токены: ${result.usage.totalTokens}`);
      
      return generatedText;

    } catch (error) {
      this.logger.error(`Ошибка при обращении к YandexGPT: ${error.message}`, error.stack);
      
      if (error.response?.status === 401) {
        throw new HttpException('Неверный API ключ Yandex Cloud', HttpStatus.UNAUTHORIZED);
      }
      
      if (error.response?.status === 429) {
        throw new HttpException('Превышен лимит запросов к YandexGPT', HttpStatus.TOO_MANY_REQUESTS);
      }
      
      throw new HttpException(
        `Ошибка YandexGPT API: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  /**
   * Создает системное сообщение для RAG
   */
  createSystemMessage(context: string): YandexGptMessage {
    return {
      role: 'system',
      text: `Ты - помощник для анализа кода и создания комментариев. 
      
Используй следующий контекст для ответа:
${context}

Отвечай кратко и по существу. Если в контексте нет релевантной информации, так и скажи.`
    };
  }

  /**
   * Создает пользовательское сообщение
   */
  createUserMessage(text: string): YandexGptMessage {
    return {
      role: 'user',
      text,
    };
  }

  /**
   * Генерирует комментарий для кода на основе контекста
   */
  async generateCodeComment(
    code: string,
    context: string,
    question?: string
  ): Promise<string> {
    const systemMessage = this.createSystemMessage(context);
    
    let userPrompt = `Проанализируй следующий код и создай краткий комментарий:

\`\`\`
${code}
\`\`\``;

    if (question) {
      userPrompt += `\n\nДополнительный вопрос: ${question}`;
    }

    const userMessage = this.createUserMessage(userPrompt);

    return this.generateCompletion([systemMessage, userMessage], {
      temperature: 0.3, // Низкая температура для более точных комментариев
      maxTokens: 500,   // Ограничиваем длину комментария
    });
  }
}
