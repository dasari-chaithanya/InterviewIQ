import path from 'path';
import { AppError } from '../../common/errors/AppError';

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx'];

export function validateFile(file: Express.Multer.File): void {
  if (file.size > MAX_FILE_SIZE) {
    throw new AppError('FileTooLarge: File exceeds the 5MB limit', 400);
  }

  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    throw new AppError('UnsupportedMimeType: Only PDF and Word documents are allowed', 400);
  }

  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new AppError('UnsupportedMimeType: Only PDF and Word documents are allowed', 400);
  }
}

export function sanitizeFilename(filename: string): string {
  // Remove special characters, keep alphanumeric, dashes, underscores, and dots
  const sanitized = filename.replace(/[^a-zA-Z0-9.\-_]/g, '');
  return `${Date.now()}-${sanitized}`;
}

export function normalizePath(destinationPath: string): string {
  // Prevent directory traversal
  const normalized = path.normalize(destinationPath).replace(/^(\.\.[\/\\])+/, '');
  return normalized;
}

export async function runVirusScan(filePath: string): Promise<void> {
  // Placeholder for virus scan hook
  // Future implementation could use ClamAV or a cloud service API
  return Promise.resolve();
}
