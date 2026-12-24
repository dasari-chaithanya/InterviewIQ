import http from 'http';
import { AddressInfo } from 'net';
import { LocalTTSProvider } from '../../src/lib/tts/local-tts.provider';
import { TTSProviderFactory } from '../../src/lib/tts/tts.factory';
import {
  MalformedSynthesisError,
  TTSDisabledError,
  TTSError,
  TTSTextEmptyError,
  TTSTextTooLongError,
  TTSTimeoutError,
  TTSUnavailableError,
  TTSVoiceNotFoundError,
} from '../../src/lib/tts/tts.errors';

interface CapturedRequest {
  path: string;
  contentType: string | undefined;
  voice: string | undefined;
  body: string;
}

function tinyWav(): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(22050, 24);
  header.writeUInt32LE(44100, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(0, 40);
  return header;
}

function startStubServer(
  handler: () => { status: number; payload: Buffer | string; contentType?: string; headers?: Record<string, string>; delayMs?: number },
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
        voice: req.headers['x-tts-voice'] as string | undefined,
        body: body.toString('utf8'),
      };
      const { status, payload, contentType, headers, delayMs } = handler();
      const send = () => {
        res.writeHead(status, { 'Content-Type': contentType ?? 'application/json', ...(headers ?? {}) });
        res.end(typeof payload === 'string' ? payload : payload);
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

describe('TTS provider selection (Phase 3D)', () => {
  const previous = process.env.TTS_PROVIDER;

  afterEach(() => {
    if (previous === undefined) delete process.env.TTS_PROVIDER;
    else process.env.TTS_PROVIDER = previous;
  });

  it('defaults to the local provider when TTS_PROVIDER is unset', () => {
    delete process.env.TTS_PROVIDER;
    expect(TTSProviderFactory.create()).toBeInstanceOf(LocalTTSProvider);
  });

  it('selects local explicitly and rejects unknown providers', () => {
    process.env.TTS_PROVIDER = 'local';
    expect(TTSProviderFactory.create()).toBeInstanceOf(LocalTTSProvider);
    process.env.TTS_PROVIDER = 'bogus';
    expect(() => TTSProviderFactory.create()).toThrow(TTSError);
    expect(() => TTSProviderFactory.create()).toThrow(/Supported: local, disabled/);
  });

  it('disabled provider throws a machine-readable error (no mock audio)', async () => {
    process.env.TTS_PROVIDER = 'disabled';
    const provider = TTSProviderFactory.create();
    expect(provider.name).toBe('disabled');
    await expect(provider.synthesize({ text: 'hello' })).rejects.toBeInstanceOf(TTSDisabledError);
    await expect(provider.synthesize({ text: 'hello' })).rejects.toMatchObject({ code: 'TTS_DISABLED' });
  });
});

describe('Local TTS provider contract (Phase 3D)', () => {
  it('posts JSON text to /synthesize and returns validated WAV audio', async () => {
    const stub = startStubServer(() => ({
      status: 200,
      payload: tinyWav(),
      contentType: 'audio/wav',
      headers: { 'X-TTS-Voice': 'en_US-lessac-medium', 'X-TTS-Sample-Rate': '22050' },
    }));
    const baseURL = await stub.start();
    try {
      const provider = new LocalTTSProvider({ baseURL, voice: 'en_US-lessac-medium' });
      const result = await provider.synthesize({ text: 'Hello there' });
      expect(result.mimeType).toBe('audio/wav');
      expect(result.audio.length).toBeGreaterThan(0);
      expect(result.audio.subarray(0, 4).toString('ascii')).toBe('RIFF');
      expect(result.voice).toBe('en_US-lessac-medium');
      expect(result.sampleRate).toBe(22050);
      expect(result.chars).toBe('Hello there'.length);
      expect(stub.captured!.path).toBe('/synthesize');
      expect(stub.captured!.contentType).toContain('application/json');
      expect(stub.captured!.voice).toBe('en_US-lessac-medium');
      expect(JSON.parse(stub.captured!.body)).toMatchObject({ text: 'Hello there' });
    } finally {
      await stub.stop();
    }
  });

  it('rejects empty text before any HTTP call', async () => {
    const stub = startStubServer(() => ({ status: 200, payload: tinyWav(), contentType: 'audio/wav' }));
    const baseURL = await stub.start();
    try {
      const provider = new LocalTTSProvider({ baseURL });
      await expect(provider.synthesize({ text: '   ' })).rejects.toBeInstanceOf(TTSTextEmptyError);
      expect(stub.captured).toBeNull();
    } finally {
      await stub.stop();
    }
  });

  it('rejects over-limit text with a machine-readable code', async () => {
    const provider = new LocalTTSProvider({ baseURL: 'http://127.0.0.1:1', maxChars: 10 });
    await expect(provider.synthesize({ text: 'this text is too long' })).rejects.toBeInstanceOf(
      TTSTextTooLongError,
    );
    await expect(provider.synthesize({ text: 'this text is too long' })).rejects.toMatchObject({
      code: 'TTS_TEXT_TOO_LONG',
    });
  });

  it('maps 404 to voice-not-found', async () => {
    const stub = startStubServer(() => ({ status: 404, payload: '{"error":"nope"}' }));
    const baseURL = await stub.start();
    try {
      const provider = new LocalTTSProvider({ baseURL, voice: 'ghost-voice' });
      await expect(provider.synthesize({ text: 'hi' })).rejects.toBeInstanceOf(TTSVoiceNotFoundError);
    } finally {
      await stub.stop();
    }
  });

  it('maps 408/504 to timeout errors', async () => {
    for (const status of [408, 504]) {
      const stub = startStubServer(() => ({ status, payload: '{}' }));
      const baseURL = await stub.start();
      try {
        const provider = new LocalTTSProvider({ baseURL });
        await expect(provider.synthesize({ text: 'hi' })).rejects.toBeInstanceOf(TTSTimeoutError);
      } finally {
        await stub.stop();
      }
    }
  });

  it('maps 500 to malformed synthesis (no mock audio)', async () => {
    const stub = startStubServer(() => ({ status: 500, payload: '{"error":"boom"}' }));
    const baseURL = await stub.start();
    try {
      const provider = new LocalTTSProvider({ baseURL });
      await expect(provider.synthesize({ text: 'hi' })).rejects.toBeInstanceOf(MalformedSynthesisError);
    } finally {
      await stub.stop();
    }
  });

  it('rejects non-audio and non-RIFF payloads as malformed', async () => {
    const jsonStub = startStubServer(() => ({ status: 200, payload: '{"audio":"fake"}' }));
    const jsonURL = await jsonStub.start();
    try {
      const provider = new LocalTTSProvider({ baseURL: jsonURL });
      await expect(provider.synthesize({ text: 'hi' })).rejects.toBeInstanceOf(MalformedSynthesisError);
    } finally {
      await jsonStub.stop();
    }
    const riffStub = startStubServer(() => ({
      status: 200,
      payload: Buffer.from('NOT-A-WAV-FILE-PAYLOAD'),
      contentType: 'audio/wav',
    }));
    const riffURL = await riffStub.start();
    try {
      const provider = new LocalTTSProvider({ baseURL: riffURL });
      await expect(provider.synthesize({ text: 'hi' })).rejects.toBeInstanceOf(MalformedSynthesisError);
    } finally {
      await riffStub.stop();
    }
  });

  it('maps connection refusal to unavailable (no mock audio)', async () => {
    const provider = new LocalTTSProvider({ baseURL: 'http://127.0.0.1:1' });
    await expect(provider.synthesize({ text: 'hi' })).rejects.toBeInstanceOf(TTSUnavailableError);
    await expect(provider.synthesize({ text: 'hi' })).rejects.toMatchObject({ code: 'TTS_UNAVAILABLE' });
  });

  it('maps slow servers past the timeout to timeout errors', async () => {
    const stub = startStubServer(() => ({
      status: 200,
      payload: tinyWav(),
      contentType: 'audio/wav',
      delayMs: 1500,
    }));
    const baseURL = await stub.start();
    try {
      const provider = new LocalTTSProvider({ baseURL, timeoutMs: 200 });
      await expect(provider.synthesize({ text: 'hi' })).rejects.toBeInstanceOf(TTSTimeoutError);
    } finally {
      await stub.stop();
    }
  }, 15000);
});
