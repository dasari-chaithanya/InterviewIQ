import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { AppError } from '../common/errors/AppError';
import { logger } from '../common/logger';
import { ZodError } from 'zod';

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (err instanceof AppError) {
    logger.error(`[AppError] ${err.message}`, { stack: err.stack, path: req.path });
    const code = (err as { code?: unknown }).code;
    const details = (err as { details?: unknown }).details;
    return res.status(err.statusCode).json({
      status: 'error',
      message: err.message,
      ...(typeof code === 'string' ? { code } : {}),
      ...(details !== undefined && typeof details === 'object' ? { details } : {}),
    });
  }

  if (err instanceof ZodError) {
    logger.warn(`[ValidationError] ${err.message}`, { path: req.path });
    return res.status(400).json({
      status: 'error',
      message: 'Validation failed',
      details: err.errors,
    });
  }

  if (err instanceof multer.MulterError) {
    logger.warn(`[MulterError] ${err.code}: ${err.message}`, { path: req.path });
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        status: 'error',
        message: 'Uploaded file exceeds the size limit',
        code: 'AUDIO_TOO_LARGE',
      });
    }
    return res.status(400).json({
      status: 'error',
      message: `Upload failed: ${err.message}`,
      code: 'INVALID_UPLOAD',
    });
  }

  // Unhandled errors
  logger.error(`[UnhandledError] ${err.message}`, { stack: err.stack, path: req.path });
  
  return res.status(500).json({
    status: 'error',
    message: 'Internal Server Error',
  });
};
