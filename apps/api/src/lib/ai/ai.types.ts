import { z } from 'zod';

export interface PromptDefinition {
  version: string;
  system: string;
  user: string;
}

export interface StructuredGenerationOptions<T> {
  prompt: PromptDefinition;
  schema: z.ZodType<T>;
  variables?: Record<string, any>;
  temperature?: number;
}

/** What a provider needs from a model client: Ollama and OpenAI both fit. */
export interface StructuredClient {
  generateStructured<T>(options: StructuredGenerationOptions<T>): Promise<T>;
}
