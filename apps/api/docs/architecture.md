# Architecture Overview

## High-Level Architecture
InterviewIQ is a modular monolithic application built with:
- **Language**: TypeScript / Node.js
- **Framework**: Express.js
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Queue/Cache**: Redis & BullMQ
- **Storage**: Amazon S3 (or Local File System)
- **AI/Execution Providers**: OpenAI API, Docker code runner

## Components
1. **API Server**: Handles REST endpoints, authentication, validations.
2. **Workers**: BullMQ processors for asynchronous tasks (e.g. AI parsing, Code Execution, Emails).
3. **Storage Layer**: Factory-based storage supporting S3 and Local storage.

## Scaling
- Deploy API Server behind a Load Balancer (stateless).
- Scale Workers horizontally based on Redis queue depth.
- Database scaling via read replicas (not yet implemented in ORM).
