import { StorageProvider } from './storage.provider';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../../config/env';
import { logger } from '../../common/logger';
import { AppError } from '../../common/errors/AppError';

export class LocalStorageProvider implements StorageProvider {
  private readonly uploadDir = path.join(process.cwd(), 'uploads');

  constructor() {
    // Ensure uploads directory exists
    fs.mkdir(this.uploadDir, { recursive: true }).catch(console.error);
  }

  async uploadFile(file: Express.Multer.File, destinationPath: string): Promise<string> {
    const startTime = Date.now();
    logger.info('Upload Started', { provider: 'LOCAL', originalName: file.originalname, size: file.size });

    try {
      const fullPath = path.join(this.uploadDir, destinationPath);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.copyFile(file.path, fullPath);
      
      const latency = Date.now() - startTime;
      logger.info('Upload Completed', { provider: 'LOCAL', key: destinationPath, latency });
      
      return destinationPath; // Returning the Object Key as requested
    } catch (error) {
      logger.error('Upload Failed', { provider: 'LOCAL', error });
      throw new AppError('UploadFailed', 500);
    } finally {
      try {
        await fs.unlink(file.path);
      } catch (e) {
        // Ignore if already deleted
      }
    }
  }

  async deleteFile(objectKey: string): Promise<boolean> {
    try {
      const fullPath = path.join(this.uploadDir, objectKey);
      await fs.unlink(fullPath);
      logger.info('Delete Completed', { provider: 'LOCAL', key: objectKey });
      return true;
    } catch (error) {
      logger.error('Delete Failed', { provider: 'LOCAL', key: objectKey, error });
      throw new AppError('DeleteFailed', 500);
    }
  }

  async exists(objectKey: string): Promise<boolean> {
    try {
      const fullPath = path.join(this.uploadDir, objectKey);
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  async readFile(objectKey: string): Promise<Buffer> {
    try {
      return await fs.readFile(path.join(this.uploadDir, objectKey));
    } catch (error) {
      logger.error('Read Failed', { provider: 'LOCAL', key: objectKey, error });
      throw new AppError('The stored file could not be read', 500);
    }
  }

  getPublicUrl(objectKey: string): string {
    return `${env.NODE_ENV === 'development' ? 'http://localhost:' + env.PORT : ''}/uploads/${objectKey}`;
  }

  async getSignedUrl(objectKey: string): Promise<string> {
    logger.info('Signed URL Generated', { provider: 'LOCAL', key: objectKey });
    return this.getPublicUrl(objectKey);
  }

  async checkConnectivity(): Promise<boolean> {
    try {
      await fs.access(this.uploadDir);
      return true;
    } catch {
      return false;
    }
  }
}
