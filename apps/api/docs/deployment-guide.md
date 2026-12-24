# Deployment Guide
1. Pull image `interviewiq-api:latest`
2. Configure `.env.production`
3. Run `npx prisma migrate deploy`
4. Scale API and Worker pods/containers.
