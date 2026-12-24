import morgan from 'morgan';
import { logger } from '../common/logger';
import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';

const stream = {
  write: (message: string) => logger.http(message.trim()),
};

morgan.token('req-id', (req: Request) => {
  return req.headers['x-request-id'] as string || req.id;
});

export const requestLogger = [
  (req: Request, res: Response, next: NextFunction) => {
    req.id = crypto.randomUUID();
    req.headers['x-request-id'] = req.id;
    next();
  },
  morgan(
    ':remote-addr - :remote-user [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" - :response-time ms [reqId=:req-id]',
    { stream }
  )
];
