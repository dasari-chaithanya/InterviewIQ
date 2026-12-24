import OpenAI from 'openai';
import dotenv from 'dotenv';
dotenv.config();

import { StructuredGenerationOptions } from './ai.types';
import { executeWithRetry, ExternalProviderError } from './retry.policy';
import { ResponseParser } from './response.parser';
import { TokenMetrics } from './token.metrics';
import { randomUUID } from 'crypto';

export class AIClient {
  private openai: OpenAI;
  private defaultModel: string;
  private maxRetries: number;

  constructor() {
    this.defaultModel = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    this.maxRetries = parseInt(process.env.OPENAI_MAX_RETRIES || '3', 10);
    const timeout = parseInt(process.env.OPENAI_TIMEOUT_MS || '30000', 10);

    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      baseURL: process.env.OPENAI_BASE_URL,
      timeout,
    });
  }

  async generateStructured<T>(options: StructuredGenerationOptions<T>): Promise<T> {
    const requestId = randomUUID();
    const startTime = Date.now();
    let retries = 0;

    let userPrompt = options.prompt.user;
    if (options.variables) {
      for (const [key, value] of Object.entries(options.variables)) {
        userPrompt = userPrompt.replace(`{{${key}}}`, value);
      }
    }

    let systemPrompt = options.prompt.system;
    try {
      const { zodToJsonSchema } = require('zod-to-json-schema');
      const schemaJson = JSON.stringify(zodToJsonSchema(options.schema, "ResponseSchema"));
      systemPrompt += `\n\nYou MUST return the output strictly as a JSON object matching this JSON Schema: ${schemaJson}\nDo not wrap the output in markdown unless it's a \`\`\`json block.`;
    } catch (e) {
      console.warn("Failed to generate JSON schema", e);
    }

    try {
      const completion = await executeWithRetry(
        async () => {
          return this.openai.chat.completions.create({
            model: this.defaultModel,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ],
            temperature: options.temperature ?? 0.2,
            response_format: { type: 'json_object' }
          });
        },
        this.maxRetries,
        1000,
        (attempt) => { retries = attempt; }
      );

      const rawJson = completion.choices[0]?.message?.content || '{}';
      const parsedData = ResponseParser.parse<T>(rawJson, options.schema);

      TokenMetrics.record({
        requestId,
        provider: 'openai',
        model: this.defaultModel,
        latencyMs: Date.now() - startTime,
        retries,
        promptTokens: completion.usage?.prompt_tokens || 0,
        completionTokens: completion.usage?.completion_tokens || 0,
        totalTokens: completion.usage?.total_tokens || 0,
        success: true
      });

      return parsedData;
    } catch (error: any) {
      TokenMetrics.record({
        requestId,
        provider: 'openai',
        model: this.defaultModel,
        latencyMs: Date.now() - startTime,
        retries,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        success: false,
        error: error.message
      });

      throw error; // Let the caller or global error handler deal with it (ExternalProviderError, etc.)
    }
  }
}

export const aiClient = new AIClient();
