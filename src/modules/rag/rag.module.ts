import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { GeneratedComment } from '../../common/entities/generated-comment.entity';
import { RagService } from './rag.service';
import { RagController } from './rag.controller';
import { DocumentModule } from '../document/document.module';
import { YandexGptModule } from '../yandex-gpt/yandex-gpt.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([GeneratedComment]),
    DocumentModule,
    YandexGptModule,
  ],
  controllers: [RagController],
  providers: [RagService],
  exports: [RagService],
})
export class RagModule {}
