import { app } from './app';
import { env } from './config/env';
import { logger } from './common/logger';
import { prisma } from './config/database';
import { redisClient } from './config/redis';
import { workerManager } from './lib/queue/worker.manager';
import { QueueManager } from './lib/queue/queue.manager';

import { degreeService } from './modules/degrees/degree.service';
import { taxonomyService } from './modules/question-bank/taxonomy.service';

const PORT = env.PORT;

const startServer = async () => {
  try {
    // Connect to PostgreSQL via Prisma
    await prisma.$connect();
    logger.info('Connected to PostgreSQL Database');

    // Seed Initial Degrees if not present
    await degreeService.seedInitialDegrees();

    // Seed Question Bank taxonomy foundation (QB-2, idempotent)
    await taxonomyService.seedInitialTaxonomy();

    // Connect to Redis
    await redisClient.connect();

    // Start Queue Workers
    workerManager.startAll();

    app.listen(PORT, () => {
      logger.info(`Server running in ${env.NODE_ENV} mode on port ${PORT}`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

// Graceful Shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  await workerManager.closeAll();
  await QueueManager.getInstance().closeAll();
  await prisma.$disconnect();
  await redisClient.quit();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT signal received: closing HTTP server');
  await workerManager.closeAll();
  await QueueManager.getInstance().closeAll();
  await prisma.$disconnect();
  await redisClient.quit();
  process.exit(0);
});
