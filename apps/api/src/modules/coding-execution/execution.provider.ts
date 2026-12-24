import { ProgrammingLanguage } from '@prisma/client';
import { ExecutionResult } from './types';

export interface ExecutionProvider {
  execute(
    problemId: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    testCases: any[],
    stdin?: string
  ): Promise<ExecutionResult>;
}
