import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { YandexGptService } from './yandex-gpt.service';
import { YandexEmbeddingService } from './yandex-embedding.service';
import { YandexVisionService } from './yandex-vision.service';

@Module({
  imports: [HttpModule],
  providers: [YandexGptService, YandexEmbeddingService, YandexVisionService],
  exports: [YandexGptService, YandexEmbeddingService, YandexVisionService],
})
export class YandexGptModule {}
