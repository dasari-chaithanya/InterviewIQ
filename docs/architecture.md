# InterviewIQ Architecture

## 1. High-Level Architecture
InterviewIQ is a Monorepo containing:
- **Frontend**: Next.js 15 App Router (`apps/web`)
- **Backend**: Express REST API (`apps/api`)

## 2. Infrastructure Components
- **Database**: PostgreSQL (Managed via Prisma ORM)
- **Cache & Queue**: Redis
- **Background Processing**: BullMQ Workers
- **AI Integration**: OpenAI API (for resume parsing and interview question generation)
- **Code Execution**: Docker containers on the API host, one per run
- **File Storage**: AWS S3 (via Presigned URLs)

## 3. Data Flow
1. Client requests hit the Next.js frontend.
2. Next.js uses TanStack Query + Axios to communicate with the Express API (`/api/v1`).
3. Express API performs business logic, enqueuing heavy jobs (like OpenAI generation or code execution) to BullMQ.
4. Workers process jobs asynchronously and update PostgreSQL.
5. The frontend polls the backend for job completion status.
