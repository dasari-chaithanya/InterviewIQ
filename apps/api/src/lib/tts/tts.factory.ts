import { LocalTTSProvider } from './local-tts.provider';
import { TTSDisabledError, TTSError } from './tts.errors';
import type { TTSProvider } from './tts.types';

function configuredProvider(): string {
  return (process.env.TTS_PROVIDER || 'local').toLowerCase();
}

export class TTSProviderFactory {
  static create(): TTSProvider {
    const name = configuredProvider();
    if (name === 'local') {
      return new LocalTTSProvider();
    }
    if (name === 'disabled') {
      return disabledProvider;
    }
    throw new TTSError(
      `Unknown TTS provider "${process.env.TTS_PROVIDER}". Supported: local, disabled.`,
      500,
      'TTS_CONFIGURATION_ERROR',
    );
  }
}

const disabledProvider: TTSProvider = {
  name: 'disabled',
  async synthesize() {
    throw new TTSDisabledError();
  },
};
