# InterviewIQ Disaster Recovery (v1.0.0-rc1)

## Overview
This document outlines the disaster recovery procedures for the InterviewIQ platform, ensuring business continuity and minimal data loss.

## 1. Database (PostgreSQL) Recovery
### Backup Strategy
- **Continuous Archiving**: WAL logs should be archived to AWS S3.
- **Daily Snapshots**: Automated daily volume snapshots (if using AWS RDS or similar managed services).

### Restore Procedure
1. Provision a new PostgreSQL instance using the latest volume snapshot.
2. If Point-In-Time-Recovery (PITR) is required, replay WAL logs up to the exact moment before the failure.
3. Update the `DATABASE_URL` environment variable in the production deployment to point to the new endpoint.
4. Restart the API instances (`docker-compose restart api` or ECS task rolling restart).

## 2. Redis & BullMQ Recovery
### Backup Strategy
- Redis operates primarily as a cache and ephemeral job queue.
- **RDB Snapshots**: Configure Redis to save RDB snapshots every 15 minutes to persistent storage (`save 900 1`).

### Restore Procedure (Queue & Cache Loss)
1. **Scenario A (Data Loss)**: If Redis crashes without persistence, all active caching and background jobs (OpenAI inferences, Judge0 submissions) are lost.
2. **Resolution**: 
   - Start a fresh Redis instance.
   - The API will automatically rebuild cache keys upon next request.
   - For incomplete BullMQ jobs, the frontend relies on polling (e.g., `/api/v1/interviews/:id/evaluations`). If the job was lost, the frontend will eventually timeout or the user can manually click "Retry/Refresh" to push a new job to the queue.

## 3. AWS S3 Storage Recovery
### Backup Strategy
- **Versioning**: Enable S3 Bucket Versioning to protect against accidental deletions of user resumes and profile pictures.
- **Cross-Region Replication (CRR)**: Replicate critical buckets to a secondary AWS region (e.g., `us-east-1` to `us-west-2`).

### Restore Procedure
1. If the primary bucket is deleted, point `AWS_BUCKET_NAME` to the CRR replica bucket.
2. If an object is accidentally overwritten, use the AWS CLI to restore the previous version:
   ```bash
   aws s3api get-object --bucket $AWS_BUCKET_NAME --key {key} --version-id {version}
   ```

## 4. Rollback Procedure (Deployment Failure)
1. In the event of a catastrophic production deployment failure, revert to the previously successful Docker image tag.
2. **Database Migrations**: If Prisma schema changes break backward compatibility, run `npx prisma migrate resolve --rolled-back` and restore the database to the pre-deployment snapshot if necessary.

## Conclusion
This RTO/RPO aligns with industry standards for an MVP SaaS product. Ensure IAM credentials and managed service backups are audited quarterly.
