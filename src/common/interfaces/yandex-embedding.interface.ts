export interface YandexEmbeddingRequest {
  modelUri: string;
  text: string;
  dim?: string; // Опциональный параметр для размерности эмбеддинга
}

export interface YandexEmbeddingResponse {
  embedding: string[]; // Массив строк, представляющих эмбеддинг
  numTokens: string;   // Количество токенов в тексте
  modelVersion: string; // Версия модели
}

export interface YandexEmbeddingConfig {
  apiKey: string;
  folderId: string;
  modelUri: string;
  defaultDimension?: string;
}
