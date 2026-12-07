# Submission Evidence Checklist (`docs/EVIDENCE_CHECKLIST.md`)

Capture screenshots / outputs for Section 9.3 of the project specification before final submission:

1. **Live Working Application Screenshots**
   - Public Event Discovery + filters/search
   - Login + Google OAuth 2.0 login flow
   - Attendee booking an event + viewing Digital QR Ticket
   - Organizer Dashboard (real MongoDB metrics) + QR Check-in validation
   - Administrator Dashboard (Users, Categories, Comment Moderation)
   - Swagger/OpenAPI live docs at `https://d26achlui0g8wl.cloudfront.net/api/docs`
2. **Real Emails Sent (Resend)**
   - Screenshot Resend Dashboard (**Emails** log) + inbox screenshots showing:
     - Email verification
     - Password reset link
     - Reservation confirmation (with ticket code)
     - Cancellation confirmation
     - Upcoming event reminder / daily organizer report
3. **Generated PDF/CSV Reports (`RC-01`, `RC-02`)**
   - Screenshot calling `POST /api/reports/events/:eventId` (or clicking "Generate PDF Report" in Organizer Dashboard) and opening the downloaded PDF/CSV.
4. **Automatic Cron Job Execution (`RC-04`)**
   - Screenshot AWS Console → **EventBridge → Schedules → `eventhub-prod-daily-report`** (State: `ENABLED`, `America/Costa_Rica`).
   - Screenshot CloudWatch Log Group `/aws/lambda/eventhub-prod-scheduled-jobs` showing automatic 11:00 PM invocations:
     ```bash
     aws logs tail /aws/lambda/eventhub-prod-scheduled-jobs --since 48h --region us-east-1
     ```
5. **Amazon S3 Storage (`RC-03`)**
   - Screenshot S3 bucket `eventhub-prod-assets-499043706166` showing `events/` images and `reports/on-demand/` + `reports/scheduled/` files:
     ```bash
     aws s3 ls s3://eventhub-prod-assets-499043706166 --recursive
     ```
6. **Automated Test Suite Results (Section 8)**
   - Run and screenshot:
     ```bash
     cd backend && npm test
     cd ../serverless/report-generator && npm test
     cd ../scheduled-jobs && npm test
     ```
   - Screenshot green GitHub Actions CI & CD runs on `develop` and `main`.
