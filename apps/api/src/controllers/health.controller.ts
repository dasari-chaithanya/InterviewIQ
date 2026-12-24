import { Request, Response } from 'express';
import { env } from '../config/env';
import { QueueManager } from '../lib/queue/queue.manager';
import { StorageProviderFactory } from '../lib/storage/storage.provider.factory';
import { prisma } from '../config/database';

export const checkLive = (req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
};

export const checkReady = async (req: Request, res: Response) => {
  try {
    const queueManager = QueueManager.getInstance();
    const redisStatus = queueManager.getRedisStatus();
    const queueMetrics = await queueManager.getQueueMetrics();

    const storageProvider = StorageProviderFactory.get();
    const isStorageConnected = await storageProvider.checkConnectivity();

    let isDbConnected = false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      isDbConnected = true;
    } catch (e) {
      isDbConnected = false;
    }

    const isHealthy = redisStatus === 'ready' && isStorageConnected && isDbConnected;

    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'ok' : 'degraded',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      environment: env.NODE_ENV,
      services: {
        database: {
          status: isDbConnected ? 'ok' : 'disconnected'
        },
        redis: {
          status: redisStatus
        },
        queues: queueMetrics,
        storage: {
          provider: env.STORAGE_PROVIDER,
          status: isStorageConnected ? 'ok' : 'disconnected',
        }
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      message: 'Failed to check ready status',
      timestamp: new Date().toISOString(),
    });
  }
};

// Backwards compatibility for existing route
export const checkHealth = checkReady;
