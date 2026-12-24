import { CodingWorkspaceRepository } from './workspace.repository';
import { CodingProblemRepository } from '../coding/problem.repository';
import { AppError } from '../../common/errors/AppError';
import { ProgrammingLanguage, WorkspaceEvent } from '@prisma/client';

export class CodingWorkspaceService {
  private repo: CodingWorkspaceRepository;
  private problemRepo: CodingProblemRepository;

  constructor() {
    this.repo = new CodingWorkspaceRepository();
    this.problemRepo = new CodingProblemRepository();
  }

  private extractStarterCode(starterCodeArray: any[], language: ProgrammingLanguage): string {
    if (!Array.isArray(starterCodeArray)) return '';
    const targetLang = language.toLowerCase();
    const mapping = starterCodeArray.find((s: any) => s.language?.toLowerCase() === targetLang);
    return mapping?.code || '';
  }

  async getOrCreateWorkspace(userId: string, problemId: string, requestedLanguage?: ProgrammingLanguage) {
    const problem = await this.problemRepo.getProblemById(problemId);
    if (!problem) {
      throw new AppError('Problem not found', 404);
    }

    let workspace = await this.repo.getWorkspaceByProblemAndUser(userId, problemId);

    if (workspace) {
      // Update lastOpenedAt and log
      await this.repo.updateWorkspace(workspace.id, { lastOpenedAt: new Date() });
      await this.repo.logActivity(workspace.id, WorkspaceEvent.OPENED);
      return workspace;
    }

    // Determine default language if none provided
    const language = requestedLanguage || ProgrammingLanguage.JAVASCRIPT;
    
    // Create new workspace
    const starterCodeArray = problem.starterCode as any[];
    const currentCode = this.extractStarterCode(starterCodeArray, language);

    workspace = await this.repo.createWorkspace(userId, problemId, language, currentCode);
    return workspace;
  }

  async getWorkspaceById(userId: string, workspaceId: string) {
    const workspace = await this.repo.getWorkspaceById(workspaceId);
    if (!workspace) {
      throw new AppError('Workspace not found', 404);
    }
    if (workspace.userId !== userId) {
      throw new AppError('Forbidden', 403);
    }
    
    await this.repo.updateWorkspace(workspaceId, { lastOpenedAt: new Date() });
    await this.repo.logActivity(workspaceId, WorkspaceEvent.OPENED);
    
    return workspace;
  }

  async updateWorkspace(userId: string, workspaceId: string, currentCode: string, isAutosave: boolean, metadata?: any) {
    const workspace = await this.repo.getWorkspaceById(workspaceId);
    if (!workspace) throw new AppError('Workspace not found', 404);
    if (workspace.userId !== userId) throw new AppError('Forbidden', 403);

    const updated = await this.repo.updateWorkspace(workspaceId, {
      currentCode,
      lastSavedAt: new Date(),
    });

    await this.repo.logActivity(
      workspaceId,
      isAutosave ? WorkspaceEvent.AUTOSAVED : WorkspaceEvent.MANUAL_SAVE,
      metadata
    );

    return updated;
  }

  async resetWorkspace(userId: string, workspaceId: string) {
    const workspace = await this.repo.getWorkspaceById(workspaceId);
    if (!workspace) throw new AppError('Workspace not found', 404);
    if (workspace.userId !== userId) throw new AppError('Forbidden', 403);

    const starterCodeArray = workspace.problem.starterCode as any[];
    const currentCode = this.extractStarterCode(starterCodeArray, workspace.language);

    const updated = await this.repo.updateWorkspace(workspaceId, {
      currentCode,
      starterCodeSnapshot: currentCode, // reset the snapshot baseline
    });

    await this.repo.logActivity(workspaceId, WorkspaceEvent.RESET);
    return updated;
  }

  async changeLanguage(userId: string, workspaceId: string, newLanguage: ProgrammingLanguage) {
    const workspace = await this.repo.getWorkspaceById(workspaceId);
    if (!workspace) throw new AppError('Workspace not found', 404);
    if (workspace.userId !== userId) throw new AppError('Forbidden', 403);

    const starterCodeArray = workspace.problem.starterCode as any[];
    const currentCode = this.extractStarterCode(starterCodeArray, newLanguage);

    const updated = await this.repo.updateWorkspace(workspaceId, {
      language: newLanguage,
      currentCode,
      starterCodeSnapshot: currentCode,
    });

    await this.repo.logActivity(workspaceId, WorkspaceEvent.LANGUAGE_CHANGED, {
      previousLanguage: workspace.language,
      newLanguage,
      previousCode: workspace.currentCode, // Store previous code to prevent loss
    });

    return updated;
  }

  async getUserWorkspaces(userId: string, page: number, limit: number) {
    return this.repo.getUserWorkspaces(userId, page, limit);
  }
}
