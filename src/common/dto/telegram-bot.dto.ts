import { IsString, IsNumber, IsOptional, IsBoolean, IsEnum, IsArray, ValidateNested, Min, Max } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { TelegramPostType } from '../interfaces/telegram-bot.interface';

/**
 * DTO для создания фото
 */
export class CreateTelegramPhotoDto {
  @IsString()
  file_id: string;

  @IsString()
  file_unique_id: string;

  @IsNumber()
  @Min(1)
  width: number;

  @IsNumber()
  @Min(1)
  height: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  file_size?: number;
}

/**
 * DTO для создания видео
 */
export class CreateTelegramVideoDto {
  @IsString()
  file_id: string;

  @IsString()
  file_unique_id: string;

  @IsNumber()
  @Min(1)
  width: number;

  @IsNumber()
  @Min(1)
  height: number;

  @IsNumber()
  @Min(0)
  duration: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateTelegramPhotoDto)
  thumb?: CreateTelegramPhotoDto;

  @IsOptional()
  @IsString()
  file_name?: string;

  @IsOptional()
  @IsString()
  mime_type?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  file_size?: number;
}

/**
 * DTO для обработки поста из Telegram
 */
export class ProcessTelegramPostDto {
  @IsNumber()
  messageId: number;

  @IsString()
  chatId: string;

  @IsOptional()
  @IsString()
  chatTitle?: string;

  @IsString()
  text: string;

  @Transform(({ value }) => new Date(value))
  date: Date;

  @IsEnum(TelegramPostType)
  postType: TelegramPostType;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTelegramPhotoDto)
  photos?: CreateTelegramPhotoDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTelegramVideoDto)
  videos?: CreateTelegramVideoDto[];

  @IsOptional()
  @IsString()
  authorSignature?: string;

  @IsOptional()
  @IsString()
  forwardFrom?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  views?: number;
}

/**
 * DTO для запроса анализа поста
 */
export class AnalyzePostDto {
  @IsNumber()
  messageId: number;

  @IsString()
  chatId: string;

  @IsString()
  text: string;

  @IsEnum(TelegramPostType)
  postType: TelegramPostType;

  @IsOptional()
  @IsString()
  primaryPhotoFileId?: string; // file_id первого фото для анализа

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(20)
  contextLimit?: number = 10; // Количество релевантных постов для контекста

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  similarityThreshold?: number = 0.7; // Порог сходства для поиска

  @IsOptional()
  @IsBoolean()
  forceAnalysis?: boolean = false; // Принудительный анализ (игнорировать фильтры)
}

/**
 * DTO для анализа изображения
 */
export class AnalyzeImageDto {
  @IsString()
  fileId: string;

  @IsString()
  text: string; // Контекст из текста поста

  @IsOptional()
  @IsEnum(['description', 'ocr', 'combined'])
  analysisType?: 'description' | 'ocr' | 'combined' = 'combined';

  @IsOptional()
  @IsString()
  additionalContext?: string; // Дополнительный контекст для анализа
}

/**
 * DTO для конфигурации обработки постов
 */
export class UpdatePostProcessingConfigDto {
  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(10000)
  minTextLength?: number;

  @IsOptional()
  @IsNumber()
  @Min(50)
  @Max(50000)
  maxTextLength?: number;

  @IsOptional()
  @IsBoolean()
  processForwarded?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  monitoredChannels?: string[];

  @IsOptional()
  @IsNumber()
  @Min(30)
  @Max(3600)
  commentCooldown?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  maxCommentsPerHour?: number;
}

/**
 * DTO для получения статистики
 */
export class GetBotStatisticsDto {
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(365)
  days?: number = 7; // Период для статистики в днях

  @IsOptional()
  @IsString()
  channelId?: string; // Статистика по конкретному каналу

  @IsOptional()
  @IsEnum(TelegramPostType)
  postType?: TelegramPostType; // Статистика по типу постов
}

/**
 * DTO для ответа с результатом анализа
 */
export class PostAnalysisResponseDto {
  @IsNumber()
  postId: number;

  @IsEnum(TelegramPostType)
  postType: TelegramPostType;

  @IsArray()
  relevantPosts: Array<{
    id: number;
    text: string;
    similarity: number;
    channelName?: string;
  }>;

  @IsString()
  generatedComment: string;

  @IsNumber()
  @Min(0)
  @Max(1)
  confidence: number;

  @IsNumber()
  @Min(0)
  processingTimeMs: number;

  @IsBoolean()
  usedPhotoAnalysis: boolean;

  @IsBoolean()
  shouldComment: boolean;

  @IsOptional()
  @IsString()
  skipReason?: string;
}

/**
 * DTO для массовой обработки постов
 */
export class BulkProcessPostsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcessTelegramPostDto)
  posts: ProcessTelegramPostDto[];

  @IsOptional()
  @IsBoolean()
  skipExisting?: boolean = true; // Пропускать уже обработанные посты

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(50)
  batchSize?: number = 10; // Размер батча для обработки
}
