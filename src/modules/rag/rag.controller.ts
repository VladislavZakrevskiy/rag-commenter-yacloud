import { Controller, Post, Get, Body, Query, Param, ParseIntPipe } from '@nestjs/common';
import { RagService } from './rag.service';
import { GenerateCommentDto } from '../../common/dto/telegram-post.dto';

@Controller('rag')
export class RagController {
  constructor(private readonly ragService: RagService) {}

  /**
   * Генерирует комментарий на основе запроса пользователя
   */
  @Post('generate-comment')
  async generateComment(@Body() generateDto: GenerateCommentDto) {
    return this.ragService.generateComment(generateDto);
  }

  /**
   * Получает историю сгенерированных комментариев
   */
  @Get('comments/history')
  async getCommentHistory(
    @Query('limit') limit: number = 20,
    @Query('offset') offset: number = 0,
  ) {
    return this.ragService.getCommentHistory(limit, offset);
  }

  /**
   * Получает комментарии для конкретного поста
   */
  @Get('comments/post/:postId')
  async getCommentsForPost(@Param('postId', ParseIntPipe) postId: number) {
    return this.ragService.getCommentsForPost(postId);
  }

  /**
   * Анализирует тренды в запросах пользователей
   */
  @Get('analytics/query-trends')
  async analyzeQueryTrends(@Query('days') days: number = 7) {
    return this.ragService.analyzeQueryTrends(days);
  }

  /**
   * Получает статистику по работе RAG системы
   */
  @Get('stats')
  async getStats() {
    return this.ragService.getStats();
  }
}
