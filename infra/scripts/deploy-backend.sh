#!/usr/bin/env bash
set -euo pipefail

if [ ! -f "backend/package.json" ]; then
  echo "No backend/package.json yet — skipping EC2 backend deploy."
  exit 0
fi

STACK_NAME="${AWS_STACK_NAME:-eventhub-prod}"
AWS_REGION="${AWS_REGION:-us-east-1}"
COMMIT_SHA="${GITHUB_SHA:-$(git rev-parse --short HEAD)}"

get_output() {
  aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --region "$AWS_REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" \
    --output text
}

INSTANCE_ID=$(get_output "BackendInstanceId")
DEPLOY_BUCKET=$(get_output "DeployBucketName")
ASSETS_BUCKET=$(get_output "AssetsBucketName")
REPORT_API_ENDPOINT=$(get_output "ReportApiEndpoint")
SSM_PREFIX=$(get_output "SsmParameterPrefix")
S3_KEY="backend/release-${COMMIT_SHA}.zip"

echo "Packaging backend/..."
(cd backend && zip -rq /tmp/backend-release.zip . -x "node_modules/*" ".env*" "coverage/*" ".git/*")

echo "Uploading bundle to s3://${DEPLOY_BUCKET}/${S3_KEY}..."
aws s3 cp /tmp/backend-release.zip "s3://${DEPLOY_BUCKET}/${S3_KEY}" --region "$AWS_REGION"
rm -f /tmp/backend-release.zip

echo "Deploying via AWS SSM Run Command to instance ${INSTANCE_ID}..."
COMMAND_ID=$(aws ssm send-command \
  --region "$AWS_REGION" \
  --instance-ids "$INSTANCE_ID" \
  --document-name "AWS-RunShellScript" \
  --comment "Deploy EventHub backend ${COMMIT_SHA}" \
  --parameters "commands=[
    \"set -euo pipefail\",
    \"mkdir -p /opt/eventhub/releases/${COMMIT_SHA}\",
    \"aws s3 cp s3://${DEPLOY_BUCKET}/${S3_KEY} /tmp/backend-release.zip --region ${AWS_REGION}\",
    \"unzip -qo /tmp/backend-release.zip -d /opt/eventhub/releases/${COMMIT_SHA}\",
    \"rm -f /tmp/backend-release.zip\",
    \"chown -R ec2-user:ec2-user /opt/eventhub/releases/${COMMIT_SHA}\",
    \"su - ec2-user -c 'cd /opt/eventhub/releases/${COMMIT_SHA} && npm ci --omit=dev'\",
    \"cat <<ENVEOF > /opt/eventhub/releases/${COMMIT_SHA}/.env.infra\",
    \"NODE_ENV=production\",
    \"PORT=3000\",
    \"AWS_REGION=${AWS_REGION}\",
    \"S3_ASSETS_BUCKET=${ASSETS_BUCKET}\",
    \"REPORT_API_ENDPOINT=${REPORT_API_ENDPOINT}\",
    \"SSM_PREFIX=${SSM_PREFIX}\",
    \"ENVEOF\",
    \"chown ec2-user:ec2-user /opt/eventhub/releases/${COMMIT_SHA}/.env.infra\",
    \"ln -sfn /opt/eventhub/releases/${COMMIT_SHA} /opt/eventhub/current\",
    \"su - ec2-user -c 'pm2 delete eventhub-api || true'\",
    \"su - ec2-user -c 'cd /opt/eventhub/current && pm2 start /opt/eventhub/current/src/server.js --name eventhub-api --cwd /opt/eventhub/current --update-env && pm2 save'\",
    \"for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do curl -sf http://127.0.0.1:3000/health | grep -q production && break; sleep 1; done\",
    \"curl -sf http://127.0.0.1:3000/health | grep -q production\"
  ]" \
  --query "Command.CommandId" \
  --output text)

echo "Waiting for SSM command ${COMMAND_ID}..."
aws ssm wait command-executed \
  --region "$AWS_REGION" \
  --command-id "$COMMAND_ID" \
  --instance-id "$INSTANCE_ID" || true

STATUS=$(aws ssm get-command-invocation \
  --region "$AWS_REGION" \
  --command-id "$COMMAND_ID" \
  --instance-id "$INSTANCE_ID" \
  --query "Status" \
  --output text)

echo "SSM deployment finished with status: ${STATUS}"
if [ "$STATUS" != "Success" ]; then
  aws ssm get-command-invocation \
    --region "$AWS_REGION" \
    --command-id "$COMMAND_ID" \
    --instance-id "$INSTANCE_ID" \
    --query "{StdOut:StandardOutputContent,StdErr:StandardErrorContent}" \
    --output text || true
  exit 1
fi
