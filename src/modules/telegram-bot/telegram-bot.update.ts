import { Injectable, Logger } from '@nestjs/common';
import { Update, Ctx, On, Start, Help, Command } from 'nestjs-telegraf';
import { Context, NarrowedContext } from 'telegraf';
import { Update as TelegrafUpdate } from 'telegraf/typings/core/types/typegram';

import { TelegramBotService } from './telegram-bot.service';
import { TelegramPostProcessorService } from './telegram-post-processor.service';

@Update()
@Injectable()
export class TelegramBotUpdate {
  private readonly logger = new Logger(TelegramBotUpdate.name);

  constructor(
    private readonly botService: TelegramBotService,
    private readonly postProcessor: TelegramPostProcessorService,
  ) {}

  /**
   * Обработчик команды /start
   */
  @Start()
  async start(@Ctx() ctx: Context): Promise<void> {
    const welcomeMessage = `🤖 *RAG Commenter Bot*

Привет! Я бот для анализа и комментирования постов из Telegram каналов.

*Возможности:*
• 📝 Анализ текстовых постов
• 🖼️ Анализ постов с изображениями
• 🎥 Обработка постов с видео
• 🧠 Генерация умных комментариев на основе RAG

*Команды:*
/help - справка по командам
/stats - статистика работы
/config - текущая конфигурация
/status - статус бота

Добавьте меня в канал как администратора для автоматического анализа постов!`;

    await ctx.reply(welcomeMessage, { parse_mode: 'Markdown' });
  }

  /**
   * Обработчик команды /help
   */
  @Help()
  async help(@Ctx() ctx: Context): Promise<void> {
    const helpMessage = `📚 *Справка по командам*

*Основные команды:*
/start - запуск бота и приветствие
/help - эта справка
/stats - статистика работы бота
/config - показать текущую конфигурацию
/status - статус работы бота

*Команды администратора:*
/analyze - принудительный анализ последнего поста
/toggle_processing - включить/выключить обработку
/set_threshold <число> - установить порог уверенности (0.0-1.0)

*Как работает бот:*

1️⃣ *Текстовые посты* - анализирует содержание и ищет похожие посты в базе

2️⃣ *Посты с фото* - анализирует изображение + текст, ищет релевантный контекст

3️⃣ *Посты с видео* - если есть фото, анализирует их, иначе только текст

*Настройка:*
Добавьте бота в канал как администратора с правами:
• Чтение сообщений
• Отправка сообщений
• Ответы на сообщения

Бот автоматически начнет анализировать новые посты!`;

    await ctx.reply(helpMessage, { parse_mode: 'Markdown' });
  }

  /**
   * Обработчик команды /stats
   */
  @Command('stats')
  async stats(@Ctx() ctx: Context): Promise<void> {
    await this.botService.sendStats(ctx);
  }

  /**
   * Обработчик команды /config
   */
  @Command('config')
  async config(@Ctx() ctx: Context): Promise<void> {
    try {
      const config = this.postProcessor.getConfig();
      
      const configMessage = `⚙️ *Конфигурация бота*

📏 *Ограничения текста:*
• Минимальная длина: ${config.minTextLength} символов
• Максимальная длина: ${config.maxTextLength} символов

📋 *Обработка:*
• Forwarded посты: ${config.processForwarded ? '✅ Да' : '❌ Нет'}
• Мониторимые каналы: ${config.monitoredChannels.length || 'Все'}

⏰ *Лимиты комментариев:*
• Cooldown: ${config.commentCooldown} секунд
• Максимум в час: ${config.maxCommentsPerHour}

${config.monitoredChannels.length > 0 ? 
  `\n📢 *Мониторимые каналы:*\n${config.monitoredChannels.map(ch => `• ${ch}`).join('\n')}` : 
  ''
}`;

      await ctx.reply(configMessage, { parse_mode: 'Markdown' });
    } catch (error) {
      this.logger.error(`Ошибка при получении конфигурации: ${error.message}`);
      await ctx.reply('❌ Ошибка при получении конфигурации');
    }
  }

