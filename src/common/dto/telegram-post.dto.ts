import { IsString, IsNotEmpty, IsOptional, IsNumber, IsDateString, Min } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateTelegramPostDto {
  @IsString()
  @IsNotEmpty()
  channelId: string;

  @IsString()
  @IsOptional()
  channelName?: string;

  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => String(value))
  postId: string;

  @IsString()
  @IsNotEmpty()
  messageText: string;

  @IsDateString()
  messageDate: string;

  @IsString()
  @IsOptional()
  author?: string;

  @IsNumber()
  @IsOptional()
  @Min(0)
  viewsCount?: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  forwardsCount?: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  repliesCount?: number;
}

export class BulkCreateTelegramPostsDto {
  @IsNotEmpty()
  posts: CreateTelegramPostDto[];
}

export class SearchTelegramPostsDto {
  @IsString()
  @IsNotEmpty()
  query: string;

  @IsString()
  @IsOptional()
  channelId?: string;

  @IsNumber()
  @IsOptional()
  @Min(1)
  limit?: number = 10;

  @IsNumber()
  @IsOptional()
  @Min(0)
  similarityThreshold?: number = 0.7;
}

export class GenerateCommentDto {
  @IsString()
  @IsNotEmpty()
  query: string;

  @IsNumber()
  @IsOptional()
  postId?: number;

  @IsString()
  @IsOptional()
  channelId?: string;

  @IsNumber()
  @IsOptional()
  @Min(1)
  contextLimit?: number = 5;

  @IsNumber()
  @IsOptional()
  @Min(0)
  similarityThreshold?: number = 0.7;
}
