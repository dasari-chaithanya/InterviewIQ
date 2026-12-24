import path from 'path';
import { ResumeRepository } from './resume.repository';
import { UploadResumeInput, UpdateResumeInput, ResumeQueryFilters, ResumeQueryPagination } from './resume.types';
import { AppError } from '../../common/errors/AppError';
import { StorageProvider } from '../../lib/storage/storage.provider';
import { StorageProviderFactory } from '../../lib/storage/storage.provider.factory';
import { validateFile, sanitizeFilename } from '../../lib/storage/file.validation';

export class ResumeService {
  private repository: ResumeRepository;
  private storage: StorageProvider;

  constructor() {
    this.repository = new ResumeRepository();
    this.storage = StorageProviderFactory.get();
  }

  async uploadResume(userId: string, data: UploadResumeInput, file: Express.Multer.File) {
    // Validate file
    validateFile(file);

    // Determine version
    const version = await this.repository.getNextVersion(userId, file.originalname);

    // Upload to storage
    const sanitizedName = sanitizeFilename(file.originalname);
    const objectKey = await this.storage.uploadFile(file, `resumes/${userId}/${sanitizedName}`);

    // If it's the first resume, make it primary
    const existingResumes = await this.repository.findAll(userId, {}, { page: 1, limit: 1, sortBy: 'uploadedAt', sortOrder: 'desc' });
    const isPrimary = existingResumes.meta.total === 0;

    const resume = await this.repository.create({
      userId,
      title: data.title ?? path.parse(file.originalname).name.slice(0, 100),
      fileName: file.filename || objectKey.split('/').pop() || 'resume',
      originalFileName: file.originalname,
      fileUrl: objectKey, // Storing only Object Key as requested
      fileSize: file.size,
      mimeType: file.mimetype,
      version,
      isPrimary,
    });

    resume.fileUrl = await this.storage.getSignedUrl(resume.fileUrl);
    return resume;
  }

  async getResumes(userId: string, filters: ResumeQueryFilters, pagination: ResumeQueryPagination) {
    const result = await this.repository.findAll(userId, filters, pagination);
    // Attach signed URLs
    for (const resume of result.data) {
      resume.fileUrl = await this.storage.getSignedUrl(resume.fileUrl);
    }
    return result;
  }

  async getResume(userId: string, resumeId: string) {
    const resume = await this.repository.findById(resumeId);
    if (!resume) {
      throw new AppError('Resume not found', 404);
    }
    if (resume.userId !== userId) {
      throw new AppError('Forbidden', 403);
    }
    
    // Attach signed URL
    resume.fileUrl = await this.storage.getSignedUrl(resume.fileUrl);
    return resume;
  }

  async getFile(userId: string, resumeId: string) {
    const resume = await this.repository.findById(resumeId);
    if (!resume || resume.userId !== userId) {
      throw new AppError('Resume not found', 404);
    }
    return { mimeType: resume.mimeType, content: await this.storage.readFile(resume.fileUrl) };
  }

  async updateResume(userId: string, resumeId: string, data: UpdateResumeInput) {
    const resume = await this.getResume(userId, resumeId);

    if (data.isPrimary && !resume.isPrimary) {
      await this.repository.unsetPrimary(userId);
    }

    return this.repository.update(resumeId, data);
  }

  async deleteResume(userId: string, resumeId: string) {
    const resume = await this.getResume(userId, resumeId);

    // Soft delete in DB
    await this.repository.softDelete(resumeId);

    // If it was primary, unset it
    if (resume.isPrimary) {
      // Find latest and set as primary (optional logic, skipping for now)
    }

    return { success: true };
  }

  async setPrimary(userId: string, resumeId: string) {
    await this.getResume(userId, resumeId);
    await this.repository.unsetPrimary(userId);
    return this.repository.update(resumeId, { isPrimary: true });
  }

  async getPrimary(userId: string) {
    const resume = await this.repository.findPrimary(userId);
    if (!resume) {
      throw new AppError('No primary resume found', 404);
    }
    resume.fileUrl = await this.storage.getSignedUrl(resume.fileUrl);
    return resume;
  }

  async getVersions(userId: string, resumeId: string) {
    const resume = await this.getResume(userId, resumeId); // Note: getResume already attaches signed URL for validation but we re-fetch below
    const versions = await this.repository.findVersions(userId, resume.originalFileName);
    for (const v of versions) {
      v.fileUrl = await this.storage.getSignedUrl(v.fileUrl);
    }
    return versions;
  }
}
