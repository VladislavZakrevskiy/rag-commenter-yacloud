import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';
import { TelegramPostType } from '../interfaces/telegram-bot.interface';

@Entity('telegram_posts')
@Index(['channelId', 'messageId'], { unique: true })
@Index(['channelId'])
@Index(['messageDate'])
@Index(['postType'])
@Index(['createdAt'])
export class TelegramPost {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'channel_id', type: 'varchar', length: 255 })
  channelId: string;

  @Column({ name: 'channel_name', type: 'varchar', length: 255, nullable: true })
  channelName: string;

  @Column({ name: 'message_id', type: 'bigint' })
  messageId: string;

  @Column({ name: 'message_text', type: 'text' })
  messageText: string;

  @Column({ name: 'message_date', type: 'timestamptz' })
  messageDate: Date;

  // Тип поста для обработки
  @Column({ 
    name: 'post_type', 
    type: 'enum', 
    enum: TelegramPostType,
    default: TelegramPostType.TEXT_ONLY 
  })
  postType: TelegramPostType;

  // Медиа информация (JSON)
  @Column({ 
    name: 'media_info', 
    type: 'jsonb', 
    nullable: true,
    comment: 'Информация о фото и видео в посте'
  })
  mediaInfo: {
    photos?: Array<{
      file_id: string;
      file_unique_id: string;
      width: number;
      height: number;
      file_size?: number;
    }>;
    videos?: Array<{
      file_id: string;
      file_unique_id: string;
      width: number;
      height: number;
      duration: number;
      file_size?: number;
    }>;
    primaryPhotoFileId?: string; // file_id первого фото для анализа
  };

  // Результат анализа изображения (если есть)
  @Column({ 
    name: 'image_analysis', 
    type: 'jsonb', 
    nullable: true,
    comment: 'Результат анализа изображения'
  })
  imageAnalysis: {
    description?: string;
    extractedText?: string;
    confidence?: number;
    analyzedAt?: Date;
  };

  @Column({ type: 'varchar', length: 255, nullable: true })
  author: string;

  @Column({ name: 'author_signature', type: 'varchar', length: 255, nullable: true })
  authorSignature: string;

  @Column({ name: 'forward_from', type: 'varchar', length: 255, nullable: true })
  forwardFrom: string;

  @Column({ name: 'views_count', type: 'integer', default: 0 })
  viewsCount: number;

  @Column({ name: 'forwards_count', type: 'integer', default: 0 })
  forwardsCount: number;

  @Column({ name: 'replies_count', type: 'integer', default: 0 })
  repliesCount: number;

  // Флаги обработки
  @Column({ name: 'is_processed', type: 'boolean', default: false })
  isProcessed: boolean;

  @Column({ name: 'should_comment', type: 'boolean', default: true })
  shouldComment: boolean;

  @Column({ name: 'comment_posted', type: 'boolean', default: false })
  commentPosted: boolean;

  @Column({ name: 'processing_error', type: 'text', nullable: true })
  processingError: string;

  // Векторное представление текста (pgvector)
  @Column({
    type: 'text',
    nullable: true,
    transformer: {
      to: (value: number[] | null) => value ? `[${value.join(',')}]` : null,
      from: (value: string | null) => value ? value.slice(1, -1).split(',').map(Number) : null,
    }
  })
  embedding: number[] | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
