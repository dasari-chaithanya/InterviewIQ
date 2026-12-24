import { ResumeStatus } from '@prisma/client';

export interface UploadResumeInput {
  title?: string;
}

export interface UpdateResumeInput {
  title?: string;
  isPrimary?: boolean;
  status?: ResumeStatus; // e.g. for archiving
}

export interface ResumeQueryFilters {
  status?: ResumeStatus;
  isPrimary?: boolean;
}

export interface ResumeQueryPagination {
  page: number;
  limit: number;
  sortBy: 'uploadedAt' | 'updatedAt' | 'title' | 'version';
  sortOrder: 'asc' | 'desc';
}
