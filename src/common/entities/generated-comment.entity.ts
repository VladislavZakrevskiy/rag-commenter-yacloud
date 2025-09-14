import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { TelegramPost } from './telegram-post.entity';

@Entity('generated_comments')
export class GeneratedComment {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => TelegramPost, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'post_id' })
  post: TelegramPost;

  @Column({ name: 'post_id' })
  postId: number;

  @Column({ name: 'user_query', type: 'text' })
  userQuery: string;

  @Column({ 
    name: 'context_posts_ids', 
    type: 'integer',
    array: true,
    transformer: {
      to: (value: number[]) => value,
      from: (value: number[]) => value,
    }
  })
  contextPostsIds: number[];

  @Column({ name: 'generated_comment', type: 'text' })
  generatedComment: string;

  @Column({ name: 'confidence_score', type: 'float', nullable: true })
  confidenceScore: number;

  @Column({ name: 'model_used', type: 'varchar', length: 100, default: 'yandexgpt-lite' })
  modelUsed: string;

  @Column({ name: 'tokens_used', type: 'integer', nullable: true })
  tokensUsed: number;

  @Column({ name: 'generation_time_ms', type: 'integer', nullable: true })
  generationTimeMs: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
