import { ValidationError } from '../../common/errors';

/**
 * QB-2 taxonomy normalization utilities.
 * Follows Degree normalization conventions (trim, collapse whitespace, lowercase).
 * Deterministic only — no AI, no semantic matching.
 */
export function normalizeTaxonomyName(raw: string): string {
  if (!raw) return '';
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function slugifyTaxonomyName(raw: string): string {
  const normalized = normalizeTaxonomyName(raw);
  return normalized
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');
}

export function formatCanonicalTaxonomyName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  return cleaned
    .split(' ')
    .map((word) => {
      if (word.length === 0) return word;
      // Preserve common acronyms / dotted forms
      const upper = word.toUpperCase();
      if (
        upper === 'AI' ||
        upper === 'ML' ||
        upper === 'SQL' ||
        upper === 'OOP' ||
        upper === 'API' ||
        upper === 'APIS' ||
        upper === 'REST' ||
        upper === 'HTTP' ||
        upper === 'CSS' ||
        upper === 'HTML' ||
        upper === 'DOM' ||
        upper === 'DBA' ||
        upper === 'QA'
      ) {
        return upper === 'APIS' ? 'APIs' : upper;
      }
      // Preserve dotted tokens like Node.js
      if (word.includes('.')) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function validateTaxonomyName(raw: string, label = 'Name'): string {
  if (!raw || typeof raw !== 'string') {
    throw new ValidationError(`${label} is required`);
  }
  const trimmed = raw.trim();
  if (trimmed.length < 2) {
    throw new ValidationError(`${label} must be at least 2 characters long`);
  }
  if (trimmed.length > 100) {
    throw new ValidationError(`${label} cannot exceed 100 characters`);
  }
  const hasHtmlOrScript = /<[^>]*>|javascript:|data:|vbscript:/i.test(trimmed);
  if (hasHtmlOrScript) {
    throw new ValidationError(`Invalid characters or HTML detected in ${label.toLowerCase()}`);
  }
  if (!/[a-zA-Z0-9]/.test(trimmed)) {
    throw new ValidationError(`${label} must contain valid alphanumeric characters`);
  }
  return trimmed;
}
