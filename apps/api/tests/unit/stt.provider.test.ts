import http from 'http';
import { AddressInfo } from 'net';
import { LocalSTTProvider } from '../../src/lib/stt/local-stt.provider';
import { STTProviderFactory } from '../../src/lib/stt/stt.factory';
import {
  AudioTooLargeError,
  MalformedTranscriptionError,
  STTDisabledError,
  STTError,
  STTModelNotFoundError,
  STTTimeoutError,
  STTUnavailableError,
  UnsupportedAudioError,
} from '../../src/lib/stt/stt.errors';

interface CapturedRequest {
  path: string;
  contentType: string | undefined;
  model: string | undefined;
  language: string | undefined;
  bodyLength: number;
}

function startStubServer(
  handler: () => { status: number; payload: unknown; delayMs?: number },
) {
  let captured: CapturedRequest | null = null;
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk as Buffer));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      captured = {
        path: req.url || '',
        contentType: req.headers['content-type'],
        model: req.headers['x-stt-model'] as string | undefined,
        language: req.headers['x-stt-language'] as string | undefined,
        bodyLength: body.length,
      };
      const { status, payload, delayMs } = handler();
      const send = () => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
      };
      if (delayMs) setTimeout(send, delayMs);
      else send();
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

const audio = (size = 16) => Buffer.alloc(size, 1);

describe('STT provider selection (Phase 3A)', () => {
  const previous = process.env.STT_PROVIDER;

  afterEach(() => {
    if (previous === undefined) delete process.env.STT_PROVIDER;
    else process.env.STT_PROVIDER = previous;
  });

  it('defaults to the local provider when STT_PROVIDER is unset', () => {
    delete process.env.STT_PROVIDER;
    expect(STTProviderFactory.create()).toBeInstanceOf(LocalSTTProvider);
  });

  it('selects local explicitly and rejects unknown providers', () => {
    process.env.STT_PROVIDER = 'local';
    expect(STTProviderFactory.create()).toBeInstanceOf(LocalSTTProvider);
    process.env.STT_PROVIDER = 'bogus';
    expect(() => STTProviderFactory.create()).toThrow(STTError);
  });

  it('disabled provider fails loudly instead of transcribing', async () => {
    process.env.STT_PROVIDER = 'disabled';
    await expect(
      STTProviderFactory.create().transcribe({ audio: audio(), mimeType: 'audio/wav' }),
    ).rejects.toThrow(STTDisabledError);
  });
});

describe('LocalSTTProvider configuration (Phase 3A)', () => {
  it('exposes base URL, model and size limit with env defaults', () => {
    const provider = new LocalSTTProvider({ baseURL: 'http://x:1', model: 'tiny', timeoutMs: 1000 });
    expect(provider.getBaseURL()).toBe('http://x:1');
    expect(provider.getModel()).toBe('tiny');
    expect(provider.getMaxAudioBytes()).toBe(25 * 1024 * 1024);
  });
});

