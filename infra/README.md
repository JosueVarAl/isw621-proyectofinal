# EventHub AWS Infrastructure (`infra/`)

All AWS resources for EventHub are managed as **Infrastructure as Code (CloudFormation)** and deployed automatically via **GitHub Actions OIDC** whenever changes are merged into `main`.

## Architecture Overview

| Component | Requirement | AWS Services | Key Security & Cost Decisions |
|---|---|---|---|
| **Express.js Backend** | Live public HTTPS API | EC2 `t3.micro` (Free Tier) + Elastic IP + Nginx + PM2 + CloudFront HTTPS | `CpuCredits: standard` (avoids T3 surplus charges), IMDSv2 enforced, encrypted `gp3` volume, **no SSH port 22** (managed via SSM), Security Group allows HTTP **only** from CloudFront managed prefix list (`pl-3b927c52`) + `X-Origin-Verify` header, custom CachePolicy forwards `Authorization` JWT header |
| **File Storage** | `RC-03` (images + reports) | Amazon S3 (`AssetsBucket`) + (`DeployBucket`) | Block Public Access (all 4 enabled), `BucketOwnerEnforced`, SSE-S3 (`AES256`), versioning, TLS-only bucket policy, `DeletionPolicy: Retain`, presigned URLs |
| **Report Generator** | `RC-01` & `RC-02` | AWS Lambda (`nodejs22.x`, `arm64`) + API Gateway HTTP API | Standalone from Express; HTTP API (~70% lower cost & latency vs REST API); `POST /reports/generate` protected by `AWS_IAM` (invoked by EC2 role via SigV4) |
| **Scheduled Cron Job** | `RC-04` | EventBridge Scheduler + Lambda (`nodejs22.x`, `arm64`) + SQS DLQ | Runs daily at 11:00 PM `America/Costa_Rica`; retries + SQS Dead-Letter Queue; Scheduler trust policy includes `aws:SourceAccount` and `aws:SourceArn` confused-deputy protections |
| **Secrets** | Security baseline | AWS SSM Parameter Store (`SecureString`) under `/eventhub/prod/*` | Never committed to Git or CloudFormation templates; read at runtime via least-privilege IAM roles |
| **CI/CD** | Auto-deploy on `main` | GitHub Actions + AWS IAM OIDC (`github-oidc.yaml`) | Zero long-lived AWS keys in GitHub Secrets; trust policy locked to `JosueVarAl/isw621-proyectofinal` (`production` / `main`) and scoped `iam:PassRole` to `eventhub-*` roles |

## Files

- `github-oidc.yaml`: One-time bootstrap stack creating the GitHub OIDC provider and `eventhub-github-deploy-role`.
- `template.yaml`: Main EventHub production stack (`eventhub-prod`), automatically deployed by `.github/workflows/cd.yml` on every merge to `main`.
- `scripts/deploy-serverless.sh`: Packages and deploys `serverless/report-generator` and `serverless/scheduled-jobs` Lambdas.
- `scripts/deploy-backend.sh`: Packages `backend/`, uploads to `DeployBucket`, and deploys to EC2 via keyless AWS SSM Run Command.

## Storing Runtime Secrets (SSM Parameter Store)

Store application secrets as encrypted `SecureString` parameters under `/eventhub/prod/`:

```bash
aws ssm put-parameter --name "/eventhub/prod/MONGODB_URI" --type SecureString --value "<uri>" --overwrite
aws ssm put-parameter --name "/eventhub/prod/JWT_ACCESS_SECRET" --type SecureString --value "<secret>" --overwrite
aws ssm put-parameter --name "/eventhub/prod/JWT_REFRESH_SECRET" --type SecureString --value "<secret>" --overwrite
aws ssm put-parameter --name "/eventhub/prod/RESEND_API_KEY" --type SecureString --value "<key>" --overwrite
aws ssm put-parameter --name "/eventhub/prod/GOOGLE_CLIENT_ID" --type SecureString --value "<id>" --overwrite
aws ssm put-parameter --name "/eventhub/prod/GOOGLE_CLIENT_SECRET" --type SecureString --value "<secret>" --overwrite
```
