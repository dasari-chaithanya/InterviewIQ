import OpenAI from 'openai';
import { randomUUID } from 'crypto';
import { StructuredGenerationOptions } from './ai.types';
import { executeWithRetry } from './retry.policy';
import { ResponseParser } from './response.parser';
import { TokenMetrics } from './token.metrics';
import { ModelNotFoundError, OllamaUnavailableError } from './ai.errors';

export interface OllamaClientOptions {
  baseURL?: string;
  model?: string;
  timeoutMs?: number;
  maxRetries?: number;
}

const DEFAULT_BASE_URL = 'http://localhost:11434';
const DEFAULT_MODEL = 'qwen2.5:3b-instruct';

/**
 * Local-first structured generation client. Speaks to Ollama through its
 * OpenAI-compatible endpoint ({baseURL}/v1/chat/completions) and validates
 * every response against the caller's Zod schema — the same contract as
 * AIClient.generateStructured, without any cloud dependency.
 *
 * Failures are loud and specific (OllamaUnavailableError / ModelNotFoundError
 * / ExternalProviderError). There is deliberately NO mock fallback here.
 */
export class OllamaClient {
  private openai: OpenAI;
  private readonly baseURL: string;
  private readonly defaultModel: string;
  private readonly maxRetries: number;

  constructor(options: OllamaClientOptions = {}) {
    this.baseURL = options.baseURL || process.env.OLLAMA_BASE_URL || DEFAULT_BASE_URL;
    this.defaultModel = options.model || process.env.OLLAMA_MODEL || DEFAULT_MODEL;
    const timeout = options.timeoutMs ?? parseInt(process.env.OLLAMA_TIMEOUT_MS || '120000', 10);
    this.maxRetries = options.maxRetries ?? parseInt(process.env.OLLAMA_MAX_RETRIES || '1', 10);

    this.openai = new OpenAI({
      apiKey: 'ollama',
      baseURL: `${this.baseURL.replace(/\/$/, '')}/v1`,
      timeout,
    });
  }

  getBaseURL(): string {
    return this.baseURL;
  }

  getModel(): string {
    return this.defaultModel;
  }

  async generateStructured<T>(
    options: StructuredGenerationOptions<T> & { model?: string },
  ): Promise<T> {
    const requestId = randomUUID();
    const startTime = Date.now();
    const model = options.model || this.defaultModel;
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
      const schemaJson = JSON.stringify(zodToJsonSchema(options.schema, 'ResponseSchema'));
      systemPrompt += `\n\nYou MUST return the output strictly as a JSON object matching this JSON Schema: ${schemaJson}\nReturn ONLY the JSON object, with no markdown fences and no additional prose.`;
    } catch (e) {
      console.warn('Failed to generate JSON schema', e);
    }

    try {
      let promptTokens = 0;
      let completionTokens = 0;
      let totalTokens = 0;
      // Parsing happens INSIDE the retried operation so a schema mismatch
      // consumes the same bounded retry budget (OLLAMA_MAX_RETRIES, default
      // 1 extra attempt) instead of failing immediately. No mock fallback:
      // exhaustion still throws the machine-readable error below.
      const parsedData = await executeWithRetry(
        async () => {
          const completion = await this.openai.chat.completions.create({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            temperature: options.temperature ?? 0.2,
            response_format: { type: 'json_object' },
          });
          promptTokens = completion.usage?.prompt_tokens || 0;
          completionTokens = completion.usage?.completion_tokens || 0;
          totalTokens = completion.usage?.total_tokens || 0;
          const rawJson = completion.choices[0]?.message?.content || '{}';
          try {
            return ResponseParser.parse<T>(rawJson, options.schema);
          } catch (parseError: any) {
            (parseError as { status?: number }).status =
              (parseError as { status?: number }).status ?? 502;
            throw parseError;
          }
        },
        this.maxRetries,
        1000,
        (attempt) => {
          retries = attempt;
        },
      );

      TokenMetrics.record({
        requestId,
        provider: 'ollama',
        model,
        latencyMs: Date.now() - startTime,
        retries,
        promptTokens,
        completionTokens,
        totalTokens,
        success: true,
      });

      return parsedData;
    } catch (error: any) {
      TokenMetrics.record({
        requestId,
        provider: 'ollama',
        model,
        latencyMs: Date.now() - startTime,
        retries,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        success: false,
        error: error.message,
      });

      throw classifyOllamaError(error, model);
    }
  }
}

export function classifyOllamaError(error: any, model: string): Error {
  const message = String(error?.message || error || '');
  if (
    error?.status === 404 ||
    /model .* not found/i.test(message) ||
    /does not exist/i.test(message) ||
    /pull (the model|to update)/i.test(message) ||
    /no such model/i.test(message)
  ) {
    return new ModelNotFoundError(model);
  }
  const hasStatus = error?.status !== undefined && error?.status !== null;
  const connectionLike =
    /ECONNREFUSED|ENOTFOUND|fetch failed|failed to connect|connect ETIMEDOUT|connection error/i.test(message) ||
    /ApiConnectionError/i.test(String(error?.constructor?.name || ''));
  if (!hasStatus && connectionLike) {
    return new OllamaUnavailableError(`Cannot reach Ollama server: ${message}`);
  }
  return error;
}

export const ollamaClient = new OllamaClient();
