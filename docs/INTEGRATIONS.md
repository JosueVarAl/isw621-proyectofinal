# External Cloud & Service Integrations (`docs/INTEGRATIONS.md`)

1. **Amazon S3 (`RC-03`) — `eventhub-prod-assets-499043706166`**
   - Private bucket (`BlockPublicAccess` all 4 enabled, `BucketOwnerEnforced`, `AES256`, versioning, TLS-only bucket policy).
   - Event cover images uploaded by browser directly to `events/<eventId>/...` via 5-minute presigned `PUT` URLs (`POST /api/events/:id/image-upload-url`) and served via presigned `GET` URLs.
   - PDF/CSV reports written by standalone Lambdas under `reports/on-demand/...` and `reports/scheduled/...`.
2. **AWS Lambda + Amazon API Gateway HTTP API (`RC-01`, `RC-02`)**
   - Function: `eventhub-prod-report-generator` (`nodejs22.x`, `arm64`, standalone from Express).
   - Endpoint: `https://sfdnkgza96.execute-api.us-east-1.amazonaws.com/prod`.
   - Security: `POST /reports/generate` uses `AuthorizationType: AWS_IAM`. The Express backend signs requests with AWS **SigV4** using its EC2 Instance Profile (`backend/src/utils/sigv4.js`).
3. **Amazon EventBridge Scheduler + SQS DLQ (`RC-04`)**
   - Schedule: `eventhub-prod-daily-report` in group `eventhub-prod-schedules` (`cron(0 23 * * ? *)`, `America/Costa_Rica`).
   - Target: `eventhub-prod-scheduled-jobs` Lambda with retries (max 2) and SQS Dead-Letter Queue (`eventhub-prod-scheduler-dlq`).
   - Generates daily CSV organizer reports in S3, emails organizers via Resend, and sends 24-hour upcoming event reminders (`RF-10`).
4. **Resend (`RF-10`)**
   - Real transactional emails for: email verification, password reset (`RF-02`), reservation confirmation, cancellation confirmation, organizer daily reports, and upcoming event reminders.
5. **Google OAuth 2.0 (`RF-01`)**
   - Authorization Code flow (`/api/auth/google` → `/api/auth/google/callback`), ID token verified via `google-auth-library`, linked to existing email or creates new `attendee` account.
6. **AWS SSM Parameter Store + CloudFront + GitHub Actions OIDC**
   - All runtime secrets stored as encrypted `SecureString` parameters under `/eventhub/prod/*`.
   - CloudFront (`https://d26achlui0g8wl.cloudfront.net`) terminates TLS and forwards `Authorization` headers via custom `ApiCachePolicy` + `AllViewerExceptHostHeader`.
   - GitHub Actions deploys to AWS via short-lived OIDC tokens (`eventhub-github-deploy-role`), never static AWS access keys.
