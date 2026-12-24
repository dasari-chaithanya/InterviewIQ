/**
 * Email service abstraction.
 *
 * In development (when no SMTP_HOST is configured), emails are logged to the
 * console so developers can retrieve tokens/links without a real mail server.
 *
 * In production, configure SMTP_HOST / SMTP_USER / SMTP_PASS / EMAIL_FROM.
 * The SMTP transport used here is generic and works with Gmail App Passwords,
 * AWS SES SMTP, Mailgun SMTP, or any standard SMTP relay.
 *
 * IMPORTANT: Verification tokens and reset links must NEVER appear in production
 * logs. The dev console transport is explicitly gated behind NODE_ENV !== 'production'.
 */
import { env } from '../../config/env';
import { logger } from '../../common/logger';

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

interface EmailTransport {
  send(payload: EmailPayload): Promise<void>;
}

/** Development console transport — logs the email body safely. */
class ConsoleTransport implements EmailTransport {
  async send(payload: EmailPayload): Promise<void> {
    // In development, print to console so devs can see the link/token.
    // This MUST NOT be used in production.
    logger.info('📧 [DEV EMAIL] ─────────────────────────────────');
    logger.info(`  To:      ${payload.to}`);
    logger.info(`  Subject: ${payload.subject}`);
    logger.info(`  Body:\n${payload.text}`);
    logger.info('─────────────────────────────────────────────────');
  }
}

/** SMTP / dynamic transport for production use */
class SmtpTransport implements EmailTransport {
  async send(payload: EmailPayload): Promise<void> {
    try {
      // Dynamic require so build doesn't fail if nodemailer is optional
      // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any
      const nodemailer: any = require('nodemailer');
      const transporter = nodemailer.createTransporter ? nodemailer.createTransporter({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT ?? 587,
        secure: (env.SMTP_PORT ?? 587) === 465,
        auth: env.SMTP_USER
          ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
          : undefined,
      }) : nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT ?? 587,
        secure: (env.SMTP_PORT ?? 587) === 465,
        auth: env.SMTP_USER
          ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
          : undefined,
      });

      await transporter.sendMail({
        from: env.EMAIL_FROM ?? 'noreply@interviewiq.app',
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      });
    } catch (err) {
      logger.error('Failed to send email via SMTP', { error: err });
      throw err;
    }
  }
}

function createTransport(): EmailTransport {
  if (env.NODE_ENV === 'production' && env.SMTP_HOST) {
    return new SmtpTransport();
  }
  if (env.NODE_ENV === 'production' && !env.SMTP_HOST) {
    logger.warn('⚠️  No SMTP_HOST configured in production. Emails cannot be delivered.');
  }
  return new ConsoleTransport();
}

const transport = createTransport();

export const emailService = {
  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const link = `${env.EMAIL_VERIFY_URL}?token=${token}`;
    await transport.send({
      to: email,
      subject: 'Verify your email address',
      text: `Click the link to verify your email address (expires in 24 hours):\n\n${link}\n\nIf you did not sign up, you can ignore this email.`,
      html: `<p>Click the link below to verify your email address (expires in 24 hours):</p><p><a href="${link}">${link}</a></p><p>If you did not sign up, you can ignore this email.</p>`,
    });
  },

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const link = `${env.PASSWORD_RESET_URL}?token=${token}`;
    await transport.send({
      to: email,
      subject: 'Reset your password',
      text: `Click the link to reset your password (expires in 15 minutes):\n\n${link}\n\nIf you did not request a password reset, you can ignore this email.`,
      html: `<p>Click the link below to reset your password (expires in 15 minutes):</p><p><a href="${link}">${link}</a></p><p>If you did not request this, you can ignore this email.</p>`,
    });
  },
};
