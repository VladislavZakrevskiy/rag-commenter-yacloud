import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';

import { TelegramPost } from './common/entities/telegram-post.entity';
import { GeneratedComment } from './common/entities/generated-comment.entity';
import { EmbeddingCache } from './common/entities/embedding-cache.entity';

import { YandexGptModule } from './modules/yandex-gpt/yandex-gpt.module';
import { TelegramBotModule } from './modules/telegram-bot/telegram-bot.module';
import { DocumentModule } from './modules/document/document.module';
import { RagModule } from './modules/rag/rag.module';

@Module({
  imports: [
    // Конфигурация приложения
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    
    // Подключение к PostgreSQL с pgvector
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        url: configService.get('DATABASE_URL') || 
             `postgresql://${configService.get('DB_USER', 'rag_user')}:${configService.get('DB_PASSWORD', 'rag_password')}@${configService.get('DB_HOST', 'localhost')}:${configService.get('DB_PORT', 5432)}/${configService.get('DB_NAME', 'rag_commenter')}`,
        entities: [TelegramPost, GeneratedComment, EmbeddingCache],
        synchronize: configService.get('NODE_ENV') !== 'production', // Только для разработки
        logging: configService.get('NODE_ENV') === 'development',
        ssl: configService.get('NODE_ENV') === 'production' ? { rejectUnauthorized: false } : false,
      }),
      inject: [ConfigService],
    }),
    
    // HTTP модуль для внешних API запросов
    HttpModule.register({
      timeout: 30000,
      maxRedirects: 5,
    }),

    // Основные модули RAG системы
    YandexGptModule,
    DocumentModule,
    RagModule,
    TelegramBotModule,
  ],
})
export class AppModule {}
