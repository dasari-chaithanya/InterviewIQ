import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { ValidationError } from '../../common/errors';
import { INITIAL_DEGREES } from './degree.constants';
import { DegreeStatus } from '@prisma/client';

export class DegreeService {
  /**
   * Normalizes a degree string for deterministic collision detection.
   * Collapses multiple whitespaces, trims, and converts to lowercase.
   */
  normalizeDegreeName(raw: string): string {
    if (!raw) return '';
    return raw
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }

  /**
   * Formats a raw custom degree string into a clean canonical display name.
   */
  formatCanonicalName(raw: string): string {
    const cleaned = raw.trim().replace(/\s+/g, ' ');
    // List of common uppercase acronyms in degrees
    const acronyms = new Set([
      'AI', 'ML', 'CSE', 'ECE', 'EEE', 'IT', 'BCA', 'MCA', 'MBA', 'BBA',
      'B.E.', 'BE', 'B.TECH', 'BTECH', 'M.TECH', 'MTECH', 'M.E.', 'ME',
      'B.SC', 'B.SC.', 'BSC', 'M.SC', 'M.SC.', 'MSC', 'B.S.', 'BS', 'M.S.', 'MS',
      'PHD', 'PH.D', 'PH.D.'
    ]);

    return cleaned
      .split(' ')
      .map((word) => {
        const upper = word.toUpperCase();
        if (acronyms.has(upper)) {
          return upper;
        }
        // Capitalize first letter, lowercase rest
        if (word.length > 0) {
          return word.charAt(0).toUpperCase() + word.slice(1);
        }
        return word;
      })
      .join(' ');
  }

  /**
   * Validates and sanitizes custom degree input.
   */
  validateDegreeInput(raw: string): string {
    if (!raw || typeof raw !== 'string') {
      throw new ValidationError('Degree name is required');
    }

    const trimmed = raw.trim();
    if (trimmed.length < 2) {
      throw new ValidationError('Degree name must be at least 2 characters long');
    }

    if (trimmed.length > 100) {
      throw new ValidationError('Degree name cannot exceed 100 characters');
    }

    // Security check: reject HTML, script tags, or dangerous syntax
    const hasHtmlOrScript = /<[^>]*>|javascript:|data:|vbscript:/i.test(trimmed);
    if (hasHtmlOrScript) {
      throw new ValidationError('Invalid characters or HTML detected in degree name');
    }

    // Must contain at least one alphanumeric character
    if (!/[a-zA-Z0-9]/.test(trimmed)) {
      throw new ValidationError('Degree name must contain valid alphanumeric characters');
    }

    return trimmed;
  }

  /**
   * Records a user's degree selection.
   * Handles canonical matching, candidate tracking, unique-user counting, and automatic promotion.
   */
  async recordDegreeSelection(userId: string, rawDegreeName: string): Promise<string> {
    const validated = this.validateDegreeInput(rawDegreeName);
    const normalized = this.normalizeDegreeName(validated);
    const canonicalName = this.formatCanonicalName(validated);

    const promotionThreshold = env.CUSTOM_DEGREE_PROMOTION_THRESHOLD || 5;

    // Check if degree already exists (either ACTIVE or CANDIDATE)
    let degree = await prisma.degree.findUnique({
      where: { normalizedName: normalized },
    });

    if (degree) {
      // If disabled by admin, return the validated string without reviving
      if (degree.status === DegreeStatus.DISABLED) {
        return degree.name;
      }

      // Record unique usage for this user (upsert to ensure 1 count per user)
      await prisma.degreeUsage.upsert({
        where: {
          degreeId_userId: {
            degreeId: degree.id,
            userId,
          },
        },
        create: {
          degreeId: degree.id,
          userId,
        },
        update: {},
      });

      // If it is currently a CANDIDATE, check unique user count for promotion
      if (degree.status === DegreeStatus.CANDIDATE) {
        const uniqueUsersCount = await prisma.degreeUsage.count({
          where: { degreeId: degree.id },
        });

        if (uniqueUsersCount >= promotionThreshold) {
          degree = await prisma.degree.update({
            where: { id: degree.id },
            data: { status: DegreeStatus.ACTIVE },
          });
        }
      }

      return degree.name;
    }

    // Genuinely new custom degree candidate
    const initialStatus = promotionThreshold <= 1 ? DegreeStatus.ACTIVE : DegreeStatus.CANDIDATE;

    degree = await prisma.degree.create({
      data: {
        name: canonicalName,
        normalizedName: normalized,
        status: initialStatus,
        isCustom: true,
      },
    });

    // Record initial usage
    await prisma.degreeUsage.create({
      data: {
        degreeId: degree.id,
        userId,
      },
    });

    return degree.name;
  }

  /**
   * Retrieves active degrees list, optionally filtered by a search query.
   */
  async listActiveDegrees(query?: string): Promise<string[]> {
    const search = query ? this.normalizeDegreeName(query) : '';

    const degrees = await prisma.degree.findMany({
      where: {
        status: DegreeStatus.ACTIVE,
        ...(search
          ? {
              normalizedName: {
                contains: search,
              },
            }
          : {}),
      },
      orderBy: {
        name: 'asc',
      },
      select: {
        name: true,
      },
    });

    return degrees.map((d) => d.name);
  }

  /**
   * Pre-populates the database with standard initial degrees.
   */
  async seedInitialDegrees(): Promise<void> {
    for (const name of INITIAL_DEGREES) {
      const normalized = this.normalizeDegreeName(name);
      await prisma.degree.upsert({
        where: { normalizedName: normalized },
        create: {
          name,
          normalizedName: normalized,
          status: DegreeStatus.ACTIVE,
          isCustom: false,
        },
        update: {
          status: DegreeStatus.ACTIVE,
        },
      });
    }
  }
}

export const degreeService = new DegreeService();
