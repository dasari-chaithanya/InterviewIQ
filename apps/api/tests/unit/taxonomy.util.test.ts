import {
  normalizeTaxonomyName,
  slugifyTaxonomyName,
  formatCanonicalTaxonomyName,
  validateTaxonomyName,
} from '../../src/modules/question-bank/taxonomy.util';
import { ValidationError } from '../../src/common/errors';

describe('Taxonomy Utils Unit Tests (QB-2)', () => {
  describe('Normalization', () => {
    it('collapses case and whitespace to the same identity', () => {
      expect(normalizeTaxonomyName('JavaScript')).toBe('javascript');
      expect(normalizeTaxonomyName(' javascript ')).toBe('javascript');
      expect(normalizeTaxonomyName('JAVASCRIPT')).toBe('javascript');
      expect(normalizeTaxonomyName('  Async   Programming  ')).toBe('async programming');
    });

    it('returns empty string for empty input', () => {
      expect(normalizeTaxonomyName('')).toBe('');
    });
  });

  describe('Slug generation', () => {
    it('produces stable deterministic slugs', () => {
      expect(slugifyTaxonomyName('Frontend Engineer')).toBe('frontend-engineer');
      expect(slugifyTaxonomyName('  Frontend   Engineer ')).toBe('frontend-engineer');
      expect(slugifyTaxonomyName('JavaScript')).toBe('javascript');
      expect(slugifyTaxonomyName('Async Programming')).toBe('async-programming');
      expect(slugifyTaxonomyName('QA / Test Engineer')).toBe('qa-test-engineer');
    });
  });

  describe('Canonical formatting', () => {
    it('formats display names cleanly', () => {
      expect(formatCanonicalTaxonomyName('frontend engineer')).toBe('Frontend Engineer');
      expect(formatCanonicalTaxonomyName('  async   programming ')).toBe('Async Programming');
    });
  });

  describe('Validation', () => {
    it('rejects empty, short, long, html, and non-alphanumeric names', () => {
      expect(() => validateTaxonomyName('', 'Role name')).toThrow(ValidationError);
      expect(() => validateTaxonomyName('   ', 'Skill name')).toThrow(ValidationError);
      expect(() => validateTaxonomyName('A', 'Topic name')).toThrow(ValidationError);
      expect(() => validateTaxonomyName('A'.repeat(101), 'Role name')).toThrow(ValidationError);
      expect(() => validateTaxonomyName('<script>alert(1)</script>', 'Skill name')).toThrow(ValidationError);
      expect(() => validateTaxonomyName('javascript:void(0)', 'Topic name')).toThrow(ValidationError);
      expect(() => validateTaxonomyName('!@#$%^&*()', 'Role name')).toThrow(ValidationError);
    });

    it('accepts valid taxonomy names', () => {
      expect(validateTaxonomyName('JavaScript', 'Skill name')).toBe('JavaScript');
      expect(validateTaxonomyName('QA / Test Engineer', 'Role name')).toBe('QA / Test Engineer');
    });

    it('duplicate inserts with different casing resolve to the same normalized identity', () => {
      const a = normalizeTaxonomyName('JavaScript');
      const b = normalizeTaxonomyName(' javascript ');
      const c = normalizeTaxonomyName('JAVASCRIPT');
      expect(a).toBe(b);
      expect(b).toBe(c);
      expect(slugifyTaxonomyName('JavaScript')).toBe(slugifyTaxonomyName('JAVASCRIPT'));
    });
  });
});