  /**
   * Обработчик команды /status
   */
  @Command('status')
  async status(@Ctx() ctx: Context): Promise<void> {
    try {
      const stats = this.botService.getStats();
      const uptime = process.uptime();
      const uptimeHours = Math.floor(uptime / 3600);
      const uptimeMinutes = Math.floor((uptime % 3600) / 60);

      const statusMessage = `🟢 *Статус бота*

⏰ *Время работы:* ${uptimeHours}ч ${uptimeMinutes}м

📊 *Сегодня:*
• Обработано постов: ${stats.postsToday}
• Отправлено комментариев: ${stats.commentsToday}

🎯 *Производительность:*
• Среднее время обработки: ${stats.averageProcessingTime.toFixed(0)}мс
• Средняя уверенность: ${(stats.averageConfidence * 100).toFixed(1)}%

${stats.errorCount > 0 ? `⚠️ *Ошибок:* ${stats.errorCount}` : '✅ *Ошибок нет*'}

_Обновлено: ${new Date().toLocaleString('ru-RU')}_`;

      await ctx.reply(statusMessage, { parse_mode: 'Markdown' });
    } catch (error) {
      this.logger.error(`Ошибка при получении статуса: ${error.message}`);
      await ctx.reply('❌ Ошибка при получении статуса');
    }
  }

  /**
   * Обработчик новых сообщений в каналах
   */
  @On('channel_post')
  async onChannelPost(@Ctx() ctx: Context): Promise<void> {
    await this.botService.handleChannelPost(ctx);
  }

  /**
   * Обработчик обновлений постов в каналах
   */
  @On('edited_channel_post')
  async onEditedChannelPost(@Ctx() ctx: Context): Promise<void> {
    this.logger.debug('Получено обновление поста в канале');
    // Пока не обрабатываем отредактированные посты
  }

  /**
   * Обработчик новых сообщений в группах (если бот добавлен в группу)
   */
  @On('message')
  async onMessage(@Ctx() ctx: Context): Promise<void> {
    const message = ctx.message;
    
    // Обрабатываем только сообщения в группах/супергруппах
    if (message && (message.chat.type === 'group' || message.chat.type === 'supergroup')) {
      await this.botService.handleChannelPost(ctx);
    }
  }

  /**
   * Обработчик команды /analyze для принудительного анализа
   */
  @Command('analyze')
  async forceAnalyze(@Ctx() ctx: NarrowedContext<Context, TelegrafUpdate.MessageUpdate>): Promise<void> {
    try {
      // Проверяем, есть ли сообщение для ответа
      const replyToMessage = 'reply_to_message' in ctx.message ? ctx.message.reply_to_message : undefined;
      
      if (!replyToMessage) {
        await ctx.reply('❌ Ответьте на сообщение, которое нужно проанализировать');
        return;
      }

      await ctx.reply('🔄 Анализирую сообщение...');

      // Принудительно обрабатываем сообщение
      const processedPost = await this.postProcessor.processPost(replyToMessage);
      processedPost.shouldProcess = true; // Принудительная обработка

      const analysisResult = await this.postProcessor.analyzePost(processedPost);

      // Отправляем результат анализа
      const resultMessage = `📊 *Результат анализа*

🎯 *Уверенность:* ${(analysisResult.confidence * 100).toFixed(1)}%
⏱️ *Время обработки:* ${analysisResult.processingTimeMs}мс
📝 *Тип поста:* ${analysisResult.postType}
🖼️ *Анализ изображения:* ${analysisResult.usedPhotoAnalysis ? 'Да' : 'Нет'}

💬 *Сгенерированный комментарий:*
${analysisResult.generatedComment}

📚 *Найдено релевантных постов:* ${analysisResult.relevantPosts.length}`;

      await ctx.reply(resultMessage, { parse_mode: 'Markdown' });

    } catch (error) {
      this.logger.error(`Ошибка при принудительном анализе: ${error.message}`);
      await ctx.reply('❌ Ошибка при анализе сообщения');
    }
  }

  /**
   * Обработчик неизвестных команд
   */
  @On('text')
  async onText(@Ctx() ctx: NarrowedContext<Context, TelegrafUpdate.MessageUpdate>): Promise<void> {
    const message = ctx.message;
    
    // Отвечаем только на личные сообщения с неизвестными командами
    if (message && message.chat.type === 'private' && 'text' in message && message.text?.startsWith('/')) {
      await ctx.reply('❓ Неизвестная команда. Используйте /help для списка доступных команд.');
    }
  }
}
