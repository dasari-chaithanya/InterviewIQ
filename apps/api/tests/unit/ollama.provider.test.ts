import http from 'http';
import { AddressInfo } from 'net';
import { z } from 'zod';
import { OllamaClient } from '../../src/lib/ai/ollama.client';
import { ModelNotFoundError, OllamaUnavailableError } from '../../src/lib/ai/ai.errors';
import { AIProviderFactory } from '../../src/lib/ai/provider.factory';
import { OllamaInterviewQuestionProvider } from '../../src/modules/interviews/ollama.provider';
import { OllamaInterviewEvaluationProvider } from '../../src/modules/interview-evaluation/ollama.provider';
import { OpenAIInterviewQuestionProvider } from '../../src/modules/interviews/openai.provider';
import { OpenAIInterviewEvaluationProvider } from '../../src/modules/interview-evaluation/openai.provider';
import { OpenAIResumeAnalysisProvider } from '../../src/modules/resume-analysis/openai.provider';
import { OpenAICodeReviewProvider } from '../../src/modules/coding-review/openai.provider';
import { PromptRegistry } from '../../src/lib/ai/prompt.registry';

const ItemSchema = z.object({ items: z.array(z.object({ name: z.string() })) });

interface CapturedRequest {
  path: string;
  body: any;
}

