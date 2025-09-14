/**
 * Типизированные интерфейсы для Telegram API объектов
 */

export interface TelegramUser {
  id: number;
  is_bot: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export interface TelegramChat {
  id: number;
  type: 'private' | 'group' | 'supergroup' | 'channel';
  title?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
}

export interface TelegramPhotoSize {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  file_size?: number;
}

export interface TelegramVideo {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  duration: number;
  thumb?: TelegramPhotoSize;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

export interface TelegramAnimation {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  duration: number;
  thumb?: TelegramPhotoSize;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

export interface TelegramVideoNote {
  file_id: string;
  file_unique_id: string;
  length: number;
  duration: number;
  thumb?: TelegramPhotoSize;
  file_size?: number;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  sender_chat?: TelegramChat;
  date: number;
  chat: TelegramChat;
  forward_from?: TelegramUser;
  forward_from_chat?: TelegramChat;
  forward_from_message_id?: number;
  forward_signature?: string;
  forward_sender_name?: string;
  forward_date?: number;
  reply_to_message?: TelegramMessage;
  via_bot?: TelegramUser;
  edit_date?: number;
  media_group_id?: string;
  author_signature?: string;
  text?: string;
  caption?: string;
  photo?: TelegramPhotoSize[];
  video?: TelegramVideo;
  animation?: TelegramAnimation;
  video_note?: TelegramVideoNote;
  views?: number;
}

export interface TelegramChannelPost extends TelegramMessage {
  // Специфичные поля для постов в каналах
  author_signature?: string;
  views?: number;
}

/**
 * Типы для обработки сообщений
 */
export type ProcessableMessage = TelegramMessage | TelegramChannelPost;

/**
 * Тип guard для проверки наличия текста в сообщении
 */
export function hasText(message: ProcessableMessage): message is ProcessableMessage & { text: string } {
  return 'text' in message && typeof message.text === 'string';
}

/**
 * Тип guard для проверки наличия caption в сообщении
 */
export function hasCaption(message: ProcessableMessage): message is ProcessableMessage & { caption: string } {
  return 'caption' in message && typeof message.caption === 'string';
}

/**
 * Тип guard для проверки наличия фото в сообщении
 */
export function hasPhoto(message: ProcessableMessage): message is ProcessableMessage & { photo: TelegramPhotoSize[] } {
  return 'photo' in message && Array.isArray(message.photo) && message.photo.length > 0;
}

/**
 * Тип guard для проверки наличия видео в сообщении
 */
export function hasVideo(message: ProcessableMessage): message is ProcessableMessage & { video: TelegramVideo } {
  return 'video' in message && typeof message.video === 'object';
}

/**
 * Тип guard для проверки наличия анимации в сообщении
 */
export function hasAnimation(message: ProcessableMessage): message is ProcessableMessage & { animation: TelegramAnimation } {
  return 'animation' in message && typeof message.animation === 'object';
}

/**
 * Тип guard для проверки наличия видео заметки в сообщении
 */
export function hasVideoNote(message: ProcessableMessage): message is ProcessableMessage & { video_note: TelegramVideoNote } {
  return 'video_note' in message && typeof message.video_note === 'object';
}
