import { Difficulty, QuestionStatus, QuestionType } from '@prisma/client';
import {
  normalizePrompt,
  toAdminDTO,
  toCandidateDTO,
  validateCreateQuestionInput,
  validateMCQStructure,
  validateUpdateQuestionInput,
  FullQuestionRecord,
} from '../../src/modules/question-bank/question.validation';
import { ValidationError } from '../../src/common/errors/AppError';

describe('Question Validation & Normalization Unit Tests (QB-3)', () => {
  describe('normalizePrompt', () => {
    it('trims, collapses multiple whitespaces, and lowercases prompt', () => {
      const raw = '   Explain   the  JavaScript   Event  Loop   in detail.   ';
      const normalized = normalizePrompt(raw);
      expect(normalized).toBe('explain the javascript event loop in detail.');
    });

    it('rejects empty or whitespace-only prompt', () => {
      expect(() => normalizePrompt('    ')).toThrow(ValidationError);
      expect(() => normalizePrompt('')).toThrow(ValidationError);
    });

    it('rejects prompts shorter than 5 characters or longer than 5000 characters', () => {
      expect(() => normalizePrompt('abc')).toThrow(ValidationError);
      expect(() => normalizePrompt('a'.repeat(5001))).toThrow(ValidationError);
    });
  });

  describe('validateCreateQuestionInput', () => {
    it('accepts valid input for TECHNICAL question', () => {
      expect(() =>
        validateCreateQuestionInput({
          prompt: 'What is the virtual DOM in React?',
          type: QuestionType.TECHNICAL,
          difficulty: Difficulty.MEDIUM,
          estimatedSeconds: 180,
        }),
      ).not.toThrow();
    });

    it('rejects invalid question types and difficulties', () => {
      expect(() =>
        validateCreateQuestionInput({
          prompt: 'Valid prompt text here',
          type: 'INVALID_TYPE' as unknown as QuestionType,
          difficulty: Difficulty.EASY,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        validateCreateQuestionInput({
          prompt: 'Valid prompt text here',
          type: QuestionType.TECHNICAL,
          difficulty: 'EXTREME' as unknown as Difficulty,
        }),
      ).toThrow(ValidationError);
    });

    it('validates estimatedSeconds range (10s to 7200s)', () => {
      expect(() =>
        validateCreateQuestionInput({
          prompt: 'Valid prompt text here',
          type: QuestionType.TECHNICAL,
          difficulty: Difficulty.EASY,
          estimatedSeconds: 5, // Below 10
        }),
      ).toThrow(ValidationError);

      expect(() =>
        validateCreateQuestionInput({
          prompt: 'Valid prompt text here',
          type: QuestionType.TECHNICAL,
          difficulty: Difficulty.EASY,
          estimatedSeconds: 10000, // Above 7200
        }),
      ).toThrow(ValidationError);
    });

    it('requires codingProblemSlug for CODING question type', () => {
      expect(() =>
        validateCreateQuestionInput({
          prompt: 'Solve Two Sum problem',
          type: QuestionType.CODING,
          difficulty: Difficulty.EASY,
        }),
      ).toThrow(ValidationError);

      expect(() =>
        validateCreateQuestionInput({
          prompt: 'Solve Two Sum problem',
          type: QuestionType.CODING,
          difficulty: Difficulty.EASY,
          codingProblemSlug: 'two-sum',
        }),
      ).not.toThrow();
    });
  });

  describe('validateMCQStructure', () => {
    it('accepts valid MCQ metadata with text or index correctOption', () => {
      const validText = {
        options: ['Option A', 'Option B', 'Option C'],
        correctOption: 'Option B',
      };
      expect(() => validateMCQStructure(validText)).not.toThrow();

      const validIndex = {
        options: ['Option A', 'Option B', 'Option C'],
        correctOption: 1,
      };
      expect(() => validateMCQStructure(validIndex)).not.toThrow();
    });

    it('rejects MCQ with less than 2 options or malformed options', () => {
      expect(() =>
        validateMCQStructure({
          options: ['Single Option'],
          correctOption: 'Single Option',
        }),
      ).toThrow(ValidationError);

      expect(() =>
        validateMCQStructure({
          options: ['Valid', '   '],
          correctOption: 'Valid',
        }),
      ).toThrow(ValidationError);
    });

    it('rejects MCQ if correctOption does not match any options', () => {
      expect(() =>
        validateMCQStructure({
          options: ['Option A', 'Option B'],
          correctOption: 'Option C',
        }),
      ).toThrow(ValidationError);

      expect(() =>
        validateMCQStructure({
          options: ['Option A', 'Option B'],
          correctOption: 5,
        }),
      ).toThrow(ValidationError);
    });
  });

  describe('validateUpdateQuestionInput', () => {
    it('validates partial update fields', () => {
      expect(() =>
        validateUpdateQuestionInput({
          prompt: 'Valid updated prompt',
          difficulty: Difficulty.HARD,
        }),
      ).not.toThrow();

      expect(() =>
        validateUpdateQuestionInput({
          prompt: 'shrt',
        }),
      ).toThrow(ValidationError);
    });
  });

  describe('DTO Projections', () => {
    const mockQuestionRecord: FullQuestionRecord = {
      id: 'q-101',
      prompt: 'What is a closure?',
      normalizedPrompt: 'what is a closure?',
      type: QuestionType.MCQ,
      difficulty: Difficulty.MEDIUM,
      status: QuestionStatus.ACTIVE,
      version: 2,
      expectedAnswer: 'A function bundled with lexical scope',
      rubric: { keyConcept: 'lexical scope' },
      explanation: 'Closures are created at function creation time.',
      source: 'manual',
      estimatedSeconds: 60,
      metadata: {
        options: ['Scope + Function', 'Just Function', 'Just Variable'],
        correctOption: 'Scope + Function',
      },
      codingProblemSlug: null,
      reviewNote: 'Approved by lead',
      createdById: 'user-admin-1',
      createdAt: new Date('2026-09-20T00:00:00.000Z'),
      updatedAt: new Date('2026-09-20T01:00:00.000Z'),
      questionSkills: [
        {
          skill: {
            id: 'skill-js',
            slug: 'javascript',
            name: 'JavaScript',
            normalizedName: 'javascript',
            description: null,
            status: 'ACTIVE',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
      ],
      questionTopics: [
        {
          topic: {
            id: 'topic-closures',
            slug: 'closures',
            name: 'Closures',
            normalizedName: 'closures',
            description: null,
            status: 'ACTIVE',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
      ],
    };

    it('toAdminDTO includes full management fields and correctOption', () => {
      const adminDTO = toAdminDTO(mockQuestionRecord);
      expect(adminDTO.id).toBe('q-101');
      expect(adminDTO.status).toBe(QuestionStatus.ACTIVE);
      expect(adminDTO.expectedAnswer).toBe('A function bundled with lexical scope');
      expect(adminDTO.rubric).toEqual({ keyConcept: 'lexical scope' });
      expect(adminDTO.reviewNote).toBe('Approved by lead');
      expect(adminDTO.createdById).toBe('user-admin-1');
      expect(adminDTO.metadata).toEqual({
        options: ['Scope + Function', 'Just Function', 'Just Variable'],
        correctOption: 'Scope + Function',
      });
      expect(adminDTO.skills[0].name).toBe('JavaScript');
      expect(adminDTO.topics[0].name).toBe('Closures');
    });

    it('toCandidateDTO strictly strips expectedAnswer, rubric, reviewNote, and MCQ correctOption', () => {
      const candidateDTO = toCandidateDTO(mockQuestionRecord);
      expect(candidateDTO.id).toBe('q-101');
      expect(candidateDTO.prompt).toBe('What is a closure?');
      expect(candidateDTO.version).toBe(2);

      // Sensitive fields must NOT exist on candidate DTO
      expect((candidateDTO as unknown as Record<string, unknown>).status).toBeUndefined();
      expect((candidateDTO as unknown as Record<string, unknown>).expectedAnswer).toBeUndefined();
      expect((candidateDTO as unknown as Record<string, unknown>).rubric).toBeUndefined();
      expect((candidateDTO as unknown as Record<string, unknown>).reviewNote).toBeUndefined();
      expect((candidateDTO as unknown as Record<string, unknown>).createdById).toBeUndefined();
      expect((candidateDTO as unknown as Record<string, unknown>).source).toBeUndefined();

      // MCQ metadata must retain options but omit correctOption
      expect(candidateDTO.metadata).toBeDefined();
      expect(candidateDTO.metadata).toEqual({
        options: ['Scope + Function', 'Just Function', 'Just Variable'],
      });
      expect((candidateDTO.metadata as Record<string, unknown>).correctOption).toBeUndefined();
    });
  });
});
