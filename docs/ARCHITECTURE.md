# EventHub — System Architecture (`docs/ARCHITECTURE.md`)

## High-Level Component & Cloud Diagram

```mermaid
flowchart LR
    User["Web Browser (Attendee / Organizer / Admin)"] --> FE["Vue 3 Frontend (SPA)"]
    FE -->|"HTTPS (JWT Bearer + Cookies)"| CF["Amazon CloudFront (*.cloudfront.net)"]
    CF -->|"HTTP:80 + X-Origin-Verify (SG locked to CF prefix list)"| NGINX["Nginx Reverse Proxy (EC2 t3.micro)"]
    NGINX --> API["Express.js Modular API (Node 22 + PM2)"]

    API -->|"Mongoose + Atomic Updates"| MONGO[("MongoDB Atlas (us-east-1)")]
    API -->|"Presigned PUT/GET URLs"| S3[("Amazon S3 Private Bucket (RC-03)")]
    API -->|"AWS SigV4 POST /reports/generate"| APIGW["Amazon API Gateway HTTP API (RC-02)"]
    APIGW --> RPT["AWS Lambda: report-generator (RC-01)"]
    RPT --> MONGO
    RPT --> S3

    SCHED["EventBridge Scheduler (11:00 PM CR, RC-04)"] --> CRON["AWS Lambda: scheduled-jobs"]
    SCHED -.->|"On failure"| DLQ["Amazon SQS DLQ"]
    CRON --> MONGO
    CRON --> S3
    CRON -->|"Daily Reports & 24h Reminders"| RESEND["Resend Email API (RF-10)"]

    API -->|"Auth / Booking / Cancel Emails"| RESEND
    API -->|"OAuth 2.0"| GOOGLE["Google OAuth 2.0"]
    API -->|"Runtime SecureString Secrets"| SSM["AWS SSM Parameter Store"]
```

## Express.js Modular Layered Architecture

```text
backend/src/
├── config/       # Env/SSM loader, MongoDB connection, S3 client, OpenAPI spec
├── middlewares/  # Auth (JWT), Authorize (RBAC), Zod Validate, ErrorHandler, Logger, RateLimiter
├── routes/       # Route definitions & auto-mounting registry
├── validators/   # Zod request body & query validation schemas
├── controllers/  # Thin HTTP adapters (parse request -> call service -> send JSON)
├── services/     # Core business rules, concurrency orchestration, email & SigV4 calls
├── repositories/ # Mongoose queries, atomic updates, and aggregation pipelines
├── models/       # Mongoose schemas & indexes
└── utils/        # AppError, asyncHandler, JWT/SHA-256 tokens, Resend templates, SigV4 signer
```

## Atomic Concurrency Flow (`RF-05`)

```mermaid
sequenceDiagram
    participant U1 as Attendee A
    participant U2 as Attendee B
    participant API as Express Reservation Service
    participant DB as MongoDB Atlas

    par Simultaneous Booking for Last Spot (availableSpots = 1)
        U1->>API: POST /api/reservations {eventId, quantity: 1}
        U2->>API: POST /api/reservations {eventId, quantity: 1}
    end

    API->>DB: findOneAndUpdate({_id, status:'published', availableSpots:{$gte:1}}, {$inc:{availableSpots:-1}})
    DB-->>API: Success for Attendee A (availableSpots -> 0)
    API->>DB: Create Reservation + QR Ticket
    API-->>U1: 201 Created + QR Ticket + Resend Email

    API->>DB: findOneAndUpdate({_id, status:'published', availableSpots:{$gte:1}}, {$inc:{availableSpots:-1}})
    DB-->>API: null (condition failed: availableSpots is 0)
    API-->>U2: 409 Conflict (INSUFFICIENT_CAPACITY)
```

## CI/CD Pipeline (`feature/*` → `develop` → `main` → Live)
1. Developers branch off `develop` (`feature/*`) and open a Pull Request into `develop`.
2. **GitHub Actions CI** (`.github/workflows/ci.yml`) validates secret hygiene, CloudFormation templates (`cfn-lint`), backend Jest/Supertest tests, serverless tests, and frontend Vite build.
3. Merging `develop` → `main` triggers **GitHub Actions CD** (`.github/workflows/cd.yml`) using keyless **AWS IAM OIDC** (`eventhub-github-deploy-role`):
   - Updates CloudFormation stack `eventhub-prod`
   - Packages & deploys standalone Lambdas (`infra/scripts/deploy-serverless.sh`)
   - Packages `backend/`, uploads to S3, and runs keyless AWS SSM Run Command on EC2 (`infra/scripts/deploy-backend.sh`) for zero-SSH PM2 reload.
