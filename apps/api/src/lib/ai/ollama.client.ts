import { randomUUID } from 'crypto';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { StructuredGenerationOptions } from './ai.types';
import { executeWithRetry } from './retry.policy';
import { ResponseParser } from './response.parser';
import { TokenMetrics } from './token.metrics';
import { ModelNotFoundError, OllamaUnavailableError } from './ai.errors';
import { fillTemplate } from './prompt.template';

export interface OllamaClientOptions {
  baseURL?: string;
  model?: string;
  timeoutMs?: number;
  maxRetries?: number;
  contextTokens?: number;
}

// The library's own type recurses too deeply for a generic schema.
const toJsonSchema = zodToJsonSchema as (schema: unknown, options: { $refStrategy: 'none' }) => object;

interface OllamaChatResponse {
  message?: { content?: string };
  prompt_eval_count?: number;
  eval_count?: number;
  error?: string;
}

const DEFAULT_BASE_URL = 'http://localhost:11434';
const DEFAULT_MODEL = 'qwen2.5:3b-instruct';
/** Ollama's own default (4096) is too small for a long resume or interview. */
const DEFAULT_CONTEXT_TOKENS = 8192;
/** Stops a reply that never ends. The longest real one is about 1500 tokens. */
const MAX_REPLY_TOKENS = 3000;

/**
 * Local-first structured generation client. Speaks to Ollama's own chat
 * endpoint ({baseURL}/api/chat), because the OpenAI-compatible one cannot set
 * the context size. The caller's Zod schema constrains the generation and
 * then validates the response — the same contract as
 * AIClient.generateStructured, without any cloud dependency.
 * Give every list in the schema a maximum length: a small model can repeat
 * itself inside a list and never end the reply.
 *
 * Failures are loud and specific (OllamaUnavailableError / ModelNotFoundError
 * / ExternalProviderError). There is deliberately NO mock fallback here.
 */
export class OllamaClient {
  private readonly baseURL: string;
  private readonly defaultModel: string;
  private readonly maxRetries: number;
  private readonly timeoutMs: number;
  private readonly contextTokens: number;

  constructor(options: OllamaClientOptions = {}) {
    this.baseURL = options.baseURL || process.env.OLLAMA_BASE_URL || DEFAULT_BASE_URL;
    this.defaultModel = options.model || process.env.OLLAMA_MODEL || DEFAULT_MODEL;
    this.timeoutMs = options.timeoutMs ?? parseInt(process.env.OLLAMA_TIMEOUT_MS || '300000', 10);
    this.maxRetries = options.maxRetries ?? parseInt(process.env.OLLAMA_MAX_RETRIES || '1', 10);
    this.contextTokens =
      options.contextTokens ??
      parseInt(process.env.OLLAMA_CONTEXT_TOKENS || String(DEFAULT_CONTEXT_TOKENS), 10);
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

    const userPrompt = fillTemplate(options.prompt.user, options.variables);
    const format = toJsonSchema(options.schema, { $refStrategy: 'none' });
    const systemPrompt = `${options.prompt.system}\n\nYou MUST return the output strictly as a JSON object matching this JSON Schema: ${JSON.stringify(format)}\nReturn ONLY the JSON object, with no markdown fences and no additional prose.`;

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
          const completion = await this.chat({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            stream: false,
            format,
            options: {
              temperature: options.temperature ?? 0.2,
              num_ctx: this.contextTokens,
              num_predict: MAX_REPLY_TOKENS,
            },
          });
          promptTokens = completion.prompt_eval_count ?? 0;
          completionTokens = completion.eval_count ?? 0;
          totalTokens = promptTokens + completionTokens;
          const rawJson = completion.message?.content || '{}';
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

  private async chat(body: Record<string, unknown>): Promise<OllamaChatResponse> {
    let response: Response;
    try {
      response = await fetch(`${this.baseURL.replace(/\/$/, '')}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error: any) {
      if (error?.name === 'TimeoutError') {
        throw Object.assign(new Error('Ollama did not answer in time'), { type: 'request_timeout' });
      }
      throw new Error(`fetch failed: ${error?.cause?.message || error?.message}`);
    }
    const payload = (await response.json().catch(() => ({}))) as OllamaChatResponse;
    if (!response.ok) {
      throw Object.assign(new Error(payload.error || `Ollama answered ${response.status}`), {
        status: response.status,
      });
    }
    return payload;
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
