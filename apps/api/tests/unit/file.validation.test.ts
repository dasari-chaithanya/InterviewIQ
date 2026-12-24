import { validateFile, sanitizeFilename, normalizePath, runVirusScan, MAX_FILE_SIZE } from '../../src/lib/storage/file.validation';
import { AppError } from '../../src/common/errors/AppError';

describe('file.validation', () => {
  describe('validateFile', () => {
    it('should throw AppError if file exceeds MAX_FILE_SIZE', () => {
      const file = {
        size: MAX_FILE_SIZE + 1,
        mimetype: 'application/pdf',
        originalname: 'test.pdf'
      } as any;

      expect(() => validateFile(file)).toThrow(AppError);
      expect(() => validateFile(file)).toThrow('File exceeds the 5MB limit');
    });

    it('should throw AppError if mimetype is unsupported', () => {
      const file = {
        size: 1024,
        mimetype: 'text/plain',
        originalname: 'test.txt'
      } as any;

      expect(() => validateFile(file)).toThrow(AppError);
      expect(() => validateFile(file)).toThrow('Only PDF and Word documents are allowed');
    });

    it('should throw AppError if extension is unsupported', () => {
      const file = {
        size: 1024,
        mimetype: 'application/pdf', // mismatched extension
        originalname: 'test.exe'
      } as any;

      expect(() => validateFile(file)).toThrow(AppError);
      expect(() => validateFile(file)).toThrow('Only PDF and Word documents are allowed');
    });

    it('should not throw if file is valid', () => {
      const file = {
        size: 1024,
        mimetype: 'application/pdf',
        originalname: 'test.pdf'
      } as any;

      expect(() => validateFile(file)).not.toThrow();
    });
  });

  describe('sanitizeFilename', () => {
    it('should remove special characters', () => {
      const result = sanitizeFilename('my@test!file.pdf');
      expect(result).toMatch(/^\d+-mytestfile\.pdf$/);
    });
  });

  describe('normalizePath', () => {
    it('should prevent directory traversal', () => {
      const result = normalizePath('../../test/file.pdf');
      expect(result).not.toContain('..');
    });
  });

  describe('runVirusScan', () => {
    it('should resolve', async () => {
      await expect(runVirusScan('path/to/file')).resolves.toBeUndefined();
    });
  });
});
