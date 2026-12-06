# EventHub — ISW-621 Final Project

Full-stack event management and reservation platform built with Node.js, Express.js, MongoDB, and AWS.

## Planned Repository Structure

```text
├── infra/          # AWS Infrastructure as Code (CloudFormation) & deploy scripts
├── serverless/     # Standalone AWS Lambda functions (reports, scheduled cron jobs)
├── backend/        # Express.js REST API + Mongoose models + Jest/Supertest suite
├── frontend/       # Client web application
└── .github/        # CI/CD workflows and PR templates
```

## Git Branching & CI/CD Workflow

We follow a three-tier branching model:

1. **`feature/*`** (or `fix/*`, `chore/*`): Created from `develop`. Open a Pull Request into `develop` when ready.
2. **`develop`**: Integration branch. Receives tested PRs from feature branches. Every PR triggers the **CI** workflow.
3. **`main`**: Production (**live**) branch. Receives PRs from `develop`. Every merge to `main` automatically triggers the **CD** workflow to deploy live to AWS via GitHub Actions OIDC.

### Quick Start for Contributors

```bash
# Always branch off the latest develop
git checkout develop
git pull origin develop
git checkout -b feature/my-feature

# Commit and push your feature branch
git push -u origin feature/my-feature
# Then open a Pull Request into `develop` on GitHub
```
