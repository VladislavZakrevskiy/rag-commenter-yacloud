import { Module } from '@nestjs/common';
import { TelegrafModule } from 'nestjs-telegraf';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { TelegramBotController } from './telegram-bot.controller';

import { DocumentModule } from '../document/document.module';
import { RagModule } from '../rag/rag.module';
import { YandexGptModule } from '../yandex-gpt/yandex-gpt.module';
import { TelegramBotService } from './telegram-bot.service';
import { TelegramPostProcessorService } from './telegram-post-processor.service';
import { TelegramBotUpdate } from './telegram-bot.update';

@Module({
  imports: [
    // Конфигурация Telegraf
    TelegrafModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        token: configService.get<string>('TELEGRAM_BOT_TOKEN'),
        options: {
          // Настройки для работы с каналами
          handlerTimeout: 30000,
        },
      }),
      inject: [ConfigService],
    }),
    
    // Зависимые модули
    DocumentModule,
    RagModule,
    YandexGptModule,
  ],
  controllers: [TelegramBotController],
  providers: [
    TelegramBotService,
    TelegramPostProcessorService,
    TelegramBotUpdate,
  ],
  exports: [TelegramBotService, TelegramPostProcessorService],
})
export class TelegramBotModule {}
