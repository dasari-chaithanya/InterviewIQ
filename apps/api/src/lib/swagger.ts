import swaggerUi from 'swagger-ui-express';
import { Express } from 'express';

const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'InterviewIQ API',
    version: '1.0.0',
    description: 'API Documentation for InterviewIQ Platform',
  },
  servers: [
    {
      url: '/api/v1',
      description: 'API v1',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          email: { type: 'string' },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          avatarUrl: { type: 'string', nullable: true },
          headline: { type: 'string', nullable: true },
          bio: { type: 'string', nullable: true },
          location: { type: 'string', nullable: true },
          timezone: { type: 'string', nullable: true },
          experienceLevel: { type: 'string', enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'], nullable: true },
          preferredLanguage: { type: 'string', nullable: true },
          targetRole: { type: 'string', nullable: true },
          targetCompanies: { type: 'array', items: { type: 'string' } },
          linkedinUrl: { type: 'string', nullable: true },
          githubUrl: { type: 'string', nullable: true },
          portfolioUrl: { type: 'string', nullable: true },
          preferences: { type: 'object', nullable: true },
          role: { type: 'string', enum: ['USER', 'ADMIN'] },
          isVerified: { type: 'boolean' },
          lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          completionPercentage: { type: 'number' },
        },
      },
      Resume: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          userId: { type: 'string' },
          title: { type: 'string' },
          fileName: { type: 'string' },
          originalFileName: { type: 'string' },
          fileUrl: { type: 'string' },
          fileSize: { type: 'number' },
          mimeType: { type: 'string' },
          version: { type: 'number' },
          status: { type: 'string', enum: ['UPLOADED', 'PROCESSING', 'READY', 'FAILED', 'ARCHIVED'] },
          isPrimary: { type: 'boolean' },
          uploadedAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      ResumeAnalysis: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          resumeId: { type: 'string' },
          overallScore: { type: 'integer', nullable: true },
          atsScore: { type: 'integer', nullable: true },
          summary: { type: 'string', nullable: true },
          strengths: { type: 'array', items: { type: 'string' }, nullable: true },
          weaknesses: { type: 'array', items: { type: 'string' }, nullable: true },
          missingKeywords: { type: 'array', items: { type: 'string' }, nullable: true },
          detectedSkills: { type: 'array', items: { type: 'string' }, nullable: true },
          experienceAnalysis: { type: 'object', nullable: true },
          educationAnalysis: { type: 'object', nullable: true },
          projectsAnalysis: { type: 'object', nullable: true },
          recommendations: { type: 'object', nullable: true },
          processingStatus: { type: 'string', enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'] },
          processingStartedAt: { type: 'string', format: 'date-time', nullable: true },
          processingCompletedAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      InterviewSession: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          userId: { type: 'string' },
          resumeId: { type: 'string', nullable: true },
          title: { type: 'string' },
          role: { type: 'string' },
          company: { type: 'string' },
          difficulty: { type: 'string', enum: ['EASY', 'MEDIUM', 'HARD'] },
          durationMinutes: { type: 'integer' },
          questionCount: { type: 'integer' },
          interviewType: { type: 'string', enum: ['BEHAVIORAL', 'TECHNICAL', 'MIXED'] },
          focusAreas: { type: 'object', nullable: true },
          status: { type: 'string', enum: ['DRAFT', 'READY', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] },
          configuration: { type: 'object', nullable: true },
          startedAt: { type: 'string', format: 'date-time', nullable: true },
          completedAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      InterviewQuestion: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          sessionId: { type: 'string' },
          order: { type: 'integer' },
          type: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          difficulty: { type: 'string', enum: ['EASY', 'MEDIUM', 'HARD'] },
          expectedDurationSeconds: { type: 'integer' },
          metadata: { type: 'object', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      InterviewAnswer: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          sessionId: { type: 'string' },
          questionId: { type: 'string' },
          answer: { type: 'string' },
          answerFormat: { type: 'string', enum: ['TEXT', 'MARKDOWN', 'CODE', 'VOICE_PLACEHOLDER'] },
          durationSeconds: { type: 'integer' },
          startedAt: { type: 'string', format: 'date-time', nullable: true },
          completedAt: { type: 'string', format: 'date-time', nullable: true },
          lastSavedAt: { type: 'string', format: 'date-time', nullable: true },
          metadata: { type: 'object', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      RuntimeState: {
        type: 'object',
        properties: {
          currentQuestionIndex: { type: 'integer' },
          totalQuestions: { type: 'integer' },
          answeredCount: { type: 'integer' },
          remainingQuestions: { type: 'integer' },
          completionPercentage: { type: 'integer' },
          remainingSeconds: { type: 'integer', nullable: true },
          status: { type: 'string' },
        },
      },
      InterviewEvaluation: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          sessionId: { type: 'string' },
          overallScore: { type: 'integer', nullable: true },
          communicationScore: { type: 'integer', nullable: true },
          technicalScore: { type: 'integer', nullable: true },
          problemSolvingScore: { type: 'integer', nullable: true },
          confidenceScore: { type: 'integer', nullable: true },
          timeManagementScore: { type: 'integer', nullable: true },
          summary: { type: 'string', nullable: true },
          strengths: { type: 'array', items: { type: 'string' }, nullable: true },
          weaknesses: { type: 'array', items: { type: 'string' }, nullable: true },
          recommendations: { type: 'array', items: { type: 'string' }, nullable: true },
          questionBreakdown: { type: 'array', items: { type: 'object' }, nullable: true },
          processingStatus: { type: 'string', enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'] },
          processingStartedAt: { type: 'string', format: 'date-time', nullable: true },
          processingCompletedAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Achievement: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          unlockedAt: { type: 'string', format: 'date-time', nullable: true },
          progress: { type: 'integer' },
        },
      },
      CoachRecommendation: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          recommendation: { type: 'string' },
          priority: { type: 'string', enum: ['HIGH', 'MEDIUM', 'LOW'] },
          basedOn: { type: 'string' },
        },
      },
      TimelineEvent: {
        type: 'object',
        properties: {
          type: { type: 'string' },
          title: { type: 'string' },
          timestamp: { type: 'string', format: 'date-time' },
          metadata: { type: 'object', nullable: true },
        },
      },
      CodingProblem: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          slug: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          difficulty: { type: 'string', enum: ['EASY', 'MEDIUM', 'HARD'] },
          category: { type: 'string' },
          companies: { type: 'array', items: { type: 'string' } },
          topics: { type: 'array', items: { type: 'string' } },
          estimatedMinutes: { type: 'integer' },
          acceptanceRate: { type: 'number' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      CodingProblemDetails: {
        allOf: [
          { $ref: '#/components/schemas/CodingProblem' },
          {
            type: 'object',
            properties: {
              constraints: { type: 'string' },
              examples: { type: 'array', items: { type: 'object' } },
              starterCode: { type: 'array', items: { type: 'object' } },
              hints: { type: 'array', items: { type: 'string' } },
            }
          }
        ]
      },
      CodingWorkspace: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          userId: { type: 'string' },
          problemId: { type: 'string' },
          language: { type: 'string' },
          currentCode: { type: 'string' },
          starterCodeSnapshot: { type: 'string' },
          lastOpenedAt: { type: 'string', format: 'date-time' },
          lastSavedAt: { type: 'string', format: 'date-time' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          isCompleted: { type: 'boolean' },
        },
      },
      CodeExecution: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          workspaceId: { type: 'string' },
          language: { type: 'string' },
          sourceCode: { type: 'string' },
          stdin: { type: 'string' },
          stdout: { type: 'string' },
          stderr: { type: 'string' },
          compileOutput: { type: 'string' },
          executionTimeMs: { type: 'integer' },
          memoryKb: { type: 'integer' },
          exitCode: { type: 'integer' },
          status: { type: 'string', enum: ['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'TIMEOUT', 'COMPILATION_ERROR'] },
          sampleResults: { type: 'array', items: { type: 'object' } },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      CodeSubmission: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          workspaceId: { type: 'string' },
          problemId: { type: 'string' },
          language: { type: 'string' },
          sourceCode: { type: 'string' },
          status: { type: 'string', enum: ['QUEUED', 'RUNNING', 'ACCEPTED', 'WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED', 'MEMORY_LIMIT_EXCEEDED', 'RUNTIME_ERROR', 'COMPILATION_ERROR', 'FAILED'] },
          score: { type: 'integer' },
          passedTests: { type: 'integer' },
          totalTests: { type: 'integer' },
          executionTimeMs: { type: 'integer' },
          memoryKb: { type: 'integer' },
          compileOutput: { type: 'string' },
          stdout: { type: 'string' },
          stderr: { type: 'string' },
          hiddenResults: { type: 'array', items: { type: 'object' } },
          submittedAt: { type: 'string', format: 'date-time' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      CodeReview: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          submissionId: { type: 'string' },
          overallScore: { type: 'integer' },
          correctnessScore: { type: 'integer' },
          readabilityScore: { type: 'integer' },
          maintainabilityScore: { type: 'integer' },
          performanceScore: { type: 'integer' },
          bestPracticesScore: { type: 'integer' },
          summary: { type: 'string' },
          strengths: { type: 'array', items: { type: 'string' } },
          weaknesses: { type: 'array', items: { type: 'string' } },
          suggestions: { type: 'array', items: { type: 'string' } },
          codeSmells: { type: 'array', items: { type: 'string' } },
          complexity: { type: 'string' },
          processingStatus: { type: 'string', enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'] },
          processingStartedAt: { type: 'string', format: 'date-time' },
          processingCompletedAt: { type: 'string', format: 'date-time' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Error: {
        type: 'object',
        properties: {
          status: { type: 'string', example: 'error' },
          message: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Check API Health',
        responses: {
          '200': {
            description: 'API is healthy',
          },
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password', 'firstName', 'lastName'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  firstName: { type: 'string' },
                  lastName: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'User registered successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'success' },
                    data: {
                      type: 'object',
                      properties: {
                        user: { $ref: '#/components/schemas/User' },
                        accessToken: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
          '400': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Logged in successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'success' },
                    data: {
                      type: 'object',
                      properties: {
                        user: { $ref: '#/components/schemas/User' },
                        accessToken: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
          '400': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Refresh access token using cookie',
        responses: {
          '200': {
            description: 'Token refreshed successfully',
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Logout user',
        responses: {
          '200': {
            description: 'Logged out successfully',
          },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get current authenticated user',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'Current user',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'success' },
                    data: {
                      type: 'object',
                      properties: {
                        user: { $ref: '#/components/schemas/User' },
                      },
                    },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/auth/password': {
      patch: {
        tags: ['Auth'],
        summary: 'Update password',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string' },
                  newPassword: { type: 'string', minLength: 8 },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Password updated',
          },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Get current user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'User profile retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'success' },
                    data: {
                      type: 'object',
                      properties: {
                        profile: { $ref: '#/components/schemas/User' },
                      },
                    },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
      patch: {
        tags: ['Users'],
        summary: 'Update current user profile',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  firstName: { type: 'string' },
                  lastName: { type: 'string' },
                  headline: { type: 'string' },
                  bio: { type: 'string' },
                  location: { type: 'string' },
                  timezone: { type: 'string' },
                  experienceLevel: { type: 'string', enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] },
                  preferredLanguage: { type: 'string' },
                  targetRole: { type: 'string' },
                  targetCompanies: { type: 'array', items: { type: 'string' } },
                  linkedinUrl: { type: 'string', format: 'uri' },
                  githubUrl: { type: 'string', format: 'uri' },
                  portfolioUrl: { type: 'string', format: 'uri' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Profile updated successfully',
          },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/users/preferences': {
      patch: {
        tags: ['Users'],
        summary: 'Update user preferences',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Preferences updated successfully',
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/users/avatar': {
      patch: {
        tags: ['Users'],
        summary: 'Upload avatar',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  avatar: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Avatar uploaded successfully',
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
      delete: {
        tags: ['Users'],
        summary: 'Delete avatar',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'Avatar deleted successfully',
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/users/dashboard': {
      get: {
        tags: ['Users'],
        summary: 'Get user dashboard summary',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'Dashboard summary retrieved successfully',
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/resumes': {
      get: {
        tags: ['Resumes'],
        summary: 'Get all resumes for current user',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['createdAt', 'updatedAt', 'title', 'version'] } },
          { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'isPrimary', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: {
          '200': {
            description: 'List of resumes',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'success' },
                    data: {
                      type: 'object',
                      properties: {
                        resumes: { type: 'array', items: { $ref: '#/components/schemas/Resume' } },
                      },
                    },
                    meta: {
                      type: 'object',
                      properties: {
                        total: { type: 'integer' },
                        page: { type: 'integer' },
                        limit: { type: 'integer' },
                        totalPages: { type: 'integer' },
                      }
                    }
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
      post: {
        tags: ['Resumes'],
        summary: 'Upload a new resume',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  file: { type: 'string', format: 'binary' },
                  title: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Resume uploaded successfully',
          },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/resumes/primary': {
      get: {
        tags: ['Resumes'],
        summary: 'Get primary resume',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'Primary resume retrieved',
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/resumes/{resumeId}': {
      get: {
        tags: ['Resumes'],
        summary: 'Get a specific resume',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resumeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Resume retrieved',
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
      patch: {
        tags: ['Resumes'],
        summary: 'Update a specific resume',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resumeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  isPrimary: { type: 'boolean' },
                  status: { type: 'string', enum: ['UPLOADED', 'PROCESSING', 'READY', 'FAILED', 'ARCHIVED'] },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Resume updated',
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
      delete: {
        tags: ['Resumes'],
        summary: 'Delete a specific resume',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resumeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Resume deleted',
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/resumes/{resumeId}/primary': {
      patch: {
        tags: ['Resumes'],
        summary: 'Set a specific resume as primary',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resumeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Resume set as primary',
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/resumes/versions/{resumeId}': {
      get: {
        tags: ['Resumes'],
        summary: 'Get versions of a specific resume',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resumeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Versions retrieved',
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/resumes/{resumeId}/analysis': {
      post: {
        tags: ['Resume Analysis'],
        summary: 'Analyze a resume',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resumeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '202': {
            description: 'Analysis started successfully',
          },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
      get: {
        tags: ['Resume Analysis'],
        summary: 'Get analysis for a specific resume',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resumeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Analysis retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'success' },
                    data: {
                      type: 'object',
                      properties: {
                        analysis: { $ref: '#/components/schemas/ResumeAnalysis' },
                      },
                    },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
      delete: {
        tags: ['Resume Analysis'],
        summary: 'Delete analysis for a specific resume',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resumeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Analysis deleted successfully',
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/resumes/{resumeId}/analysis/reanalyze': {
      post: {
        tags: ['Resume Analysis'],
        summary: 'Reanalyze a resume',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'resumeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '202': {
            description: 'Reanalysis started successfully',
          },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews': {
      get: {
        tags: ['Interviews'],
        summary: 'Get all interview sessions for current user',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['createdAt', 'updatedAt', 'title', 'startedAt'] } },
          { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'role', in: 'query', schema: { type: 'string' } },
          { name: 'company', in: 'query', schema: { type: 'string' } },
          { name: 'interviewType', in: 'query', schema: { type: 'string' } },
          { name: 'difficulty', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'List of sessions',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'success' },
                    data: {
                      type: 'object',
                      properties: {
                        sessions: { type: 'array', items: { $ref: '#/components/schemas/InterviewSession' } },
                      },
                    },
                    meta: {
                      type: 'object',
                      properties: {
                        total: { type: 'integer' },
                        page: { type: 'integer' },
                        limit: { type: 'integer' },
                        totalPages: { type: 'integer' },
                      }
                    }
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
      post: {
        tags: ['Interviews'],
        summary: 'Create a new interview session',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  role: { type: 'string' },
                  company: { type: 'string' },
                  difficulty: { type: 'string', enum: ['EASY', 'MEDIUM', 'HARD'] },
                  durationMinutes: { type: 'integer' },
                  questionCount: { type: 'integer' },
                  interviewType: { type: 'string', enum: ['BEHAVIORAL', 'TECHNICAL', 'MIXED'] },
                  resumeId: { type: 'string', format: 'uuid', nullable: true },
                  focusAreas: { type: 'object', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Session created successfully',
          },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}': {
      get: {
        tags: ['Interviews'],
        summary: 'Get a specific interview session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Session retrieved',
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
      patch: {
        tags: ['Interviews'],
        summary: 'Update an interview session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  role: { type: 'string' },
                  company: { type: 'string' },
                  difficulty: { type: 'string', enum: ['EASY', 'MEDIUM', 'HARD'] },
                  durationMinutes: { type: 'integer' },
                  questionCount: { type: 'integer' },
                  interviewType: { type: 'string', enum: ['BEHAVIORAL', 'TECHNICAL', 'MIXED'] },
                  resumeId: { type: 'string', format: 'uuid', nullable: true },
                  focusAreas: { type: 'object', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Session updated',
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
      delete: {
        tags: ['Interviews'],
        summary: 'Delete a specific session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Session deleted',
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/generate': {
      post: {
        tags: ['Interviews'],
        summary: 'Generate questions for the session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Questions generated',
          },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/questions': {
      get: {
        tags: ['Interviews'],
        summary: 'Get questions for the session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Questions retrieved',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'success' },
                    data: {
                      type: 'object',
                      properties: {
                        questions: { type: 'array', items: { $ref: '#/components/schemas/InterviewQuestion' } },
                      },
                    },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/start': {
      post: {
        tags: ['Interview Runtime'],
        summary: 'Start an interview session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Interview started' },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/pause': {
      post: {
        tags: ['Interview Runtime'],
        summary: 'Pause an interview session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Interview paused' },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/resume': {
      post: {
        tags: ['Interview Runtime'],
        summary: 'Resume a paused interview session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Interview resumed' },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/end': {
      post: {
        tags: ['Interview Runtime'],
        summary: 'End an interview session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Interview ended' },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/runtime': {
      get: {
        tags: ['Interview Runtime'],
        summary: 'Get current runtime state',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Runtime state retrieved',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        runtimeState: { $ref: '#/components/schemas/RuntimeState' }
                      }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
      patch: {
        tags: ['Interview Runtime'],
        summary: 'Navigate or update runtime state',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  action: { type: 'string', enum: ['NEXT', 'PREV', 'JUMP'] },
                  targetIndex: { type: 'integer', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Runtime state updated' },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/questions/{questionId}/answer': {
      get: {
        tags: ['Interview Runtime'],
        summary: 'Get the answer for a specific question',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'questionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Answer retrieved',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        answer: { $ref: '#/components/schemas/InterviewAnswer' }
                      }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
      post: {
        tags: ['Interview Runtime'],
        summary: 'Save or update an answer',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'questionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  answer: { type: 'string' },
                  answerFormat: { type: 'string', enum: ['TEXT', 'MARKDOWN', 'CODE', 'VOICE_PLACEHOLDER'] },
                  durationSeconds: { type: 'integer' },
                  isComplete: { type: 'boolean' },
                  metadata: { type: 'object' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Answer saved' },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
      patch: {
        tags: ['Interview Runtime'],
        summary: 'Save or update an answer (alias for POST)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'questionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  answer: { type: 'string' },
                  answerFormat: { type: 'string', enum: ['TEXT', 'MARKDOWN', 'CODE', 'VOICE_PLACEHOLDER'] },
                  durationSeconds: { type: 'integer' },
                  isComplete: { type: 'boolean' },
                  metadata: { type: 'object' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Answer saved' },
          '400': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/evaluate': {
      post: {
        tags: ['Interview Evaluation'],
        summary: 'Trigger evaluation for a completed interview session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '202': { description: 'Evaluation processing started' },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/evaluation': {
      get: {
        tags: ['Interview Evaluation'],
        summary: 'Get evaluation for a specific interview session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Evaluation retrieved',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        evaluation: { $ref: '#/components/schemas/InterviewEvaluation' }
                      }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
      delete: {
        tags: ['Interview Evaluation'],
        summary: 'Delete evaluation for a specific session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Evaluation deleted' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/{sessionId}/evaluation/reanalyze': {
      post: {
        tags: ['Interview Evaluation'],
        summary: 'Re-trigger evaluation for a session',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '202': { description: 'Evaluation re-processing started' },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/history': {
      get: {
        tags: ['Interview Analytics'],
        summary: 'Get paginated history of completed interviews',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', default: 'completedAt' } },
          { name: 'sortOrder', in: 'query', schema: { type: 'string', default: 'desc' } },
          { name: 'company', in: 'query', schema: { type: 'string' } },
          { name: 'role', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'History retrieved successfully' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/analytics': {
      get: {
        tags: ['Interview Analytics'],
        summary: 'Get aggregated interview performance analytics',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Analytics retrieved successfully' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/statistics': {
      get: {
        tags: ['Interview Analytics'],
        summary: 'Get high level interview statistics',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Statistics retrieved successfully' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/achievements': {
      get: {
        tags: ['Interview Analytics'],
        summary: 'Get user achievements',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'Achievements retrieved',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        achievements: { type: 'array', items: { $ref: '#/components/schemas/Achievement' } }
                      }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/coach': {
      get: {
        tags: ['Interview Analytics'],
        summary: 'Get AI coach recommendations',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'Recommendations retrieved',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        recommendations: { type: 'array', items: { $ref: '#/components/schemas/CoachRecommendation' } }
                      }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/interviews/timeline': {
      get: {
        tags: ['Interview Analytics'],
        summary: 'Get chronological interview events',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'Timeline retrieved',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        timeline: { type: 'array', items: { $ref: '#/components/schemas/TimelineEvent' } }
                      }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/coding/problems': {
      get: {
        tags: ['Coding Problems'],
        summary: 'Get paginated coding problems',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'difficulty', in: 'query', schema: { type: 'string', enum: ['EASY', 'MEDIUM', 'HARD'] } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'company', in: 'query', schema: { type: 'string' } },
          { name: 'topic', in: 'query', schema: { type: 'string' } },
          { name: 'bookmarkedOnly', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: {
          '200': { description: 'Problems retrieved successfully' },
        },
      },
    },
    '/coding/problems/featured': {
      get: {
        tags: ['Coding Problems'],
        summary: 'Get curated featured problems',
        responses: {
          '200': { description: 'Featured problems retrieved successfully' },
        },
      },
    },
    '/coding/problems/bookmarks': {
      get: {
        tags: ['Coding Problems'],
        summary: 'Get user bookmarked problems',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Bookmarks retrieved successfully' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/coding/problems/{problemId}': {
      get: {
        tags: ['Coding Problems'],
        summary: 'Get full problem details',
        parameters: [
          { name: 'problemId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Problem retrieved',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        problem: { $ref: '#/components/schemas/CodingProblemDetails' }
                      }
                    }
                  }
                }
              }
            }
          },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/coding/problems/{problemId}/bookmark': {
      post: {
        tags: ['Coding Problems'],
        summary: 'Bookmark a problem',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'problemId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Problem bookmarked' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' },
        },
      },
      delete: {
        tags: ['Coding Problems'],
        summary: 'Remove problem bookmark',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'problemId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Bookmark removed' },
          '401': { $ref: '#/components/schemas/Error' },
        },
      },
    },
    '/coding/workspaces': {
      post: {
        tags: ['Coding Workspaces'],
        summary: 'Create or get a workspace for a problem',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  problemId: { type: 'string' },
                  language: { type: 'string' }
                },
                required: ['problemId']
              }
            }
          }
        },
        responses: {
          '200': { description: 'Workspace created/retrieved' },
          '401': { $ref: '#/components/schemas/Error' }
        }
      },
      get: {
        tags: ['Coding Workspaces'],
        summary: 'Get paginated user workspaces',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          '200': { description: 'Workspaces retrieved' },
          '401': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/workspaces/{workspaceId}': {
      get: {
        tags: ['Coding Workspaces'],
        summary: 'Get workspace by ID',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'workspaceId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Workspace retrieved' },
          '401': { $ref: '#/components/schemas/Error' },
          '403': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      },
      patch: {
        tags: ['Coding Workspaces'],
        summary: 'Update workspace (Save Draft)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'workspaceId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  currentCode: { type: 'string' },
                  isAutosave: { type: 'boolean' },
                  metadata: { type: 'object' }
                },
                required: ['currentCode']
              }
            }
          }
        },
        responses: {
          '200': { description: 'Workspace saved' },
          '401': { $ref: '#/components/schemas/Error' },
          '403': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/workspaces/{workspaceId}/reset': {
      post: {
        tags: ['Coding Workspaces'],
        summary: 'Reset workspace code to starter code',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'workspaceId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Workspace reset' },
          '401': { $ref: '#/components/schemas/Error' },
          '403': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/workspaces/{workspaceId}/language': {
      patch: {
        tags: ['Coding Workspaces'],
        summary: 'Change workspace language',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'workspaceId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  language: { type: 'string' }
                },
                required: ['language']
              }
            }
          }
        },
        responses: {
          '200': { description: 'Workspace language updated' },
          '401': { $ref: '#/components/schemas/Error' },
          '403': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/workspaces/problem/{problemId}': {
      get: {
        tags: ['Coding Workspaces'],
        summary: 'Get workspace by Problem ID',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'problemId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Workspace retrieved' },
          '401': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/executions/run': {
      post: {
        tags: ['Coding Executions'],
        summary: 'Run code execution (async)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  workspaceId: { type: 'string' },
                  language: { type: 'string' },
                  sourceCode: { type: 'string' },
                  stdin: { type: 'string' }
                },
                required: ['workspaceId', 'language', 'sourceCode']
              }
            }
          }
        },
        responses: {
          '202': { description: 'Execution queued' },
          '401': { $ref: '#/components/schemas/Error' },
          '403': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/executions/{executionId}': {
      get: {
        tags: ['Coding Executions'],
        summary: 'Get execution details (polling)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'executionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Execution retrieved' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      },
      delete: {
        tags: ['Coding Executions'],
        summary: 'Delete execution',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'executionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Execution deleted' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/executions/workspace/{workspaceId}': {
      get: {
        tags: ['Coding Executions'],
        summary: 'Get paginated execution history for workspace',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'workspaceId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          '200': { description: 'History retrieved' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/submissions': {
      post: {
        tags: ['Coding Submissions'],
        summary: 'Submit code solution (async)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  workspaceId: { type: 'string' },
                  language: { type: 'string' },
                  sourceCode: { type: 'string' }
                },
                required: ['workspaceId', 'language', 'sourceCode']
              }
            }
          }
        },
        responses: {
          '202': { description: 'Submission queued' },
          '401': { $ref: '#/components/schemas/Error' },
          '403': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/submissions/{submissionId}': {
      get: {
        tags: ['Coding Submissions'],
        summary: 'Get submission details (polling)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'submissionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Submission retrieved' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      },
      delete: {
        tags: ['Coding Submissions'],
        summary: 'Delete submission',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'submissionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Submission deleted' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/submissions/workspace/{workspaceId}': {
      get: {
        tags: ['Coding Submissions'],
        summary: 'Get paginated submission history for workspace',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'workspaceId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          '200': { description: 'History retrieved' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/submissions/problem/{problemId}': {
      get: {
        tags: ['Coding Submissions'],
        summary: 'Get paginated submission history for problem',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'problemId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          '200': { description: 'History retrieved' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/reviews/{submissionId}/analyze': {
      post: {
        tags: ['Coding Reviews'],
        summary: 'Analyze completed submission (async)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'submissionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '202': { description: 'Review analysis queued' },
          '400': { $ref: '#/components/schemas/Error' },
          '401': { $ref: '#/components/schemas/Error' },
          '403': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/reviews/{submissionId}/reanalyze': {
      post: {
        tags: ['Coding Reviews'],
        summary: 'Reanalyze completed submission (async)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'submissionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '202': { description: 'Review reanalysis queued' },
          '401': { $ref: '#/components/schemas/Error' },
          '403': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/reviews/{submissionId}': {
      get: {
        tags: ['Coding Reviews'],
        summary: 'Get code review for submission (polling)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'submissionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Review retrieved' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      },
      delete: {
        tags: ['Coding Reviews'],
        summary: 'Delete code review',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'submissionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Review deleted' },
          '401': { $ref: '#/components/schemas/Error' },
          '404': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/reports': {
      get: {
        tags: ['Coding Analytics'],
        summary: 'Get coding reports',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Reports retrieved' },
          '401': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/history': {
      get: {
        tags: ['Coding Analytics'],
        summary: 'Get coding history',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'string' } },
          { name: 'difficulty', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'language', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'company', in: 'query', schema: { type: 'string' } },
          { name: 'startDate', in: 'query', schema: { type: 'string' } },
          { name: 'endDate', in: 'query', schema: { type: 'string' } }
        ],
        responses: {
          '200': { description: 'History retrieved' },
          '401': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/analytics': {
      get: {
        tags: ['Coding Analytics'],
        summary: 'Get coding analytics',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'timeframe', in: 'query', schema: { type: 'string' } }
        ],
        responses: {
          '200': { description: 'Analytics retrieved' },
          '401': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/statistics': {
      get: {
        tags: ['Coding Analytics'],
        summary: 'Get coding statistics',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Statistics retrieved' },
          '401': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/achievements': {
      get: {
        tags: ['Coding Analytics'],
        summary: 'Get coding achievements',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Achievements retrieved' },
          '401': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/learning': {
      get: {
        tags: ['Coding Analytics'],
        summary: 'Get coding learning hub roadmap',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'targetCompany', in: 'query', schema: { type: 'string' } }
        ],
        responses: {
          '200': { description: 'Learning roadmap retrieved' },
          '401': { $ref: '#/components/schemas/Error' }
        }
      }
    },
    '/coding/timeline': {
      get: {
        tags: ['Coding Analytics'],
        summary: 'Get coding chronological timeline',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Timeline retrieved' },
          '401': { $ref: '#/components/schemas/Error' }
        }
      }
    },
  },
};

export const setupSwagger = (app: Express) => {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
};
