export interface YandexGptMessage {
  role: 'system' | 'user' | 'assistant';
  text: string;
}

export interface YandexGptRequest {
  modelUri: string;
  completionOptions: {
    stream: boolean;
    temperature: number;
    maxTokens: number;
  };
  messages: YandexGptMessage[];
}

export interface YandexGptResponse {
  result: {
    alternatives: Array<{
      message: YandexGptMessage;
      status: string;
    }>;
    usage: {
      inputTextTokens: number;
      completionTokens: number;
      totalTokens: number;
    };
    modelVersion: string;
  };
}

export interface YandexGptConfig {
  apiKey: string;
  folderId: string;
  modelUri: string;
}
