import { ProgrammingLanguage, WorkspaceEvent } from '@prisma/client';

export interface CreateWorkspaceDto {
  problemId: string;
  language?: ProgrammingLanguage;
}

export interface UpdateWorkspaceDto {
  currentCode: string;
  isAutosave?: boolean;
  metadata?: any;
}

export interface ChangeLanguageDto {
  language: ProgrammingLanguage;
}
