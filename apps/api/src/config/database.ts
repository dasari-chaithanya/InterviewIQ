import { PrismaClient, Prisma } from '@prisma/client';
import { logger } from '../common/logger';

export const prisma = new PrismaClient({
  log: [
    { level: 'warn', emit: 'event' },
    { level: 'info', emit: 'event' },
    { level: 'error', emit: 'event' },
  ],
});

prisma.$on('warn', (e: Prisma.LogEvent) => {
  logger.warn(e.message);
});

prisma.$on('info', (e: Prisma.LogEvent) => {
  logger.info(e.message);
});

prisma.$on('error', (e: Prisma.LogEvent) => {
  logger.error(e.message);
});
