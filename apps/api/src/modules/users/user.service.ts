import { UserRepository } from './user.repository';
import { UpdateProfileInput, UpdatePreferencesInput } from './user.types';
import { AppError } from '../../common/errors/AppError';

export class UserService {
  private repository: UserRepository;

  constructor() {
    this.repository = new UserRepository();
  }

  async getProfile(userId: string) {
    const user = await this.repository.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const { passwordHash, ...safeUser } = user;
    
    // Calculate profile completion percentage
    const completionPercentage = this.calculateProfileCompletion(safeUser);

    return {
      ...safeUser,
      completionPercentage,
    };
  }

  async updateProfile(userId: string, data: UpdateProfileInput) {
    // Normalize empty strings to null for URLs
    if (data.linkedinUrl === '') data.linkedinUrl = undefined;
    if (data.githubUrl === '') data.githubUrl = undefined;
    if (data.portfolioUrl === '') data.portfolioUrl = undefined;

    const user = await this.repository.updateProfile(userId, data);
    const { passwordHash, ...safeUser } = user;
    
    return safeUser;
  }

  async updatePreferences(userId: string, newPreferences: UpdatePreferencesInput) {
    const user = await this.repository.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Merge existing preferences with new ones
    const currentPreferences = (user.preferences as object) || {};
    const mergedPreferences = {
      ...currentPreferences,
      ...newPreferences,
    };

    const updatedUser = await this.repository.updatePreferences(userId, mergedPreferences);
    const { passwordHash, ...safeUser } = updatedUser;
    
    return safeUser;
  }

  async uploadAvatar(userId: string, file: Express.Multer.File) {
    throw new AppError('Avatar upload is not configured yet', 501);
  }

  async deleteAvatar(userId: string) {
    const user = await this.repository.deleteAvatar(userId);
    const { passwordHash, ...safeUser } = user;
    
    return safeUser;
  }

  async getDashboard(userId: string) {
    const user = await this.getProfile(userId);
    const summary = await this.repository.getDashboardSummary(userId);

    return {
      profileCompletion: user.completionPercentage,
      joinedAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
      ...summary,
    };
  }

  private calculateProfileCompletion(user: any): number {
    const fieldsToTrack = [
      'firstName',
      'lastName',
      'headline',
      'bio',
      'location',
      'experienceLevel',
      'preferredLanguage',
      'targetRole',
      'avatarUrl',
    ];

    let completedFields = 0;
    
    fieldsToTrack.forEach(field => {
      if (user[field] !== null && user[field] !== undefined && user[field] !== '') {
        completedFields++;
      }
    });

    if (user.targetCompanies && user.targetCompanies.length > 0) {
      completedFields++;
    }
    
    // Add 1 for targetCompanies
    const totalFields = fieldsToTrack.length + 1;

    return Math.round((completedFields / totalFields) * 100);
  }
}
