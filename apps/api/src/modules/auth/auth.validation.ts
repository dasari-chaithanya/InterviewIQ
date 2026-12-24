import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128).refine((value) => value.trim() === value, 'Password cannot start or end with whitespace'),
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});

export const updatePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8).max(128).refine((value) => value.trim() === value, 'Password cannot start or end with whitespace'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(32).max(256),
  newPassword: updatePasswordSchema.shape.newPassword,
});

export const onboardingSchema = z.object({
  onboardingData: z.record(z.unknown()).default({}),
  onboardingStep: z.number().int().min(1).max(4),
  hasCompletedOnboarding: z.boolean(),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(1),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1).optional(),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(32).max(256),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;
