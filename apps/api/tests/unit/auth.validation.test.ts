import {
  forgotPasswordSchema,
  loginSchema,
  onboardingSchema,
  registerSchema,
  resetPasswordSchema,
  updatePasswordSchema,
} from '../../src/modules/auth/auth.validation';

describe('authentication validation', () => {
  it('normalizes registration and login email addresses', () => {
    expect(registerSchema.parse({
      email: ' User@Example.com ',
      password: 'Password123',
      firstName: 'Test',
      lastName: 'User',
    }).email).toBe('user@example.com');

    expect(loginSchema.parse({ email: ' User@Example.com ', password: 'Password123' }).email)
      .toBe('user@example.com');
  });

  it('rejects weak, oversized, or whitespace-padded passwords', () => {
    expect(() => registerSchema.parse({ email: 'user@example.com', password: 'short', firstName: 'A', lastName: 'B' })).toThrow();
    expect(() => updatePasswordSchema.parse({ currentPassword: 'Password123', newPassword: ' Password123' })).toThrow();
    expect(() => loginSchema.parse({ email: 'user@example.com', password: 'a'.repeat(129) })).toThrow();
  });

  it('validates recovery and onboarding payloads', () => {
    expect(forgotPasswordSchema.parse({ email: 'User@Example.com' }).email).toBe('user@example.com');
    expect(() => resetPasswordSchema.parse({ token: 'short', newPassword: 'Password123' })).toThrow();
    expect(onboardingSchema.parse({
      onboardingData: { targetRole: 'Engineer' },
      onboardingStep: 4,
      hasCompletedOnboarding: true,
    }).hasCompletedOnboarding).toBe(true);
  });
});
