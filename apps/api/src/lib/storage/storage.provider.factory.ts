import { StorageProvider } from './storage.provider';
import { LocalStorageProvider } from './local.storage';
import { S3StorageProvider } from './s3.storage';
import { env } from '../../config/env';

export class StorageProviderFactory {
  private static instance: StorageProvider;

  public static get(): StorageProvider {
    if (!this.instance) {
      if (env.STORAGE_PROVIDER === 'S3') {
        this.instance = new S3StorageProvider();
      } else {
        this.instance = new LocalStorageProvider();
      }
    }
    return this.instance;
  }
}
