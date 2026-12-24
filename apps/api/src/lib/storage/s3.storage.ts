import { StorageProvider } from './storage.provider';
import { env } from '../../config/env';
import { logger } from '../../common/logger';
import { AppError } from '../../common/errors/AppError';
import { S3Client, PutObjectCommand, DeleteObjectCommand, HeadObjectCommand, GetObjectCommand, HeadBucketCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'fs';
import { unlink } from 'fs/promises';

export class S3StorageProvider implements StorageProvider {
  private client: S3Client;
  private bucket: string;

  constructor() {
    this.bucket = env.AWS_S3_BUCKET || '';
    this.client = new S3Client({
      region: env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY || '',
      },
    });
  }

  async uploadFile(file: Express.Multer.File, destinationPath: string): Promise<string> {
    const startTime = Date.now();
    logger.info('Upload Started', { provider: 'S3', originalName: file.originalname, size: file.size });

    try {
      const fileStream = fs.createReadStream(file.path);
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: destinationPath,
        Body: fileStream,
        ContentType: file.mimetype,
        ServerSideEncryption: 'AES256', // basic SSE
      });

      await this.client.send(command);

      const latency = Date.now() - startTime;
      logger.info('Upload Completed', { provider: 'S3', key: destinationPath, latency });
      return destinationPath; // Return the Object Key
    } catch (error) {
      logger.error('Upload Failed', { provider: 'S3', error });
      throw new AppError('UploadFailed', 500);
    } finally {
      try {
        await unlink(file.path);
      } catch (e) {
        // Ignore if already deleted
      }
    }
  }

  async deleteFile(objectKey: string): Promise<boolean> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      });
      await this.client.send(command);
      logger.info('Delete Completed', { provider: 'S3', key: objectKey });
      return true;
    } catch (error) {
      logger.error('Delete Failed', { provider: 'S3', key: objectKey, error });
      throw new AppError('DeleteFailed', 500);
    }
  }

  async exists(objectKey: string): Promise<boolean> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      });
      await this.client.send(command);
      return true;
    } catch {
      return false;
    }
  }

  async readFile(objectKey: string): Promise<Buffer> {
    try {
      const object = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: objectKey }));
      return Buffer.from(await object.Body!.transformToByteArray());
    } catch (error) {
      logger.error('Read Failed', { provider: 'S3', key: objectKey, error });
      throw new AppError('The stored file could not be read', 500);
    }
  }

  getPublicUrl(objectKey: string): string {
    // S3 buckets are private, but if we have to implement this, we return the raw url structure.
    return `https://${this.bucket}.s3.${env.AWS_REGION || 'us-east-1'}.amazonaws.com/${objectKey}`;
  }

  async getSignedUrl(objectKey: string): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      });
      
      const signedUrl = await getSignedUrl(this.client, command, {
        expiresIn: env.AWS_SIGNED_URL_EXPIRATION || 3600,
      });
      
      logger.info('Signed URL Generated', { provider: 'S3', key: objectKey });
      return signedUrl;
    } catch (error) {
      logger.error('Signed URL Generation Failed', { provider: 'S3', key: objectKey, error });
      throw new AppError('DownloadFailed', 500);
    }
  }

  async checkConnectivity(): Promise<boolean> {
    try {
      const command = new HeadBucketCommand({ Bucket: this.bucket });
      await this.client.send(command);
      return true;
    } catch (error) {
      logger.error('S3 Connectivity Check Failed', { error });
      return false;
    }
  }
}
