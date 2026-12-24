import { LocalSTTProvider } from './local-stt.provider';
import { STTDisabledError, STTError } from './stt.errors';
import type { STTProvider } from './stt.types';

function configuredProvider(): string {
  return (process.env.STT_PROVIDER || 'local').toLowerCase();
}

export class STTProviderFactory {
  static create(): STTProvider {
    const name = configuredProvider();
    if (name === 'local') {
      return new LocalSTTProvider();
    }
    if (name === 'disabled') {
      return disabledProvider;
    }
    throw new STTError(
      `Unknown STT provider "${process.env.STT_PROVIDER}". Supported: local, disabled.`,
      500,
      'STT_CONFIGURATION_ERROR',
    );
  }
}

const disabledProvider: STTProvider = {
  name: 'disabled',
  async transcribe() {
    throw new STTDisabledError();
  },
};
