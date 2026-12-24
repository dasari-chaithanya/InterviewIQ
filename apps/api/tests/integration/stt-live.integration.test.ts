import { LocalSTTProvider } from '../../src/lib/stt/local-stt.provider';
import { STTModelNotFoundError } from '../../src/lib/stt/stt.errors';

const LIVE = process.env.STT_LIVE === '1';

/** 1s 440Hz sine tone, 16kHz mono 16-bit WAV. Speech-free by design. */
function sineWav(): Buffer {
  const sampleRate = 16000;
  const samples = new Int16Array(sampleRate);
  for (let i = 0; i < sampleRate; i++) {
    samples[i] = Math.round(12000 * Math.sin((2 * Math.PI * 440 * i) / sampleRate));
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + samples.byteLength, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(samples.byteLength, 40);
  return Buffer.concat([header, Buffer.from(samples.buffer)]);
}

(LIVE ? describe : describe.skip)('Live local STT sidecar (Phase 3A)', () => {
  it('transcribes audio through the real sidecar with a valid shape', async () => {
    const provider = new LocalSTTProvider({ timeoutMs: 180000 });
    const result = await provider.transcribe({ audio: sineWav(), mimeType: 'audio/wav' });
    expect(typeof result.text).toBe('string');
  }, 300000);

  it('surfaces unknown models loudly', async () => {
    const provider = new LocalSTTProvider({ timeoutMs: 60000 });
    await expect(
      provider.transcribe({ audio: sineWav(), mimeType: 'audio/wav', model: 'no-such-model-xyz' }),
    ).rejects.toThrow(STTModelNotFoundError);
  }, 180000);
});
