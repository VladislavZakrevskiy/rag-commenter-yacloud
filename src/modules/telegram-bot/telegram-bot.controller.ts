import { Controller, Get, Post, Put, Body, Query, Param, ParseIntPipe } from '@nestjs/common';
import { TelegramBotService } from './telegram-bot.service';
import { TelegramPostProcessorService } from './telegram-post-processor.service';
import { 
  UpdatePostProcessingConfigDto, 
  GetBotStatisticsDto,
  AnalyzePostDto 
} from '../../common/dto/telegram-bot.dto';

@Controller('telegram-bot')
export class TelegramBotController {
  constructor(
    private readonly botService: TelegramBotService,
    private readonly postProcessor: TelegramPostProcessorService,
  ) {}

  /**
   * Получает статистику работы бота
   */
  @Get('stats')
  async getBotStats(@Query() query: GetBotStatisticsDto) {
    return this.botService.getStats();
  }

  /**
   * Получает текущую конфигурацию обработки постов
   */
  @Get('config')
  async getConfig() {
    return this.postProcessor.getConfig();
  }

  /**
   * Обновляет конфигурацию обработки постов
   */
  @Put('config')
  async updateConfig(@Body() configDto: UpdatePostProcessingConfigDto) {
    this.postProcessor.updateConfig(configDto);
    return {
      success: true,
      message: 'Конфигурация обновлена',
      config: this.postProcessor.getConfig(),
    };
  }

  /**
   * Принудительно анализирует пост по ID
   */
  @Post('analyze/:postId')
  async analyzePost(
    @Param('postId', ParseIntPipe) postId: number,
    @Body() analyzeDto: Partial<AnalyzePostDto> = {}
  ) {
    // TODO: Получить пост из базы данных и проанализировать
    return {
      success: true,
      message: 'Анализ запущен',
      postId,
    };
  }

  /**
   * Сбрасывает дневную статистику
   */
  @Post('reset-daily-stats')
  async resetDailyStats() {
    this.botService.resetDailyStats();
    return {
      success: true,
      message: 'Дневная статистика сброшена',
    };
  }

  /**
   * Очищает старые записи cooldown
   */
  @Post('cleanup-cooldowns')
  async cleanupCooldowns() {
    this.botService.cleanupCooldowns();
    return {
      success: true,
      message: 'Cooldown записи очищены',
    };
  }

  /**
   * Получает информацию о боте
   */
  @Get('info')
  async getBotInfo() {
    const stats = this.botService.getStats();
    const config = this.postProcessor.getConfig();
    
    return {
      bot: {
        name: 'RAG Commenter Bot',
        version: '1.0.0',
        uptime: process.uptime(),
        status: 'active',
      },
      stats,
      config,
    };
  }

  /**
   * Проверяет здоровье бота
   */
  @Get('health')
  async healthCheck() {
    try {
      const stats = this.botService.getStats();
      
      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        stats: {
          totalProcessedPosts: stats.totalProcessedPosts,
          totalComments: stats.totalComments,
          errorCount: stats.errorCount,
        },
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error.message,
      };
    }
  }
}