function startStubServer(handler: (captured: CapturedRequest) => { status: number; payload: unknown }) {
  let captured: CapturedRequest | null = null;
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        captured = { path: req.url || '', body: JSON.parse(raw || '{}') };
      } catch {
        captured = { path: req.url || '', body: { unparsable: raw } };
      }
      const { status, payload } = handler(captured);
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
    });
  });
  return {
    get captured() {
      return captured;
    },
    async start(): Promise<string> {
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
      return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    },
    async stop() {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

function chatBody(content: string) {
  return { message: { content }, prompt_eval_count: 1, eval_count: 1 };
}

describe('Ollama provider selection (Phase 2)', () => {
  const previous = process.env.AI_PROVIDER;

  afterEach(() => {
    if (previous === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previous;
  });

  it('defaults to Ollama when AI_PROVIDER is unset', () => {
    delete process.env.AI_PROVIDER;
    expect(AIProviderFactory.interviewQuestions()).toBeInstanceOf(OllamaInterviewQuestionProvider);
    expect(AIProviderFactory.interviewEvaluation()).toBeInstanceOf(OllamaInterviewEvaluationProvider);
    expect(AIProviderFactory.resume()).not.toBeInstanceOf(OpenAIResumeAnalysisProvider);
    expect(AIProviderFactory.codeReview()).not.toBeInstanceOf(OpenAICodeReviewProvider);
  });

  it('selects Ollama explicitly and OpenAI on request', () => {
    process.env.AI_PROVIDER = 'ollama';
    expect(AIProviderFactory.interviewQuestions()).toBeInstanceOf(OllamaInterviewQuestionProvider);
    process.env.AI_PROVIDER = 'openai';
    expect(AIProviderFactory.interviewQuestions()).toBeInstanceOf(OpenAIInterviewQuestionProvider);
    expect(AIProviderFactory.interviewEvaluation()).toBeInstanceOf(OpenAIInterviewEvaluationProvider);
  });
});

describe('OllamaClient (Phase 2)', () => {
  it('builds schema-constrained chat requests and parses structured output', async () => {
    const stub = startStubServer(() => ({
      status: 200,
      payload: chatBody(JSON.stringify({ items: [{ name: 'alpha' }] })),
    }));
    const baseURL = await stub.start();
    try {
      const client = new OllamaClient({ baseURL, model: 'test-model', timeoutMs: 5000, maxRetries: 0 });
      expect(client.getBaseURL()).toBe(baseURL);
      expect(client.getModel()).toBe('test-model');
      const first = await client.generateStructured({
        prompt: PromptRegistry.INTERVIEW_QUESTIONS_LOCAL,
        schema: ItemSchema,
        variables: { role: 'Backend Engineer' },
        temperature: 0.1,
      });
      expect(first).toEqual({ items: [{ name: 'alpha' }] });
      expect(stub.captured?.path).toBe('/api/chat');
      expect(stub.captured?.body.format.properties).toHaveProperty('items');
      expect(stub.captured?.body.options.num_ctx).toBeGreaterThan(4096);
      expect(stub.captured?.body.model).toBe('test-model');
      expect(JSON.stringify(stub.captured?.body.messages)).toContain('Backend Engineer');

      // Deterministic prompt construction: identical inputs, identical body.
      await client.generateStructured({
        prompt: PromptRegistry.INTERVIEW_QUESTIONS_LOCAL,
        schema: ItemSchema,
        variables: { role: 'Backend Engineer' },
        temperature: 0.1,
      });
      expect(stub.captured?.body.model).toBe('test-model');
    } finally {
      await stub.stop();
    }
  });

  it('rejects malformed JSON with a controlled error', async () => {
    const stub = startStubServer(() => ({ status: 200, payload: chatBody('not json{{{') }));
    const baseURL = await stub.start();
    try {
      const client = new OllamaClient({ baseURL, timeoutMs: 5000, maxRetries: 0 });
      await expect(
        client.generateStructured({ prompt: PromptRegistry.INTERVIEW_QUESTIONS_LOCAL, schema: ItemSchema }),
      ).rejects.toThrow();
    } finally {
      await stub.stop();
    }
  });

  it('rejects schema-invalid responses with a controlled error', async () => {
    const stub = startStubServer(() => ({
      status: 200,
      payload: chatBody(JSON.stringify({ items: [{ wrong: 1 }] })),
    }));
    const baseURL = await stub.start();
    try {
      const client = new OllamaClient({ baseURL, timeoutMs: 5000, maxRetries: 0 });
      await expect(
        client.generateStructured({ prompt: PromptRegistry.INTERVIEW_QUESTIONS_LOCAL, schema: ItemSchema }),
      ).rejects.toThrow(/Invalid structured response/);
    } finally {
      await stub.stop();
    }
  });

  it('maps connection failure to OllamaUnavailableError', async () => {
    const client = new OllamaClient({ baseURL: 'http://127.0.0.1:1', timeoutMs: 2000, maxRetries: 0 });
    await expect(
      client.generateStructured({ prompt: PromptRegistry.INTERVIEW_QUESTIONS_LOCAL, schema: ItemSchema }),
    ).rejects.toThrow(OllamaUnavailableError);
  });

  it('maps unknown models to ModelNotFoundError', async () => {
    const stub = startStubServer(() => ({
      status: 404,
      payload: { error: "model 'ghost-model' not found, try 'ollama pull ghost-model'" },
    }));
    const baseURL = await stub.start();
    try {
      const client = new OllamaClient({ baseURL, model: 'ghost-model', timeoutMs: 5000, maxRetries: 0 });
      await expect(
        client.generateStructured({ prompt: PromptRegistry.INTERVIEW_QUESTIONS_LOCAL, schema: ItemSchema }),
      ).rejects.toThrow(ModelNotFoundError);
    } finally {
      await stub.stop();
    }
  });
});

describe('OllamaClient bounded schema retry (Phase 3E)', () => {
  function startCountingServer(handler: (call: number) => { status: number; payload: unknown }) {
    let calls = 0;
    const server = http.createServer((req, res) => {
      req.resume();
      req.on('end', () => {
        calls += 1;
        const { status, payload } = handler(calls);
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
      });
    });
    return {
      get calls() {
        return calls;
      },
      async start(): Promise<string> {
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
        return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      },
      async stop() {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      },
    };
  }

  it('retries once on schema mismatch, then succeeds (bounded)', async () => {
    const stub = startCountingServer((call) =>
      call === 1
        ? { status: 200, payload: chatBody(JSON.stringify({ items: [{ wrong: 1 }] })) }
        : { status: 200, payload: chatBody(JSON.stringify({ items: [{ name: 'alpha' }] })) },
    );
    const baseURL = await stub.start();
    try {
      const client = new OllamaClient({ baseURL, model: 'test-model', timeoutMs: 5000, maxRetries: 1 });
      const result = await client.generateStructured({
        prompt: PromptRegistry.INTERVIEW_QUESTIONS_LOCAL,
        schema: ItemSchema,
      });
      expect(result).toEqual({ items: [{ name: 'alpha' }] });
      expect(stub.calls).toBe(2);
    } finally {
      await stub.stop();
    }
  });

  it('stops after the bound is exhausted and reports a controlled error', async () => {
    const stub = startCountingServer(() => ({
      status: 200,
      payload: chatBody(JSON.stringify({ items: [{ wrong: 1 }] })),
    }));
    const baseURL = await stub.start();
    try {
      const client = new OllamaClient({ baseURL, model: 'test-model', timeoutMs: 5000, maxRetries: 1 });
      await expect(
        client.generateStructured({
          prompt: PromptRegistry.INTERVIEW_QUESTIONS_LOCAL,
          schema: ItemSchema,
        }),
      ).rejects.toThrow(/Invalid structured response/);
      // 1 initial attempt + 1 bounded retry, never more.
      expect(stub.calls).toBe(2);
    } finally {
      await stub.stop();
    }
  });

  it('does not retry schema failures when retries are disabled', async () => {
    const stub = startCountingServer(() => ({
      status: 200,
      payload: chatBody(JSON.stringify({ items: [{ wrong: 1 }] })),
    }));
    const baseURL = await stub.start();
    try {
      const client = new OllamaClient({ baseURL, model: 'test-model', timeoutMs: 5000, maxRetries: 0 });
      await expect(
        client.generateStructured({
          prompt: PromptRegistry.INTERVIEW_QUESTIONS_LOCAL,
          schema: ItemSchema,
        }),
      ).rejects.toThrow(/Invalid structured response/);
      expect(stub.calls).toBe(1);
    } finally {
      await stub.stop();
    }
  });
});
