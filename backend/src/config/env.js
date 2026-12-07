const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { SSMClient, GetParametersByPathCommand } = require('@aws-sdk/client-ssm');

let loaded = false;

function loadLocalEnvFiles() {
  const root = path.resolve(__dirname, '../..');
  const infraEnv = path.join(root, '.env.infra');
  const localEnv = path.join(root, '.env');

  if (fs.existsSync(infraEnv)) {
    dotenv.config({ path: infraEnv });
  }
  if (fs.existsSync(localEnv)) {
    dotenv.config({ path: localEnv, override: true });
  }
}

async function loadSsmParameters() {
  const prefix = process.env.SSM_PREFIX;
  if (!prefix) return;

  const client = new SSMClient({ region: process.env.AWS_REGION || 'us-east-1' });
  let nextToken;

  do {
    const res = await client.send(
      new GetParametersByPathCommand({
        Path: prefix,
        Recursive: true,
        WithDecryption: true,
        NextToken: nextToken,
      })
    );

    for (const param of res.Parameters || []) {
      const key = param.Name.split('/').pop();
      if (key && !process.env[key]) {
        process.env[key] = param.Value;
      }
    }
    nextToken = res.NextToken;
  } while (nextToken);
}

async function initConfig() {
  if (loaded) return getConfig();
  loadLocalEnvFiles();
  if (process.env.NODE_ENV !== 'test') {
    await loadSsmParameters();
  }
  loaded = true;
  return getConfig();
}

function getConfig() {
  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    isProd: process.env.NODE_ENV === 'production',
    port: Number(process.env.PORT || 3000),
    mongodbUri: process.env.MONGODB_URI || '',
    jwt: {
      accessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me',
      refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me',
      accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
      refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    },
    urls: {
      backend: (process.env.BACKEND_URL || 'http://localhost:3000').replace(/\/$/, ''),
      frontend: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, ''),
    },
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    },
    email: {
      resendApiKey: process.env.RESEND_API_KEY || '',
      from: process.env.EMAIL_FROM || 'EventHub <onboarding@resend.dev>',
    },
    aws: {
      region: process.env.AWS_REGION || 'us-east-1',
      assetsBucket: process.env.S3_ASSETS_BUCKET || '',
      reportApiEndpoint: (process.env.REPORT_API_ENDPOINT || '').replace(/\/$/, ''),
    },
  };
}

module.exports = { initConfig, getConfig };
