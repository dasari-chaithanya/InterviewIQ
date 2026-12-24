import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { requestLogger } from './middleware/request-logger';
import { errorHandler } from './middleware/error-handler';
import { notFoundHandler } from './middleware/not-found';
import { setupSwagger } from './lib/swagger';
import healthRoutes from './routes/health.route';
import authRoutes from './modules/auth/auth.route';
import userRoutes from './modules/users/user.routes';
import resumeRoutes from './modules/resumes/resume.routes';
import interviewRoutes from './modules/interviews/interview.routes';
import codingProblemRoutes from './modules/coding/problem.routes';
import codingWorkspaceRoutes from './modules/coding-workspace/workspace.routes';
import codingExecutionRoutes from './modules/coding-execution/execution.routes';
import codingSubmissionRoutes from './modules/coding-submission/submission.routes';
import codingReviewRoutes from './modules/coding-review/review.routes';
import codingAnalyticsRoutes from './modules/coding-analytics/analytics.routes';
import degreeRoutes from './modules/degrees/degree.routes';
import taxonomyRoutes from './modules/question-bank/taxonomy.routes';
import voiceTurnRoutes from './modules/voice-turn/voice-turn.routes';
import metricsRoutes from './routes/metrics.route';
import { env } from './config/env';

const app = express();

// Security Middlewares
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  referrerPolicy: { policy: 'same-origin' },
  xssFilter: true,
}));
app.use(cors({
  origin: env.CORS_ORIGIN,
  credentials: true,
}));

// Rate Limiting
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10000, // Increased for proxy/development
  message: 'Too many requests, please try again later.'
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5000, // Increased for proxy/development
  message: 'Too many authentication attempts, please try again later.'
});

const pollingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: 'Too many polling requests.'
});

// Parsing & Compression Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(compression());

// Logging Middleware
app.use(requestLogger);

// Swagger Documentation
setupSwagger(app);

// API Routes
const API_PREFIX = '/api/v1';

// Unlimited/Internal Routes
app.use(`${API_PREFIX}/health`, healthRoutes);
app.use('/metrics', metricsRoutes);

// General Rate Limited Routes
app.use(API_PREFIX, generalLimiter); 
app.use(`${API_PREFIX}/auth`, authLimiter, authRoutes);
app.use(`${API_PREFIX}/users`, userRoutes);
app.use(`${API_PREFIX}/resumes`, resumeRoutes);
app.use(`${API_PREFIX}/interviews`, voiceTurnRoutes);
app.use(`${API_PREFIX}/interviews`, interviewRoutes);
app.use(`${API_PREFIX}/coding/problems`, codingProblemRoutes);
app.use(`${API_PREFIX}/coding/workspaces`, codingWorkspaceRoutes);
app.use(`${API_PREFIX}/coding/executions`, codingExecutionRoutes);
app.use(`${API_PREFIX}/coding/submissions`, codingSubmissionRoutes);
app.use(`${API_PREFIX}/coding/reviews`, codingReviewRoutes);
app.use(`${API_PREFIX}/coding`, codingAnalyticsRoutes);
app.use(`${API_PREFIX}/degrees`, degreeRoutes);
app.use(`${API_PREFIX}/question-bank`, taxonomyRoutes);

// Catch 404
app.use(notFoundHandler);

// Global Error Handler
app.use(errorHandler);

export { app };
