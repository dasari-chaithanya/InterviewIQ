import { StorageProviderFactory } from '../../src/lib/storage/storage.provider.factory';
import { LocalStorageProvider } from '../../src/lib/storage/local.storage';
import { S3StorageProvider } from '../../src/lib/storage/s3.storage';
import { env } from '../../src/config/env';

jest.mock('../../src/config/env', () => ({
  env: {
    STORAGE_PROVIDER: 'LOCAL',
    AWS_S3_BUCKET: 'test-bucket',
    AWS_REGION: 'us-east-1',
    AWS_ACCESS_KEY_ID: 'test',
    AWS_SECRET_ACCESS_KEY: 'test',
  }
}));

describe('StorageProviderFactory', () => {
  beforeEach(() => {
    // Reset singleton instance between tests by any-casting
    (StorageProviderFactory as any).instance = undefined;
  });

  it('should return LocalStorageProvider when STORAGE_PROVIDER is LOCAL', () => {
    env.STORAGE_PROVIDER = 'LOCAL';
    const provider = StorageProviderFactory.get();
    expect(provider).toBeInstanceOf(LocalStorageProvider);
  });

  it('should return S3StorageProvider when STORAGE_PROVIDER is S3', () => {
    env.STORAGE_PROVIDER = 'S3';
    const provider = StorageProviderFactory.get();
    expect(provider).toBeInstanceOf(S3StorageProvider);
  });

  it('should return the exact same instance on subsequent calls (Singleton)', () => {
    env.STORAGE_PROVIDER = 'LOCAL';
    const provider1 = StorageProviderFactory.get();
    const provider2 = StorageProviderFactory.get();
    expect(provider1).toBe(provider2);
  });
});
