#!/usr/bin/env bash
set -euo pipefail

STACK_NAME="${AWS_STACK_NAME:-eventhub-prod}"
AWS_REGION="${AWS_REGION:-us-east-1}"

get_output() {
  aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --region "$AWS_REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" \
    --output text
}

deploy_lambda_dir() {
  local dir="$1"
  local output_key="$2"

  if [ ! -f "$dir/package.json" ]; then
    echo "Skipping $dir (no package.json yet)."
    return 0
  fi

  local fn_name
  fn_name=$(get_output "$output_key")
  if [ -z "$fn_name" ] || [ "$fn_name" = "None" ]; then
    echo "ERROR: Could not resolve CloudFormation output $output_key"
    exit 1
  fi

  echo "Packaging and deploying $dir -> $fn_name..."
  local tmp_dir
  tmp_dir=$(mktemp -d)
  cp -r "$dir/." "$tmp_dir/"
  (cd "$tmp_dir" && npm ci --omit=dev && zip -rq /tmp/lambda-bundle.zip .)

  aws lambda update-function-code \
    --function-name "$fn_name" \
    --zip-file fileb:///tmp/lambda-bundle.zip \
    --region "$AWS_REGION" >/dev/null

  aws lambda wait function-updated-v2 \
    --function-name "$fn_name" \
    --region "$AWS_REGION"

  rm -rf "$tmp_dir" /tmp/lambda-bundle.zip
  echo "Deployed $fn_name successfully."
}

deploy_lambda_dir "serverless/report-generator" "ReportFunctionName"
deploy_lambda_dir "serverless/scheduled-jobs" "CronFunctionName"
