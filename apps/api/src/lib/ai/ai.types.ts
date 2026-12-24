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
