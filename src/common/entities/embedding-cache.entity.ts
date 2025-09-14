import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

@Entity('embedding_cache')
@Index(['textHash'], { unique: true })
@Index(['createdAt'])
export class EmbeddingCache {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'text_hash', type: 'varchar', length: 64, unique: true })
  textHash: string;

  @Column({ name: 'text_content', type: 'text' })
  textContent: string;

  @Column({
    type: 'text',
    transformer: {
      to: (value: number[] | null) => value ? `[${value.join(',')}]` : null,
      from: (value: string | null) => value ? value.slice(1, -1).split(',').map(Number) : null,
    }
  })
  embedding: number[];

  @Column({ name: 'model_used', type: 'varchar', length: 100, default: 'yandex-text-search-doc' })
  modelUsed: string;

  @Column({ name: 'embedding_dimension', type: 'integer', default: 256 })
  embeddingDimension: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
