
export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface StudySession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
}

export interface AISettings {
  apiKey: string;
  model: string;
    provider: 'openai' | 'sambanova';
}
