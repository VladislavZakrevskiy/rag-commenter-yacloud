import { Controller, Post, Get, Body, Query, Param, ParseIntPipe } from '@nestjs/common';
import { TelegramPostService } from './telegram-post.service';
import { 
  CreateTelegramPostDto, 
  BulkCreateTelegramPostsDto, 
  SearchTelegramPostsDto 
} from '../../common/dto/telegram-post.dto';

@Controller('posts')
export class DocumentController {
  constructor(private readonly telegramPostService: TelegramPostService) {}

  /**
   * Создает новый пост из Telegram канала
   */
  @Post()
  async createPost(@Body() createPostDto: CreateTelegramPostDto) {
    return this.telegramPostService.createPost(createPostDto);
  }

  /**
   * Создает множество постов за одну операцию
   */
  @Post('bulk')
  async createPosts(@Body() bulkCreateDto: BulkCreateTelegramPostsDto) {
    return this.telegramPostService.createPosts(bulkCreateDto.posts);
  }

  /**
   * Ищет посты по семантическому сходству
   */
  @Post('search')
  async searchSimilarPosts(@Body() searchDto: SearchTelegramPostsDto) {
    return this.telegramPostService.searchSimilarPosts(searchDto);
  }

  /**
   * Получает пост по ID
   */
  @Get(':id')
  async getPostById(@Param('id', ParseIntPipe) id: number) {
    return this.telegramPostService.getPostById(id);
  }

  /**
   * Получает посты из определенного канала
   */
  @Get('channel/:channelId')
  async getPostsByChannel(
    @Param('channelId') channelId: string,
    @Query('limit') limit: number = 50,
    @Query('offset') offset: number = 0,
  ) {
    return this.telegramPostService.getPostsByChannel(channelId, limit, offset);
  }

  /**
   * Получает статистику по постам
   */
  @Get('stats/overview')
  async getStats() {
    return this.telegramPostService.getStats();
  }
}
