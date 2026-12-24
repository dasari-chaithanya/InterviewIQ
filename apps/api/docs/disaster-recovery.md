# Disaster Recovery
1. **DB Failure**: Restore from nightly S3 Postgres dumps.
2. **Redis Failure**: Ephemeral cache. Queue state will be lost unless AOF is configured. Let jobs drop if acceptable, otherwise configure Redis persistence.
3. **S3 Failure**: Multi-AZ storage. If unavailable, fall back to Local Storage.
