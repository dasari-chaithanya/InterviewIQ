# Operations Runbook
- **Queue Backup**: Check `/metrics`. If BullMQ pending > 1000, scale workers.
- **Database CPU High**: Check for missing indexes or N+1.
- **Rate Limit Triggered**: Ensure proxies forward `x-forwarded-for`.
