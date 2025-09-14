import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { TelegramPost } from '../../common/entities/telegram-post.entity';
import { EmbeddingCache } from '../../common/entities/embedding-cache.entity';
import { TelegramPostService } from './telegram-post.service';
import { DocumentController } from './document.controller';
import { YandexGptModule } from '../yandex-gpt/yandex-gpt.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([TelegramPost, EmbeddingCache]),
    YandexGptModule,
  ],
  controllers: [DocumentController],
  providers: [TelegramPostService],
  exports: [TelegramPostService],
})
export class DocumentModule {}