describe('LocalSTTProvider transcription (Phase 3A)', () => {
  it('parses valid responses and sends the documented contract', async () => {
    const stub = startStubServer(() => ({
      status: 200,
      payload: { text: 'hello world', language: 'en', durationSeconds: 1.5 },
    }));
    const baseURL = await stub.start();
    try {
      const provider = new LocalSTTProvider({ baseURL, model: 'small', timeoutMs: 5000 });
      const first = await provider.transcribe({ audio: audio(), mimeType: 'audio/webm;codecs=opus' });
      expect(first).toEqual({ text: 'hello world', language: 'en', durationSeconds: 1.5 });
      expect(stub.captured?.path).toBe('/transcribe');
      expect(stub.captured?.contentType).toBe('audio/webm');
      expect(stub.captured?.model).toBe('small');
      expect(stub.captured?.bodyLength).toBe(16);

      // Deterministic behavior: identical inputs yield identical results.
      const second = await provider.transcribe({ audio: audio(), mimeType: 'audio/webm' });
      expect(second).toEqual(first);
    } finally {
      await stub.stop();
    }
  });

  it('asks for English and passes word hints on', async () => {
    const stub = startStubServer(() => ({ status: 200, payload: { text: 'ok' } }));
    const baseURL = await stub.start();
    try {
      await new LocalSTTProvider({ baseURL }).transcribe({
        audio: audio(), mimeType: 'audio/wav', hotwords: 'What is Python’s GIL & why?',
      });
      expect(stub.captured?.language).toBe('en');
      expect(new URL(stub.captured!.path, baseURL).searchParams.get('hotwords')).toBe('What is Python’s GIL & why?');
    } finally {
      await stub.stop();
    }
  });

  it('accepts empty transcripts as valid results', async () => {
    const stub = startStubServer(() => ({ status: 200, payload: { text: '' } }));
    const baseURL = await stub.start();
    try {
      const provider = new LocalSTTProvider({ baseURL, timeoutMs: 5000 });
      await expect(provider.transcribe({ audio: audio(), mimeType: 'audio/wav' })).resolves.toEqual({ text: '' });
    } finally {
      await stub.stop();
    }
  });

  it('rejects malformed provider responses without fabricating text', async () => {
    const cases: { status: number; payload: unknown }[] = [
      { status: 200, payload: { nope: 1 } },
      { status: 200, payload: 'not json{{{' },
      { status: 500, payload: { error: 'engine exploded' } },
    ];
    for (const handler of cases) {
      const stub = startStubServer(() => handler);
      const baseURL = await stub.start();
      try {
        const provider = new LocalSTTProvider({ baseURL, timeoutMs: 5000 });
        await expect(provider.transcribe({ audio: audio(), mimeType: 'audio/wav' })).rejects.toThrow(
          MalformedTranscriptionError,
        );
      } finally {
        await stub.stop();
      }
    }
  });

  it('rejects empty audio and unsupported formats locally', async () => {
    const provider = new LocalSTTProvider({ baseURL: 'http://127.0.0.1:1', timeoutMs: 2000 });
    await expect(provider.transcribe({ audio: Buffer.alloc(0), mimeType: 'audio/wav' })).rejects.toThrow(
      UnsupportedAudioError,
    );
    await expect(provider.transcribe({ audio: audio(), mimeType: 'video/mp4' })).rejects.toThrow(
      UnsupportedAudioError,
    );
    await expect(provider.transcribe({ audio: audio(), mimeType: '' })).rejects.toThrow(UnsupportedAudioError);
  });

  it('rejects oversized audio locally', async () => {
    const provider = new LocalSTTProvider({ baseURL: 'http://127.0.0.1:1', timeoutMs: 2000, maxAudioBytes: 8 });
    await expect(provider.transcribe({ audio: audio(16), mimeType: 'audio/wav' })).rejects.toThrow(
      AudioTooLargeError,
    );
  });

  it('maps timeouts to STTTimeoutError', async () => {
    const stub = startStubServer(() => ({
      status: 200,
      payload: { text: 'too late' },
      delayMs: 3000,
    }));
    const baseURL = await stub.start();
    try {
      const provider = new LocalSTTProvider({ baseURL, timeoutMs: 500 });
      await expect(provider.transcribe({ audio: audio(), mimeType: 'audio/wav' })).rejects.toThrow(
        STTTimeoutError,
      );
    } finally {
      await stub.stop();
    }
  });

  it('maps unreachable service to STTUnavailableError (no mock fallback)', async () => {
    const provider = new LocalSTTProvider({ baseURL: 'http://127.0.0.1:1', timeoutMs: 2000 });
    const error = await provider
      .transcribe({ audio: audio(), mimeType: 'audio/wav' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(STTUnavailableError);
    expect(error).not.toHaveProperty('text');
  });

  it('maps unknown models to STTModelNotFoundError', async () => {
    const stub = startStubServer(() => ({ status: 404, payload: { error: 'model ghost not available' } }));
    const baseURL = await stub.start();
    try {
      const provider = new LocalSTTProvider({ baseURL, timeoutMs: 5000 });
      await expect(
        provider.transcribe({ audio: audio(), mimeType: 'audio/wav', model: 'ghost' }),
      ).rejects.toThrow(STTModelNotFoundError);
    } finally {
      await stub.stop();
    }
  });
});
