import { degreeService } from '../../src/modules/degrees/degree.service';
import { ValidationError } from '../../src/common/errors';

describe('DegreeService Unit Tests', () => {
  describe('Normalization and Formatting', () => {
    it('should normalize degree names correctly (trim, collapse spaces, lowercase)', () => {
      expect(degreeService.normalizeDegreeName('  Computer   Science  ')).toBe('computer science');
      expect(degreeService.normalizeDegreeName('COMPUTER SCIENCE')).toBe('computer science');
      expect(degreeService.normalizeDegreeName('b.tech  in   AI')).toBe('b.tech in ai');
    });

    it('should format canonical names cleanly and preserve degree acronyms', () => {
      expect(degreeService.formatCanonicalName('computer science')).toBe('Computer Science');
      expect(degreeService.formatCanonicalName('b.tech in ai')).toBe('B.TECH In AI');
      expect(degreeService.formatCanonicalName('master of computer applications')).toBe('Master Of Computer Applications');
    });
  });

  describe('Validation and Security', () => {
    it('should reject empty or whitespace-only degree names', () => {
      expect(() => degreeService.validateDegreeInput('')).toThrow(ValidationError);
      expect(() => degreeService.validateDegreeInput('   ')).toThrow(ValidationError);
    });

    it('should reject degree names shorter than 2 characters', () => {
      expect(() => degreeService.validateDegreeInput('A')).toThrow(ValidationError);
    });

    it('should reject degree names longer than 100 characters', () => {
      const longName = 'A'.repeat(101);
      expect(() => degreeService.validateDegreeInput(longName)).toThrow(ValidationError);
    });

    it('should reject degree names containing HTML or script tags', () => {
      expect(() => degreeService.validateDegreeInput('<script>alert(1)</script>')).toThrow(ValidationError);
      expect(() => degreeService.validateDegreeInput('Computer Science <img src=x onerror=alert(1)>')).toThrow(ValidationError);
      expect(() => degreeService.validateDegreeInput('javascript:void(0)')).toThrow(ValidationError);
    });

    it('should reject purely non-alphanumeric degree names', () => {
      expect(() => degreeService.validateDegreeInput('!@#$%^&*()')).toThrow(ValidationError);
    });

    it('should accept valid standard and custom degree names', () => {
      expect(degreeService.validateDegreeInput('Computer Science')).toBe('Computer Science');
      expect(degreeService.validateDegreeInput('B.Tech in Artificial Intelligence')).toBe('B.Tech in Artificial Intelligence');
    });
  });
});
